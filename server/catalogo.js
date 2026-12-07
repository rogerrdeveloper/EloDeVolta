import { rows, transaction } from './db.js';

export function fail(status, message) {
  throw Object.assign(new Error(message), {status});
}
function positive(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 4294967295) fail(400, 'Selecione um registro válido.');
  return n;
}
function field(value, max = 2000, required = false) {
  if (value != null && typeof value !== 'string') fail(400, 'Texto inválido.');
  const text = value?.trim() || null;
  if (required && !text) fail(400, 'Preencha os campos obrigatórios.');
  if (text && text.length > max) fail(400, 'Um dos campos excede o tamanho permitido.');
  return text;
}
function instant(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) fail(400, 'Informe a data e o horário.');
  return value.replace('T',' ') + ':00';
}
export const list = () => rows(`
  SELECT o.idObjeto, o.descricao, o.cor, o.marca, o.modelo, o.status, o.dataAchado, o.dataRecebimento,
         c.nome AS categoria, c.idCategoria, l.nome AS localAchado
    FROM objeto o JOIN categoria c ON c.idCategoria=o.idCategoria
    JOIN \`local\` l ON l.idLocal=o.idLocalAchado
    ORDER BY o.dataRecebimento DESC, o.idObjeto DESC`);
export async function options() {
  const [categorias, locais, guarda, restituidores] = await Promise.all([
    rows('SELECT idCategoria id,nome FROM categoria ORDER BY nome'),
    rows('SELECT idLocal id,nome FROM `local` ORDER BY nome'),
    rows('SELECT idLocalArmazenamento id,identificacao nome FROM locArmazenamento ORDER BY identificacao'),
    rows('SELECT idRestituidor id,nome FROM restituidor ORDER BY nome')
  ]);
  return {categorias, locais, guarda, restituidores};
}
export async function details(id, user) {
  const [object] = await rows('SELECT idObjeto FROM objeto WHERE idObjeto=?',[positive(id)]);
  if (!object) fail(404,'Objeto não encontrado.');
  const events = await rows('SELECT tipo,dataHora,statusNovo FROM movimentacao WHERE idObjeto=? ORDER BY dataHora DESC,idMovimentacao DESC',[id]);
  if (user?.perfil !== 'atendente') return {events};
  const [interno] = await rows(`SELECT o.caracteristicasEspecificas, a.identificacao, r.nome AS restituidor
    FROM objeto o JOIN locArmazenamento a ON a.idLocalArmazenamento=o.idLocalArmazenamento
    JOIN restituidor r ON r.idRestituidor=o.idRestituidor WHERE o.idObjeto=?`,[id]);
  const claims = await rows(`SELECT c.idConfirmacao,c.resultado,c.informacoesApresentadas,c.evidencias,u.nome
    FROM confirmacao c JOIN usuario u ON u.idUsuario=c.idAluno
    WHERE c.idObjeto=? AND c.resultado='Pendente' AND c.idDevolucao IS NULL ORDER BY c.idConfirmacao`,[id]);
  return {events, interno, claims};
}
function movement(db,id,type,description,previous,next) {
  return rows(`INSERT INTO movimentacao(dataHora,tipo,descricao,statusAnterior,statusNovo,idObjeto)
    VALUES(NOW(),?,?,?,?,?)`,[type,description,previous,next,id],db);
}
export async function receive(b) {
  const found = instant(b.dataAchado), received = instant(b.dataRecebimento);
  if (received < found) fail(400,'O recebimento deve ocorrer a partir da data do achado.');
  return transaction(async db => {
    let source;
    if (b.novoRestituidor) {
      const r = await rows('INSERT INTO restituidor(nome,tipo,contato) VALUES(?,?,?)',
        [field(b.nome,150,true),field(b.tipo,150,true),field(b.contato,150)],db);
      source = r.insertId;
    } else source = positive(b.idRestituidor);
    const result = await rows(`INSERT INTO objeto(descricao,marca,modelo,cor,caracteristicasEspecificas,
      dataAchado,dataRecebimento,status,idCategoria,idLocalAchado,idLocalArmazenamento,idRestituidor)
      VALUES(?,?,?,?,?,?,?,'Em guarda',?,?,?,?)`,[field(b.descricao,500,true),field(b.marca,150),field(b.modelo,150),
      field(b.cor,150),field(b.caracteristicasEspecificas),found,received,positive(b.idCategoria),
      positive(b.idLocalAchado),positive(b.idLocalArmazenamento),source],db);
    await rows(`INSERT INTO movimentacao(dataHora,tipo,descricao,statusNovo,idObjeto)
      VALUES(?,'Recebimento','Objeto recebido no balcão.','Em guarda',?)`,[received,result.insertId],db);
    return {id:result.insertId};
  });
}
export async function consult(id, user, b) {
  return transaction(async db => {
    const r = await rows("INSERT INTO consulta(idAluno,idObjeto,dataHoraConsulta,statusConsulta) VALUES(?,?,NOW(),'Registrada')",[user.id,positive(id)],db);
    for (const key of ['busca','categoria','status']) {
      const value = field(b[key],255);
      if (value) await rows('INSERT INTO consulta_filtro(idConsulta,campo,valor) VALUES(?,?,?)',[r.insertId,key,value],db);
    }
    return {id:r.insertId};
  });
}
async function lockObject(id, db) {
  const [o] = await rows('SELECT status FROM objeto WHERE idObjeto=? FOR UPDATE',[positive(id)],db);
  if (!o) fail(404,'Objeto não encontrado.');
  return o;
}
export function claim(id,user,b) {
  return transaction(async db => {
    const o = await lockObject(id,db);
    if (o.status !== 'Em guarda') fail(409,'O objeto já saiu da fila de itens em guarda.');
    await rows(`INSERT INTO confirmacao(dataConfirmacao,informacoesApresentadas,evidencias,resultado,idObjeto,idAluno)
      VALUES(NOW(),?,?,'Pendente',?,?)`,[field(b.informacoes,2000,true),field(b.evidencias),id,user.id],db);
    await rows("UPDATE objeto SET status='Em análise' WHERE idObjeto=?",[id],db);
    await movement(db,id,'Reivindicação','Comprovação de propriedade apresentada.',o.status,'Em análise');
    return {ok:true};
  });
}
export function review(id,user,b) {
  if (!['aprovar','recusar'].includes(b.decisao)) fail(400,'Escolha uma decisão válida.');
  return transaction(async db => {
    const o = await lockObject(id,db);
    const cid = positive(b.idConfirmacao);
    const [c] = await rows('SELECT resultado,idDevolucao FROM confirmacao WHERE idConfirmacao=? AND idObjeto=? FOR UPDATE',[cid,id],db);
    if (!c || c.resultado !== 'Pendente' || c.idDevolucao || o.status !== 'Em análise') fail(409,'Esta solicitação já foi processada ou mudou de situação.');
    const obs = field(b.observacoes);
    let next = 'Em guarda';
    if (b.decisao === 'aprovar') {
      const d = await rows('INSERT INTO devolucao(dataDevolucao,observacoes,idAtendente) VALUES(NOW(),?,?)',[obs,user.id],db);
      await rows("UPDATE confirmacao SET resultado='Aprovada',idDevolucao=?,observacoes=? WHERE idConfirmacao=?",[d.insertId,obs,cid],db);
      next = 'Devolvido';
    } else {
      await rows("UPDATE confirmacao SET resultado='Recusada',observacoes=? WHERE idConfirmacao=?",[obs,cid],db);
      const [pending] = await rows("SELECT COUNT(*) n FROM confirmacao WHERE idObjeto=? AND resultado='Pendente' AND idDevolucao IS NULL",[id],db);
      if (pending.n) next = 'Em análise';
    }
    await rows('UPDATE objeto SET status=? WHERE idObjeto=?',[next,id],db);
    await movement(db,id,next==='Devolvido'?'Devolução':'Conferência',next==='Devolvido'?'Entrega ao aluno confirmada.':'Solicitação recusada.',o.status,next);
    return {ok:true};
  });
}
export const history = () => rows(`SELECT m.idMovimentacao,m.dataHora,m.tipo,m.statusNovo,m.idObjeto,o.descricao
  FROM movimentacao m JOIN objeto o ON o.idObjeto=m.idObjeto ORDER BY m.dataHora DESC,m.idMovimentacao DESC`);
