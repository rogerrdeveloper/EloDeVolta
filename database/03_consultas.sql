-- Elo de Volta | 03 · 30 consultas independentes de leitura
USE elo_de_volta;

-- 01. Quais objetos chegaram por último? Junções e ordenação.
SELECT o.idObjeto, o.descricao, c.nome AS categoria, l.nome AS localAchado, o.dataRecebimento
FROM objeto o JOIN categoria c ON c.idCategoria = o.idCategoria
JOIN `local` l ON l.idLocal = o.idLocalAchado
ORDER BY o.dataRecebimento DESC, o.idObjeto DESC LIMIT 10;

-- 02. Onde buscar os objetos que estão em guarda? Junção por chave de armazenamento.
SELECT o.idObjeto, o.descricao, a.identificacao FROM objeto o
JOIN locArmazenamento a ON a.idLocalArmazenamento = o.idLocalArmazenamento
WHERE o.status = 'Em guarda' ORDER BY a.identificacao, o.idObjeto;

-- 03. Há mochilas ou garrafas azuis ainda no setor? AND, OR e desigualdade.
SELECT o.idObjeto, o.descricao, o.cor, o.status FROM objeto o
JOIN categoria c ON c.idCategoria = o.idCategoria
WHERE (c.nome = 'Mochilas' OR c.nome = 'Garrafas') AND o.cor = 'Azul' AND o.status <> 'Devolvido';

-- 04. Quais descrições mencionam um cabo ou um carregador? LIKE.
SELECT idObjeto, descricao FROM objeto
WHERE descricao LIKE '%cabo%' OR descricao LIKE '%carregador%' ORDER BY descricao;

-- 05. Quais itens foram recebidos na primeira quinzena de outubro? Intervalo semiaberto.
SELECT idObjeto, descricao, dataRecebimento FROM objeto
WHERE dataRecebimento >= '2026-10-01' AND dataRecebimento < '2026-10-16'
ORDER BY dataRecebimento;

-- 06. Quantos objetos há em cada situação? Agregação.
SELECT status, COUNT(*) AS quantidade FROM objeto GROUP BY status ORDER BY quantidade DESC;

-- 07. Qual o volume por categoria, inclusive categorias vazias? LEFT JOIN.
SELECT c.idCategoria, c.nome, COUNT(o.idObjeto) AS total FROM categoria c
LEFT JOIN objeto o ON o.idCategoria = c.idCategoria GROUP BY c.idCategoria, c.nome ORDER BY total DESC, c.nome;

-- 08. Em quais locais foram encontrados pelo menos três objetos? HAVING.
SELECT l.idLocal, l.nome, COUNT(*) AS achados FROM `local` l
JOIN objeto o ON o.idLocalAchado = l.idLocal GROUP BY l.idLocal, l.nome HAVING COUNT(*) >= 3 ORDER BY achados DESC;

-- 09. Quanto tempo, em minutos, decorreu até o recebimento? MIN, AVG e MAX.
SELECT MIN(TIMESTAMPDIFF(MINUTE,dataAchado,dataRecebimento)) AS minimo,
       ROUND(AVG(TIMESTAMPDIFF(MINUTE,dataAchado,dataRecebimento)),1) AS media,
       MAX(TIMESTAMPDIFF(MINUTE,dataAchado,dataRecebimento)) AS maximo FROM objeto;

-- 10. Qual orientação de balcão corresponde à situação do objeto? CASE.
SELECT idObjeto, descricao, CASE status WHEN 'Em guarda' THEN 'Disponível para identificação'
WHEN 'Em análise' THEN 'Aguardar conferência' WHEN 'Devolvido' THEN 'Entrega concluída'
ELSE 'Consultar histórico' END AS orientacao FROM objeto ORDER BY idObjeto;

-- 11. Quem entregou cada objeto e como contatá-lo? COALESCE para valores opcionais.
SELECT o.idObjeto, r.nome, r.tipo, COALESCE(r.contato, 'Sem contato informado') AS contato
FROM objeto o JOIN restituidor r ON r.idRestituidor = o.idRestituidor ORDER BY r.nome, o.idObjeto;

