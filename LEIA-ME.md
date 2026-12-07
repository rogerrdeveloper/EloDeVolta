# Elo de Volta

Central de achados e perdidos do campus. O acervo é aberto para pesquisa. Alunos registram consultas e reivindicam objetos. Atendentes recebem objetos, conferem a propriedade, registram entregas e emitem relatórios.

## 1. Preparar o Windows

Instale o MySQL Community Server 8.0.16 ou posterior da série 8.0, o MySQL Workbench 8.0 e o Node.js 22 ou superior. O projeto foi testado com MySQL Server e Workbench 8.0.46 e Node.js 24.22.3. Inicie o serviço MySQL no Windows.

Extraia o ZIP inteiro. Abra a pasta EloDeVolta que contém package.json, .env.example, public, server e database. As dependências JavaScript e a fonte DM Sans acompanham o projeto.

## 2. Criar o banco no MySQL Workbench

1. Na tela inicial do Workbench, abra a conexão local com o servidor MySQL. Para criar uma conexão, use o botão + ao lado de MySQL Connections. Informe 127.0.0.1, porta 3306 e um usuário com permissão para criar bancos e tabelas. Teste em Test Connection.
2. Abra File > Open SQL Script e escolha database/01_estrutura.sql. Sem selecionar um trecho do código, pressione Ctrl+Shift+Enter para executar o arquivo completo. Confira o painel Action Output. Atualize Schemas para visualizar elo_de_volta.
3. Abra e execute database/02_dados.sql do mesmo modo. Use o DML uma única vez sobre as tabelas vazias. Os IDs da demonstração são explícitos para que as referências entre as tabelas sejam reprodutíveis.
4. Abra database/03_consultas.sql. Execute o arquivo completo para obter os conjuntos de resultados ou posicione o cursor em uma consulta e pressione Ctrl+Enter para executá-la isoladamente.
5. Confira a carga inicial com o SQL abaixo. O resultado deve mostrar 36 objetos em guarda, 6 em análise e 30 devolvidos.

```sql
SELECT status, COUNT(*) AS quantidade
FROM elo_de_volta.objeto
GROUP BY status;
```

A estrutura foi pensada para a primeira instalação. Se elo_de_volta já existir, verifique o que foi executado em Action Output. Preserve os dados existentes. Uma instalação já concluída pode seguir diretamente para a conexão da aplicação.

## 3. Configurar o acesso do servidor web

Em uma nova aba SQL do Workbench, execute o trecho abaixo usando sua conexão administrativa. Substitua TROQUE_POR_UMA_SENHA_LOCAL por uma senha à sua escolha. O usuário elo_app executa as operações da aplicação. Os logins aluno01 e atendente01 pertencem à tabela usuario.

```sql
CREATE USER 'elo_app'@'127.0.0.1'
  IDENTIFIED BY 'TROQUE_POR_UMA_SENHA_LOCAL';
GRANT SELECT, INSERT, UPDATE ON elo_de_volta.*
  TO 'elo_app'@'127.0.0.1';
```

Se esse usuário MySQL já existir e tiver as permissões indicadas, use a senha que você já definiu. No PowerShell, aberto na pasta que contém package.json, crie o arquivo de configuração.

```powershell
Copy-Item .env.example .env
notepad .env
```

Preencha DB_PASSWORD com a mesma senha do CREATE USER, salve e feche. Caso tenha escolhido outra porta no instalador MySQL, ajuste DB_PORT. Exemplo de configuração local:

```ini
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=elo_de_volta
DB_USER=elo_app
DB_PASSWORD="TROQUE_POR_UMA_SENHA_LOCAL"
PORT=3000
```

## 4. Verificar e iniciar

```powershell
npm.cmd run verificar
npm.cmd start
```

O verificador consulta o catálogo do MySQL, compara nomes, tipos, nulabilidade, chaves e integridade estrutural com o dicionário, conta as linhas e executa as 30 consultas. A carga acadêmica precisa estar importada. O resultado esperado termina com “OK”. A verificação é somente de leitura.

Abra http://127.0.0.1:3000 e mantenha o terminal aberto durante o uso. Para encerrar, pressione Ctrl+C. Se você extraiu somente o código e deixou de fora a pasta node_modules, restaure as dependências com npm.cmd ci. A interface é servida pelo Node junto com a API. Abrir index.html diretamente pelo Explorador de Arquivos não inicia o servidor.

