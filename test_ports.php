<?php
mysqli_report(MYSQLI_REPORT_OFF); // Disable exceptions for simple test

$ports = [3306, 3307, 3308];
foreach ($ports as $port) {
    $conn = @new mysqli('localhost', 'root', '', '', $port);
    if ($conn->connect_error) {
        echo "Port $port: ERROR - " . $conn->connect_error . "\n";
    } else {
        echo "Port $port: SUCCESS\n";
        $conn->close();
    }
}
?>