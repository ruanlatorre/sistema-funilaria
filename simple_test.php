<?php
// Script de teste ultra-simples
$c = mysqli_connect('127.0.0.1', 'root', '', '', 3308);
if (!$c) {
    die("Erro: " . mysqli_connect_error());
}
echo "Sucesso!";
mysqli_close($c);
?>