## 5. Demonstrar o fluxo

1. A página inicial mostra o catálogo real do banco. Pesquise “garrafa”, filtre por situação ou abra um item pelo botão Ver.
2. Com atendente01, use Registrar objeto. Informe a descrição, categoria, as duas localizações, as datas e a pessoa que entregou. Para um restituidor novo, escolha “Cadastrar nova pessoa”. Anote o código EV exibido.
3. Saia da conta pelo nome no topo. Entre com aluno01. Busque o código e abra o objeto. Registrar consulta grava a consulta e os filtros aplicados. É meu objeto abre a comprovação de propriedade.
4. Volte a atendente01, abra o objeto em análise e escolha Conferir solicitação. Após a entrega no balcão, selecione Aprovar e efetivar a devolução. Ao recusar uma solicitação única, o item retorna à guarda.
5. Abra Histórico para ver a sequência. Em Relatórios, escolha Gerar relatório e um período que inclua as datas do teste. Abra o relatório gerado para consultar as movimentações vinculadas.

| Perfil | Login de demonstração | Senha de demonstração |
| --- | --- | --- |
| Aluno | aluno01 | EloCampus26! |
| Atendente | atendente01 | EloCampus26! |

O processo escuta na interface local 127.0.0.1. As sessões expiram após oito horas ou ao reiniciar o Node. Os dados do catálogo e das operações permanecem no MySQL. Os registros e as contas fornecidos são fictícios para a apresentação acadêmica.

## 6. Entrega e engenharia reversa

Os três arquivos em database são cópias dos scripts da entrega acadêmica. A imagem 04_modelo_fisico.png foi exportada pelo Workbench após a leitura do banco criado. Elo_de_Volta.mwb abre o modelo editável pelo menu File > Open Model. Para instalar todas as restrições, inclusive os dois CHECK, use 01_estrutura.sql.

Para reproduzir a imagem, abra Database > Reverse Engineer no Workbench, escolha a conexão local, marque somente elo_de_volta, selecione as 16 tabelas e mantenha a opção de colocá-las em um diagrama. Avance até Finish. Com o diagrama EER aberto, organize as tabelas e use File > Export > Export as PNG. O posicionamento no novo diagrama pode variar.

## Estrutura da aplicação

| Caminho | Conteúdo |
| --- | --- |
| public/index.html | Estrutura semântica da interface |
| public/css/app.css | Identidade visual e estilos responsivos |
| public/js/ | Navegação, formulários, filtros e comunicação com a API |
| public/assets/ | Marca, fotografia de capa e fonte DM Sans com licença |
| server/index.js | Servidor HTTP, autenticação e controle de acesso |
| server/catalogo.js | Consultas e operações transacionais do sistema |
| server/db.js | Pool de conexões MySQL e controle de transações |
| server/verificar.js e modelo.json | Verificação de estrutura, carga e consultas |
| database/ | DDL, DML e 30 consultas para o Workbench |

A API usa consultas parametrizadas. O fluxo da aplicação utiliza os estados Em guarda, Em análise e Devolvido. Os campos de status, perfil e resultado permanecem VARCHAR de domínio aberto, conforme o dicionário. O registro de uma devolução vincula devolucao a confirmacao, que identifica aluno e objeto. O atendente é identificado por devolucao.idAtendente.

## Diagnóstico rápido

| Sintoma | O que conferir |
| --- | --- |
| ECONNREFUSED ao iniciar | Confirme que o serviço MySQL está iniciado e que DB_HOST e DB_PORT correspondem à conexão do Workbench. |
| ER_ACCESS_DENIED_ERROR | Confira DB_USER, DB_PASSWORD e a conta MySQL autorizada para 127.0.0.1. |
| Banco ou tabela inexistente | Confira DB_NAME e a execução completa do DDL. |
| Contagem abaixo de 30 | Confira o resultado do DML e a base selecionada antes de repetir a carga. |
| Porta 3000 ocupada | Altere PORT no arquivo .env, reinicie e abra a nova porta. |
| PowerShell bloqueia npm.ps1 | Use npm.cmd, como nos comandos deste guia. |

Documentação do MySQL Workbench sobre engenharia reversa: https://dev.mysql.com/doc/workbench/en/wb-reverse-engineer-live.html
