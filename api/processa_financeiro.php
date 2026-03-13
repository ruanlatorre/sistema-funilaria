<?php
// api/processa_financeiro.php
require_once '../config/database.php';
require_once '../config/auth_helper.php';
header('Content-Type: application/json');

$method = $_SERVER['REQUEST_METHOD'];
$data = json_decode(file_get_contents('php://input'), true);

try {
    $db = Database::getInstance()->getConnection();

    switch ($method) {
        case 'GET':
            $action = $_GET['action'] ?? '';

            if ($action === 'dashboard') {
                // KPI_1: Total Recebido = soma de ENTRADAS liquidadas no caixa
                $resRecebido = $db->query("SELECT SUM(valor) as total FROM fluxo_caixa WHERE tipo = 'ENTRADA'");
                $recebido = (float)($resRecebido->fetch_assoc()['total'] ?? 0);
                
                // KPI_2: Total Saidas/Despesas reais no caixa
                $resSaida = $db->query("SELECT SUM(valor) as total FROM fluxo_caixa WHERE tipo = 'SAIDA'");
                $saida = (float)($resSaida->fetch_assoc()['total'] ?? 0);
                
                // KPI_3: Fluxo Latente (Dinheiro em mesa esperado mas não pago)
                $resPendentes = $db->query("SELECT SUM(valor_total) as total FROM ordens_servico WHERE status_pagamento = 'PENDENTE'");
                $a_receber = (float)($resPendentes->fetch_assoc()['total'] ?? 0);
                
                // KPI_4: True Balance
                $saldo_liquido = $recebido - $saida;
                
                echo json_encode([
                    'status' => 'success',
                    'data' => [
                        'total_recebido' => round($recebido, 2),
                        'total_saidas' => round($saida, 2),
                        'saldo_liquido' => round($saldo_liquido, 2),
                        'total_a_receber' => round($a_receber, 2)
                    ]
                ]);
            } else {
                // Listagem de movimentações (Extrato)
                $sql = "SELECT id, data_lancamento as data, descricao, tipo, valor FROM fluxo_caixa ORDER BY data_lancamento DESC, id DESC LIMIT 50";
                $result = $db->query($sql);
                $movimentacoes = [];
                while ($row = $result->fetch_assoc()) {
                    $movimentacoes[] = $row;
                }
                echo json_encode(['status' => 'success', 'data' => $movimentacoes]);
            }
            break;

        case 'POST':
            $action = $data['action'] ?? '';
            
            if ($action === 'faturar') {
                if (!isset($data['os_id'])) throw new Exception('OS ID não fornecido.');
                $os_id = (int)$data['os_id'];
                $produtos = is_array($data['produtos'] ?? null) ? $data['produtos'] : [];
                
                $db->begin_transaction();
                try {
                    // 1. Validar e travar leitura da OS
                    $stmtOs = $db->prepare("SELECT valor_total, status_pagamento FROM ordens_servico WHERE id = ? FOR UPDATE");
                    $stmtOs->bind_param("i", $os_id);
                    $stmtOs->execute();
                    $osInfo = $stmtOs->get_result()->fetch_assoc();
                    
                    if (!$osInfo) throw new Exception("Ordem de serviço inexistente");
                    if ($osInfo['status_pagamento'] === 'PAGO') throw new Exception("O.S já faturada anteriormente");
                    
                    // 2. Processar produtos vinculados e baixar estoque
                    if (!empty($produtos)) {
                        $stmtEstoque = $db->prepare("SELECT quantidade, valor_unitario FROM produtos_estoque WHERE id = ? FOR UPDATE");
                        $stmtDiminuir = $db->prepare("UPDATE produtos_estoque SET quantidade = quantidade - ? WHERE id = ?");
                        $stmtVincular = $db->prepare("INSERT INTO os_produtos (ordem_servico_id, produto_id, quantidade, valor_unitario) VALUES (?, ?, ?, ?)");
                        
                        foreach ($produtos as $prod) {
                            $p_id = (int)$prod['id'];
                            $p_qtd = (float)$prod['qtd'];
                            
                            $stmtEstoque->bind_param("i", $p_id);
                            $stmtEstoque->execute();
                            $pInfo = $stmtEstoque->get_result()->fetch_assoc();
                            
                            if (!$pInfo || $pInfo['quantidade'] < $p_qtd) {
                                throw new Exception("Estoque insuficiente para o Produto ID $p_id");
                            }
                            
                            $val_un = (float)$pInfo['valor_unitario'];
                            $stmtDiminuir->bind_param("di", $p_qtd, $p_id);
                            $stmtDiminuir->execute();
                            
                            $stmtVincular->bind_param("iidd", $os_id, $p_id, $p_qtd, $val_un);
                            $stmtVincular->execute();
                        }
                    }
                    
                    // 3. Marcar OS como PAGA
                    $stmtUpdate = $db->prepare("UPDATE ordens_servico SET status_pagamento = 'PAGO' WHERE id = ?");
                    $stmtUpdate->bind_param("i", $os_id);
                    $stmtUpdate->execute();
                    
                    // 4. Lançar no Fluxo de Caixa
                    $val_total = (float)$osInfo['valor_total'];
                    $desc = "RECEBIMENTO FATURAMENTO OS #$os_id";
                    $stmtCaixa = $db->prepare("INSERT INTO fluxo_caixa (origem_id, descricao, valor, tipo, data_lancamento) VALUES (?, ?, ?, 'ENTRADA', NOW())");
                    $stmtCaixa->bind_param("isd", $os_id, $desc, $val_total);
                    $stmtCaixa->execute();
                    
                    $db->commit();
                    echo json_encode(['status' => 'success', 'message' => 'Faturamento concluído com sucesso.']);
                } catch (Exception $e) {
                    $db->rollback();
                    throw $e;
                }
            }
 elseif ($action === 'update' || (isset($data['id']) && !empty($data['id']))) {
                // Update
                if (!isset($data['id'], $data['descricao'], $data['valor'])) {
                    throw new Exception('Dados incompletos para atualização.');
                }
                $stmt = $db->prepare("UPDATE fluxo_caixa SET descricao = ?, valor = ? WHERE id = ?");
                $stmt->bind_param("sdi", $data['descricao'], $data['valor'], $data['id']);
                if ($stmt->execute()) {
                    echo json_encode(['status' => 'success']);
                } else {
                    throw new Exception('Erro ao atualizar lançamento financeiro.');
                }
            } else {
                // Create (Despesa manual)
                if (!isset($data['descricao'], $data['valor'])) {
                    throw new Exception('Descrição e Valor são obrigatórios.');
                }
                $tipo = $data['tipo'] ?? 'SAIDA';
                $stmt = $db->prepare("INSERT INTO fluxo_caixa (descricao, valor, tipo, data_lancamento) VALUES (?, ?, ?, NOW())");
                $stmt->bind_param("sds", $data['descricao'], $data['valor'], $tipo);
                if ($stmt->execute()) {
                    echo json_encode(['status' => 'success', 'id' => $db->insert_id]);
                } else {
                    throw new Exception('Erro ao criar lançamento financeiro.');
                }
            }
            break;

        case 'DELETE':
            if (!isset($data['id'])) {
                throw new Exception('ID não fornecido.');
            }
            $stmt = $db->prepare("DELETE FROM fluxo_caixa WHERE id = ?");
            $stmt->bind_param("i", $data['id']);
            if ($stmt->execute()) {
                echo json_encode(['status' => 'success']);
            } else {
                throw new Exception('Erro ao deletar lançamento financeiro.');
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
