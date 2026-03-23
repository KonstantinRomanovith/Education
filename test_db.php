<?php
require_once 'db_connect.php';

header('Content-Type: application/json; charset=utf-8');

try {
    $pdo = getPDOConnection();
    
    if (!$pdo) {
        throw new Exception("Ошибка подключения к БД");
    }
    
    // Проверяем соединение
    $result = $pdo->query("SELECT 1");
    
    // Проверяем наличие данных
    $stmt = $pdo->query("SELECT COUNT(*) as count FROM organizations");
    $count = $stmt->fetch()['count'];
    
    echo json_encode([
        'success' => true,
        'message' => 'Подключение к БД успешно',
        'database' => 'education_orgs',
        'records' => $count,
        'connection' => 'OK'
    ]);
    
} catch (Exception $e) {
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}
?>