-- 12. Quais alunos realizaram consultas? EXISTS correlacionado.
SELECT u.idUsuario, u.nome, a.turma FROM aluno a JOIN usuario u ON u.idUsuario = a.idUsuario
WHERE EXISTS (SELECT 1 FROM consulta c WHERE c.idAluno = a.idUsuario) ORDER BY u.nome;

-- 13. Quais objetos nunca foram consultados? NOT EXISTS.
SELECT o.idObjeto, o.descricao FROM objeto o
WHERE NOT EXISTS (SELECT 1 FROM consulta c WHERE c.idObjeto = o.idObjeto) ORDER BY o.idObjeto;

-- 14. Quais categorias superam o volume médio de objetos por categoria? CTE e subconsulta.
WITH totais AS (SELECT c.idCategoria, c.nome, COUNT(o.idObjeto) AS qtd FROM categoria c
LEFT JOIN objeto o ON o.idCategoria = c.idCategoria GROUP BY c.idCategoria, c.nome)
SELECT nome, qtd FROM totais WHERE qtd > (SELECT AVG(qtd) FROM totais) ORDER BY qtd DESC, nome;

-- 15. Quais alunos consultaram determinado objeto e com qual frequência? COUNT e agrupamento.
SELECT u.idUsuario, u.nome, c.idObjeto, COUNT(*) AS visitas FROM consulta c
JOIN usuario u ON u.idUsuario = c.idAluno WHERE c.idObjeto BETWEEN 1 AND 10
GROUP BY u.idUsuario, u.nome, c.idObjeto ORDER BY visitas DESC, c.idObjeto;

-- 16. Quais filtros aparecem com mais frequência nas consultas?
SELECT campo, valor, COUNT(*) AS usos FROM consulta_filtro GROUP BY campo, valor ORDER BY usos DESC, valor;

-- 17. Quais confirmações aguardam uma devolução? IS NULL.
SELECT f.idConfirmacao, o.descricao, u.nome AS aluno, f.resultado FROM confirmacao f
JOIN objeto o ON o.idObjeto = f.idObjeto JOIN usuario u ON u.idUsuario = f.idAluno
WHERE f.idDevolucao IS NULL ORDER BY f.dataConfirmacao;

-- 18. Quem recebeu e quem registrou cada entrega? Duas junções com usuario.
SELECT d.idDevolucao, d.dataDevolucao, o.descricao, aluno_u.nome AS aluno, atend_u.nome AS atendente
FROM devolucao d JOIN confirmacao f ON f.idDevolucao = d.idDevolucao
JOIN objeto o ON o.idObjeto = f.idObjeto JOIN usuario aluno_u ON aluno_u.idUsuario = f.idAluno
JOIN usuario atend_u ON atend_u.idUsuario = d.idAtendente ORDER BY d.dataDevolucao DESC;

-- 19. Qual carga de devoluções cabe a cada atendente, incluindo quem ainda não devolveu itens?
SELECT u.idUsuario, u.nome, COUNT(d.idDevolucao) AS entregas FROM atendente a
JOIN usuario u ON u.idUsuario = a.idUsuario LEFT JOIN devolucao d ON d.idAtendente = a.idUsuario
GROUP BY u.idUsuario, u.nome ORDER BY entregas DESC, u.nome;

-- 20. Qual foi o último evento de cada objeto? Função de janela com desempate.
WITH eventos AS (SELECT m.*, ROW_NUMBER() OVER (PARTITION BY idObjeto ORDER BY dataHora DESC, idMovimentacao DESC) AS pos FROM movimentacao m)
SELECT idObjeto, tipo, dataHora, statusNovo FROM eventos WHERE pos = 1 ORDER BY idObjeto;

