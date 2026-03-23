<?php
// test_api.php
require_once 'db_connect.php';

header('Content-Type: application/json; charset=utf-8');

try {
    $pdo = getPDOConnection();
    
    // Тестируем разные методы API
    $tests = [
        'get_stats' => '?action=get_stats',
        'get_districts' => '?action=get_districts',
        'get_organizations' => '?action=get_organizations&page=1&limit=5'
    ];
    
    $results = [];
    
    foreach ($tests as $name => $query) {
        $ch = curl_init('http://' . $_SERVER['HTTP_HOST'] . dirname($_SERVER['SCRIPT_NAME']) . '/api.php' . $query);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        
        $results[$name] = [
            'url' => $query,
            'http_code' => $httpCode,
            'response' => json_decode($response, true)
        ];
    }
    
    // Также проверяем прямые запросы к БД
    $dbCheck = [
        'total_records' => $pdo->query("SELECT COUNT(*) FROM organizations")->fetchColumn(),
        'columns' => $pdo->query("SHOW COLUMNS FROM organizations")->fetchAll(PDO::FETCH_COLUMN)
    ];
    
    echo json_encode([
        'success' => true,
        'database' => $dbCheck,
        'api_tests' => $results
    ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    
} catch (Exception $e) {
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
}
?>
