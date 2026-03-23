// app.js
const API_URL = 'api.php';

let currentPage = 1;
let currentStats = null;
let chartInstances = {};
let allOrganizations = [];
let districtsList = [];
let selectedDistrict = null;
let perPage = 9;
let currentSearchResults = [];

// Переменные для работы с SVG картой
let svgMap = null;
let mapZoomLevel = 1;
let mapTranslateX = 0;
let mapTranslateY = 0;
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;
let initialTranslateX = 0;
let initialTranslateY = 0;

// СООТВЕТСТВИЕ ЭЛЕМЕНТОВ АДМИНИСТРАТИВНЫМ ОКРУГАМ
const DISTRICT_ELEMENT_MAPPING = {
    "Центральный": [
        '_116141192', '_116153176', '_116154856', '_116136280', '_116132824', '_116141992',
        '_116150400', '_116151288', '_116139744', '_116134280'
    ],
    "Северный": [
        '_116470760', '_116471496', '_116465832', '_116477712', '_116478864', '_116480056', '_116479672', '_116474832',
        '_116474112', '_116473016', '_116477000', '_116475352', '_116469360', '_116467144', 'path3697', 'path3514'
    ],
    "Северо-Восточный": [
        '_116460064', '_116460808', '_116464480', '_116464864', '_116464096', '_116463712', '_116462080', '_116454240',
        '_116456856', '_116462824', '_116461696', 'path3516', 'path3518', 'path3508', 'path3512', 'path3510', 'path3520'
    ],
    "Восточный": [
        'path3496', '_116430264', '_116429544', '_116428928', '_116417448', '_116426616', '_116418848', '_116419232',
        '_116421624', '_116420856', 'path3319', 'path3321', 'path3498', 'path3500', 'path3502', 'path3504', 'path3506'
    ],
    "Юго-Восточный": [
        'pechatniki', '_116432648', '_116432264', 'path3424', 'path3426', 'path3699', 'path3486', 'path3440',
        'path3482', 'path3484', 'path3480', 'path3438'
    ],
    "Южный": [
        '_116440032', '_116442808', '_116441920', '_116444384', '_116447304', '_116450720', '_116449952',
        'path3428', 'path3464', 'path3466', 'path3450', 'path3468', 'path3908', 'path3474', 'path3472', 'path3470'
    ],
    "Юго-Западный": [
        '_116405360', '_116406160', '_116406840', 'path3444', 'path3446', 'path3448', 'path3462', 'path3452',
        'path3460', 'path3458', 'path3478', 'path3476'
    ],
    "Западный": [
        '_116156680', '_116174816', '_116161168', '_116163904', '_116019800', '_116022048', '_116165728', '_116396896',
        '_116392688', '_116399232', 'path3454', 'path3456', '_116157848'
    ],
    "Северо-Западный": [
        '_116490824', '_116495840', '_116496592', '_116497960', '_116498344', '_116487504', '_116489256', 'path3317'
    ],
    "Зеленоградский": [
        'path3682', 'path3686', 'path3684', 'path3688', 'path3690'
    ]
};

let districtElementsMap = new Map();

document.addEventListener('DOMContentLoaded', function () {
    console.log('🚀 Инициализация приложения...');
    initEventListeners();
    initMap();
    loadAllData();

    const perPageSelect = document.getElementById('perPage');
    if (perPageSelect) {
        perPageSelect.value = '9';
        perPage = 9;
    }

    setTimeout(function () {
        if (!currentStats) loadStatistics();
    }, 1000);
});

async function loadAllData() {
    try {
        console.log('📦 Загрузка всех данных...');
        await loadDashboardData();
        await loadDistrictsForFilters();
        await loadOrganizations();
        await loadStatistics();
        console.log('✅ Все данные загружены успешно');
    } catch (error) {
        console.error('❌ Ошибка загрузки данных:', error);
        showError('Не удалось загрузить данные');
    }
}

async function loadDashboardData() {
    try {
        const response = await fetch(`${API_URL}?action=get_stats`);
        if (!response.ok) throw new Error('Ошибка сети');
        const data = await response.json();
        if (data.success) {
            document.getElementById('totalOrganizations').textContent = data.total || 0;
            document.getElementById('professionalCount').textContent = data.professional || 0;
            document.getElementById('additionalCount').textContent = data.additional || 0;
            currentStats = data;
            addStatCardClickHandlers();
        } else {
            throw new Error(data.error || 'Ошибка сервера');
        }
    } catch (error) {
        console.error('❌ Ошибка загрузки данных дашборда:', error);
        document.getElementById('totalOrganizations').textContent = '0';
        document.getElementById('professionalCount').textContent = '0';
        document.getElementById('additionalCount').textContent = '0';
        showNotification('Ошибка загрузки данных', 'error');
    }
}

function addStatCardClickHandlers() {
    const totalCard = document.querySelector('.stat-total');
    if (totalCard) {
        totalCard.style.cursor = 'pointer';
        totalCard.addEventListener('click', () => {
            document.getElementById('organizations').scrollIntoView({ behavior: 'smooth' });
        });
    }
    const professionalCard = document.querySelector('.stat-professional');
    if (professionalCard) {
        professionalCard.style.cursor = 'pointer';
        professionalCard.addEventListener('click', () => {
            const typeFilter = document.getElementById('typeFilter');
            if (typeFilter) {
                typeFilter.value = 'профессиональная';
                applyFilters();
            }
            document.getElementById('organizations').scrollIntoView({ behavior: 'smooth' });
        });
    }
    const additionalCard = document.querySelector('.stat-additional');
    if (additionalCard) {
        additionalCard.style.cursor = 'pointer';
        additionalCard.addEventListener('click', () => {
            const typeFilter = document.getElementById('typeFilter');
            if (typeFilter) {
                typeFilter.value = 'дополнительного';
                applyFilters();
            }
            document.getElementById('organizations').scrollIntoView({ behavior: 'smooth' });
        });
    }
    const districtsCard = document.querySelector('.stat-districts');
    if (districtsCard) {
        districtsCard.style.cursor = 'pointer';
        districtsCard.addEventListener('click', () => {
            document.getElementById('map').scrollIntoView({ behavior: 'smooth' });
        });
    }
}

async function loadDistrictsForFilters() {
    try {
        const response = await fetch(`${API_URL}?action=get_districts`);
        if (!response.ok) throw new Error('Ошибка сети');
        const data = await response.json();
        if (data.success && data.districts) {
            districtsList = data.districts;
            const filters = ['districtFilter', 'searchDistrict'];
            filters.forEach(filterId => {
                const filter = document.getElementById(filterId);
                if (filter) {
                    filter.innerHTML = '<option value="">Все округа</option>' +
                        districtsList.map(district => {
                            const shortName = district.replace(' административный округ', '');
                            return `<option value="${district}">${shortName}</option>`;
                        }).join('');
                }
            });
        }
    } catch (error) {
        console.error('Ошибка загрузки списка округов:', error);
        showNotification('Ошибка загрузки списка округов', 'error');
    }
}