-- 21. Como mudou o status do objeto 1? Linha do tempo e valores opcionais.
SELECT dataHora, tipo, COALESCE(statusAnterior,'Entrada inicial') AS de, statusNovo AS para
FROM movimentacao WHERE idObjeto = 1 ORDER BY dataHora, idMovimentacao;

-- 22. Quais movimentações fazem parte do relatório 1? Associação N:N.
SELECT r.idRelatorio, m.idMovimentacao, m.idObjeto, m.tipo, m.dataHora FROM relatorio r
JOIN relatorio_movimentacao rm ON rm.idRelatorio = r.idRelatorio
JOIN movimentacao m ON m.idMovimentacao = rm.idMovimentacao WHERE r.idRelatorio = 1 ORDER BY m.dataHora;

-- 23. Quais critérios foram salvos para cada relatório? Concatenação ordenada.
SELECT r.idRelatorio, GROUP_CONCAT(CONCAT(f.campo, ' = ', f.valor) ORDER BY f.idFiltro SEPARATOR ' / ') AS criterios
FROM relatorio r LEFT JOIN relatorio_filtro f ON f.idRelatorio = r.idRelatorio GROUP BY r.idRelatorio ORDER BY r.idRelatorio;

-- 24. Quantos objetos distintos foram movimentados por dia?
SELECT DATE(dataHora) AS dia, COUNT(*) AS eventos, COUNT(DISTINCT idObjeto) AS objetos
FROM movimentacao GROUP BY DATE(dataHora) ORDER BY dia;

-- 25. Qual percentual dos objetos de cada categoria já foi devolvido? Agregação condicional.
SELECT c.nome, COUNT(o.idObjeto) AS recebidos,
ROUND(100 * SUM(CASE WHEN o.status = 'Devolvido' THEN 1 ELSE 0 END) / NULLIF(COUNT(o.idObjeto),0),1) AS percentualDevolvido
FROM categoria c LEFT JOIN objeto o ON o.idCategoria = c.idCategoria GROUP BY c.idCategoria, c.nome ORDER BY c.nome;

-- 26. Quais usuários de perfis operacionais estão sem e-mail? IN e IS NULL.
SELECT idUsuario, nome, perfil FROM usuario WHERE perfil IN ('aluno','atendente') AND email IS NULL ORDER BY nome;

-- 27. Quais turnos realizaram consultas sobre itens ainda no setor? DISTINCT.
SELECT DISTINCT a.turno FROM aluno a JOIN consulta c ON c.idAluno = a.idUsuario
JOIN objeto o ON o.idObjeto = c.idObjeto WHERE o.status IN ('Em guarda','Em análise') AND a.turno IS NOT NULL ORDER BY a.turno;

-- 28. Quais relatórios incluem alguma devolução? Subconsulta com IN.
SELECT r.idRelatorio, r.dataGeracao FROM relatorio r WHERE r.idRelatorio IN
(SELECT rm.idRelatorio FROM relatorio_movimentacao rm JOIN movimentacao m ON m.idMovimentacao = rm.idMovimentacao
 WHERE m.tipo = 'Devolução') ORDER BY r.dataGeracao;

-- 29. Quais objetos e filtros aparecem nas consultas de cada aluno?
SELECT c.idConsulta, u.nome, o.descricao, c.statusConsulta, f.campo, f.valor
FROM consulta c JOIN usuario u ON u.idUsuario = c.idAluno JOIN objeto o ON o.idObjeto = c.idObjeto
LEFT JOIN consulta_filtro f ON f.idConsulta = c.idConsulta ORDER BY c.idConsulta, f.idFiltro;

-- 30. Como comparar o número de eventos de recebimento e de devolução por mês?
SELECT DATE_FORMAT(dataHora,'%Y-%m') AS mes,
SUM(CASE WHEN tipo = 'Recebimento' THEN 1 ELSE 0 END) AS entradas,
SUM(CASE WHEN tipo = 'Devolução' THEN 1 ELSE 0 END) AS devolucoes
FROM movimentacao GROUP BY DATE_FORMAT(dataHora,'%Y-%m') ORDER BY mes;
