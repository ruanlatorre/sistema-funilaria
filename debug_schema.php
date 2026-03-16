<?php
require_once 'config/database.php';
try {
    $db = Database::getInstance()->getConnection();
    $result = $db->query("DESCRIBE clientes");
    $fields = [];
    while($row = $result->fetch_assoc()) {
        $fields[] = $row;
    }
    echo json_encode($fields, JSON_PRETTY_PRINT);
} catch (Exception $e) {
    echo "Error: " . $e->getMessage();
}
?>