export const reports = () => rows(`SELECT r.idRelatorio,r.dataGeracao,r.periodoInicio,r.periodoFim,u.nome,
  (SELECT COUNT(*) FROM relatorio_movimentacao rm WHERE rm.idRelatorio=r.idRelatorio) AS eventos
  FROM relatorio r JOIN usuario u ON u.idUsuario=r.idAtendente ORDER BY r.idRelatorio DESC`);
export const reportItems = id => rows(`SELECT m.dataHora,m.tipo,m.idObjeto,o.descricao FROM relatorio_movimentacao rm
  JOIN movimentacao m ON m.idMovimentacao=rm.idMovimentacao JOIN objeto o ON o.idObjeto=m.idObjeto
  WHERE rm.idRelatorio=? ORDER BY m.dataHora,m.idMovimentacao`,[positive(id)]);
export function report(user,b) {
  const day = v => { if (typeof v!=='string'||!/^\d{4}-\d\d-\d\d$/.test(v)) fail(400,'Informe o período.'); return v; };
  const start = day(b.inicio)+' 00:00:00', end = day(b.fim)+' 23:59:59';
  if (end<start) fail(400,'O fim do período precisa ser igual ou posterior ao início.');
  return transaction(async db => {
    const r=await rows('INSERT INTO relatorio(dataGeracao,periodoInicio,periodoFim,idAtendente) VALUES(NOW(),?,?,?)',[start,end,user.id],db);
    await rows("INSERT INTO relatorio_filtro(idRelatorio,campo,valor) VALUES(?,'periodoInicio',?),(?,'periodoFim',?)",[r.insertId,start,r.insertId,end],db);
    await rows(`INSERT INTO relatorio_movimentacao(idRelatorio,idMovimentacao)
      SELECT ?,idMovimentacao FROM movimentacao WHERE dataHora BETWEEN ? AND ?`,[r.insertId,start,end],db);
    return {id:r.insertId};
  });
}
