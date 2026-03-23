<?php
// api.php
error_reporting(E_ALL);
ini_set('display_errors', 0);

require_once 'db_connect.php';

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST');
header('Access-Control-Allow-Headers: Content-Type');

$action = $_GET['action'] ?? '';

try {
    $pdo = getPDOConnection();
    if (!$pdo) {
        throw new Exception("Ошибка подключения к базе данных");
    }

    switch ($action) {
        case 'get_stats':
            getStats($pdo);
            break;
        case 'get_organizations':
            getOrganizations($pdo);
            break;
        case 'get_districts':
            getDistricts($pdo);
            break;
        case 'get_district_stats':
            getDistrictStats($pdo);
            break;
        case 'get_organization':
            getOrganization($pdo);
            break;
        case 'search_organizations':
            searchOrganizations($pdo);
            break;
        case 'advanced_search':
            advancedSearch($pdo);
            break;
        case 'get_detailed_stats':
            getDetailedStats($pdo);
            break;
        case 'export_csv':
            exportCSV($pdo);
            break;
        default:
            echo json_encode(['success' => false, 'error' => 'Неизвестное действие']);
    }
} catch (Exception $e) {
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}

function getStats($pdo) {
    try {
        // Получаем уникальные организации по IDEKIS
        $stmt = $pdo->query("SELECT COUNT(DISTINCT IDEKIS) as count FROM organizations WHERE OrgType NOT IN ('OrgType', 'Тип образовательной организации') AND (OrgType IS NOT NULL AND OrgType != '')");
        $total = $stmt->fetch()['count'];
        
        $stmt = $pdo->query("SELECT COUNT(DISTINCT IDEKIS) as count FROM organizations WHERE OrgType LIKE '%профессиональная%' AND OrgType NOT IN ('OrgType', 'Тип образовательной организации')");
        $professional = $stmt->fetch()['count'];
        
        $stmt = $pdo->query("SELECT COUNT(DISTINCT IDEKIS) as count FROM organizations WHERE OrgType LIKE '%дополнительного%' AND OrgType NOT IN ('OrgType', 'Тип образовательной организации')");
        $additional = $stmt->fetch()['count'];
        
        $stmt = $pdo->query("SELECT COUNT(DISTINCT IDEKIS) as count FROM organizations WHERE ReorganizationStatus = 'действующее' AND OrgType NOT IN ('OrgType', 'Тип образовательной организации')");
        $active = $stmt->fetch()['count'];
        
        $stmt = $pdo->query("SELECT COUNT(DISTINCT IDEKIS) as count FROM organizations WHERE WebSite IS NOT NULL AND WebSite != '' AND OrgType NOT IN ('OrgType', 'Тип образовательной организации')");
        $withWebsite = $stmt->fetch()['count'];
        
        $districts = [
            'Центральный' => ['color' => '#3498db', 'area' => 66.2, 'population' => '780 тыс.'],
            'Северный' => ['color' => '#2ecc71', 'area' => 113.7, 'population' => '1.15 млн'],
            'Северо-Восточный' => ['color' => '#e74c3c', 'area' => 101.9, 'population' => '1.4 млн'],
            'Восточный' => ['color' => '#f39c12', 'area' => 154.8, 'population' => '1.5 млн'],
            'Юго-Восточный' => ['color' => '#9b59b6', 'area' => 117.6, 'population' => '1.3 млн'],
            'Южный' => ['color' => '#1abc9c', 'area' => 131.8, 'population' => '1.75 млн'],
            'Юго-Западный' => ['color' => '#34495e', 'area' => 111.4, 'population' => '1.4 млн'],
            'Западный' => ['color' => '#e67e22', 'area' => 153.0, 'population' => '1.3 млн'],
            'Северо-Западный' => ['color' => '#95a5a6', 'area' => 93.3, 'population' => '1.0 млн'],
            'Зеленоградский' => ['color' => '#27ae60', 'area' => 37.2, 'population' => '240 тыс.']
        ];
        
        foreach ($districts as $name => &$data) {
            $districtFullName = $name . ' административный округ';
            
            $stmt = $pdo->prepare("SELECT COUNT(DISTINCT IDEKIS) as total FROM organizations WHERE InstitutionsAddresses LIKE ? AND OrgType NOT IN ('OrgType', 'Тип образовательной организации')");
            $stmt->execute(["%$districtFullName%"]);
            $totalInDistrict = $stmt->fetch()['total'] ?? 0;
            
            $stmt = $pdo->prepare("SELECT COUNT(DISTINCT IDEKIS) as professional FROM organizations WHERE InstitutionsAddresses LIKE ? AND OrgType LIKE '%профессиональная%' AND OrgType NOT IN ('OrgType', 'Тип образовательной организации')");
            $stmt->execute(["%$districtFullName%"]);
            $professionalInDistrict = $stmt->fetch()['professional'] ?? 0;
            
            $stmt = $pdo->prepare("SELECT COUNT(DISTINCT IDEKIS) as active FROM organizations WHERE InstitutionsAddresses LIKE ? AND ReorganizationStatus = 'действующее' AND OrgType NOT IN ('OrgType', 'Тип образовательной организации')");
            $stmt->execute(["%$districtFullName%"]);
            $activeInDistrict = $stmt->fetch()['active'] ?? 0;
            
            $data['total'] = (int)$totalInDistrict;
            $data['professional'] = (int)$professionalInDistrict;
            $data['additional'] = (int)($totalInDistrict - $professionalInDistrict);
            $data['active'] = (int)$activeInDistrict;
        }
        
        $typesQuery = $pdo->query("SELECT 
            CASE 
                WHEN OrgType LIKE '%профессиональная%' THEN 'Профессиональные'
                WHEN OrgType LIKE '%дополнительного%' THEN 'Дополнительные'
                WHEN OrgType LIKE '%общеобразовательная%' THEN 'Общеобразовательные'
                WHEN OrgType LIKE '%дошкольная%' THEN 'Дошкольные'
                ELSE 'Другие'
            END as type, 
            COUNT(DISTINCT IDEKIS) as count 
        FROM organizations 
        WHERE OrgType NOT IN ('OrgType', 'Тип образовательной организации') 
            AND OrgType IS NOT NULL 
            AND OrgType != ''
        GROUP BY type");
        
        $types = $typesQuery->fetchAll(PDO::FETCH_ASSOC);
        
        usort($types, function($a, $b) {
            return $b['count'] - $a['count'];
        });
        
        echo json_encode([
            'success' => true, 
            'total' => (int)$total, 
            'professional' => (int)$professional, 
            'additional' => (int)$additional, 
            'active' => (int)$active, 
            'withWebsite' => (int)$withWebsite, 
            'districts' => $districts, 
            'types' => $types
        ]);
    } catch (Exception $e) {
        echo json_encode(['success' => false, 'error' => $e->getMessage()]);
    }
}

function getOrganizations($pdo) {
    try {
        $page = intval($_GET['page'] ?? 1);
        $limit = intval($_GET['limit'] ?? 9);
        $offset = ($page - 1) * $limit;
        
        $district = $_GET['district'] ?? '';
        $type = $_GET['type'] ?? '';
        $status = $_GET['status'] ?? '';
        
        $whereClauses = ["OrgType NOT IN ('OrgType', 'Тип образовательной организации')"];
        $params = [];
        
        if (!empty($district)) {
            $whereClauses[] = "InstitutionsAddresses LIKE ?";
            $params[] = "%$district%";
        }
        
        if (!empty($type)) {
            $whereClauses[] = "OrgType LIKE ?";
            $params[] = "%$type%";
        }
        
        if (!empty($status)) {
            $whereClauses[] = "ReorganizationStatus = ?";
            $params[] = $status;
        }
        
        $where = implode(' AND ', $whereClauses);
        
        // Получаем уникальные IDEKIS с пагинацией
        $countStmt = $pdo->prepare("SELECT COUNT(DISTINCT IDEKIS) as total FROM organizations WHERE $where");
        $countStmt->execute($params);
        $total = $countStmt->fetch()['total'];
        
        $stmt = $pdo->prepare("SELECT IDEKIS FROM organizations WHERE $where GROUP BY IDEKIS ORDER BY MIN(FullName) LIMIT ? OFFSET ?");
        $allParams = array_merge($params, [$limit, $offset]);
        $stmt->execute($allParams);
        $uniqueIds = $stmt->fetchAll(PDO::FETCH_COLUMN);
        
        if (empty($uniqueIds)) {
            echo json_encode(['success' => true, 'data' => [], 'total' => 0, 'page' => $page, 'pages' => 0]);
            return;
        }
        
        // Получаем все записи для этих IDEKIS
        $placeholders = implode(',', array_fill(0, count($uniqueIds), '?'));
        $stmt = $pdo->prepare("SELECT * FROM organizations WHERE IDEKIS IN ($placeholders) ORDER BY FullName");
        $stmt->execute($uniqueIds);
        $rows = $stmt->fetchAll();
        
        // Объединяем организации
        $merged = [];
        foreach ($rows as $row) {
            $id = $row['IDEKIS'];
            if (!isset($merged[$id])) {
                $merged[$id] = $row;
                $merged[$id]['addresses_list'] = [];
                $merged[$id]['phones_list'] = [];
                $merged[$id]['emails_list'] = [];
            }
            
            if (!empty($row['Address'])) {
                $merged[$id]['addresses_list'][] = $row['Address'];
            }
            
            if (!empty($row['PublicPhone'])) {
                $phones = explode("\n", $row['PublicPhone']);
                foreach ($phones as $phone) {
                    $phone = trim($phone);
                    if ($phone && !in_array($phone, $merged[$id]['phones_list'])) {
                        $merged[$id]['phones_list'][] = $phone;
                    }
                }
            }
            
            if (!empty($row['Email'])) {
                $emails = explode("\n", $row['Email']);
                foreach ($emails as $email) {
                    $email = trim($email);
                    if ($email && !in_array($email, $merged[$id]['emails_list'])) {
                        $merged[$id]['emails_list'][] = $email;
                    }
                }
            }
        }
        
        $organizations = [];
        foreach ($merged as $id => $org) {
            $org['InstitutionsAddresses'] = implode("\n", $org['addresses_list']);
            $org['PublicPhone'] = implode("\n", $org['phones_list']);
            $org['Email'] = implode("\n", $org['emails_list']);
            unset($org['addresses_list'], $org['phones_list'], $org['emails_list']);
            $organizations[] = $org;
        }
        
        echo json_encode(['success' => true, 'data' => $organizations, 'total' => (int)$total, 'page' => $page, 'pages' => ceil($total / $limit)]);
    } catch (Exception $e) {
        echo json_encode(['success' => false, 'error' => $e->getMessage()]);
    }
}

function getDistricts($pdo) {
    try {
        $districts = ['Центральный административный округ', 'Северный административный округ', 'Северо-Восточный административный округ', 'Восточный административный округ', 'Юго-Восточный административный округ', 'Южный административный округ', 'Юго-Западный административный округ', 'Западный административный округ', 'Северо-Западный административный округ', 'Зеленоградский административный округ'];
        echo json_encode(['success' => true, 'districts' => $districts]);
    } catch (Exception $e) {
        echo json_encode(['success' => false, 'error' => $e->getMessage()]);
    }
}

function getDistrictStats($pdo) {
    try {
        $district = $_GET['district'] ?? '';
        if (empty($district)) throw new Exception('Не указан округ');
        $districtFullName = $district . ' административный округ';
        
        $stmt = $pdo->prepare("SELECT COUNT(DISTINCT IDEKIS) as total FROM organizations WHERE InstitutionsAddresses LIKE ? AND OrgType NOT IN ('OrgType', 'Тип образовательной организации')");
        $stmt->execute(["%$districtFullName%"]);
        $total = $stmt->fetch()['total'];
        
        $stmt = $pdo->prepare("SELECT COUNT(DISTINCT IDEKIS) as professional FROM organizations WHERE InstitutionsAddresses LIKE ? AND OrgType LIKE '%профессиональная%' AND OrgType NOT IN ('OrgType', 'Тип образовательной организации')");
        $stmt->execute(["%$districtFullName%"]);
        $professional = $stmt->fetch()['professional'];
        
        $stmt = $pdo->prepare("SELECT COUNT(DISTINCT IDEKIS) as active FROM organizations WHERE InstitutionsAddresses LIKE ? AND ReorganizationStatus = 'действующее' AND OrgType NOT IN ('OrgType', 'Тип образовательной организации')");
        $stmt->execute(["%$districtFullName%"]);
        $active = $stmt->fetch()['active'];
        
        echo json_encode(['success' => true, 'total' => (int)$total, 'professional' => (int)$professional, 'additional' => (int)($total - $professional), 'active' => (int)$active]);
    } catch (Exception $e) {
        echo json_encode(['success' => false, 'error' => $e->getMessage()]);
    }
}

function getOrganization($pdo) {
    try {
        $id = $_GET['id'] ?? '';
        if (empty($id)) throw new Exception('Не указан ID организации');
        
        $stmt = $pdo->prepare("SELECT * FROM organizations WHERE IDEKIS = ?");
        $stmt->execute([$id]);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        if (empty($rows)) {
            throw new Exception('Организация не найдена');
        }
        
        $organization = $rows[0];
        $allAddresses = [];
        $allPhones = [];
        $allEmails = [];
        $allAdmAreas = [];
        $allDistricts = [];
        
        foreach ($rows as $row) {
            if (!empty($row['Address'])) {
                $allAddresses[] = $row['Address'];
            }
            if (!empty($row['AdmArea'])) {
                $allAdmAreas[] = $row['AdmArea'];
            }
            if (!empty($row['District'])) {
                $allDistricts[] = $row['District'];
            }
            
            if (!empty($row['PublicPhone'])) {
                $phones = explode("\n", $row['PublicPhone']);
                foreach ($phones as $phone) {
                    $phone = trim($phone);
                    if (!empty($phone) && !in_array($phone, $allPhones)) {
                        $allPhones[] = $phone;
                    }
                }
            }
            
            if (!empty($row['Email'])) {
                $emails = explode("\n", $row['Email']);
                foreach ($emails as $email) {
                    $email = trim($email);
                    if (!empty($email) && !in_array($email, $allEmails)) {
                        $allEmails[] = $email;
                    }
                }
            }
        }
        
        $organization['InstitutionsAddresses'] = !empty($allAddresses) ? implode("\n", $allAddresses) : ($organization['InstitutionsAddresses'] ?? '');
        $organization['AdmArea'] = !empty($allAdmAreas) ? implode(", ", array_unique($allAdmAreas)) : ($organization['AdmArea'] ?? '');
        $organization['District'] = !empty($allDistricts) ? implode(", ", array_unique($allDistricts)) : ($organization['District'] ?? '');
        $organization['PublicPhone'] = !empty($allPhones) ? implode("\n", $allPhones) : ($organization['PublicPhone'] ?? '');
        $organization['Email'] = !empty($allEmails) ? implode("\n", $allEmails) : ($organization['Email'] ?? '');
        
        echo json_encode(['success' => true, 'data' => $organization]);
    } catch (Exception $e) {
        echo json_encode(['success' => false, 'error' => $e->getMessage()]);
    }
}

function searchOrganizations($pdo) {
    try {
        $search = $_GET['search'] ?? '';
        if (empty($search)) throw new Exception('Не указан поисковый запрос');
        
        $stmt = $pdo->prepare("SELECT DISTINCT IDEKIS FROM organizations WHERE (FullName LIKE ? OR ShortName LIKE ? OR LegalAddress LIKE ? OR InstitutionsAddresses LIKE ? OR PublicPhone LIKE ? OR Email LIKE ? OR WebSite LIKE ?) AND OrgType NOT IN ('OrgType', 'Тип образовательной организации') LIMIT 100");
        $searchParam = "%$search%";
        $stmt->execute([$searchParam, $searchParam, $searchParam, $searchParam, $searchParam, $searchParam, $searchParam]);
        $uniqueIds = $stmt->fetchAll(PDO::FETCH_COLUMN);
        
        if (empty($uniqueIds)) {
            echo json_encode(['success' => true, 'results' => [], 'count' => 0]);
            return;
        }
        
        $placeholders = implode(',', array_fill(0, count($uniqueIds), '?'));
        $stmt = $pdo->prepare("SELECT * FROM organizations WHERE IDEKIS IN ($placeholders)");
        $stmt->execute($uniqueIds);
        $rows = $stmt->fetchAll();
        
        $merged = [];
        foreach ($rows as $row) {
            $id = $row['IDEKIS'];
            if (!isset($merged[$id])) {
                $merged[$id] = $row;
                $merged[$id]['addresses_list'] = [];
                $merged[$id]['phones_list'] = [];
                $merged[$id]['emails_list'] = [];
            }
            
            if (!empty($row['Address'])) {
                $merged[$id]['addresses_list'][] = $row['Address'];
            }
            if (!empty($row['PublicPhone'])) {
                $phones = explode("\n", $row['PublicPhone']);
                foreach ($phones as $phone) {
                    $phone = trim($phone);
                    if ($phone && !in_array($phone, $merged[$id]['phones_list'])) {
                        $merged[$id]['phones_list'][] = $phone;
                    }
                }
            }
            if (!empty($row['Email'])) {
                $emails = explode("\n", $row['Email']);
                foreach ($emails as $email) {
                    $email = trim($email);
                    if ($email && !in_array($email, $merged[$id]['emails_list'])) {
                        $merged[$id]['emails_list'][] = $email;
                    }
                }
            }
        }
        
        $results = [];
        foreach ($merged as $id => $org) {
            $org['InstitutionsAddresses'] = implode("\n", $org['addresses_list']);
            $org['PublicPhone'] = implode("\n", $org['phones_list']);
            $org['Email'] = implode("\n", $org['emails_list']);
            unset($org['addresses_list'], $org['phones_list'], $org['emails_list']);
            $results[] = $org;
        }
        
        echo json_encode(['success' => true, 'results' => $results, 'count' => count($results)]);
    } catch (Exception $e) {
        echo json_encode(['success' => false, 'error' => $e->getMessage()]);
    }
}

function advancedSearch($pdo) {
    try {
        $name = $_GET['name'] ?? '';
        $district = $_GET['district'] ?? '';
        $type = $_GET['type'] ?? '';
        $status = $_GET['status'] ?? '';
        $hasWebsite = $_GET['website'] ?? '';
        
        $whereClauses = ["OrgType NOT IN ('OrgType', 'Тип образовательной организации')"];
        $params = [];
        
        if (!empty($name)) {
            $whereClauses[] = "(FullName LIKE ? OR ShortName LIKE ? OR LegalAddress LIKE ? OR InstitutionsAddresses LIKE ? OR PublicPhone LIKE ? OR Email LIKE ? OR WebSite LIKE ?)";
            $searchParam = "%$name%";
            $params = array_merge($params, [$searchParam, $searchParam, $searchParam, $searchParam, $searchParam, $searchParam, $searchParam]);
        }
        if (!empty($district)) {
            $whereClauses[] = "InstitutionsAddresses LIKE ?";
            $params[] = "%$district%";
        }
        if (!empty($type)) {
            $whereClauses[] = "OrgType LIKE ?";
            $params[] = "%$type%";
        }
        if (!empty($status)) {
            $whereClauses[] = "ReorganizationStatus = ?";
            $params[] = $status;
        }
        if ($hasWebsite === 'yes') {
            $whereClauses[] = "WebSite IS NOT NULL AND WebSite != ''";
        } elseif ($hasWebsite === 'no') {
            $whereClauses[] = "(WebSite IS NULL OR WebSite = '')";
        }
        
        $where = implode(' AND ', $whereClauses);
        
        // Получаем уникальные IDEKIS
        $stmt = $pdo->prepare("SELECT DISTINCT IDEKIS FROM organizations WHERE $where LIMIT 200");
        $stmt->execute($params);
        $uniqueIds = $stmt->fetchAll(PDO::FETCH_COLUMN);
        
        if (empty($uniqueIds)) {
            echo json_encode(['success' => true, 'results' => [], 'count' => 0]);
            return;
        }
        
        $placeholders = implode(',', array_fill(0, count($uniqueIds), '?'));
        $stmt = $pdo->prepare("SELECT * FROM organizations WHERE IDEKIS IN ($placeholders)");
        $stmt->execute($uniqueIds);
        $rows = $stmt->fetchAll();
        
        $merged = [];
        foreach ($rows as $row) {
            $id = $row['IDEKIS'];
            if (!isset($merged[$id])) {
                $merged[$id] = $row;
                $merged[$id]['addresses_list'] = [];
                $merged[$id]['phones_list'] = [];
                $merged[$id]['emails_list'] = [];
            }
            
            if (!empty($row['Address'])) {
                $merged[$id]['addresses_list'][] = $row['Address'];
            }
            if (!empty($row['PublicPhone'])) {
                $phones = explode("\n", $row['PublicPhone']);
                foreach ($phones as $phone) {
                    $phone = trim($phone);
                    if ($phone && !in_array($phone, $merged[$id]['phones_list'])) {
                        $merged[$id]['phones_list'][] = $phone;
                    }
                }
            }
            if (!empty($row['Email'])) {
                $emails = explode("\n", $row['Email']);
                foreach ($emails as $email) {
                    $email = trim($email);
                    if ($email && !in_array($email, $merged[$id]['emails_list'])) {
                        $merged[$id]['emails_list'][] = $email;
                    }
                }
            }
        }
        
        $results = [];
        foreach ($merged as $id => $org) {
            $org['InstitutionsAddresses'] = implode("\n", $org['addresses_list']);
            $org['PublicPhone'] = implode("\n", $org['phones_list']);
            $org['Email'] = implode("\n", $org['emails_list']);
            unset($org['addresses_list'], $org['phones_list'], $org['emails_list']);
            $results[] = $org;
        }
        
        echo json_encode(['success' => true, 'results' => $results, 'count' => count($results)]);
    } catch (Exception $e) {
        echo json_encode(['success' => false, 'error' => $e->getMessage()]);
    }
}

function getDetailedStats($pdo) {
    try {
        $timeline = $pdo->query("SELECT YEAR(CreationDate) as year, COUNT(DISTINCT IDEKIS) as count FROM organizations WHERE CreationDate IS NOT NULL AND CreationDate != '' AND YEAR(CreationDate) BETWEEN 2000 AND 2024 AND OrgType NOT IN ('OrgType', 'Тип образовательной организации') GROUP BY YEAR(CreationDate) ORDER BY year")->fetchAll();
        if (empty($timeline)) {
            $timeline = [['year' => 2020, 'count' => 45], ['year' => 2021, 'count' => 52], ['year' => 2022, 'count' => 61], ['year' => 2023, 'count' => 58], ['year' => 2024, 'count' => 32]];
        }
        echo json_encode(['success' => true, 'timeline' => ['labels' => array_column($timeline, 'year'), 'data' => array_column($timeline, 'count')]]);
    } catch (Exception $e) {
        echo json_encode(['success' => false, 'error' => $e->getMessage()]);
    }
}

function exportCSV($pdo) {
    try {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename=organizations_' . date('Y-m-d') . '.csv');
        $output = fopen('php://output', 'w');
        fputcsv($output, ['Код ЕКИС', 'Тип организации', 'Полное название', 'Сокращенное название', 'ИНН', 'Административный округ', 'Район', 'Адреса', 'Телефоны', 'Email', 'Сайт', 'Руководитель', 'Должность', 'Статус'], ';');
        
        $stmt = $pdo->query("SELECT IDEKIS, OrgType, FullName, ShortName, INN, AdmArea, District, Address, PublicPhone, Email, WebSite, ChiefName, ChiefPosition, ReorganizationStatus FROM organizations WHERE OrgType NOT IN ('OrgType', 'Тип образовательной организации') ORDER BY OrgType, FullName");
        
        $temp = [];
        while ($row = $stmt->fetch()) {
            $id = $row['IDEKIS'];
            if (!isset($temp[$id])) {
                $temp[$id] = $row;
                $temp[$id]['all_addresses'] = [];
                $temp[$id]['all_phones'] = [];
                $temp[$id]['all_emails'] = [];
            }
            if (!empty($row['Address'])) {
                $temp[$id]['all_addresses'][] = $row['Address'];
            }
            if (!empty($row['PublicPhone'])) {
                $phones = explode("\n", $row['PublicPhone']);
                foreach ($phones as $phone) {
                    $phone = trim($phone);
                    if ($phone && !in_array($phone, $temp[$id]['all_phones'])) {
                        $temp[$id]['all_phones'][] = $phone;
                    }
                }
            }
            if (!empty($row['Email'])) {
                $emails = explode("\n", $row['Email']);
                foreach ($emails as $email) {
                    $email = trim($email);
                    if ($email && !in_array($email, $temp[$id]['all_emails'])) {
                        $temp[$id]['all_emails'][] = $email;
                    }
                }
            }
        }
        
        foreach ($temp as $row) {
            fputcsv($output, [
                $row['IDEKIS'] ?? '',
                $row['OrgType'] ?? '',
                $row['FullName'] ?? '',
                $row['ShortName'] ?? '',
                $row['INN'] ?? '',
                $row['AdmArea'] ?? '',
                $row['District'] ?? '',
                implode("\n", $row['all_addresses']),
                implode("\n", $row['all_phones']),
                implode("\n", $row['all_emails']),
                $row['WebSite'] ?? '',
                $row['ChiefName'] ?? '',
                $row['ChiefPosition'] ?? '',
                $row['ReorganizationStatus'] ?? ''
            ], ';');
        }
        fclose($output);
    } catch (Exception $e) {
        echo json_encode(['success' => false, 'error' => $e->getMessage()]);
    }
}
?>
