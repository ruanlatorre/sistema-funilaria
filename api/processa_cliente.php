<?php
// api/processa_cliente.php
require_once '../config/database.php';
require_once '../config/auth_helper.php';

header('Content-Type: application/json');

$method = $_SERVER['REQUEST_METHOD'];
$data = json_decode(file_get_contents('php://input'), true);

try {
    $db = Database::getInstance()->getConnection();

    switch ($method) {
        case 'GET':
            $result = $db->query("SELECT * FROM clientes ORDER BY nome ASC");
            $clientes = [];
            while ($row = $result->fetch_assoc()) {
                $clientes[] = $row;
            }
            echo json_encode(['status' => 'success', 'data' => $clientes]);
            break;

        case 'POST':
            $action = $data['action'] ?? '';
            
            if ($action === 'update' || (isset($data['id']) && !empty($data['id']))) {
                // Update
                if (empty($data['id']) || empty($data['nome'])) {
                    throw new Exception('Nome e ID são obrigatórios para atualização.');
                }
                $stmt = $db->prepare("UPDATE clientes SET nome = ?, documento = ?, telefone = ? WHERE id = ?");
                $stmt->bind_param("sssi", $data['nome'], $data['documento'], $data['telefone'], $data['id']);
                if ($stmt->execute()) {
                    echo json_encode(['status' => 'success']);
                } else {
                    throw new Exception('Erro ao atualizar cliente: ' . $stmt->error);
                }
            } else {
                // Create
                if (empty($data['nome']) || empty($data['documento'])) {
                    throw new Exception('Nome e Documento são obrigatórios.');
                }
                
                // Verificar se documento já existe
                $check = $db->prepare("SELECT id FROM clientes WHERE documento = ?");
                $check->bind_param("s", $data['documento']);
                $check->execute();
                if ($check->get_result()->num_rows > 0) {
                    throw new Exception('Este documento já está cadastrado.');
                }

                $stmt = $db->prepare("INSERT INTO clientes (nome, documento, telefone) VALUES (?, ?, ?)");
                $stmt->bind_param("sss", $data['nome'], $data['documento'], $data['telefone']);
                if ($stmt->execute()) {
                    echo json_encode(['status' => 'success', 'id' => $db->insert_id]);
                } else {
                    throw new Exception('Erro ao criar cliente. Verifique se os dados estão corretos.');
                }
            }
            break;

        case 'DELETE':
            if (!isset($data['id'])) {
                throw new Exception('ID não fornecido.');
            }
            $stmt = $db->prepare("DELETE FROM clientes WHERE id = ?");
            $stmt->bind_param("i", $data['id']);
            if ($stmt->execute()) {
                if ($stmt->affected_rows > 0) {
                    echo json_encode(['status' => 'success']);
                } else {
                    throw new Exception('Registro não encontrado.');
                }
            } else {
                throw new Exception('Erro ao tentar excluir cliente. Verifique se há vínculos pendentes.');
            }
            break;

        default:
            http_response_code(405);
            echo json_encode(['status' => 'error', 'message' => 'Método não permitido']);
            break;
    }
} catch (Exception $e) {
    http_response_code($method === 'GET' ? 200 : 400); 
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}
