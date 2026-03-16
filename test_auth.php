<?php
mysqli_report(MYSQLI_REPORT_OFF);
$ports = [3306, 3308];
$passes = ['', 'root', '123456'];

foreach ($ports as $port) {
    foreach ($passes as $pass) {
        $conn = @new mysqli('127.0.0.1', 'root', $pass, '', $port);
        if (!$conn->connect_error) {
            echo "SUCCESS: Port $port, User root, Pass '$pass'\n";
            $conn->close();
            exit;
        } else {
            echo "FAIL: Port $port, User root, Pass '$pass' - " . $conn->connect_error . "\n";
        }
    }
}
?>