// ИНИЦИАЛИЗАЦИЯ КАРТЫ
async function initMap() {
    const container = document.getElementById('moscowMapContainer');
    const loadingIndicator = document.getElementById('map-loading');
    if (!container) return;

    try {
        console.log('🗺️ Загрузка SVG карты...');
        const response = await fetch('karta.svg');
        if (!response.ok) throw new Error(`Ошибка загрузки карты: ${response.status}`);
        const svgText = await response.text();

        container.innerHTML = svgText;
        svgMap = container.querySelector('svg');

        if (!svgMap) throw new Error('Не удалось найти SVG элемент');

        svgMap.removeAttribute('width');
        svgMap.removeAttribute('height');
        const viewBox = svgMap.getAttribute('viewBox') || '0 0 1066.49 1207.48';
        svgMap.setAttribute('viewBox', viewBox);
        svgMap.style.width = '85%';
        svgMap.style.height = 'auto';
        svgMap.style.maxWidth = '750px';
        svgMap.style.minWidth = '300px';
        svgMap.style.display = 'block';
        svgMap.style.margin = '0 auto';
        svgMap.style.cursor = 'grab';
        svgMap.style.transition = 'transform 0.1s ease-out';

        if (loadingIndicator) loadingIndicator.style.display = 'none';

        console.log('🗺️ Группировка элементов по административным округам...');
        groupElementsByDistrict();
        setupMapDragEvents();

        console.log('✅ Карта успешно загружена и настроена');

        let totalElements = 0;
        for (const [district, elements] of districtElementsMap) {
            totalElements += elements.length;
            console.log(`Округ "${district}": найдено ${elements.length} элементов`);
        }
        console.log(`Всего найдено элементов: ${totalElements}`);

        const oldMapControls = document.querySelector('.map-controls');
        if (oldMapControls) oldMapControls.style.display = 'none';

        const mapTools = document.querySelector('.map-tools');
        if (mapTools) mapTools.style.display = 'none';

        const mapContainer = document.querySelector('.map-visualization');
        if (mapContainer) {
            mapContainer.style.display = 'flex';
            mapContainer.style.justifyContent = 'center';
            mapContainer.style.alignItems = 'center';
        }

    } catch (error) {
        console.error('❌ Ошибка загрузки карты:', error);
        if (loadingIndicator) {
            loadingIndicator.innerHTML = `<div class="error-container"><i class="fas fa-exclamation-triangle fa-2x"></i><p>Не удалось загрузить карту: ${error.message}</p><button onclick="initMap()" class="btn btn-primary">Повторить</button></div>`;
        }
    }
}

function groupElementsByDistrict() {
    if (!svgMap) return;
    districtElementsMap.clear();

    for (const [districtName, elementIds] of Object.entries(DISTRICT_ELEMENT_MAPPING)) {
        const elements = [];
        for (const elementId of elementIds) {
            if (!elementId || elementId === '') continue;
            let element = svgMap.querySelector(`#${elementId}`);
            if (!element) element = svgMap.querySelector(`[id="${elementId}"]`);
            if (element) elements.push(element);
        }
        districtElementsMap.set(districtName, elements);
    }
    setupDistrictInteractivity();
}

function setupDistrictInteractivity() {
    let totalInteractive = 0;
    for (const [districtName, elements] of districtElementsMap) {
        if (elements.length === 0) continue;
        elements.forEach(element => {
            setupElementInteractivity(element, districtName);
            totalInteractive++;
        });
    }
    console.log(`✅ Активировано интерактивных элементов: ${totalInteractive}`);
}

function setupElementInteractivity(element, districtName) {
    element.setAttribute('data-district', districtName);
    element.style.cursor = 'pointer';
    element.style.transition = 'all 0.2s ease';

    const originalFill = element.getAttribute('fill') || '';
    const originalStroke = element.getAttribute('stroke') || '';
    const originalStrokeWidth = element.getAttribute('stroke-width') || '';

    element.setAttribute('data-original-fill', originalFill);
    element.setAttribute('data-original-stroke', originalStroke);
    element.setAttribute('data-original-stroke-width', originalStrokeWidth);

    element.addEventListener('click', (e) => {
        e.stopPropagation();
        selectDistrict(districtName);
    });

    element.addEventListener('mouseenter', () => {
        if (element.getAttribute('data-district') !== selectedDistrict) {
            highlightDistrict(districtName, true);
        }
    });

    element.addEventListener('mouseleave', () => {
        if (element.getAttribute('data-district') !== selectedDistrict) {
            highlightDistrict(districtName, false);
        }
    });
}

function highlightDistrict(districtName, highlight) {
    const elements = districtElementsMap.get(districtName);
    if (!elements) return;

    elements.forEach(element => {
        if (highlight) {
            element.style.filter = 'brightness(0.85)';
            element.style.stroke = '#e74c3c';
            element.style.strokeWidth = '3';
        } else {
            element.style.filter = '';
            const origStroke = element.getAttribute('data-original-stroke') || '';
            const origWidth = element.getAttribute('data-original-stroke-width') || '';
            element.style.stroke = origStroke;
            element.style.strokeWidth = origWidth;
        }
    });
}

function setupMapDragEvents() {
    if (!svgMap) return;

    svgMap.addEventListener('mousedown', (e) => {
        const target = e.target;
        if (target === svgMap || target.parentElement === svgMap ||
            (target.tagName !== 'path' && target.tagName !== 'polygon' && target.tagName !== 'rect')) {
            isDragging = true;
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            initialTranslateX = mapTranslateX;
            initialTranslateY = mapTranslateY;
            svgMap.style.cursor = 'grabbing';
            e.preventDefault();
        }
    });

    window.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;
        mapTranslateX = initialTranslateX + dx;
        mapTranslateY = initialTranslateY + dy;
        applyMapTransform();
    });

    window.addEventListener('mouseup', () => {
        if (isDragging) {
            isDragging = false;
            svgMap.style.cursor = 'grab';
        }
    });
}

function zoomInMap() {
    if (!svgMap) return;
    mapZoomLevel *= 1.2;
    if (mapZoomLevel > 5) mapZoomLevel = 5;
    applyMapTransform();
}

function zoomOutMap() {
    if (!svgMap) return;
    mapZoomLevel /= 1.2;
    if (mapZoomLevel < 1) mapZoomLevel = 1;
    applyMapTransform();
}

function resetZoomMap() {
    if (!svgMap) return;
    mapZoomLevel = 1;
    mapTranslateX = 0;
    mapTranslateY = 0;
    applyMapTransform();
}

function applyMapTransform() {
    if (!svgMap) return;
    svgMap.style.transform = `translate(${mapTranslateX}px, ${mapTranslateY}px) scale(${mapZoomLevel})`;
}

