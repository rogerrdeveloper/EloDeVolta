import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pool,rows} from './db.js';

const read=p=>readFile(new URL(p,import.meta.url),'utf8');
try {
  const spec=JSON.parse(await read('./modelo.json'));
  const tables=await rows(`SELECT TABLE_NAME nome,ENGINE motor,TABLE_COLLATION collationName
    FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()`);
  assert.equal(tables.length,16,'Número de tabelas');
  const columns=await rows(`SELECT TABLE_NAME tabela,COLUMN_NAME nome,COLUMN_TYPE tipo,IS_NULLABLE nulo,EXTRA extra,COLUMN_DEFAULT padrao
    FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,ORDINAL_POSITION`);
  assert.equal(columns.length,81);
  const pks=await rows(`SELECT TABLE_NAME tabela,COLUMN_NAME nome FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA=DATABASE() AND CONSTRAINT_NAME='PRIMARY' ORDER BY TABLE_NAME,ORDINAL_POSITION`);
  for(const [table,expected] of Object.entries(spec.colunas)) {
    const isTable=t=>t.toLowerCase()===table.toLowerCase();
    const meta=tables.find(t=>isTable(t.nome));
    assert.equal(meta?.motor,'InnoDB',table);assert.equal(meta.collationName,'utf8mb4_0900_ai_ci',table);
    const cols=columns.filter(c=>isTable(c.tabela));
    assert.deepEqual(cols.map(c=>[c.nome,c.tipo,c.nulo,c.extra].join('|')),expected,table);
    assert(cols.every(c=>c.padrao===null),table+' com DEFAULT explícito não nulo');
    assert.deepEqual(pks.filter(k=>isTable(k.tabela)).map(k=>k.nome),spec.primarias[table],table+' PK');
    const [r]=await rows('SELECT COUNT(*) n FROM `'+table+'`');
    assert(r.n>=30,table+' deve conter a carga de exemplo');console.log(table.padEnd(23),r.n,'registros');
  }
  const fks=await rows(`SELECT k.CONSTRAINT_NAME nome,k.TABLE_NAME tabela,k.COLUMN_NAME coluna,
    k.REFERENCED_TABLE_NAME pai,k.REFERENCED_COLUMN_NAME alvo,r.UPDATE_RULE atualiza,r.DELETE_RULE exclui
    FROM information_schema.KEY_COLUMN_USAGE k JOIN information_schema.REFERENTIAL_CONSTRAINTS r
    ON (r.CONSTRAINT_SCHEMA,r.TABLE_NAME,r.CONSTRAINT_NAME)=(k.TABLE_SCHEMA,k.TABLE_NAME,k.CONSTRAINT_NAME)
    WHERE k.TABLE_SCHEMA=DATABASE() AND k.REFERENCED_TABLE_NAME IS NOT NULL`);
  assert(fks.every(f=>f.atualiza==='CASCADE'&&f.exclui==='RESTRICT'));
  assert.deepEqual(fks.map(f=>[f.nome,f.tabela.toLowerCase(),f.coluna,f.pai.toLowerCase(),f.alvo].join('|')).sort(),spec.fks.sort());
  const unique=await rows(`SELECT TABLE_NAME t,INDEX_NAME n,COLUMN_NAME c FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA=DATABASE() AND NON_UNIQUE=0 AND INDEX_NAME<>'PRIMARY'`);
  assert.deepEqual(unique.map(u=>[u.t,u.n,u.c].join('.')).sort(),['email','login','matricula'].map(x=>'usuario.uq_usuario_'+x+'.'+x));
  const checks=await rows(`SELECT CONSTRAINT_NAME n,ENFORCED e FROM information_schema.TABLE_CONSTRAINTS
    WHERE TABLE_SCHEMA=DATABASE() AND CONSTRAINT_TYPE='CHECK'`);
  assert.deepEqual(checks.map(c=>c.n).sort(),['chk_objeto_datas','chk_relatorio_periodo']);
  assert(checks.every(c=>c.e==='YES'));
  const sql=(await read('../database/03_consultas.sql')).replace(/^--.*$/gm,'');
  const queries=sql.split(';').map(q=>q.trim()).filter(q=>/^(SELECT|WITH)\b/i.test(q));
  assert.equal(queries.length,30);
  for(const q of queries)await rows(q);
  console.log('OK · 16 tabelas, 81 colunas, 16 PKs, 18 FKs, 3 UNIQUE, 2 CHECK e 30 consultas.');
} catch(e){console.error('Verificação falhou:',e.message);process.exitCode=1;} finally{await pool.end();}
