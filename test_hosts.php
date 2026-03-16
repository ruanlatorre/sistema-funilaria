<?php
mysqli_report(MYSQLI_REPORT_OFF);
$hosts = ['127.0.0.1', '[::1]', 'localhost'];
$port = 3306;

foreach ($hosts as $host) {
    echo "Testing $host:$port... ";
    $conn = @new mysqli($host, 'root', '', '', $port);
    if ($conn->connect_error) {
        echo "ERROR - " . $conn->connect_error . "\n";
    } else {
        echo "SUCCESS\n";
        $conn->close();
    }
}
?>