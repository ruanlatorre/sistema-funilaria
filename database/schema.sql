CREATE DATABASE IF NOT EXISTS funilaria_r DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE funilaria_r;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS fluxo_caixa;
DROP TABLE IF EXISTS os_produtos;
DROP TABLE IF EXISTS produtos_estoque;
DROP TABLE IF EXISTS anexos_os;
DROP TABLE IF EXISTS ordens_servico;
DROP TABLE IF EXISTS veiculos;
DROP TABLE IF EXISTS clientes;
SET FOREIGN_KEY_CHECKS = 1;

-- Tabela de Clientes
CREATE TABLE clientes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    telefone VARCHAR(20) NOT NULL,
    documento VARCHAR(20) UNIQUE,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabela de Veículos pertencentes ao Cliente
CREATE TABLE veiculos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cliente_id INT NOT NULL,
    placa VARCHAR(10) NOT NULL UNIQUE,
    marca VARCHAR(50) NOT NULL,
    modelo VARCHAR(50) NOT NULL,
    ano INT,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE
);

-- Ordem de Serviço (Heart of the system)
CREATE TABLE ordens_servico (
    id INT AUTO_INCREMENT PRIMARY KEY,
    veiculo_id INT NOT NULL,
    responsavel VARCHAR(100) NOT NULL DEFAULT 'Mecânico Padrão' COMMENT 'Mecanico que abriu / responsavel',
    descricao TEXT NOT NULL,
    valor_total DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    status_servico ENUM('PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDO') DEFAULT 'PENDENTE',
    status_pagamento ENUM('PENDENTE', 'PAGO', 'CANCELADO') DEFAULT 'PENDENTE',
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (veiculo_id) REFERENCES veiculos(id) ON DELETE CASCADE
);

-- Anexos da O.S (Suporte a Fotos e Documentos via Upload Multipart)
CREATE TABLE anexos_os (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ordem_servico_id INT NOT NULL,
    caminho_arquivo VARCHAR(255) NOT NULL,
    tipo VARCHAR(50) NOT NULL COMMENT 'MIME Type, ex: image/jpeg',
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ordem_servico_id) REFERENCES ordens_servico(id) ON DELETE CASCADE
);

-- Tabela de Estoque de Produtos
CREATE TABLE produtos_estoque (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    quantidade DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    valor_unitario DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Vínculo N:N para saber quais produtos foram usados na OS
CREATE TABLE os_produtos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ordem_servico_id INT NOT NULL,
    produto_id INT NOT NULL,
    quantidade DECIMAL(10,2) NOT NULL,
    valor_unitario DECIMAL(10,2) NOT NULL COMMENT 'Snapshot do valor no momento da adição',
    FOREIGN KEY (ordem_servico_id) REFERENCES ordens_servico(id) ON DELETE CASCADE,
    FOREIGN KEY (produto_id) REFERENCES produtos_estoque(id) ON DELETE RESTRICT
);

-- Fluxo de Caixa Central
CREATE TABLE fluxo_caixa (
    id INT AUTO_INCREMENT PRIMARY KEY,
    origem_id INT NULL COMMENT 'ID da OS se for ENTRADA de servico. NULL se despesa extra',
    tipo ENUM('ENTRADA', 'SAIDA') NOT NULL,
    descricao VARCHAR(255) NOT NULL,
    valor DECIMAL(10,2) NOT NULL,
    data_lancamento DATE NOT NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (origem_id) REFERENCES ordens_servico(id) ON DELETE SET NULL
);
-- Itens específicos de serviço dentro da O.S (Task system)
CREATE TABLE tarefas_os (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ordem_servico_id INT NOT NULL,
    descricao VARCHAR(255) NOT NULL,
    concluida BOOLEAN DEFAULT FALSE,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ordem_servico_id) REFERENCES ordens_servico(id) ON DELETE CASCADE
);
