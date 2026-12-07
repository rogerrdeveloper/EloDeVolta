-- Elo de Volta | 01 · Definição física | MySQL 8.0.16+
-- Executar em uma nova base. O script não apaga tabelas existentes.
CREATE DATABASE elo_de_volta CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

USE elo_de_volta;

CREATE TABLE `usuario` (
  `idUsuario` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nome` VARCHAR(150) NOT NULL,
  `email` VARCHAR(255) NULL,
  `matricula` VARCHAR(30) NULL,
  `login` VARCHAR(150) NOT NULL,
  `senhaHash` VARCHAR(255) NOT NULL,
  `perfil` VARCHAR(30) NOT NULL,
  PRIMARY KEY (`idUsuario`),
  CONSTRAINT uq_usuario_email UNIQUE (`email`),
  CONSTRAINT uq_usuario_matricula UNIQUE (`matricula`),
  CONSTRAINT uq_usuario_login UNIQUE (`login`)
) ENGINE=InnoDB;

CREATE TABLE `aluno` (
  `idUsuario` INT UNSIGNED NOT NULL,
  `turma` VARCHAR(150) NULL,
  `telefone` VARCHAR(30) NULL,
  `turno` VARCHAR(30) NULL,
  PRIMARY KEY (`idUsuario`),
  CONSTRAINT fk_aluno_usuario FOREIGN KEY (`idUsuario`)
    REFERENCES `usuario` (`idUsuario`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `atendente` (
  `idUsuario` INT UNSIGNED NOT NULL,
  `setor` VARCHAR(150) NULL,
  PRIMARY KEY (`idUsuario`),
  CONSTRAINT fk_atendente_usuario FOREIGN KEY (`idUsuario`)
    REFERENCES `usuario` (`idUsuario`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `restituidor` (
  `idRestituidor` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nome` VARCHAR(150) NOT NULL,
  `tipo` VARCHAR(150) NOT NULL,
  `matriculaOuDocumento` VARCHAR(150) NULL,
  `contato` VARCHAR(150) NULL,
  PRIMARY KEY (`idRestituidor`)
) ENGINE=InnoDB;

CREATE TABLE `categoria` (
  `idCategoria` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nome` VARCHAR(150) NOT NULL,
  `descricao` TEXT NULL,
  PRIMARY KEY (`idCategoria`)
) ENGINE=InnoDB;

CREATE TABLE `local` (
  `idLocal` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nome` VARCHAR(150) NOT NULL,
  `bloco` VARCHAR(150) NULL,
  `descricao` TEXT NULL,
  PRIMARY KEY (`idLocal`)
) ENGINE=InnoDB;

CREATE TABLE `locArmazenamento` (
  `idLocalArmazenamento` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `identificacao` VARCHAR(150) NOT NULL,
  `descricao` TEXT NULL,
  PRIMARY KEY (`idLocalArmazenamento`)
) ENGINE=InnoDB;

