<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/auth_helper.php';

header('Content-Type: application/json');

$method = $_SERVER['REQUEST_METHOD'];
$data = json_decode(file_get_contents('php://input'), true);

try {
    $db = Database::getInstance()->getConnection();
    switch ($method) {
        case 'GET':
            $os_id = $_GET['os_id'] ?? null;
            if (!$os_id) throw new Exception('O.S. ID não fornecido.');
            
            $stmt = $db->prepare("SELECT * FROM tarefas_os WHERE ordem_servico_id = ? ORDER BY criado_em ASC");
            $stmt->bind_param("i", $os_id);
            $stmt->execute();
            $result = $stmt->get_result();
            $tarefas = [];
            while ($row = $result->fetch_assoc()) {
                $tarefas[] = $row;
            }
            echo json_encode(['status' => 'success', 'data' => $tarefas]);
            break;

        case 'POST':
            $action = $data['action'] ?? '';
            
            if ($action === 'create') {
                if (!isset($data['os_id']) || !isset($data['descricao'])) {
                    throw new Exception('Dados incompletos.');
                }
                $stmt = $db->prepare("INSERT INTO tarefas_os (ordem_servico_id, descricao) VALUES (?, ?)");
                $stmt->bind_param("is", $data['os_id'], $data['descricao']);
                if ($stmt->execute()) {
                    echo json_encode(['status' => 'success', 'id' => $db->insert_id]);
                } else {
                    throw new Exception('Erro ao criar tarefa.');
                }
            } elseif ($action === 'update' || isset($data['id'])) {
                if (!isset($data['id'])) throw new Exception('ID não fornecido.');
                
                $fields = []; $params = []; $types = "";
                if (isset($data['descricao'])) { $fields[] = "descricao = ?"; $params[] = $data['descricao']; $types .= "s"; }
                if (isset($data['concluida'])) { $fields[] = "concluida = ?"; $params[] = (int)$data['concluida']; $types .= "i"; }
                
                if (empty($fields)) throw new Exception('Nada para atualizar.');
                
                $sql = "UPDATE tarefas_os SET " . implode(", ", $fields) . " WHERE id = ?";
                $params[] = $data['id']; $types .= "i";
                
                $stmt = $db->prepare($sql);
                $stmt->bind_param($types, ...$params);
                if ($stmt->execute()) echo json_encode(['status' => 'success']);
                else throw new Exception('Erro ao atualizar tarefa.');
            }
            break;

        case 'DELETE':
            if (!isset($data['id'])) throw new Exception('ID não fornecido.');
            $stmt = $db->prepare("DELETE FROM tarefas_os WHERE id = ?");
            $stmt->bind_param("i", $data['id']);
            if ($stmt->execute()) echo json_encode(['status' => 'success']);
            else throw new Exception('Erro ao excluir tarefa.');
            break;

        default:
            http_response_code(405);
            echo json_encode(['status' => 'error', 'message' => 'Método não suportado']);
    }
} catch (Exception $e) {
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}
