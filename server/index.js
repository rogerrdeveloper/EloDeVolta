import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve, sep, extname} from 'node:path';
import {randomBytes, timingSafeEqual, scrypt} from 'node:crypto';
import {promisify} from 'node:util';
import {rows} from './db.js';
import * as catalog from './catalogo.js';

const hash = promisify(scrypt);
const publicDir = fileURLToPath(new URL('../public/',import.meta.url));
const sessions = new Map();
const failures = new Map();
const tokenOf = req => /(?:^|;\s*)elo=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
const port = Number(process.env.PORT || 3000);
setInterval(() => {
  for (const [key,s] of sessions) if (s.expires<=Date.now()) sessions.delete(key);
  for (const [key,s] of failures) if (s.until<=Date.now()) failures.delete(key);
},60000).unref();
async function body(req) {
  if (!(req.headers['content-type'] || '').startsWith('application/json')) catalog.fail(415,'Envie dados em JSON.');
  const chunks=[]; let size=0;
  for await (const chunk of req) {
    size+=chunk.length;
    if (size>32000) catalog.fail(413,'Dados muito extensos.');
    chunks.push(chunk);
  }
  try {
    const value=JSON.parse(Buffer.concat(chunks).toString() || '{}');
    if (!value || Array.isArray(value) || typeof value !== 'object') throw Error();
    return value;
  } catch {catalog.fail(400,'Dados inválidos.');}
}
async function authenticate(req,res,b) {
  const key=req.socket.remoteAddress;
  const prior=failures.get(key);
  if (prior?.count>=15 && prior.until>Date.now()) catalog.fail(429,'Aguarde um minuto antes de tentar novamente.');
  if (typeof b.login!=='string'||typeof b.senha!=='string'||b.senha.length>255||b.login.length>150) catalog.fail(400,'Informe login e senha.');
  const [u]=await rows(`SELECT u.idUsuario id,u.nome,u.perfil,u.senhaHash FROM usuario u
    LEFT JOIN aluno a ON a.idUsuario=u.idUsuario LEFT JOIN atendente t ON t.idUsuario=u.idUsuario
    WHERE login=? AND ((u.perfil='aluno' AND a.idUsuario IS NOT NULL) OR (u.perfil='atendente' AND t.idUsuario IS NOT NULL))`,[b.login.trim()]);
  const [algorithm,salt,digest]=u?.senhaHash?.split('$') || [];
  const candidate=await hash(b.senha,salt || 'elo-campus-demo',64);
  if (algorithm!=='scrypt'||!digest||digest.length!==128||!timingSafeEqual(candidate,Buffer.from(digest,'hex'))) {
    const attempt=prior?.until>Date.now()?prior:{count:0,until:Date.now()+60000};
    attempt.count++;failures.set(key,attempt);catalog.fail(401,'Login ou senha incorretos.');
  }
  failures.delete(key);sessions.delete(tokenOf(req));
  const token=randomBytes(32).toString('hex'), user={id:u.id,nome:u.nome,perfil:u.perfil};
  sessions.set(token,{user,expires:Date.now()+8*3600000});
  res.setHeader('Set-Cookie',`elo=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800`);
  return user;
}
async function api(req,res,path) {
  const session=sessions.get(tokenOf(req));
  const user=session && session.expires>Date.now()?session.user:null;
  function role(expected) {
    if (!user) catalog.fail(401,'Entre para continuar.');
    if (user.perfil!==expected) catalog.fail(403,'Este recurso pertence ao perfil de '+expected+'.');
    return user;
  }
  if (req.method==='GET') {
    if (path==='/api/sessao') return user;
    if (path==='/api/objetos') return catalog.list();
    const detail=path.match(/^\/api\/objetos\/(\d+)$/);
    if (detail) return catalog.details(detail[1],user);
    role('atendente');
    if (path==='/api/opcoes') return catalog.options();
    if (path==='/api/historico') return catalog.history();
    if (path==='/api/relatorios') return catalog.reports();
    const report=path.match(/^\/api\/relatorios\/(\d+)$/);
    if (report) return catalog.reportItems(report[1]);
  }
  if (req.method==='POST') {
    if (req.headers.origin && req.headers.origin!=='http://'+req.headers.host) catalog.fail(403,'Origem inválida.');
    const b=await body(req);
    if (path==='/api/entrar') return authenticate(req,res,b);
    if (path==='/api/sair') {
      sessions.delete(tokenOf(req));res.setHeader('Set-Cookie','elo=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');return {ok:true};
    }
    if (path==='/api/objetos') {role('atendente');return catalog.receive(b);}
    if (path==='/api/relatorios') return catalog.report(role('atendente'),b);
    const action=path.match(/^\/api\/objetos\/(\d+)\/(consultas|reivindicar|conferir)$/);
    if (action) {
      if (action[2]==='consultas') return catalog.consult(action[1],role('aluno'),b);
      if (action[2]==='reivindicar') return catalog.claim(action[1],role('aluno'),b);
      return catalog.review(action[1],role('atendente'),b);
    }
  }
  catalog.fail(404,'Recurso não encontrado.');
}
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
const server=http.createServer(async(req,res)=>{
  try {
    res.setHeader('X-Content-Type-Options','nosniff');
    const path=new URL(req.url,'http://localhost').pathname;
    if (path.startsWith('/api/')) {
      res.setHeader('Cache-Control','no-store');
      const value=await api(req,res,path);
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));return;
    }
    if (req.method!=='GET') catalog.fail(405,'Método inválido.');
    const file=resolve(publicDir,'.'+decodeURIComponent(path==='/'?'/index.html':path));
    if (!file.startsWith(resolve(publicDir)+sep) || !types[extname(file)]) catalog.fail(404,'Arquivo não encontrado.');
    const contents=await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(file)]});res.end(contents);
  } catch (error) {
    let status=error.status, message=error.message;
    if (!status) {
      if (error.code==='ENOENT') {status=404;message='Arquivo não encontrado.';}
      else if ([1452,3819,1292,1406,1264].includes(error.errno)) {status=400;message='Confira as datas, o tamanho dos campos e os cadastros selecionados.';}
      else {status=500;message='Falha ao acessar o sistema. Confira o servidor e a conexão com o MySQL.';console.error(error.code || error.name);}
    }
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify({error:message}));
  }
});
try {
  await rows('SELECT idObjeto FROM objeto LIMIT 1');
  server.listen(port,'127.0.0.1',()=>console.log('Elo de Volta em http://127.0.0.1:'+port));
} catch(error) {
  console.error('Não foi possível abrir o banco. Confira o .env e execute os scripts 01 e 02.',error.code);
  process.exitCode=1;
  const {pool}=await import('./db.js');await pool.end();
}
