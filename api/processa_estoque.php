<?php
// api/processa_estoque.php
require_once '../config/database.php';
require_once '../config/auth_helper.php';
header('Content-Type: application/json');

$method = $_SERVER['REQUEST_METHOD'];
$data = json_decode(file_get_contents('php://input'), true);

try {
    $db = Database::getInstance()->getConnection();

    switch ($method) {
        case 'GET':
            $result = $db->query("SELECT * FROM produtos_estoque ORDER BY nome ASC");
            $itens = [];
            while ($row = $result->fetch_assoc()) {
                $itens[] = $row;
            }
            echo json_encode(['status' => 'success', 'data' => $itens]);
            break;

        case 'POST':
            $action = $data['action'] ?? '';
            
            if ($action === 'update' || (isset($data['id']) && !empty($data['id']))) {
                // Update
                if (!isset($data['id'], $data['nome'], $data['quantidade'], $data['valor_unitario'])) {
                    throw new Exception('Dados incompletos para atualização.');
                }
                $stmt = $db->prepare("UPDATE produtos_estoque SET nome = ?, quantidade = ?, valor_unitario = ? WHERE id = ?");
                $stmt->bind_param("sddi", $data['nome'], $data['quantidade'], $data['valor_unitario'], $data['id']);
                if ($stmt->execute()) {
                    echo json_encode(['status' => 'success']);
                } else {
                    throw new Exception('Erro ao atualizar item no estoque.');
                }
            } else {
                // Create
                if (!isset($data['nome'], $data['quantidade'])) {
                    throw new Exception('Nome e Quantidade são obrigatórios.');
                }
                $valor_unitario = $data['valor_unitario'] ?? 0;
                $stmt = $db->prepare("INSERT INTO produtos_estoque (nome, quantidade, valor_unitario) VALUES (?, ?, ?)");
                $stmt->bind_param("sdd", $data['nome'], $data['quantidade'], $valor_unitario);
                if ($stmt->execute()) {
                    echo json_encode(['status' => 'success', 'id' => $db->insert_id]);
                } else {
                    throw new Exception('Erro ao criar item no estoque.');
                }
            }
            break;

        case 'DELETE':
            if (!isset($data['id'])) {
                throw new Exception('ID não fornecido.');
            }
            $stmt = $db->prepare("DELETE FROM produtos_estoque WHERE id = ?");
            $stmt->bind_param("i", $data['id']);
            if ($stmt->execute()) {
                echo json_encode(['status' => 'success']);
            } else {
                throw new Exception('Erro ao deletar item do estoque.');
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