function selectDistrict(districtName) {
    console.log(`🗺️ Выбран округ: ${districtName}`);

    if (selectedDistrict) {
        highlightDistrict(selectedDistrict, false);
    }

    selectedDistrict = districtName;
    highlightDistrict(districtName, true);
    const elements = districtElementsMap.get(districtName);
    if (elements) {
        elements.forEach(element => {
            element.style.filter = 'brightness(0.7)';
        });
    }

    updateMapInfo();

    const districtFilter = document.getElementById('districtFilter');
    if (districtFilter) {
        districtFilter.value = districtName + ' административный округ';
        currentPage = 1;
        loadOrganizations();
    }
}

function goToMapAndSelectDistrict(districtName) {
    document.getElementById('map').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => {
        selectDistrict(districtName);
    }, 300);
}

async function updateMapInfo() {
    const infoContainer = document.getElementById('districtInfo');
    if (!selectedDistrict) {
        infoContainer.innerHTML = `<div class="info-placeholder"><i class="fas fa-mouse-pointer fa-2x"></i><p>Выберите округ на карте для просмотра информации</p></div>`;
        return;
    }
    try {
        const response = await fetch(`${API_URL}?action=get_district_stats&district=${encodeURIComponent(selectedDistrict)}`);
        const data = await response.json();

        const districtInfo = {
            'Центральный': { area: '66.2 км²', population: '~780 тыс.', density: 'высокая', founded: '1917', metro: '30+ станций' },
            'Северный': { area: '113.7 км²', population: '~1.15 млн', density: 'средняя', founded: '1917', metro: '25+ станций' },
            'Северо-Восточный': { area: '101.9 км²', population: '~1.4 млн', density: 'высокая', founded: '1917', metro: '20+ станций' },
            'Восточный': { area: '154.8 км²', population: '~1.5 млн', density: 'средняя', founded: '1917', metro: '15+ станций' },
            'Юго-Восточный': { area: '117.6 км²', population: '~1.3 млн', density: 'средняя', founded: '1917', metro: '12+ станций' },
            'Южный': { area: '131.8 км²', population: '~1.75 млн', density: 'высокая', founded: '1917', metro: '18+ станций' },
            'Юго-Западный': { area: '111.4 км²', population: '~1.4 млн', density: 'высокая', founded: '1917', metro: '22+ станций' },
            'Западный': { area: '153.0 км²', population: '~1.3 млн', density: 'средняя', founded: '1917', metro: '20+ станций' },
            'Северо-Западный': { area: '93.3 км²', population: '~1.0 млн', density: 'средняя', founded: '1917', metro: '10+ станций' },
            'Зеленоградский': { area: '37.2 км²', population: '~240 тыс.', density: 'низкая', founded: '1958', metro: 'МЦД' }
        };

        const info = districtInfo[selectedDistrict] || { area: 'н/д', population: 'н/д', density: 'н/д', founded: 'н/д', metro: 'н/д' };

        if (data.success) {
            infoContainer.innerHTML = `
                <div class="district-details">
                    <h5>${selectedDistrict} административный округ</h5>
                    <div class="district-stats">
                        <div class="stat-item"><span class="stat-label">Всего организаций:</span><span class="stat-value">${data.total || 0}</span></div>
                        <div class="stat-item"><span class="stat-label">Профессиональные:</span><span class="stat-value">${data.professional || 0}</span></div>
                        <div class="stat-item"><span class="stat-label">Дополнительные:</span><span class="stat-value">${data.additional || 0}</span></div>
                        <div class="stat-item"><span class="stat-label">Действующие:</span><span class="stat-value">${data.active || 0}</span></div>
                    </div>
                    <div class="district-additional-info">
                        <h6><i class="fas fa-chart-line"></i> Общая информация об округе</h6>
                        <p><span class="info-label"><i class="fas fa-map"></i> Площадь:</span><span class="info-value">${info.area}</span></p>
                        <p><span class="info-label"><i class="fas fa-users"></i> Население:</span><span class="info-value">${info.population}</span></p>
                        <p><span class="info-label"><i class="fas fa-building"></i> Плотность застройки:</span><span class="info-value">${info.density}</span></p>
                        <p><span class="info-label"><i class="fas fa-calendar-alt"></i> Год образования:</span><span class="info-value">${info.founded}</span></p>
                        <p><span class="info-label"><i class="fas fa-subway"></i> Метро и МЦД:</span><span class="info-value">${info.metro}</span></p>
                    </div>
                    <button onclick="showDistrictOrganizations('${selectedDistrict}')" class="btn btn-primary" style="margin-top: 15px; width: 100%;"><i class="fas fa-list"></i> Показать организации округа</button>
                </div>
            `;
        } else {
            throw new Error(data.error);
        }
    } catch (error) {
        console.error('Ошибка загрузки информации об округе:', error);
        infoContainer.innerHTML = `<div class="district-details"><h5>${selectedDistrict}</h5><p class="error-message">Не удалось загрузить данные</p><button onclick="showDistrictOrganizations('${selectedDistrict}')" class="btn btn-primary"><i class="fas fa-list"></i> Показать организации</button></div>`;
    }
}

function resetMap() {
    if (selectedDistrict) {
        highlightDistrict(selectedDistrict, false);
        selectedDistrict = null;
    }
    updateMapInfo();
    resetZoomMap();
}

function showDistrictOrganizations(districtName) {
    const districtFilter = document.getElementById('districtFilter');
    if (districtFilter) {
        districtFilter.value = districtName + ' административный округ';
    }
    currentPage = 1;
    loadOrganizations();
    document.getElementById('organizations').scrollIntoView({ behavior: 'smooth' });
}

