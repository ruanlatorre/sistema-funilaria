<?php
// config/database.php

/**
 * Classe Database (Singleton)
 * Garante uma única via de conexão com o banco e implementa STRICT handling via mysqli.
 */
class Database
{
    private static $instance = null;
    private $conn;

    // Configuração de ambiente local/dev (Ajustar em PRD)
    private $host = 'localhost';
    private $user = 'root';
    private $pass = ''; // Por favor, garantir senha em ambiente real
    private $dbname = 'funilaria_r';

    private $port = 3308;

    private function __construct()
    {
        // Habilitar exceptions limpas ao invés de warnings legados do PHP
        mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

        try {
            $this->conn = new mysqli($this->host, $this->user, $this->pass, $this->dbname, $this->port);
            $this->conn->set_charset("utf8mb4"); // Prevenção contra data corruption
        } catch (mysqli_sql_exception $e) {
            // Log do erro técnico não é retornado para a rede (Security Check)
            error_log("Connection Error: " . $e->getMessage());
            die(json_encode([
                "status" => "error",
                "message" => "Erro crítico de infraestrutura. Não foi possível conectar ao banco de dados."
            ]));
        }
    }

    public static function getInstance()
    {
        if (!self::$instance) {
            self::$instance = new Database();
        }
        return self::$instance;
    }

    public function getConnection()
    {
        return $this->conn;
    }

    // Prevenir mutações/clonagens acidentais ou propositais
    private function __clone()
    {
    }
    public function __wakeup()
    {
    }
}
