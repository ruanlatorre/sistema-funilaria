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
                if (!isset($data['id'], $data['nome'], $data['documento'])) {
                    throw new Exception('Dados incompletos para atualização.');
                }
                $stmt = $db->prepare("UPDATE clientes SET nome = ?, documento = ?, telefone = ? WHERE id = ?");
                $stmt->bind_param("sssi", $data['nome'], $data['documento'], $data['telefone'], $data['id']);
                if ($stmt->execute()) {
                    echo json_encode(['status' => 'success']);
                } else {
                    throw new Exception('Erro ao atualizar cliente.');
                }
            } else {
                // Create
                if (!isset($data['nome'], $data['documento'])) {
                    throw new Exception('Nome e Documento são obrigatórios.');
                }
                $stmt = $db->prepare("INSERT INTO clientes (nome, documento, telefone) VALUES (?, ?, ?)");
                $stmt->bind_param("sss", $data['nome'], $data['documento'], $data['telefone']);
                if ($stmt->execute()) {
                    echo json_encode(['status' => 'success', 'id' => $db->insert_id]);
                } else {
                    throw new Exception('Erro ao criar cliente.');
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
                throw new Exception('Erro ao tentar excluir cliente. Verifique se ele ainda possui dados vinculados ou tente novamente.');
            }
            break;

        default:
            http_response_code(405);
            echo json_encode(['status' => 'error', 'message' => 'Método não permitido']);
            break;
    }
} catch (Exception $e) {
    http_response_code(isset($method) && $method === 'GET' ? 200 : 400); // Keep 200 for GET empty results if preferred, but error is error
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}
