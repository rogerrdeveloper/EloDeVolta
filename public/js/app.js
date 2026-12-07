import {$,esc,icon,itemIcon,badge,date,code,api,modal,close,note,input,area,select,showForm} from './ui.js';

const state={user:null,objects:[],tab:'acervo',page:1,term:'',cat:'',status:'',other:[]};
const size=8;
let navigation=0;
const safe=fn=>async(...args)=>{try{await fn(...args);}catch(e){note(e.message);}};
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function updateAccount(){
  $('#account').innerHTML=icon('person')+' '+esc(state.user?state.user.nome.split(' ')[0]:'Entrar');
}
function login(desired='atendente',after=null) {
  const loginName=desired==='aluno'?'aluno01':'atendente01';
  showForm('Entrar no sistema',`<p class="hint">Na demonstração, use <b>aluno01</b> para consultar e reivindicar ou <b>atendente01</b> para receber e devolver. A senha de ambos é <b>EloCampus26!</b>.</p>`,
    input('Login','login',{required:true,value:loginName,auto:'username'})+input('Senha','senha',{required:true,type:'password',auto:'current-password'}),
    'Entrar',async b=>{state.user=await api('entrar',b);close();updateAccount();await navigate();if(after && state.user.perfil===desired)await after();});
}
function requireRole(role,fn) {
  if(state.user?.perfil===role)return fn();
  login(role,fn);
}
$('#account').onclick=safe(async()=>{
  if(!state.user)return login();
  modal('Minha conta',`<p><b>${esc(state.user.nome)}</b></p><p class="hint">Perfil de ${esc(state.user.perfil)}.</p><button id="logout" class="ghost">Sair da conta</button>`);
  $('#logout').onclick=safe(async()=>{await api('sair',{});state.user=null;close();updateAccount();await navigate();});
});
$('#close').onclick=close;
function metrics(){
  const defs=[['acervo','Total de objetos','',state.objects.length],['guarda','Em guarda','gray'],['analise','Em análise','amber'],['voltou','Devolvidos','mint']];
  $('#metrics').innerHTML=defs.map(([ico,label,color,count],i)=>`<div class="metric"><div class="icon-box ${color}">${icon(ico)}</div><div><strong>${count??state.objects.filter(o=>o.status===['','Em guarda','Em análise','Devolvido'][i]).length}</strong><small>${label}</small></div></div>`).join('');
}
function filters(){
  const opts=(vals,selected)=>vals.map(v=>`<option ${v===selected?'selected':''} value="${esc(v)}">${esc(v)}</option>`).join('');
  const cats=[...new Set(state.objects.map(o=>o.categoria))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  $('#controls').innerHTML=`<div class="tools"><label class="search">${icon('search')}<input aria-label="Buscar objetos" type="search" id="search" maxlength="255" placeholder="Buscar por objeto, cor, local ou código…" value="${esc(state.term)}"></label><select id="cat" aria-label="Categoria"><option value="">Categorias</option>${opts(cats,state.cat)}</select><select id="status" aria-label="Situação"><option value="">Situações</option>${opts([...new Set(state.objects.map(o=>o.status))].sort(),state.status)}</select></div>`;
  for(const [id,key] of [['search','term'],['cat','cat'],['status','status']]) $('#'+id).addEventListener(id==='search'?'input':'change',e=>{state[key]=e.target.value;state.page=1;draw();});
}
function table(cols,body){return `<table><thead><tr>${cols.map(([label,cls])=>`<th scope="col" class="${cls||''}">${label}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;}
function objectRow(o){return `<tr><td><div class="item-title"><span class="item-icon">${itemIcon(o.categoria)}</span><div><strong>${esc(o.descricao)}</strong><small>${code(o.idObjeto)} · ${esc(o.categoria)}</small></div></div></td><td class="mobile-hide">${esc(o.localAchado)}</td><td class="optional-col">${date(o.dataRecebimento)}</td><td>${badge(o.status)}</td><td><button class="linkbtn" data-item="${o.idObjeto}" aria-label="Ver ${code(o.idObjeto)}">Ver ↗</button></td></tr>`;}
function draw(){
  const catalog=state.tab==='acervo', hist=state.tab==='historico';
  const entries=catalog?state.objects.filter(o=>(!state.cat||o.categoria===state.cat)&&(!state.status||o.status===state.status)&&normalize([o.descricao,o.marca,o.modelo,o.cor,o.localAchado,o.categoria,code(o.idObjeto)].join(' ')).includes(normalize(state.term.trim()))):state.other;
  const last=Math.max(1,Math.ceil(entries.length/size));state.page=Math.max(1,Math.min(last,state.page));
  const start=(state.page-1)*size, slice=entries.slice(start,start+size);
  if(catalog)$('#side-action').innerHTML=`<span class="count">${entries.length} ${entries.length===1?'objeto':'objetos'}</span>`;
  if(!entries.length)$('#results').innerHTML='<p class="empty">Nenhum registro encontrado.</p>';
  else if(catalog)$('#results').innerHTML=table([['Objeto'],['Local do achado','mobile-hide'],['Recebimento','optional-col'],['Situação'],['']],slice.map(objectRow).join(''));
  else if(hist)$('#results').innerHTML=table([['Movimentação'],['Objeto'],['Data','mobile-hide'],['Situação']],slice.map(m=>`<tr><td>${esc(m.tipo)}</td><td><button data-item="${m.idObjeto}" class="linkbtn">${esc(m.descricao)}</button><small class="secondary">${code(m.idObjeto)}</small></td><td class="mobile-hide">${date(m.dataHora,true)}</td><td>${badge(m.statusNovo)}</td></tr>`).join(''));
  else $('#results').innerHTML=table([['Relatório'],['Atendente','mobile-hide'],['Eventos'],['']],slice.map(r=>`<tr><td>Relatório #${r.idRelatorio}<small class="secondary">${date(r.dataGeracao,true)}</small></td><td class="mobile-hide">${esc(r.nome)}</td><td>${r.eventos}</td><td><button class="linkbtn" data-report="${r.idRelatorio}">Abrir ↗</button></td></tr>`).join(''));
  $('#pages').innerHTML=entries.length?`<span>${start+1}–${start+slice.length} de ${entries.length}</span><div><button id="prev" class="page-btn" ${state.page===1?'disabled':''}>Anterior</button><button id="next" class="page-btn" ${state.page===last?'disabled':''}>Próxima</button></div>`:'';
  if(entries.length){$('#prev').onclick=()=>{state.page--;draw();};$('#next').onclick=()=>{state.page++;draw();};}
}
async function navigate(){
  const seq=++navigation;state.tab=['historico','relatorios'].includes(location.hash.slice(1))?location.hash.slice(1):'acervo';state.page=1;
  const tab=state.tab,cat=tab==='acervo';
  document.querySelectorAll('nav a').forEach(a=>a.dataset.tab===tab?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  $('#hero').hidden=!cat;$('#metrics').hidden=!cat;$('.content').style.marginTop=cat?'':'28px';
  $('#eyebrow').textContent=cat?'CATÁLOGO':'BALCÃO DO CAMPUS';
  $('#title').textContent=cat?'Objetos registrados':tab==='historico'?'Histórico de movimentações':'Relatórios de atividade';
  for(const sel of ['#controls','#side-action','#pages'])$(sel).replaceChildren();
  $('#results').innerHTML='<p class="empty">Carregando…</p>';
  try{
    const objects=await api('objetos');if(seq!==navigation)return;state.objects=objects;metrics();
    if(cat){filters();draw();return;}
    if(state.user?.perfil!=='atendente'){
      $('#results').innerHTML='<div class="private"><p>Entre com o perfil de atendente para acessar esta área.</p><button id="enter-private" class="primary">Entrar como atendente</button></div>';
      $('#enter-private').onclick=()=>login();return;
    }
    const other=await api(tab);if(seq!==navigation)return;state.other=other;
    if(tab==='relatorios'){$('#side-action').innerHTML='<button class="primary" id="gen">Gerar relatório</button>';$('#gen').onclick=reportForm;}
    draw();
  }catch(e){if(seq===navigation)$('#results').innerHTML=`<p class="empty">${esc(e.message)} <button id="retry" class="linkbtn">Tentar novamente</button></p>`;$('#retry')?.addEventListener('click',navigate);}
}
const fields=(values)=>`<dl class="detail">${values.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v||'—')}</dd></div>`).join('')}</dl>`;
async function detail(id){
  const o=state.objects.find(x=>x.idObjeto===id);if(!o)return;
  const d=await api('objetos/'+id);
  const list=[['Código',code(id)],['Categoria',o.categoria],['Local do achado',o.localAchado],['Cor',o.cor],['Encontrado em',date(o.dataAchado,true)],['Recebido em',date(o.dataRecebimento,true)],['Marca',o.marca],['Modelo',o.modelo]];
  if(d.interno)list.push(['Armazenamento',d.interno.identificacao],['Entregue por',d.interno.restituidor],['Características específicas',d.interno.caracteristicasEspecificas]);
  const timeline=`<h3>Histórico do objeto</h3><ol class="timeline">${d.events.map(m=>`<li>${esc(m.tipo)}<small>${date(m.dataHora,true)} · ${esc(m.statusNovo)}</small></li>`).join('')}</ol>`;
  const actions=state.user?.perfil==='atendente'?'':`<div class="actions"><button class="ghost" id="consult">Registrar consulta</button>${o.status==='Em guarda'?'<button class="primary" id="claim">É meu objeto</button>':''}</div>`;
  const claims=(d.claims||[]).map(c=>`<div class="panel"><b>${esc(c.nome)}</b><p>${esc(c.informacoesApresentadas)}</p>${c.evidencias?`<p>Evidência: ${esc(c.evidencias)}</p>`:''}<button class="linkbtn" data-review="${c.idConfirmacao}">Conferir solicitação ↗</button></div>`).join('');
  modal(o.descricao,badge(o.status)+fields(list)+timeline+(claims?'<h3>Comprovação pendente</h3>'+claims:'')+actions);
  $('#consult')?.addEventListener('click',safe(()=>requireRole('aluno',async()=>{await api('objetos/'+id+'/consultas',{busca:state.term,categoria:state.cat,status:state.status});close();note('Consulta registrada.');})));
  $('#claim')?.addEventListener('click',()=>requireRole('aluno',()=>claimForm(o)));
  document.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>reviewForm(o,b.dataset.review));
}
async function saved(msg){close();await navigate();note(msg);}
function claimForm(o){
  showForm('Reivindicar objeto',`<p class="hint">${esc(o.descricao)} · ${code(o.idObjeto)}. Descreva um detalhe que comprove a propriedade para o atendente conferir.</p>`,
    area('Informações de identificação','informacoes',true)+area('Evidências adicionais (opcional)','evidencias'),'Enviar para conferência',
    async b=>{await api('objetos/'+o.idObjeto+'/reivindicar',b);await saved('Reivindicação enviada para conferência.');});
}
function reviewForm(o,cid){
  showForm('Conferir solicitação',`<p class="hint">${code(o.idObjeto)} · ${esc(o.descricao)}. Confirme a entrega após conferir o objeto e a identificação no balcão.</p>`,
    select('Decisão','decisao',[{id:'aprovar',nome:'Aprovar e efetivar a devolução'},{id:'recusar',nome:'Recusar solicitação'}])+area('Observações (opcional)','observacoes'),'Registrar decisão',
    async b=>{await api('objetos/'+o.idObjeto+'/conferir',{...b,idConfirmacao:cid});await saved('Conferência registrada.');});
}
async function receive(){
  const opts=await api('opcoes'),now=new Date(),minute=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
  const f=input('Descrição do objeto','descricao',{required:true,full:true,max:500})+select('Categoria','idCategoria',opts.categorias)+input('Cor','cor',{max:150})+
    input('Marca','marca',{max:150})+input('Modelo','modelo',{max:150})+area('Características para conferência (opcional)','caracteristicasEspecificas')+
    select('Local do achado','idLocalAchado',opts.locais)+select('Local de guarda','idLocalArmazenamento',opts.guarda)+
    input('Data do achado','dataAchado',{required:true,type:'datetime-local',value:minute})+input('Data do recebimento','dataRecebimento',{required:true,type:'datetime-local',value:minute})+
    select('Quem entregou o objeto?','idRestituidor',[...opts.restituidores,{id:'novo',nome:'＋ Cadastrar nova pessoa'}])+
    '<div class="grid full" id="new-person" hidden>'+input('Nome','nome',{max:150})+input('Tipo (aluno, visitante…)','tipo',{max:150})+input('Contato (opcional)','contato',{max:150})+'</div>';
  showForm('Registrar objeto','<p class="hint">Informe o que foi encontrado, onde ficará guardado e quem fez a entrega. Marca, modelo, cor e características são opcionais.</p>',f,'Salvar objeto',
    async b=>{b.novoRestituidor=b.idRestituidor==='novo';const r=await api('objetos',b);state.term='';state.cat='';state.status='';await saved('Objeto '+code(r.id)+' registrado.');});
  const selectPerson=$('[name=idRestituidor]');selectPerson.onchange=()=>{const show=selectPerson.value==='novo';$('#new-person').hidden=!show;for(const n of ['nome','tipo'])$('[name='+n+']').required=show;};
}
function reportForm(){
  showForm('Gerar relatório','<p class="hint">O relatório inclui as movimentações ocorridas entre as duas datas, inclusive.</p>',
    input('Início','inicio',{required:true,type:'date'})+input('Fim','fim',{required:true,type:'date'}),'Gerar relatório',
    async b=>{const r=await api('relatorios',b);await saved('Relatório #'+r.id+' gerado.');});
}
$('#new-object').onclick=safe(()=>requireRole('atendente',receive));
$('#results').addEventListener('click',safe(async e=>{
  const target=e.target.closest('button');if(!target)return;
  if(target.dataset.item)return detail(Number(target.dataset.item));
  if(target.dataset.report){
    const id=Number(target.dataset.report),r=state.other.find(o=>o.idRelatorio===id),items=await api('relatorios/'+id);
    modal('Relatório #'+id,fields([['Atendente',r.nome],['Gerado em',date(r.dataGeracao,true)],['Início',date(r.periodoInicio,true)],['Fim',date(r.periodoFim,true)]])+
      (items.length?table([['Objeto'],['Movimentação'],['Data']],items.map(m=>`<tr><td>${esc(m.descricao)}<small class="secondary">${code(m.idObjeto)}</small></td><td>${esc(m.tipo)}</td><td>${date(m.dataHora,true)}</td></tr>`).join('')):'<p class="empty">Nenhuma movimentação no período.</p>'));
  }
}));
window.addEventListener('hashchange',navigate);
try{state.user=await api('sessao');}catch(e){note(e.message);}
updateAccount();await navigate();
