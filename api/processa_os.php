<?php
// api/processa_os.php
require_once '../config/database.php';
require_once '../config/auth_helper.php';

header('Content-Type: application/json');

$method = $_SERVER['REQUEST_METHOD'];
$data = json_decode(file_get_contents('php://input'), true);

try {
    $db = Database::getInstance()->getConnection();

    switch ($method) {
        case 'GET':
            $sql = "
                SELECT 
                    os.id, 
                    os.descricao, 
                    os.valor_total, 
                    os.status_servico,
                    os.status_pagamento, 
                    os.responsavel,
                    v.placa, 
                    v.marca,
                    v.modelo, 
                    c.nome as cliente_nome 
                FROM ordens_servico os
                JOIN veiculos v ON os.veiculo_id = v.id
                JOIN clientes c ON v.cliente_id = c.id
                ORDER BY os.id DESC
            ";
            $result = $db->query($sql);
            $ordens = [];
            while ($row = $result->fetch_assoc()) {
                $ordens[] = $row;
            }
            echo json_encode(['status' => 'success', 'data' => $ordens]);
            break;

        case 'POST':
            // Se for upload de arquivo, o payload não é JSON
            if (isset($_FILES['anexo'])) {
                $os_id = filter_input(INPUT_POST, 'os_id', FILTER_VALIDATE_INT);
                if (!$os_id || $_FILES['anexo']['error'] !== UPLOAD_ERR_OK) {
                    throw new Exception('Arquivo corrompido ou ID da OS ausente.');
                }

                $file = $_FILES['anexo'];
                $maxSize = 5 * 1024 * 1024;
                $allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];

                $finfo = finfo_open(FILEINFO_MIME_TYPE);
                $realMimeType = finfo_file($finfo, $file['tmp_name']);
                finfo_close($finfo);

                if (!in_array($realMimeType, $allowedTypes)) {
                    throw new Exception("Tipo bloqueado ($realMimeType). Envie apenas JPG, PNG ou PDF.");
                }

                if ($file['size'] > $maxSize) {
                    throw new Exception('O arquivo é muito grande (Máx: 5MB).');
                }

                $uploadDir = __DIR__ . '/../uploads/os_anexos/';
                if (!is_dir($uploadDir))
                    mkdir($uploadDir, 0755, true);

                $ext = pathinfo($file['name'], PATHINFO_EXTENSION);
                $safeFilename = uniqid('os_' . $os_id . '_') . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
                $destination = $uploadDir . $safeFilename;
                $dbRelativePath = '/uploads/os_anexos/' . $safeFilename;

                if (move_uploaded_file($file['tmp_name'], $destination)) {
                    $stmt = $db->prepare("INSERT INTO anexos_os (ordem_servico_id, caminho_arquivo, tipo) VALUES (?, ?, ?)");
                    $stmt->bind_param("iss", $os_id, $dbRelativePath, $realMimeType);
                    $stmt->execute();
                    echo json_encode(['status' => 'success', 'data' => ['caminho' => $dbRelativePath]]);
                } else {
                    throw new Exception('Falha I/O no servidor.');
                }
                break;
            }

            $action = $data['action'] ?? '';

            if ($action === 'update' || (isset($data['id']) && !empty($data['id']))) {
                // Update
                if (!isset($data['id']))
                    throw new Exception('ID não fornecido.');

                $fields = [];
                $params = [];
                $types = "";

                if (isset($data['descricao'])) {
                    $fields[] = "descricao = ?";
                    $params[] = $data['descricao'];
                    $types .= "s";
                }
                if (isset($data['valor_total'])) {
                    $fields[] = "valor_total = ?";
                    $params[] = $data['valor_total'];
                    $types .= "d";
                }
                if (isset($data['status_servico'])) {
                    $fields[] = "status_servico = ?";
                    $params[] = $data['status_servico'];
                    $types .= "s";
                }
                if (isset($data['status_pagamento'])) {
                    $fields[] = "status_pagamento = ?";
                    $params[] = $data['status_pagamento'];
                    $types .= "s";
                }
                if (isset($data['responsavel'])) {
                    $fields[] = "responsavel = ?";
                    $params[] = $data['responsavel'];
                    $types .= "s";
                }

                if (empty($fields))
                    throw new Exception('Nada para atualizar.');

                $sql = "UPDATE ordens_servico SET " . implode(", ", $fields) . " WHERE id = ?";
                $params[] = $data['id'];
                $types .= "i";

                $stmt = $db->prepare($sql);
                $stmt->bind_param($types, ...$params);
                if ($stmt->execute())
                    echo json_encode(['status' => 'success']);
                else
                    throw new Exception('Erro ao atualizar Ordem de Serviço.');

            } else {
                // Create (Integrated)
                $db->begin_transaction();
                try {
                    $cliente_id = $data['cliente_id'] ?? null;
                    $veiculo_id = $data['veiculo_id'] ?? null;

                    // 1. Resolver/Criar Cliente
                    if (!$cliente_id && isset($data['cliente_nome'])) {
                        $nome = $data['cliente_nome'];
                        $tel = $data['cliente_telefone'] ?? '00-00000000';
                        $doc = $data['cliente_documento'] ?? '';

                        $stmt = $db->prepare("SELECT id FROM clientes WHERE nome = ? AND telefone = ? LIMIT 1");
                        $stmt->bind_param("ss", $nome, $tel);
                        $stmt->execute();
                        $res = $stmt->get_result()->fetch_assoc();
                        if ($res) {
                            $cliente_id = $res['id'];
                        } else {
                            $stmt = $db->prepare("INSERT INTO clientes (nome, telefone, documento) VALUES (?, ?, ?)");
                            $stmt->bind_param("sss", $nome, $tel, $doc);
                            $stmt->execute();
                            $cliente_id = $db->insert_id;
                        }
                    }

                    // 2. Resolver/Criar Veículo
                    if (!$veiculo_id && isset($data['veiculo_placa'], $cliente_id)) {
                        $stmt = $db->prepare("SELECT id FROM veiculos WHERE placa = ? LIMIT 1");
                        $stmt->bind_param("s", $data['veiculo_placa']);
                        $stmt->execute();
                        $res = $stmt->get_result()->fetch_assoc();
                        if ($res) {
                            $veiculo_id = $res['id'];
                        } else {
                            $placa = $data['veiculo_placa'];
                            $marca = $data['veiculo_marca'] ?? '---';
                            $modelo = $data['veiculo_modelo'] ?? '---';
                            $ano = $data['veiculo_ano'] ?? date('Y');

                            $stmt = $db->prepare("INSERT INTO veiculos (cliente_id, placa, marca, modelo, ano) VALUES (?, ?, ?, ?, ?)");
                            $stmt->bind_param("isssi", $cliente_id, $placa, $marca, $modelo, $ano);
                            $stmt->execute();
                            $veiculo_id = $db->insert_id;
                        }
                    }

                    if (!$veiculo_id)
                        throw new Exception('Dados insuficientes para criar O.S (Veículo/Cliente).');

                    // 3. Criar OS
                    $responsavel = $data['responsavel'] ?? 'ADMIN';
                    $valor_total = $data['valor_total'] ?? 0.00;
                    $status_servico = $data['status_servico'] ?? 'PENDENTE';
                    $status_pagamento = $data['status_pagamento'] ?? 'PENDENTE';

                    $stmt = $db->prepare("INSERT INTO ordens_servico (veiculo_id, responsavel, descricao, valor_total, status_servico, status_pagamento) VALUES (?, ?, ?, ?, ?, ?)");
                    $stmt->bind_param("issdss", $veiculo_id, $responsavel, $data['descricao'], $valor_total, $status_servico, $status_pagamento);
                    $stmt->execute();
                    $os_id = $db->insert_id;

                    $db->commit();
                    echo json_encode(['status' => 'success', 'id' => $os_id]);
                } catch (Exception $e) {
                    $db->rollback();
                    throw $e;
                }
            }
            break;

        case 'DELETE':
            if (!isset($data['id']))
                throw new Exception('ID não fornecido.');
            $stmt = $db->prepare("DELETE FROM ordens_servico WHERE id = ?");
            $stmt->bind_param("i", $data['id']);
            if ($stmt->execute())
                echo json_encode(['status' => 'success']);
            else
                throw new Exception('Erro ao excluir Ordem de Serviço.');
            break;

        default:
            http_response_code(405);
            echo json_encode(['status' => 'error', 'message' => 'Método não permitido']);
            break;
    }
} catch (Exception $e) {
    http_response_code(isset($method) && $method === 'GET' ? 200 : 400);
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}