CREATE TABLE `objeto` (
  `idObjeto` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `descricao` TEXT NOT NULL,
  `marca` VARCHAR(150) NULL,
  `modelo` VARCHAR(150) NULL,
  `cor` VARCHAR(150) NULL,
  `caracteristicasEspecificas` TEXT NULL,
  `dataAchado` DATETIME NOT NULL,
  `dataRecebimento` DATETIME NOT NULL,
  `status` VARCHAR(30) NOT NULL,
  `idCategoria` INT UNSIGNED NOT NULL,
  `idLocalAchado` INT UNSIGNED NOT NULL,
  `idLocalArmazenamento` INT UNSIGNED NOT NULL,
  `idRestituidor` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`idObjeto`),
  CONSTRAINT fk_objeto_categoria FOREIGN KEY (`idCategoria`)
    REFERENCES `categoria` (`idCategoria`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_objeto_local FOREIGN KEY (`idLocalAchado`)
    REFERENCES `local` (`idLocal`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_objeto_armazenamento FOREIGN KEY (`idLocalArmazenamento`)
    REFERENCES `locArmazenamento` (`idLocalArmazenamento`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_objeto_restituidor FOREIGN KEY (`idRestituidor`)
    REFERENCES `restituidor` (`idRestituidor`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_objeto_datas CHECK (dataRecebimento >= dataAchado)
) ENGINE=InnoDB;

CREATE TABLE `movimentacao` (
  `idMovimentacao` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `dataHora` DATETIME NOT NULL,
  `tipo` VARCHAR(150) NOT NULL,
  `descricao` TEXT NOT NULL,
  `statusAnterior` VARCHAR(30) NULL,
  `statusNovo` VARCHAR(30) NOT NULL,
  `idObjeto` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`idMovimentacao`),
  CONSTRAINT fk_movimentacao_objeto FOREIGN KEY (`idObjeto`)
    REFERENCES `objeto` (`idObjeto`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `relatorio` (
  `idRelatorio` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `dataGeracao` DATETIME NOT NULL,
  `periodoInicio` DATETIME NULL,
  `periodoFim` DATETIME NULL,
  `idAtendente` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`idRelatorio`),
  CONSTRAINT fk_relatorio_atendente FOREIGN KEY (`idAtendente`)
    REFERENCES `atendente` (`idUsuario`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_relatorio_periodo CHECK (periodoInicio IS NULL OR periodoFim IS NULL OR periodoFim >= periodoInicio)
) ENGINE=InnoDB;

CREATE TABLE `relatorio_movimentacao` (
  `idRelatorio` INT UNSIGNED NOT NULL,
  `idMovimentacao` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`idRelatorio`, `idMovimentacao`),
  CONSTRAINT fk_rm_relatorio FOREIGN KEY (`idRelatorio`)
    REFERENCES `relatorio` (`idRelatorio`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_rm_movimentacao FOREIGN KEY (`idMovimentacao`)
    REFERENCES `movimentacao` (`idMovimentacao`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `relatorio_filtro` (
  `idFiltro` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `idRelatorio` INT UNSIGNED NOT NULL,
  `campo` VARCHAR(100) NOT NULL,
  `valor` VARCHAR(255) NOT NULL,
  PRIMARY KEY (`idFiltro`),
  CONSTRAINT fk_relatorio_filtro_relatorio FOREIGN KEY (`idRelatorio`)
    REFERENCES `relatorio` (`idRelatorio`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `consulta` (
  `idConsulta` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `idAluno` INT UNSIGNED NOT NULL,
  `idObjeto` INT UNSIGNED NOT NULL,
  `dataHoraConsulta` DATETIME NOT NULL,
  `statusConsulta` VARCHAR(30) NOT NULL,
  PRIMARY KEY (`idConsulta`),
  CONSTRAINT fk_consulta_aluno FOREIGN KEY (`idAluno`)
    REFERENCES `aluno` (`idUsuario`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_consulta_objeto FOREIGN KEY (`idObjeto`)
    REFERENCES `objeto` (`idObjeto`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `consulta_filtro` (
  `idFiltro` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `idConsulta` INT UNSIGNED NOT NULL,
  `campo` VARCHAR(100) NOT NULL,
  `valor` VARCHAR(255) NOT NULL,
  PRIMARY KEY (`idFiltro`),
  CONSTRAINT fk_consulta_filtro_consulta FOREIGN KEY (`idConsulta`)
    REFERENCES `consulta` (`idConsulta`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `devolucao` (
  `idDevolucao` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `dataDevolucao` DATETIME NOT NULL,
  `observacoes` TEXT NULL,
  `idAtendente` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`idDevolucao`),
  CONSTRAINT fk_devolucao_atendente FOREIGN KEY (`idAtendente`)
    REFERENCES `atendente` (`idUsuario`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE `confirmacao` (
  `idConfirmacao` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `dataConfirmacao` DATETIME NOT NULL,
  `informacoesApresentadas` TEXT NOT NULL,
  `evidencias` TEXT NULL,
  `resultado` VARCHAR(30) NOT NULL,
  `observacoes` TEXT NULL,
  `idObjeto` INT UNSIGNED NOT NULL,
  `idAluno` INT UNSIGNED NOT NULL,
  `idDevolucao` INT UNSIGNED NULL,
  PRIMARY KEY (`idConfirmacao`),
  CONSTRAINT fk_confirmacao_objeto FOREIGN KEY (`idObjeto`)
    REFERENCES `objeto` (`idObjeto`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_confirmacao_aluno FOREIGN KEY (`idAluno`)
    REFERENCES `aluno` (`idUsuario`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_confirmacao_devolucao FOREIGN KEY (`idDevolucao`)
    REFERENCES `devolucao` (`idDevolucao`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;