async function loadOrganizations() {
    const container = document.getElementById('organizationsList');
    if (container) container.innerHTML = `<div class="loading-container"><div class="spinner"></div><p>Загрузка списка организаций...</p></div>`;
    try {
        const districtFilter = document.getElementById('districtFilter')?.value || '';
        const typeFilter = document.getElementById('typeFilter')?.value || '';
        const statusFilter = document.getElementById('statusFilter')?.value || '';
        let url = `${API_URL}?action=get_organizations&page=${currentPage}&limit=${perPage}`;
        if (districtFilter) url += `&district=${encodeURIComponent(districtFilter)}`;
        if (typeFilter) url += `&type=${encodeURIComponent(typeFilter)}`;
        if (statusFilter) url += `&status=${encodeURIComponent(statusFilter)}`;
        const response = await fetch(url);
        if (!response.ok) throw new Error('Ошибка сети');
        const data = await response.json();
        if (data.success) {
            allOrganizations = data.data;
            displayOrganizations(data.data);
            if (data.total !== undefined) updatePagination(data.total, data.pages || 1);
        } else {
            throw new Error(data.error || 'Ошибка сервера');
        }
    } catch (error) {
        console.error('Ошибка загрузки организаций:', error);
        if (container) container.innerHTML = `<div class="error-container"><i class="fas fa-exclamation-triangle fa-2x"></i><p>Не удалось загрузить список организаций</p><button onclick="loadOrganizations()" class="btn btn-primary"><i class="fas fa-redo"></i> Повторить попытку</button></div>`;
        showNotification('Ошибка загрузки организаций', 'error');
    }
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getDisplayAddress(org) {
    let address = org.LegalAddress || 'Адрес не указан';
    if (org.InstitutionsAddresses && org.InstitutionsAddresses !== org.LegalAddress) {
        const lines = org.InstitutionsAddresses.split('\n');
        if (lines.length > 0 && lines[0]) {
            address = lines[0];
        }
    }
    return address;
}

function displayOrganizations(organizations) {
    const container = document.getElementById('organizationsList');
    if (!container) return;
    if (!organizations || organizations.length === 0) {
        container.innerHTML = `<div class="empty-state"><i class="fas fa-search fa-3x"></i><p>Организации не найдены</p><button onclick="clearFilters()" class="btn btn-primary">Очистить фильтры</button></div>`;
        return;
    }
    let html = '<div class="organizations-grid">';
    organizations.forEach(org => {
        const orgId = org.IDEKIS;
        const isProfessional = org.OrgType && org.OrgType.includes('профессиональная');
        const orgType = isProfessional ? 'Профессиональная' : (org.OrgType && org.OrgType.includes('дополнительного') ? 'Дополнительная' : 'Образовательная');
        let district = 'Не указан';
        if (org.InstitutionsAddresses) {
            const districts = ['Центральный', 'Северный', 'Северо-Восточный', 'Восточный', 'Юго-Восточный', 'Южный', 'Юго-Западный', 'Западный', 'Северо-Западный', 'Зеленоградский'];
            for (const dist of districts) {
                if (org.InstitutionsAddresses.includes(dist)) {
                    district = dist;
                    break;
                }
            }
        }
        const address = getDisplayAddress(org);
        const addressShort = address.length > 50 ? address.substring(0, 50) + '...' : address;
        html += `<div class="organization-card" onclick="showOrganization('${orgId}')">
            <div class="org-card-header">
                <h4>${escapeHtml(org.ShortName || (org.FullName ? org.FullName.substring(0, 60) : 'Без названия'))}</h4>
                <span class="org-type-badge ${isProfessional ? 'professional' : 'additional'}">${orgType}</span>
            </div>
            <div class="org-card-body">
                <div class="org-info-item"><i class="fas fa-map-marker-alt"></i><span>${escapeHtml(addressShort)}</span></div>
                ${org.PublicPhone ? `<div class="org-info-item"><i class="fas fa-phone"></i><span>${escapeHtml(org.PublicPhone.split('\n')[0])}</span></div>` : ''}
                ${org.Email ? `<div class="org-info-item"><i class="fas fa-envelope"></i><span>${escapeHtml(org.Email.split('\n')[0])}</span></div>` : ''}
                <div class="org-info-item"><i class="fas fa-map-pin"></i><span>${escapeHtml(district)}</span></div>
            </div>
            <div class="org-card-footer">
                <div class="org-id">Код: ${escapeHtml(org.IDEKIS || 'Н/Д')}</div>
                <div class="org-status ${org.ReorganizationStatus === 'действующее' ? 'active' : 'inactive'}">${escapeHtml(org.ReorganizationStatus || 'Статус не указан')}</div>
            </div>
        </div>`;
    });
    html += '</div>';
    container.innerHTML = html;
}

async function loadStatistics() {
    console.log('📊 loadStatistics: НАЧАЛО загрузки...');
    try {
        const response = await fetch(`${API_URL}?action=get_stats`);
        if (!response.ok) throw new Error('Ошибка сети: ' + response.status);
        const data = await response.json();
        if (data.success) {
            currentStats = data;
            updateGeneralStats(data);
            updateTopDistricts(data);
            createCharts(data);
            updateStatsTable(data);
            console.log('✅ loadStatistics: ВСЕ ОБНОВЛЕНО УСПЕШНО!');
        } else {
            throw new Error(data.error || 'Ошибка сервера');
        }
    } catch (error) {
        console.error('❌ Ошибка загрузки статистики:', error);
        showNotification('Ошибка загрузки статистики: ' + error.message, 'error');
    }
}

function updateGeneralStats(data) {
    const total = data.total || 0, professional = data.professional || 0, additional = data.additional || 0, active = data.active || 0, withWebsite = data.withWebsite || 0;
    const totalOrgStat = document.getElementById('totalOrganizationsStat');
    if (totalOrgStat) totalOrgStat.textContent = total;
    const professionalCountStat = document.getElementById('professionalCountStat');
    if (professionalCountStat) professionalCountStat.textContent = professional;
    const additionalCountStat = document.getElementById('additionalCountStat');
    if (additionalCountStat) additionalCountStat.textContent = additional;
    const activeCountStat = document.getElementById('activeCountStat');
    if (activeCountStat) activeCountStat.textContent = active;
    const websiteCountStat = document.getElementById('websiteCountStat');
    if (websiteCountStat) websiteCountStat.textContent = withWebsite;

    const totalOrganizations = document.getElementById('totalOrganizations');
    if (totalOrganizations) totalOrganizations.textContent = total;
    const professionalCount = document.getElementById('professionalCount');
    if (professionalCount) professionalCount.textContent = professional;
    const additionalCount = document.getElementById('additionalCount');
    if (additionalCount) additionalCount.textContent = additional;

    const professionalPercent = total > 0 ? Math.round((professional / total) * 100) : 0;
    const additionalPercent = total > 0 ? Math.round((additional / total) * 100) : 0;
    const activePercent = total > 0 ? Math.round((active / total) * 100) : 0;
    const websitePercent = total > 0 ? Math.round((withWebsite / total) * 100) : 0;

    const professionalPercentEl = document.getElementById('professionalPercent');
    if (professionalPercentEl) professionalPercentEl.textContent = `${professionalPercent}%`;
    const additionalPercentEl = document.getElementById('additionalPercent');
    if (additionalPercentEl) additionalPercentEl.textContent = `${additionalPercent}%`;
    const activePercentEl = document.getElementById('activePercent');
    if (activePercentEl) activePercentEl.textContent = `${activePercent}%`;
    const websitePercentEl = document.getElementById('websitePercent');
    if (websitePercentEl) websitePercentEl.textContent = `${websitePercent}%`;
}

function updateTopDistricts(data) {
    const container = document.getElementById('topDistricts');
    if (!container || !data.districts) return;
    const sortedDistricts = Object.entries(data.districts).sort(([, a], [, b]) => b.total - a.total).slice(0, 5);
    const total = data.total || 1;
    let html = '<div class="top-districts-grid">';
    sortedDistricts.forEach(([name, stats], index) => {
        const percent = Math.round((stats.total / total) * 100);
        const rankClass = `rank-${index + 1}`;
        html += `<div class="top-district-card" onclick="goToMapAndSelectDistrict('${name}')">
            <div class="top-district-rank ${rankClass}">${index + 1}</div>
            <div class="top-district-name" title="${escapeHtml(name)}">${escapeHtml(name)}</div>
            <div class="top-district-count">${stats.total}</div>
            <div class="top-district-percent">${percent}%</div>
        </div>`;
    });
    html += '</div>';
    container.innerHTML = html;
}

function createCharts(data) {
    if (chartInstances.districts) chartInstances.districts.destroy();
    const districtsCtx = document.getElementById('districtsChart');
    if (districtsCtx && data.districts) {
        const sortedDistricts = Object.entries(data.districts).sort(([, a], [, b]) => b.total - a.total);
        chartInstances.districts = new Chart(districtsCtx, {
            type: 'bar',
            data: {
                labels: sortedDistricts.map(([name]) => name),
                datasets: [{
                    label: 'Количество организаций',
                    data: sortedDistricts.map(([, stats]) => stats.total),
                    backgroundColor: sortedDistricts.map(([name]) => data.districts[name].color || '#3498db'),
                    borderWidth: 1,
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, title: { display: true, text: 'Количество организаций' } },
                    x: { title: { display: true, text: 'Административные округа' }, ticks: { maxRotation: 45, minRotation: 45 } }
                }
            }
        });
    }

    const typesContainer = document.getElementById('typesChartContainer');
    if (typesContainer && data.types && data.types.length > 0) {
        const total = data.types.reduce((sum, t) => sum + t.count, 0);
        let html = '<div class="types-horizontal-container">';
        data.types.forEach(type => {
            const percent = total > 0 ? Math.round((type.count / total) * 100) : 0;
            let color = '#95a5a6', icon = 'fa-chart-simple';
            if (type.type === 'Профессиональные') { color = '#3498db'; icon = 'fa-graduation-cap'; }
            else if (type.type === 'Дополнительные') { color = '#2ecc71'; icon = 'fa-book'; }
            else if (type.type === 'Общеобразовательные') { color = '#e74c3c'; icon = 'fa-school'; }
            else if (type.type === 'Дошкольные') { color = '#f39c12'; icon = 'fa-child'; }
            html += `<div class="type-bar-item">
                <div class="type-bar-header">
                    <div class="type-name"><i class="fas ${icon}" style="color: ${color}"></i><span>${escapeHtml(type.type)}</span></div>
                    <div class="type-stats"><strong>${type.count}</strong> (${percent}%)</div>
                </div>
                <div class="type-bar-wrapper">
                    <div class="type-bar-fill" style="width: ${percent}%; background: linear-gradient(90deg, ${color}, ${color}dd);">${percent > 15 ? percent + '%' : ''}</div>
                </div>
            </div>`;
        });
        html += '</div>';
        typesContainer.innerHTML = html;
    }
}

function updateStatsTable(data) {
    const tbody = document.getElementById('statsTableBody');
    if (!tbody || !data.districts) return;
    const districtColors = { 'Центральный': '#3498db', 'Северный': '#2ecc71', 'Северо-Восточный': '#e74c3c', 'Восточный': '#f39c12', 'Юго-Восточный': '#9b59b6', 'Южный': '#1abc9c', 'Юго-Западный': '#34495e', 'Западный': '#e67e22', 'Северо-Западный': '#95a5a6', 'Зеленоградский': '#27ae60' };
    const districtAreas = { 'Центральный': 66.2, 'Северный': 113.7, 'Северо-Восточный': 101.9, 'Восточный': 154.8, 'Юго-Восточный': 117.6, 'Южный': 131.8, 'Юго-Западный': 111.4, 'Западный': 153.0, 'Северо-Западный': 93.3, 'Зеленоградский': 37.2 };
    const districtPopulation = { 'Центральный': '780 тыс.', 'Северный': '1.15 млн', 'Северо-Восточный': '1.4 млн', 'Восточный': '1.5 млн', 'Юго-Восточный': '1.3 млн', 'Южный': '1.75 млн', 'Юго-Западный': '1.4 млн', 'Западный': '1.3 млн', 'Северо-Западный': '1.0 млн', 'Зеленоградский': '240 тыс.' };
    const sortedDistricts = Object.entries(data.districts).sort(([, a], [, b]) => b.total - a.total);
    const maxDensity = Math.max(...sortedDistricts.map(([name, stats]) => (stats.total / (districtAreas[name] || 100)) * 100));

    let html = '';
    sortedDistricts.forEach(([name, stats], idx) => {
        const color = districtColors[name] || '#3498db';
        const density = (stats.total / (districtAreas[name] || 100)) * 100;
        const densityPercent = maxDensity > 0 ? (density / maxDensity) * 100 : 0;

        html += `
            <tr>
                <td><div class="district-cell"><div class="district-color" style="background-color: ${color}"></div><span>${escapeHtml(name)}</span></div></td>
                <td><span class="highlight-cell">${stats.total || 0}</span></td>
                <td>${stats.professional || 0}</td>
                <td>${stats.additional || 0}</td>
                <td>${stats.active || 0}</td>
                <td class="density-cell"><div><span class="density-value">${density.toFixed(2)}</span><span class="density-label">орг/100 км²</span></div><div class="density-bar"><div class="density-fill" style="width: ${densityPercent}%"></div></div></td>
                <td><div class="info-cell"><i class="fas fa-users"></i> ${districtPopulation[name]}</div></td>
            </tr>
        `;
    });
    tbody.innerHTML = html;
}

function sortOrganizations() {
    const sortBy = document.getElementById('sortBy').value;
    if (!allOrganizations || allOrganizations.length === 0) return;
    let sortedOrganizations = [...allOrganizations];
    if (sortBy === 'name_asc') sortedOrganizations.sort((a, b) => (a.ShortName || a.FullName || '').localeCompare(b.ShortName || b.FullName || ''));
    else if (sortBy === 'name_desc') sortedOrganizations.sort((a, b) => (b.ShortName || b.FullName || '').localeCompare(a.ShortName || a.FullName || ''));
    else if (sortBy === 'district_asc') sortedOrganizations.sort((a, b) => getDistrictFromAddress(a.InstitutionsAddresses).localeCompare(getDistrictFromAddress(b.InstitutionsAddresses)));
    displayOrganizations(sortedOrganizations);
}

function getDistrictFromAddress(address) {
    if (!address) return 'Не указан';
    const districts = ['Центральный', 'Северный', 'Северо-Восточный', 'Восточный', 'Юго-Восточный', 'Южный', 'Юго-Западный', 'Западный', 'Северо-Западный', 'Зеленоградский'];
    for (const dist of districts) if (address.includes(dist)) return dist;
    return 'Не указан';
}

function applyFilters() { currentPage = 1; loadOrganizations(); showNotification('Фильтры применены', 'success'); }
function clearFilters() { document.getElementById('districtFilter').value = ''; document.getElementById('typeFilter').value = ''; document.getElementById('statusFilter').value = ''; applyFilters(); }

async function performSearch() {
    const searchQuery = document.getElementById('globalSearchInput').value;
    const district = document.getElementById('searchDistrict').value;
    const type = document.getElementById('searchType').value;
    const status = document.getElementById('searchStatus').value;
    const hasWebsite = document.getElementById('searchHasWebsite').value;

    const resultsContainer = document.getElementById('searchResultsContainer');

    if (!searchQuery && !district && !type && !status && !hasWebsite) {
        showNotification('Введите поисковый запрос или выберите фильтры', 'warning');
        return;
    }

    if (resultsContainer) resultsContainer.innerHTML = `<div class="loading-container"><div class="spinner"></div><p>Выполняется поиск по базе данных...</p></div>`;

    try {
        let url = `${API_URL}?action=advanced_search`;
        const params = [];

        if (searchQuery) {
            params.push(`name=${encodeURIComponent(searchQuery)}`);
        }
        if (district) params.push(`district=${encodeURIComponent(district)}`);
        if (type) params.push(`type=${encodeURIComponent(type)}`);
        if (status) params.push(`status=${encodeURIComponent(status)}`);
        if (hasWebsite) params.push(`website=${hasWebsite}`);

        if (params.length > 0) url += '&' + params.join('&');

        const response = await fetch(url);
        if (!response.ok) throw new Error('Ошибка сети');
        const data = await response.json();
        currentSearchResults = data.results || [];
        const exportBtn = document.getElementById('exportResultsBtn');
        if (exportBtn) exportBtn.disabled = !(data.success && data.results && data.results.length > 0);
        displaySearchResults(data);

        if (data.success && data.results && data.results.length > 0) {
            showNotification(`Найдено ${data.results.length} организаций`, 'success');
        } else {
            showNotification('По вашему запросу ничего не найдено', 'info');
        }
    } catch (error) {
        console.error('Ошибка выполнения поиска:', error);
        if (resultsContainer) resultsContainer.innerHTML = `<div class="error-container"><i class="fas fa-exclamation-triangle fa-2x"></i><p>Ошибка при выполнении поиска: ${error.message}</p><button onclick="performSearch()" class="btn btn-primary">Повторить попытку</button></div>`;
        showNotification('Ошибка выполнения поиска', 'error');
    }
}

function displaySearchResults(data) {
    const countElement = document.getElementById('searchResultsCount');
    const resultsContainer = document.getElementById('searchResultsContainer');
    if (!countElement || !resultsContainer) return;

    if (data.success && data.results && data.results.length > 0) {
        countElement.innerHTML = `<strong>Найдено: ${data.count} организаций</strong>`;
        let html = '<div class="search-results-grid">';
        data.results.forEach(org => {
            const orgId = org.IDEKIS;
            const isProfessional = org.OrgType && org.OrgType.includes('профессиональная');
            const orgType = isProfessional ? 'Профессиональная' : (org.OrgType && org.OrgType.includes('дополнительного') ? 'Дополнительная' : 'Образовательная');
            const address = getDisplayAddress(org);
            html += `<div class="search-result-card" onclick="showOrganization('${orgId}')">
                <div class="result-card-header">
                    <h5>${escapeHtml(org.ShortName || (org.FullName ? org.FullName.substring(0, 50) : 'Без названия'))}</h5>
                    <span class="result-type ${isProfessional ? 'professional' : 'additional'}">${orgType}</span>
                </div>
                <div class="result-card-body">
                    <p><i class="fas fa-map-marker-alt"></i> ${escapeHtml(address)}</p>
                    ${org.PublicPhone ? `<p><i class="fas fa-phone"></i> ${escapeHtml(org.PublicPhone.split('\n')[0])}</p>` : ''}
                    ${org.Email ? `<p><i class="fas fa-envelope"></i> ${escapeHtml(org.Email.split('\n')[0])}</p>` : ''}
                    ${org.WebSite ? `<p><i class="fas fa-globe"></i> ${escapeHtml(org.WebSite)}</p>` : ''}
                </div>
                <div class="result-card-footer">
                    <small><i class="fas fa-hashtag"></i> Код: ${escapeHtml(org.IDEKIS || 'Н/Д')}</small>
                    <small><i class="fas fa-flag"></i> ${escapeHtml(org.ReorganizationStatus || 'Статус не указан')}</small>
                </div>
            </div>`;
        });
        html += '</div>';
        resultsContainer.innerHTML = html;
    } else {
        countElement.innerHTML = '<strong>Результаты поиска</strong>';
        resultsContainer.innerHTML = `<div class="empty-state">
            <i class="fas fa-search fa-3x"></i>
            <p>По вашему запросу ничего не найдено</p>
            <p class="empty-state-hint">Попробуйте изменить параметры поиска или ввести другой запрос</p>
            <button onclick="clearSearchFilters()" class="btn btn-primary" style="margin-top: 15px;">Очистить все фильтры</button>
        </div>`;
    }
}

function clearSearchFilters() {
    document.getElementById('globalSearchInput').value = '';
    document.getElementById('searchDistrict').value = '';
    document.getElementById('searchType').value = '';
    document.getElementById('searchStatus').value = '';
    document.getElementById('searchHasWebsite').value = '';
    document.getElementById('searchResultsCount').innerHTML = '<strong>Результаты поиска</strong>';
    document.getElementById('searchResultsContainer').innerHTML = `<div class="empty-state">
        <i class="fas fa-search fa-3x"></i>
        <p>Начните поиск организаций по всей базе данных</p>
        <p class="empty-state-hint">Введите название, адрес, телефон или используйте фильтры</p>
    </div>`;
    showNotification('Все фильтры очищены', 'info');
}

function exportToCSV() { window.location.href = `${API_URL}?action=export_csv`; }

function exportSearchResults() {
    if (!currentSearchResults || currentSearchResults.length === 0) {
        showNotification('Нет результатов для экспорта', 'warning');
        return;
    }
    const csvContent = "data:text/csv;charset=utf-8,\u0422\u0438\u043F,\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435,\u0410\u0434\u0440\u0435\u0441,\u0422\u0435\u043B\u0435\u0444\u043E\u043D,Email,\u0421\u0430\u0439\u0442,\u041A\u043E\u0434,\u0421\u0442\u0430\u0442\u0443\u0441\n" + currentSearchResults.map(org => `"${(org.OrgType || '').replace(/"/g, '""')}","${(org.ShortName || org.FullName || '').replace(/"/g, '""')}","${(getDisplayAddress(org)).replace(/"/g, '""')}","${(org.PublicPhone || '').replace(/"/g, '""')}","${(org.Email || '').replace(/"/g, '""')}","${(org.WebSite || '').replace(/"/g, '""')}","${org.IDEKIS || ''}","${org.ReorganizationStatus || ''}"`).join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `search_results_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotification('Результаты поиска экспортированы', 'success');
}

async function showOrganization(id) {
    try {
        const response = await fetch(`${API_URL}?action=get_organization&id=${encodeURIComponent(id)}`);
        if (!response.ok) throw new Error('Ошибка сети: ' + response.status);
        const data = await response.json();
        if (data.success && data.data) {
            displayOrganizationModal(data.data);
        } else {
            throw new Error(data.error || 'Организация не найдена');
        }
    } catch (error) {
        console.error('Ошибка загрузки организации:', error);
        showNotification('Не удалось загрузить информацию об организации: ' + error.message, 'error');
    }
}

function displayOrganizationModal(org) {
    const modalTitle = document.getElementById('modalTitle');
    const modalBody = document.getElementById('modalBody');
    if (!modalTitle || !modalBody) return;

    modalTitle.textContent = org.ShortName || org.FullName || 'Без названия';

    // Определяем тип организации
    const isProfessional = org.OrgType && org.OrgType.includes('профессиональная');
    let orgType = 'Образовательная организация';
    if (isProfessional) orgType = 'Профессиональная образовательная организация';
    else if (org.OrgType && org.OrgType.includes('дополнительного')) orgType = 'Организация дополнительного образования';
    else if (org.OrgType && org.OrgType.includes('общеобразовательная')) orgType = 'Общеобразовательная организация';
    else if (org.OrgType && org.OrgType.includes('дошкольная')) orgType = 'Дошкольная образовательная организация';

    // Функция для извлечения адресов из InstitutionsAddresses
    function extractAddressesFromString(text) {
        if (!text) return [];

        const lines = text.split('\n');
        const addresses = [];
        let currentAddress = '';

        for (let i = 0; i < lines.length; i++) {
            let line = lines[i].trim();
            if (!line) continue;

            // Если строка начинается с "Address:" - это начало нового адреса
            if (line.startsWith('Address:')) {
                // Сохраняем предыдущий адрес, если он есть
                if (currentAddress) {
                    addresses.push(currentAddress);
                }
                // Начинаем новый адрес, убирая префикс "Address:"
                currentAddress = line.substring(8).trim();
            }
            // Если это продолжение адреса (строка не начинается со служебного поля)
            else if (currentAddress && !line.startsWith('ChiefName:') &&
                !line.startsWith('ChiefPosition:') &&
                !line.startsWith('WebSite:') &&
                !line.startsWith('available_') &&
                !line.startsWith('IsOnBalance:') &&
                !line.startsWith('FullName:') &&
                !line.startsWith('AdmArea:') &&
                !line.startsWith('District:') &&
                !line.startsWith('PublicPhone:') &&
                !line.startsWith('Email:') &&
                !line.startsWith('Address:')) {
                // Это может быть продолжение адреса
                currentAddress += ' ' + line;
            }
            // Если встретили служебное поле, значит адрес закончился
            else if (currentAddress && (line.startsWith('ChiefName:') ||
                line.startsWith('PublicPhone:') ||
                line.startsWith('WebSite:') ||
                line.startsWith('Email:'))) {
                // Адрес уже сохранен, продолжаем без изменений
                continue;
            }
        }

        // Добавляем последний адрес
        if (currentAddress) {
            addresses.push(currentAddress);
        }

        // Очищаем каждый адрес от остатков служебных полей (на всякий случай)
        return addresses.map(addr => {
            // Обрезаем по первому вхождению служебного поля
            const patterns = [' ChiefName:', ' PublicPhone:', ' WebSite:', ' Email:', ' ChiefPosition:'];
            let cleanAddr = addr;
            for (const pattern of patterns) {
                const index = cleanAddr.indexOf(pattern);
                if (index !== -1) {
                    cleanAddr = cleanAddr.substring(0, index);
                    break;
                }
            }
            return cleanAddr.trim();
        });
    }

    // Функция для извлечения телефонов из PublicPhone
    function extractPhonesFromString(text) {
        if (!text) return [];

        const lines = text.split('\n');
        const phones = [];

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed === 'PublicPhone') continue;

            // Проверяем, что это похоже на телефон (содержит цифры)
            const hasDigits = /\d/.test(trimmed);
            if (hasDigits && !trimmed.startsWith('Email:') && !trimmed.startsWith('WebSite:')) {
                phones.push(trimmed);
            }
        }

        return [...new Set(phones)];
    }

    // Функция для извлечения email из Email
    function extractEmailsFromString(text) {
        if (!text) return [];

        const lines = text.split('\n');
        const emails = [];

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed === 'Email') continue;

            // Проверяем, что это похоже на email
            if (trimmed.includes('@') && (trimmed.includes('.') || trimmed.endsWith('.ru'))) {
                emails.push(trimmed);
            }
        }

        return [...new Set(emails)];
    }

    // Извлекаем адреса
    const addresses = extractAddressesFromString(org.InstitutionsAddresses);
    let mainAddress = '';
    let additionalAddresses = [];

    if (addresses.length > 0) {
        mainAddress = addresses[0];
        additionalAddresses = addresses.slice(1);
    }

    // Если адреса не найдены, пробуем LegalAddress
    if (!mainAddress && org.LegalAddress && org.LegalAddress !== 'LegalAddress' && !org.LegalAddress.includes(':')) {
        mainAddress = org.LegalAddress;
    }

    // Извлекаем телефоны
    let phones = extractPhonesFromString(org.PublicPhone);

    // Если телефоны не найдены, пробуем отдельное поле PublicPhone
    if (phones.length === 0 && org.PublicPhone && org.PublicPhone !== 'PublicPhone' && /\d/.test(org.PublicPhone)) {
        phones = [org.PublicPhone];
    }

    // Извлекаем email
    let emails = extractEmailsFromString(org.Email);

    // Если email не найден, пробуем отдельное поле Email
    if (emails.length === 0 && org.Email && org.Email !== 'Email' && org.Email.includes('@')) {
        emails = [org.Email];
    }

    // Получаем сайт
    let website = '';
    if (org.WebSite && org.WebSite !== 'WebSite' && !org.WebSite.includes(':') && org.WebSite.length > 3) {
        website = org.WebSite;
    }

    // Получаем руководителя
    let chiefName = '';
    if (org.ChiefName && org.ChiefName !== 'ChiefName' && !org.ChiefName.includes(':')) {
        chiefName = org.ChiefName;
    }

    // Получаем должность
    let chiefPosition = '';
    if (org.ChiefPosition && org.ChiefPosition !== 'ChiefPosition' && !org.ChiefPosition.includes(':')) {
        chiefPosition = org.ChiefPosition;
    }

    // Получаем полное название
    let fullName = '';
    if (org.FullName && org.FullName !== 'FullName' && !org.FullName.includes(':')) {
        fullName = org.FullName;
    }

    // Получаем ИНН
    let inn = '';
    if (org.INN && org.INN !== 'INN' && !org.INN.includes(':') && /^\d{10}$/.test(org.INN.replace(/\D/g, ''))) {
        inn = org.INN;
    }

    // Формируем HTML для адресов
    let addressesHtml = '';

    if (mainAddress) {
        addressesHtml += `<div class="address-item address-main">
            <i class="fas fa-building"></i>
            <div>
                <strong>Основной адрес:</strong><br>
                ${escapeHtml(mainAddress)}
            </div>
        </div>`;
    }

    if (additionalAddresses.length > 0) {
        addressesHtml += `<div class="address-item address-additional">
            <i class="fas fa-map-marker-alt"></i>
            <div>
                <strong>Дополнительные адреса (${additionalAddresses.length}):</strong><br>
                ${additionalAddresses.map(addr => `<span class="additional-address">${escapeHtml(addr)}</span>`).join('<br>')}
            </div>
        </div>`;
    }

    if (!addressesHtml) {
        addressesHtml = '<p>Адреса не указаны</p>';
    }

    // Формируем HTML для телефонов
    let phonesHtml = '';
    if (phones.length > 0) {
        phonesHtml = phones.map(phone => `<p><strong>Телефон:</strong><br>${escapeHtml(phone)}</p>`).join('');
    } else {
        phonesHtml = '<p>Телефон не указан</p>';
    }

    // Формируем HTML для email
    let emailsHtml = '';
    if (emails.length > 0) {
        emailsHtml = emails.map(email => `<p><strong>Email:</strong><br>${escapeHtml(email)}</p>`).join('');
    }

    modalBody.innerHTML = `
        <div class="org-modal-content">
            <div class="org-section">
                <h4><i class="fas fa-info-circle"></i> Основная информация</h4>
                ${fullName ? `<p><strong>Полное наименование:</strong><br>${escapeHtml(fullName)}</p>` : ''}
                <p><strong>Тип организации:</strong> ${escapeHtml(orgType)}</p>
                <p><strong>Статус:</strong> ${escapeHtml(org.ReorganizationStatus === 'действующее' ? 'Действующая' : (org.ReorganizationStatus || 'Не указан'))}</p>
                ${org.IDEKIS ? `<p><strong>Код ЕКИС:</strong> ${escapeHtml(org.IDEKIS)}</p>` : ''}
                ${inn ? `<p><strong>ИНН:</strong> ${escapeHtml(inn)}</p>` : ''}
            </div>
            
            <div class="org-section">
                <h4><i class="fas fa-map-marker-alt"></i> Адреса</h4>
                ${addressesHtml}
            </div>
            
            <div class="org-section">
                <h4><i class="fas fa-phone"></i> Контакты</h4>
                ${phonesHtml}
                ${emailsHtml}
                ${website ? `<p><strong>Сайт:</strong><br><a href="https://${website}" target="_blank">${escapeHtml(website)}</a></p>` : ''}
            </div>
            
            <div class="org-section">
                <h4><i class="fas fa-user-tie"></i> Руководство</h4>
                ${chiefName ? `<p><strong>Руководитель:</strong> ${escapeHtml(chiefName)}</p>` : '<p>Не указан</p>'}
                ${chiefPosition ? `<p><strong>Должность:</strong> ${escapeHtml(chiefPosition)}</p>` : ''}
            </div>
        </div>
    `;

    document.getElementById('organizationModal').style.display = 'flex';
}

function closeModal() { document.getElementById('organizationModal').style.display = 'none'; }

function updatePagination(total, pages) {
    const pagination = document.getElementById('organizationsPagination');
    if (!pagination || pages <= 1) { if (pagination) pagination.innerHTML = ''; return; }
    let html = '';
    if (currentPage > 1) html += `<button class="page-btn" onclick="changePage(${currentPage - 1})"><i class="fas fa-chevron-left"></i></button>`;
    const maxVisible = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let endPage = Math.min(pages, startPage + maxVisible - 1);
    if (endPage - startPage + 1 < maxVisible) startPage = Math.max(1, endPage - maxVisible + 1);
    for (let i = startPage; i <= endPage; i++) html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="changePage(${i})">${i}</button>`;
    if (currentPage < pages) html += `<button class="page-btn" onclick="changePage(${currentPage + 1})"><i class="fas fa-chevron-right"></i></button>`;
    pagination.innerHTML = html;
}

function changePage(page) { currentPage = page; loadOrganizations(); document.getElementById('organizations').scrollIntoView({ behavior: 'smooth' }); }

function changePerPage() {
    perPage = parseInt(document.getElementById('perPage').value);
    currentPage = 1;
    loadOrganizations();
}

function showNotification(message, type = 'info') {
    const container = document.getElementById('notificationsContainer');
    if (!container) return;
    const notificationId = Date.now();
    const notification = document.createElement('div');
    notification.id = `notification-${notificationId}`;
    notification.className = `notification ${type}`;
    notification.innerHTML = `<i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : type === 'warning' ? 'fa-exclamation-triangle' : 'fa-info-circle'}"></i><div class="notification-content"><p>${escapeHtml(message)}</p><small>${new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</small></div><button onclick="closeNotification(${notificationId})">&times;</button>`;
    container.appendChild(notification);
    setTimeout(() => closeNotification(notificationId), 5000);
}

function closeNotification(id) {
    const notification = document.getElementById(`notification-${id}`);
    if (notification) { notification.style.opacity = '0'; setTimeout(() => { if (notification.parentNode) notification.parentNode.removeChild(notification); }, 300); }
}

function showError(message) { console.error('Ошибка:', message); showNotification(message, 'error'); }

function initEventListeners() {
    const resetMapSidebarBtn = document.getElementById('resetMapSidebar');
    if (resetMapSidebarBtn) resetMapSidebarBtn.addEventListener('click', resetMap);
    const modalClose = document.querySelector('.modal-close');
    if (modalClose) modalClose.addEventListener('click', closeModal);
    const modal = document.getElementById('organizationModal');
    if (modal) modal.addEventListener('click', function (e) { if (e.target === this) closeModal(); });
    const globalSearchInput = document.getElementById('globalSearchInput');
    if (globalSearchInput) globalSearchInput.addEventListener('keypress', e => { if (e.key === 'Enter') performSearch(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
    window.addEventListener('resize', () => { if (chartInstances.districts) chartInstances.districts.resize(); });
}

window.selectDistrict = selectDistrict;
window.goToMapAndSelectDistrict = goToMapAndSelectDistrict;
window.showOrganization = showOrganization;
window.closeModal = closeModal;
window.changePage = changePage;
window.applyFilters = applyFilters;
window.clearFilters = clearFilters;
window.performSearch = performSearch;
window.clearSearchFilters = clearSearchFilters;
window.exportToCSV = exportToCSV;
window.exportSearchResults = exportSearchResults;
window.resetMap = resetMap;
window.showDistrictOrganizations = showDistrictOrganizations;
window.zoomInMap = zoomInMap;
window.zoomOutMap = zoomOutMap;
window.resetZoomMap = resetZoomMap;
window.sortOrganizations = sortOrganizations;
window.changePerPage = changePerPage;
window.closeNotification = closeNotification;
window.scrollToSection = function (sectionId) { document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' }); };
window.loadStatistics = loadStatistics;
