// ==========================================
// SISTEMA DE GESTIÓN DE COMPOST
// ==========================================

// Constantes
const WEEKS_TO_MATURATION = 12;
const WEEKS_TO_DISPATCH = 9; // Desde esta semana se habilita disponibilidad para despachos
const TURNOVER_TEMP_HIGH = 65; // >= 65°C se hace volteo
const TURNOVER_TEMP_LOW = 56;  // < 56°C NO se hace volteo
const MAX_PILE_VOLUME = 180; // Volumen máximo por pila en m³ (etapa inicial/desbrozada)
const AUTO_PILE_THRESHOLD = 180; // Umbral para crear nueva pila automáticamente
const MATERIAL_SPREAD_REDUCTION = 0.5; // Reducción del 50% después de desbrozar el material
const MAX_PHYSICAL_CAPACITY = 22; // Capacidad física máxima del sitio (número de pilas)
const COMPOST_DENSITY_KG_PER_M3 = 600; // Conversión referencial para reportes: 1 m³ ≈ 600 kg
const MIN_MERGE_SUGGESTION_VOLUME = 160; // Volumen mínimo combinado para sugerir unión

// Tabla de descomposición - Reducción de volumen por semana (basada en tabla oficial)
const DECOMPOSITION_TABLE = [
    { week: 0, volume: 1.00, reduction: 0, weeklyReduction: 0, phase: "Fase Mesófila", phaseDescription: "Material fresco apilado. Los microorganismos mesófilos comienzan a descomponer los materiales más simples. La temperatura se mantiene entre 20-40°C." },
    { week: 1, volume: 0.88, reduction: 12, weeklyReduction: 12, phase: "Fase Mesófila", phaseDescription: "Material fresco apilado. Los microorganismos mesófilos comienzan a descomponer los materiales más simples. La temperatura se mantiene entre 20-40°C." },
    { week: 2, volume: 0.76, reduction: 24, weeklyReduction: 12, phase: "Fase Mesófila", phaseDescription: "Material fresco apilado. Los microorganismos mesófilos comienzan a descomponer los materiales más simples. La temperatura se mantiene entre 20-40°C." },
    { week: 3, volume: 0.66, reduction: 34, weeklyReduction: 10, phase: "Fase Termófila", phaseDescription: "La temperatura aumenta considerablemente (hasta 45-65°C), y los microorganismos termófilos descomponen los materiales complejos como celulosa y lignina. Es la fase de mayor actividad y es importante remover el compost para oxigenar la mezcla y controlar la temperatura." },
    { week: 4, volume: 0.57, reduction: 43, weeklyReduction: 9, phase: "Fase Termófila", phaseDescription: "La temperatura aumenta considerablemente (hasta 45-65°C), y los microorganismos termófilos descomponen los materiales complejos como celulosa y lignina. Es la fase de mayor actividad y es importante remover el compost para oxigenar la mezcla y controlar la temperatura." },
    { week: 5, volume: 0.50, reduction: 50, weeklyReduction: 7, phase: "Fase Termófila", phaseDescription: "La temperatura aumenta considerablemente (hasta 45-65°C), y los microorganismos termófilos descomponen los materiales complejos como celulosa y lignina. Es la fase de mayor actividad y es importante remover el compost para oxigenar la mezcla y controlar la temperatura." },
    { week: 6, volume: 0.44, reduction: 56, weeklyReduction: 6, phase: "Fase Termófila", phaseDescription: "La temperatura aumenta considerablemente (hasta 45-65°C), y los microorganismos termófilos descomponen los materiales complejos como celulosa y lignina. Es la fase de mayor actividad y es importante remover el compost para oxigenar la mezcla y controlar la temperatura." },
    { week: 7, volume: 0.39, reduction: 61, weeklyReduction: 5, phase: "Fase Termófila", phaseDescription: "La temperatura aumenta considerablemente (hasta 45-65°C), y los microorganismos termófilos descomponen los materiales complejos como celulosa y lignina. Es la fase de mayor actividad y es importante remover el compost para oxigenar la mezcla y controlar la temperatura." },
    { week: 8, volume: 0.35, reduction: 65, weeklyReduction: 4, phase: "Fase Termófila", phaseDescription: "La temperatura aumenta considerablemente (hasta 45-65°C), y los microorganismos termófilos descomponen los materiales complejos como celulosa y lignina. Es la fase de mayor actividad y es importante remover el compost para oxigenar la mezcla y controlar la temperatura." },
    { week: 9, volume: 0.32, reduction: 68, weeklyReduction: 3, phase: "Fase de Enfriamiento", phaseDescription: "La temperatura baja gradualmente a medida que la materia orgánica se degrada. Los microorganismos mesófilos regresan y comienzan a descomponer el material más complejo." },
    { week: 10, volume: 0.30, reduction: 70, weeklyReduction: 2, phase: "Fase de Enfriamiento", phaseDescription: "La temperatura baja gradualmente a medida que la materia orgánica se degrada. Los microorganismos mesófilos regresan y comienzan a descomponer el material más complejo." },
    { week: 11, volume: 0.28, reduction: 72, weeklyReduction: 2, phase: "Fase de Maduración", phaseDescription: "Esta fase dura más tiempo y es más lenta. La temperatura baja a niveles más bajos (35-40°C), y los organismos más lentos terminan de descomponer los componentes menos biodegradables hasta que el compost madura y se puede utilizar." },
    { week: 12, volume: 0.278, reduction: 72.2, weeklyReduction: 0, phase: "Fase de Maduración", phaseDescription: "Esta fase dura más tiempo y es más lenta. La temperatura baja a niveles más bajos (35-40°C), y los organismos más lentos terminan de descomponer los componentes menos biodegradables hasta que el compost madura y se puede utilizar." }
];

// Estructura de datos
let piles = [];
let dailyRecords = [];
let vegetableMaterials = []; // Material vegetal

// Identificador único consecutivo para pilas (trazabilidad)
let nextPileId = 1;

function getNextPileId() {
    const id = nextPileId;
    nextPileId += 1;
    return id;
}

function initializePileIds() {
    // Asegurar que todas las pilas tengan un id único y actualizar el contador
    let maxId = 0;
    piles.forEach(pile => {
        if (!pile.id) {
            pile.id = getNextPileId();
        }
        if (typeof pile.id === 'number' && pile.id > maxId) {
            maxId = pile.id;
        }
    });
    if (maxId >= nextPileId) {
        nextPileId = maxId + 1;
    }
}

// ==========================================
// GRÁFICAS ESTADÍSTICAS DE MATERIAL
// ==========================================

// Variables globales para las gráficas
let materialCharts = {};

function renderMaterialCharts() {
    if (vegetableMaterials.length === 0) {
        clearCharts();
        return;
    }
    
    // Crear gráfica de material por sede
    createMaterialByOriginChart();
    
    // Crear gráfica de volumen por mes
    createVolumeByMonthChart();
    
    // Crear gráfica de volumen total por sede
    createTotalVolumeByOriginChart();
    
    // Crear gráfica de ingresos recientes
    createRecentEntriesChart();
}

function createMaterialByOriginChart() {
    const ctx = document.getElementById('materialByOriginChart');
    if (!ctx) return;
    
    // Destruir gráfica anterior si existe
    if (materialCharts.origin) {
        materialCharts.origin.destroy();
    }
    
    // Agrupar por origen
    const originData = {};
    vegetableMaterials.forEach(material => {
        if (!originData[material.origin]) {
            originData[material.origin] = {
                total: 0,
                used: 0,
                available: 0
            };
        }
        originData[material.origin].total += material.spreadVolume;
        originData[material.origin].used += material.usedVolume || 0;
        originData[material.origin].available += (material.spreadVolume - (material.usedVolume || 0));
    });
    
    const origins = Object.keys(originData);
    const totalVolumes = origins.map(origin => originData[origin].total);
    const usedVolumes = origins.map(origin => originData[origin].used);
    
    materialCharts.origin = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: origins,
            datasets: [{
                label: 'Volumen Total (m³)',
                data: totalVolumes,
                backgroundColor: [
                    '#4CAF50',
                    '#2196F3',
                    '#FF9800',
                    '#9C27B0',
                    '#F44336',
                    '#00BCD4'
                ],
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 10,
                        usePointStyle: true
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const origin = context.label;
                            const total = context.parsed;
                            const used = originData[origin].used;
                            const available = originData[origin].available;
                            return [
                                `${origin}: ${total.toFixed(1)} m³`,
                                `Usado: ${used.toFixed(1)} m³`,
                                `Disponible: ${available.toFixed(1)} m³`
                            ];
                        }
                    }
                }
            }
        }
    });
}

function createVolumeByMonthChart() {
    const ctx = document.getElementById('volumeByMonthChart');
    if (!ctx) return;
    
    if (materialCharts.month) {
        materialCharts.month.destroy();
    }
    
    // Agrupar por mes
    const monthData = {};
    vegetableMaterials.forEach(material => {
        const date = new Date(material.date);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        const monthName = date.toLocaleDateString('es-ES', { month: 'short', year: 'numeric' });
        
        if (!monthData[monthKey]) {
            monthData[monthKey] = {
                name: monthName,
                total: 0,
                count: 0
            };
        }
        monthData[monthKey].total += material.spreadVolume;
        monthData[monthKey].count += 1;
    });
    
    const months = Object.keys(monthData).sort();
    const labels = months.map(month => monthData[month].name);
    const volumes = months.map(month => monthData[month].total);
    const counts = months.map(month => monthData[month].count);
    
    materialCharts.month = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Volumen (m³)',
                data: volumes,
                backgroundColor: 'rgba(33, 150, 243, 0.8)',
                borderColor: '#2196F3',
                borderWidth: 2,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        afterLabel: function(context) {
                            const monthIndex = context.dataIndex;
                            const count = counts[monthIndex];
                            return `Registros: ${count}`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return value.toFixed(0) + ' m³';
                        }
                    }
                }
            }
        }
    });
}

function createTotalVolumeByOriginChart() {
    const ctx = document.getElementById('totalVolumeByOriginChart');
    if (!ctx) return;
    
    if (materialCharts.totalVolume) {
        materialCharts.totalVolume.destroy();
    }
    
    // Agrupar por origen y calcular volúmenes
    const originData = {};
    vegetableMaterials.forEach(material => {
        if (!originData[material.origin]) {
            originData[material.origin] = {
                totalVolume: 0,
                usedVolume: 0,
                availableVolume: 0,
                count: 0,
                remolqueVolume: 0
            };
        }
        originData[material.origin].totalVolume += material.spreadVolume;
        originData[material.origin].usedVolume += material.usedVolume || 0;
        originData[material.origin].availableVolume += (material.spreadVolume - (material.usedVolume || 0));
        originData[material.origin].count += 1;
        originData[material.origin].remolqueVolume += material.remolqueVolume;
    });
    
    const origins = Object.keys(originData);
    const totalVolumes = origins.map(origin => originData[origin].totalVolume);
    const usedVolumes = origins.map(origin => originData[origin].usedVolume);
    const availableVolumes = origins.map(origin => originData[origin].availableVolume);
    const remolqueVolumes = origins.map(origin => originData[origin].remolqueVolume);
    
    // Ordenar por volumen total (mayor a menor)
    const sortedData = origins.map(origin => ({
        origin: origin,
        totalVolume: originData[origin].totalVolume,
        usedVolume: originData[origin].usedVolume,
        availableVolume: originData[origin].availableVolume,
        count: originData[origin].count,
        remolqueVolume: originData[origin].remolqueVolume
    })).sort((a, b) => b.totalVolume - a.totalVolume);
    
    const labels = sortedData.map(item => item.origin);
    const volumes = sortedData.map(item => item.totalVolume);
    
    // Colores diferenciados para cada sede
    const colors = [
        '#4CAF50', // Verde
        '#2196F3', // Azul
        '#FF9800', // Naranja
        '#9C27B0', // Púrpura
        '#F44336', // Rojo
        '#00BCD4'  // Cian
    ];
    
    materialCharts.totalVolume = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Volumen Total (m³)',
                data: volumes,
                backgroundColor: colors.slice(0, origins.length),
                borderColor: colors.slice(0, origins.length),
                borderWidth: 2,
                borderRadius: 6,
                borderSkipped: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        title: function(context) {
                            return `Sede: ${context[0].label}`;
                        },
                        label: function(context) {
                            const index = context.dataIndex;
                            const data = sortedData[index];
                            return [
                                `Volumen Total: ${data.totalVolume.toFixed(1)} m³`,
                                `Volumen Usado: ${data.usedVolume.toFixed(1)} m³`,
                                `Volumen Disponible: ${data.availableVolume.toFixed(1)} m³`,
                                `Volumen Remolque: ${data.remolqueVolume.toFixed(1)} m³`,
                                `Registros: ${data.count}`
                            ];
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return value.toFixed(0) + ' m³';
                        }
                    },
                    grid: {
                        color: 'rgba(0, 0, 0, 0.1)'
                    }
                },
                x: {
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

function createRecentEntriesChart() {
    const ctx = document.getElementById('recentEntriesChart');
    if (!ctx) return;
    
    if (materialCharts.recent) {
        materialCharts.recent.destroy();
    }
    
    // Últimos 7 días
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        last7Days.push(date.toISOString().split('T')[0]);
    }
    
    const dailyData = {};
    last7Days.forEach(day => {
        dailyData[day] = 0;
    });
    
    vegetableMaterials.forEach(material => {
        const materialDate = material.date;
        if (dailyData.hasOwnProperty(materialDate)) {
            dailyData[materialDate]++;
        }
    });
    
    const labels = last7Days.map(day => {
        const date = new Date(day);
        return date.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' });
    });
    const data = last7Days.map(day => dailyData[day]);
    
    materialCharts.recent = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Registros',
                data: data,
                borderColor: '#4CAF50',
                backgroundColor: 'rgba(76, 175, 80, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointBackgroundColor: '#4CAF50',
                pointBorderColor: '#fff',
                pointBorderWidth: 2,
                pointRadius: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1
                    }
                }
            }
        }
    });
}

function clearCharts() {
    Object.values(materialCharts).forEach(chart => {
        if (chart) {
            chart.destroy();
        }
    });
    materialCharts = {};
}

// ==========================================
// INICIALIZACIÓN
// ==========================================

document.addEventListener('DOMContentLoaded', async function() {
    console.log('🚀 Iniciando aplicación...');
    await loadData();
    console.log('✅ loadData() completado, renderizando dashboards...');
    renderDashboard();
    renderMaterialsDashboard();
    renderProfessionalDashboard();
    renderDeliveryAgenda();
    initializeAIPet();
    
    // Inicializar seguimiento de ojos de DEXTER
    initDexterEyeTracking();
    
    // Configurar fecha de hoy por defecto
    const today = new Date().toISOString().split('T')[0];
    const recordDateInput = document.getElementById('recordDate');
    if (recordDateInput) {
        recordDateInput.value = today;
    }
    
    
    // Listener para calcular volumen después de desbrozar
    const remolqueVolumeInput = document.getElementById('remolqueVolume');
    if (remolqueVolumeInput) {
        remolqueVolumeInput.addEventListener('input', calculateSpreadVolumeInput);
    }
    const materialOriginInput = document.getElementById('materialOrigin');
    if (materialOriginInput) {
        materialOriginInput.addEventListener('change', toggleMaterialOriginOtherField);
        toggleMaterialOriginOtherField();
    }
    
    // Configurar fecha de hoy para material
    const materialDateInput = document.getElementById('materialDate');
    if (materialDateInput) {
        materialDateInput.value = today;
    }
});

// ==========================================
// GESTIÓN DE DATOS (LocalStorage)
// ==========================================

async function saveData() {
    try {
        console.log('💾 saveData() llamada');
        console.log('💾 Firebase disponible:', !!window.firebase);
        console.log('💾 Número de pilas:', piles.length);
        
        if (!window.firebase) {
            console.log('⚠️ Firebase no disponible, usando localStorage como respaldo');
            saveDataToLocalStorage();
            return;
        }

        const { db, collection, doc, setDoc, deleteDoc, getDocs } = window.firebase;
        
        // Guardar pilas como documento en la colección data
        console.log('💾 Guardando pilas en Firebase...');
        console.log('💾 Número de pilas a guardar:', piles.length);
        console.log('💾 Datos de las pilas:', piles);
        
        try {
            await setDoc(doc(db, 'data', 'piles'), { 
                data: piles,
                timestamp: new Date().toISOString(),
                version: '1.0'
            });
            console.log('✅ Pilas guardadas exitosamente en Firebase');
        } catch (error) {
            console.error('❌ Error específico al guardar pilas:', error);
            throw error;
        }
        
        // Guardar registros diarios
        await setDoc(doc(db, 'data', 'records'), { 
            data: dailyRecords,
            timestamp: new Date().toISOString(),
            version: '1.0'
        });
        
        // Guardar materiales vegetales
        await setDoc(doc(db, 'data', 'materials'), { 
            data: vegetableMaterials,
            timestamp: new Date().toISOString(),
            version: '1.0'
        });
        
        // Guardar ventas de compost
        await setDoc(doc(db, 'data', 'sales'), { 
            data: compostSales,
            timestamp: new Date().toISOString(),
            version: '1.0'
        });
        
        // Guardar inventario de compost
        await setDoc(doc(db, 'data', 'inventory'), { 
            data: compostInventory,
            timestamp: new Date().toISOString(),
            version: '1.0'
        });

        // Guardar agenda de entregas (documento nuevo: no altera datos ya registrados)
        await setDoc(doc(db, 'data', 'schedules'), { 
            data: siftedDeliverySchedules,
            timestamp: new Date().toISOString(),
            version: '1.0'
        });

        // Mantener respaldo local siempre sincronizado para evitar restauraciones antiguas
        saveDataToLocalStorage();
        
        console.log('✅ Datos guardados en Firebase Firestore');
        updateConnectionStatus('connected', 'Datos sincronizados en la nube');
    } catch (error) {
        console.error('❌ Error guardando en Firebase:', error);
        console.log('⚠️ Usando localStorage como respaldo');
        updateConnectionStatus('error', 'Error de sincronización');
        saveDataToLocalStorage();
    }
}

function saveDataToLocalStorage() {
    localStorage.setItem('compostPiles', JSON.stringify(piles));
    localStorage.setItem('compostRecords', JSON.stringify(dailyRecords));
    localStorage.setItem('vegetableMaterials', JSON.stringify(vegetableMaterials));
    localStorage.setItem('compostSales', JSON.stringify(compostSales));
    localStorage.setItem('compostInventory', JSON.stringify(compostInventory));
    localStorage.setItem('siftedDeliverySchedules', JSON.stringify(siftedDeliverySchedules));
}

function getLocalCollection(storageKey) {
    try {
        const raw = localStorage.getItem(storageKey);
        return raw ? JSON.parse(raw) : [];
    } catch (error) {
        console.warn(`No se pudo leer ${storageKey} desde localStorage`, error);
        return [];
    }
}

function getItemTimestamp(item) {
    const ts = item.updatedAt || item.createdAt || 0;
    const time = new Date(ts).getTime();
    return Number.isFinite(time) ? time : 0;
}

function mergeCollectionsById(primary, secondary, idKey = 'id') {
    const merged = new Map();
    (primary || []).forEach(item => {
        if (item && item[idKey] != null) merged.set(item[idKey], item);
    });
    (secondary || []).forEach(item => {
        if (!item || item[idKey] == null) return;
        const existing = merged.get(item[idKey]);
        if (!existing || getItemTimestamp(item) >= getItemTimestamp(existing)) {
            merged.set(item[idKey], item);
        }
    });
    return Array.from(merged.values());
}

function mergeDailyRecords(primary, secondary) {
    const recordKey = record => `${record.pileNumber}|${record.date}`;
    const merged = new Map();
    (primary || []).forEach(record => merged.set(recordKey(record), record));
    (secondary || []).forEach(record => {
        const key = recordKey(record);
        const existing = merged.get(key);
        if (!existing || getItemTimestamp(record) >= getItemTimestamp(existing)) {
            merged.set(key, record);
        }
    });
    return Array.from(merged.values());
}

async function loadData() {
    try {
        if (!window.firebase) {
            console.log('⚠️ Firebase no disponible, cargando desde localStorage');
            loadDataFromLocalStorage();
            return;
        }

        const { db, doc, getDoc } = window.firebase;
        
        console.log('🔄 Cargando datos desde Firebase Firestore...');
        
        // Cargar pilas desde el documento
        console.log('🔍 Intentando cargar pilas desde Firebase...');
        console.log('🔍 Ruta: data/piles');
        const pilesDoc = await getDoc(doc(db, 'data', 'piles'));
        console.log('📊 Documento existe:', pilesDoc.exists());
        console.log('📊 Datos del documento:', pilesDoc.data());
        
        const localPiles = getLocalCollection('compostPiles');
        const localRecords = getLocalCollection('compostRecords');
        const localMaterials = getLocalCollection('vegetableMaterials');
        const localSchedules = getLocalCollection('siftedDeliverySchedules');
        let needsCloudSync = false;

        if (pilesDoc.exists()) {
            piles = mergeCollectionsById(pilesDoc.data().data || [], localPiles, 'number');
            console.log(`📦 Pilas cargadas: ${piles.length}`);
            console.log('📦 Datos de las pilas:', piles);
            // Migrar pilas existentes que no tengan volumen inicial
            piles.forEach(pile => {
                if (pile.initialVolume === undefined) {
                    pile.initialVolume = 90; // Valor por defecto para pilas existentes
                    pile.isAutoCreated = false;
                }
            });
            if (piles.length > (pilesDoc.data().data || []).length) needsCloudSync = true;
        } else {
            console.log('📦 No hay pilas en Firebase, usando datos locales');
            if (localPiles.length > 0) {
                piles = localPiles;
                needsCloudSync = true;
            }
        }
        
        // Cargar registros diarios
        const recordsDoc = await getDoc(doc(db, 'data', 'records'));
        if (recordsDoc.exists()) {
            dailyRecords = mergeDailyRecords(recordsDoc.data().data || [], localRecords);
            console.log(`📝 Registros cargados: ${dailyRecords.length}`);
            if (dailyRecords.length > (recordsDoc.data().data || []).length) needsCloudSync = true;
        } else {
            console.log('📝 No hay registros en Firebase, usando datos locales');
            if (localRecords.length > 0) {
                dailyRecords = localRecords;
                needsCloudSync = true;
            }
        }
        
        // Cargar materiales vegetales
        const materialsDoc = await getDoc(doc(db, 'data', 'materials'));
        if (materialsDoc.exists()) {
            const cloudMaterials = materialsDoc.data().data || [];
            vegetableMaterials = mergeCollectionsById(cloudMaterials, localMaterials);
            console.log(`🌿 Materiales cargados: ${vegetableMaterials.length}`);
            if (vegetableMaterials.length > cloudMaterials.length) needsCloudSync = true;
        } else {
            console.log('🌿 No hay materiales en Firebase, usando datos locales');
            if (localMaterials.length > 0) {
                vegetableMaterials = localMaterials;
                needsCloudSync = true;
            }
        }
        
        // Cargar ventas de compost
        const salesDoc = await getDoc(doc(db, 'data', 'sales'));
        if (salesDoc.exists()) {
            compostSales = salesDoc.data().data || [];
            console.log(`💰 Ventas cargadas: ${compostSales.length}`);
        } else {
            console.log('💰 No hay ventas en Firebase, usando datos locales');
        }
        
        // Cargar inventario de compost
        const inventoryDoc = await getDoc(doc(db, 'data', 'inventory'));
        if (inventoryDoc.exists()) {
            const inventoryData = inventoryDoc.data().data || { bulk: 0, sifted: 0 };
            // Solo cargar el granel desde Firebase, el cernido debe ser 0 inicialmente
            compostInventory = { 
                bulk: inventoryData.bulk || 0, 
                sifted: 0  // El cernido siempre inicia en 0
            };
            console.log(`📦 Inventario cargado: Granel ${compostInventory.bulk}m³, Cernido ${compostInventory.sifted}m³`);
        } else {
            console.log('📦 No hay inventario en Firebase, usando datos locales');
        }

        // Cargar agenda de entregas (cernido)
        const schedulesDoc = await getDoc(doc(db, 'data', 'schedules'));
        if (schedulesDoc.exists()) {
            const cloudSchedules = schedulesDoc.data().data || [];
            siftedDeliverySchedules = mergeCollectionsById(cloudSchedules, localSchedules);
            if (siftedDeliverySchedules.length > cloudSchedules.length) needsCloudSync = true;
        } else if (localSchedules.length > 0) {
            siftedDeliverySchedules = localSchedules;
            needsCloudSync = true;
        }
        
        // Asegurar IDs únicos para pilas
        initializePileIds();

        // Refrescar respaldo local y sincronizar a la nube si había datos locales más recientes
        saveDataToLocalStorage();
        if (needsCloudSync) {
            console.log('🔄 Sincronizando datos locales pendientes con Firebase...');
            await saveData();
        }
        
        console.log('✅ Datos cargados desde Firebase Firestore');
        updateConnectionStatus('connected', 'Datos cargados desde la nube');
        renderDashboard();
        renderMaterialsDashboard();
        renderProfessionalDashboard();
        renderCompostSalesDashboard();
        updateCompostSalesSummary();
        updateCompostAvailability();
        renderDeliveryAgenda();
    } catch (error) {
        console.error('❌ Error cargando desde Firebase:', error);
        console.log('⚠️ Cargando desde localStorage como respaldo');
        updateConnectionStatus('error', 'Error de carga');
        loadDataFromLocalStorage();
    }
}

function loadDataFromLocalStorage() {
    const storedPiles = localStorage.getItem('compostPiles');
    const storedRecords = localStorage.getItem('compostRecords');
    const storedMaterials = localStorage.getItem('vegetableMaterials');
    const storedSales = localStorage.getItem('compostSales');
    const storedInventory = localStorage.getItem('compostInventory');
    const storedSchedules = localStorage.getItem('siftedDeliverySchedules');
    
    if (storedPiles) {
        piles = JSON.parse(storedPiles);
        
        // Migrar pilas existentes que no tengan volumen inicial
        piles.forEach(pile => {
            if (pile.initialVolume === undefined) {
                pile.initialVolume = 90; // Valor por defecto para pilas existentes
                pile.isAutoCreated = false;
            }
        });
    }
    
    if (storedRecords) {
        dailyRecords = JSON.parse(storedRecords);
    }
    
    if (storedMaterials) {
        vegetableMaterials = JSON.parse(storedMaterials);
    }
    
    if (storedSales) {
        compostSales = JSON.parse(storedSales);
    }
    
    if (storedInventory) {
        const inventoryData = JSON.parse(storedInventory);
        // Solo cargar el granel desde localStorage, el cernido debe ser 0 inicialmente
        compostInventory = { 
            bulk: inventoryData.bulk || 0, 
            sifted: 0  // El cernido siempre inicia en 0
        };
    }

    if (storedSchedules) {
        try {
            const parsedSchedules = JSON.parse(storedSchedules);
            if (Array.isArray(parsedSchedules)) {
                siftedDeliverySchedules = parsedSchedules;
            }
        } catch (error) {
            console.warn('No se pudo leer la agenda de entregas desde localStorage', error);
        }
    }
    
    // Asegurar IDs únicos para pilas
    initializePileIds();
    
    // Debug: Verificar datos cargados
    console.log('Datos cargados desde localStorage:', {
        piles: piles.length,
        records: dailyRecords.length,
        materials: vegetableMaterials.length
    });
    
    renderDashboard();
    renderMaterialsDashboard();
    renderProfessionalDashboard();
    renderDeliveryAgenda();
}

// ==========================================
// EXPORTAR / IMPORTAR DATOS (respaldo y recuperación)
// ==========================================

/**
 * Exporta todos los datos a un archivo JSON para respaldo.
 * En tablet/móvil usa compartir o abre en nueva pestaña porque muchos navegadores bloquean la descarga automática.
 */
function exportData() {
    const backup = {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        piles: piles,
        dailyRecords: dailyRecords,
        vegetableMaterials: vegetableMaterials,
        compostSales: compostSales,
        compostInventory: compostInventory,
        siftedDeliverySchedules: siftedDeliverySchedules
    };
    const filename = 'compost-respaldo-' + new Date().toISOString().slice(0, 10) + '.json';
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    // En tablets/móviles el click() en un <a download> suele no hacer nada → usar Compartir o abrir en nueva pestaña
    const isTabletOrMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || (navigator.maxTouchPoints && navigator.maxTouchPoints > 0);

    if (isTabletOrMobile && navigator.share) {
        const file = new File([blob], filename, { type: 'application/json' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            navigator.share({
                title: 'Respaldo Compost',
                text: 'Respaldo de datos del sistema de compost. Guarda o envía este archivo y en el PC usa Importar datos.',
                files: [file]
            }).then(function () {
                URL.revokeObjectURL(url);
                alert('✅ Compartir abierto. Elige "Guardar en Drive", "Correo" o "Guardar en archivos" y luego pásalo al PC para usar "Importar datos".');
            }).catch(function (err) {
                if (err.name !== 'AbortError') fallbackOpenTab(url, filename);
                URL.revokeObjectURL(url);
            });
            return;
        }
    }

    // Fallback tablet: abrir en nueva pestaña para que el usuario use menú del navegador → Compartir / Guardar
    if (isTabletOrMobile) {
        fallbackOpenTab(url, filename);
        return;
    }

    // PC: descarga directa
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    alert('✅ Respaldo descargado. Guarda este archivo y en el PC usa "Importar datos" para subir todo a la nube.');
}

function fallbackOpenTab(url, filename) {
    const w = window.open(url, '_blank');
    if (w) {
        URL.revokeObjectURL(url);
        alert('✅ Se abrió el respaldo en otra pestaña. Usa el menú del navegador (⋮) → "Compartir" o "Descargar" / "Guardar en archivos", luego pasa el archivo al PC y usa "Importar datos".');
    } else {
        // Popup bloqueado: mostrar contenido en modal para copiar
        alert('✅ Respaldo listo. Si no se descargó, en la tablet usa el archivo "exportar-respaldo.html" de la carpeta de la app para exportar.');
        URL.revokeObjectURL(url);
    }
}

/**
 * Importa datos desde un archivo JSON y los sube a Firebase (y guarda en localStorage).
 * USO: En el PC, pulsa "Importar datos", elige el archivo exportado desde la tablet.
 */
async function importData(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function (e) {
        try {
            const backup = JSON.parse(e.target.result);
            if (!backup.piles) {
                alert('❌ El archivo no parece un respaldo válido del sistema de compost.');
                event.target.value = '';
                return;
            }
            piles = backup.piles || [];
            dailyRecords = backup.dailyRecords || [];
            vegetableMaterials = backup.vegetableMaterials || [];
            compostSales = backup.compostSales || [];
            compostInventory = backup.compostInventory || { bulk: 0, sifted: 0 };
            siftedDeliverySchedules = backup.siftedDeliverySchedules || [];
            await saveData();
            renderDashboard();
            renderMaterialsDashboard();
            renderProfessionalDashboard();
            renderCompostSalesDashboard();
            updateCompostSalesSummary();
            updateCompostAvailability();
            renderDeliveryAgenda();
            alert('✅ Datos importados correctamente y guardados en la nube. Ya puedes ver todo desde cualquier dispositivo.');
        } catch (err) {
            console.error(err);
            alert('❌ Error al importar: ' + (err.message || 'archivo no válido'));
        }
        event.target.value = '';
    };
    reader.readAsText(file);
}

/**
 * Sube todos los datos actuales a Firebase de forma explícita.
 * Útil para forzar sincronización (p. ej. desde la tablet).
 */
async function syncToFirebaseNow() {
    if (!window.firebase) {
        alert('❌ Firebase no está disponible. Revisa que la app cargó correctamente.');
        return;
    }
    updateConnectionStatus('offline', 'Subiendo a Firebase...');
    try {
        await saveData();
        alert('✅ Datos subidos correctamente a Firebase.\n\nProyecto: ' + (window.firebase.projectId || 'compostera-8bf68') + '\nYa deberían verse en otros dispositivos.');
    } catch (err) {
        console.error(err);
        alert('❌ Error al subir: ' + (err.message || err));
        updateConnectionStatus('error', 'Error al subir');
        return;
    }
    updateConnectionStatus('connected', 'Datos sincronizados en la nube');
}

/**
 * Verifica que la app está vinculada al proyecto Firebase y que hay acceso a Firestore.
 */
async function checkFirebaseLink() {
    const lines = [];
    if (!window.firebase) {
        alert('❌ Firebase no está cargado. La app no está vinculada.');
        return;
    }
    const projectId = window.firebase.projectId || 'compostera-8bf68';
    const appId = window.firebase.appId || '—';
    lines.push('Proyecto: ' + projectId);
    lines.push('App ID: ' + appId);
    lines.push('');
    try {
        const { db, doc, getDoc, setDoc } = window.firebase;
        const testRef = doc(db, 'data', 'piles');
        await getDoc(testRef);
        lines.push('✅ Lectura Firestore: OK');
        lines.push('✅ Vinculación correcta a Firebase.');
        lines.push('');
        lines.push('Si los datos no aparecen en otro dispositivo, pulsa "Subir a Firebase ahora" en este.');
    } catch (err) {
        lines.push('❌ Error al conectar con Firestore:');
        lines.push(err.message || String(err));
        if (err.code === 'permission-denied' || (err.message && err.message.indexOf('permission') !== -1)) {
            lines.push('');
            lines.push('Revisa las reglas de Firestore en la consola de Firebase. Las reglas temporales expiran; actualízalas si hace falta.');
        }
    }
    alert(lines.join('\n'));
}

// ==========================================
// FUNCIONES DE ESTADO DE CONEXIÓN
// ==========================================

function updateConnectionStatus(status, text) {
    // Crear o actualizar indicador de estado
    let statusElement = document.getElementById('connectionStatus');
    if (!statusElement) {
        statusElement = document.createElement('div');
        statusElement.id = 'connectionStatus';
        statusElement.style.cssText = `
            position: fixed;
            top: 10px;
            right: 10px;
            padding: 8px 12px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 600;
            z-index: 10000;
            transition: all 0.3s ease;
        `;
        document.body.appendChild(statusElement);
    }
    
    // Remover clases anteriores
    statusElement.classList.remove('connected', 'error', 'offline');
    
    // Agregar nueva clase y actualizar contenido
    statusElement.classList.add(status);
    statusElement.innerHTML = `
        <span id="statusIcon">${status === 'connected' ? '✅' : status === 'error' ? '❌' : '⚠️'}</span>
        <span id="statusText">${text}</span>
    `;
    
    // Estilos según el estado
    switch (status) {
        case 'connected':
            statusElement.style.background = 'linear-gradient(135deg, #4CAF50, #45a049)';
            statusElement.style.color = 'white';
            break;
        case 'error':
            statusElement.style.background = 'linear-gradient(135deg, #f44336, #d32f2f)';
            statusElement.style.color = 'white';
            break;
        case 'offline':
            statusElement.style.background = 'linear-gradient(135deg, #ff9800, #f57c00)';
            statusElement.style.color = 'white';
            break;
    }
}

// ==========================================
// FUNCIONES DE MATERIAL VEGETAL
// ==========================================

function calculateSpreadVolume(remolqueVolume) {
    return remolqueVolume * MATERIAL_SPREAD_REDUCTION;
}

function getAvailableMaterialVolume() {
    const total = vegetableMaterials.reduce((total, material) => {
        if (material.status === 'disponible') {
            return total + material.spreadVolume;
        } else if (material.status === 'parcial') {
            // Para material parcial, calcular el volumen restante
            const remainingVolume = material.spreadVolume - (material.usedVolume || 0);
            return total + remainingVolume;
        }
        return total;
    }, 0);
    console.log(`Material disponible total: ${total} m³`);
    return total;
}

// Calcular ocupación del sitio físico
function getSiteOccupancy() {
    const currentPiles = piles.length;
    const occupancyPercentage = (currentPiles / MAX_PHYSICAL_CAPACITY) * 100;
    const availableSpaces = MAX_PHYSICAL_CAPACITY - currentPiles;
    
    return {
        current: currentPiles,
        max: MAX_PHYSICAL_CAPACITY,
        percentage: Math.round(occupancyPercentage),
        available: availableSpaces,
        isFull: currentPiles >= MAX_PHYSICAL_CAPACITY
    };
}

function generateMaterialId() {
    const existingIds = vegetableMaterials.map(m => m.id);
    let counter = 1;
    let newId;
    
    do {
        newId = `MAT-${counter.toString().padStart(3, '0')}`;
        counter++;
    } while (existingIds.includes(newId));
    
    return newId;
}

function getMaterialStatus(material) {
    if (material.status === 'usado') {
        return { class: 'status-used', text: 'Usado' };
    } else if (material.status === 'parcial') {
        return { class: 'status-partial', text: 'Uso Parcial' };
    } else {
        return { class: 'status-available', text: 'Disponible' };
    }
}

function calculateMaterialUsage(material) {
    const usedVolume = material.usedVolume || 0;
    const totalVolume = material.spreadVolume;
    const percentage = totalVolume > 0 ? (usedVolume / totalVolume * 100) : 0;
    
    return {
        used: usedVolume,
        remaining: totalVolume - usedVolume,
        percentage: percentage
    };
}

// ==========================================
// FUNCIONES DE CÁLCULO DE VOLUMEN
// ==========================================

function getVolumeReductionFactor(weeksElapsed) {
    const week = Math.min(weeksElapsed, 12);
    const entry = DECOMPOSITION_TABLE.find(e => e.week === week);
    return entry ? entry.volume : 0.278; // Si es mayor a 12 semanas, usar el factor final
}

function calculateCurrentVolume(initialVolume, assemblyDateOrWeeks) {
    let weeksElapsed;
    
    // Si es un número, son las semanas directamente
    if (typeof assemblyDateOrWeeks === 'number') {
        weeksElapsed = assemblyDateOrWeeks;
    } else {
        // Si es una fecha, calcular las semanas
        weeksElapsed = calculateWeeksElapsed(assemblyDateOrWeeks);
    }
    
    const reductionFactor = getVolumeReductionFactor(weeksElapsed);
    return initialVolume * reductionFactor;
}

function getDecompositionPhase(weeksElapsed) {
    const week = Math.min(weeksElapsed, 12);
    const entry = DECOMPOSITION_TABLE.find(e => e.week === week);
    return entry ? entry.phase : "Compost maduro";
}

function getDecompositionCharacteristics(weeksElapsed) {
    const week = Math.min(weeksElapsed, 12);
    const entry = DECOMPOSITION_TABLE.find(e => e.week === week);
    return entry ? entry.characteristics : "Listo para uso";
}

function getPhaseDescription(weeksElapsed) {
    const week = Math.min(weeksElapsed, 12);
    const entry = DECOMPOSITION_TABLE.find(e => e.week === week);
    return entry ? entry.phaseDescription : "Compost maduro y listo para uso";
}

function calculateTotalVolume() {
    return piles.reduce((total, pile) => {
        const currentVolume = calculateCurrentVolume(pile.initialVolume, pile.assemblyDate);
        return total + currentVolume;
    }, 0);
}

function findPilesForFusion(targetVolume = MAX_PILE_VOLUME) {
    const availablePiles = piles.filter(pile => {
        const currentVolume = calculateCurrentVolume(pile.initialVolume, pile.assemblyDate);
        return currentVolume < targetVolume && currentVolume > 0;
    });
    
    // Ordenar por volumen descendente para optimizar la fusión
    return availablePiles.sort((a, b) => {
        const volA = calculateCurrentVolume(a.initialVolume, a.assemblyDate);
        const volB = calculateCurrentVolume(b.initialVolume, b.assemblyDate);
        return volB - volA;
    });
}

function generateAutoPileNumber() {
    const existingNumbers = piles.map(p => p.number);
    let counter = 1;
    let newNumber;
    
    do {
        newNumber = `AUTO-${counter.toString().padStart(3, '0')}`;
        counter++;
    } while (existingNumbers.includes(newNumber));
    
    return newNumber;
}

function shouldCreateAutoPile() {
    const totalVolume = calculateTotalVolume();
    return totalVolume >= AUTO_PILE_THRESHOLD;
}

function createAutoPile() {
    const newPileNumber = generateAutoPileNumber();
    const today = new Date().toISOString().split('T')[0];
    const projectedDate = new Date(today);
    projectedDate.setDate(projectedDate.getDate() + (WEEKS_TO_MATURATION * 7));
    
    const newPile = {
        id: getNextPileId(),
        number: newPileNumber,
        assemblyDate: today,
        projectedDate: projectedDate.toISOString().split('T')[0],
        initialVolume: 0, // Se llenará con material disponible
        createdAt: new Date().toISOString(),
        isAutoCreated: true
    };
    
    return newPile;
}

function createPartialPile(availableVolume, skipMaterialUpdate = false) {
    const newPileNumber = generateAutoPileNumber();
    const today = new Date().toISOString().split('T')[0];
    const projectedDate = new Date(today);
    projectedDate.setDate(projectedDate.getDate() + (WEEKS_TO_MATURATION * 7));
    
    const newPile = {
        id: getNextPileId(),
        number: newPileNumber,
        assemblyDate: today,
        projectedDate: projectedDate.toISOString().split('T')[0],
        initialVolume: availableVolume,
        createdAt: new Date().toISOString(),
        isAutoCreated: true,
        isPartial: true,
        neededVolume: MAX_PILE_VOLUME - availableVolume
    };
    
    // Solo marcar material como usado si no se ha hecho ya
    if (!skipMaterialUpdate) {
        let remainingToUse = availableVolume;
        for (let material of vegetableMaterials) {
            if (material.status === 'disponible' && remainingToUse > 0) {
                const availableVolume = material.spreadVolume - (material.usedVolume || 0);
                const volumeToUse = Math.min(availableVolume, remainingToUse);
                material.usedVolume = (material.usedVolume || 0) + volumeToUse;
                if (material.usedVolume >= material.spreadVolume) {
                    material.status = 'usado';
                } else {
                    material.status = 'parcial';
                }
                remainingToUse -= volumeToUse;
            }
        }
    }
    
    piles.push(newPile);
    
    // Registrar temperatura inicial
    const firstRecord = {
        pileNumber: newPile.number,
        date: newPile.assemblyDate,
        temperature: 45.0,
        turnover: 'no',
        observations: `Pila parcial creada automáticamente - Volumen: ${availableVolume.toFixed(1)} m³ (Faltan ${newPile.neededVolume.toFixed(1)} m³)`,
        createdAt: new Date().toISOString()
    };
    
    dailyRecords.push(firstRecord);
    
    saveData();
    renderDashboard();
    renderMaterialsDashboard();
    updateVolumeSummary();
    
    // Mostrar alerta con animación
    showPartialPileAlert(newPile, availableVolume);
    
    return newPile;
}

function showPartialPileAlert(partialPile, currentVolume) {
    // Crear elemento de alerta animada
    const alertDiv = document.createElement('div');
    alertDiv.className = 'partial-pile-alert';
    alertDiv.innerHTML = `
        <div class="alert-content">
            <div class="alert-header">
                <span class="alert-icon">🔄</span>
                <h3>Pila Parcial Creada</h3>
            </div>
            <div class="alert-body">
                <p><strong>Pila:</strong> ${partialPile.number}</p>
                <div class="volume-progress">
                    <div class="progress-label">
                        <span>Volumen Actual: ${currentVolume.toFixed(1)} m³</span>
                        <span>Faltan: ${partialPile.neededVolume.toFixed(1)} m³</span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${(currentVolume / MAX_PILE_VOLUME * 100)}%"></div>
                    </div>
                    <div class="progress-percentage">${(currentVolume / MAX_PILE_VOLUME * 100).toFixed(1)}%</div>
                </div>
                <p class="alert-message">💡 Ingresa más material para completar esta pila automáticamente</p>
            </div>
            <button class="alert-close" onclick="this.parentElement.parentElement.remove()">✕</button>
        </div>
    `;
    
    document.body.appendChild(alertDiv);
    
    // Auto-remover después de 8 segundos
    setTimeout(() => {
        if (alertDiv.parentElement) {
            alertDiv.remove();
        }
    }, 8000);
}

function completePartialPile(partialPile, totalAvailableMaterial) {
    // Calcular cuánto material usar para completar la pila
    const materialToUse = Math.min(partialPile.neededVolume, totalAvailableMaterial);
    
    // Actualizar la pila parcial
    partialPile.initialVolume += materialToUse;
    partialPile.neededVolume -= materialToUse;
    
    // Si se completó, quitar la marca de parcial
    if (partialPile.neededVolume <= 0) {
        partialPile.isPartial = false;
        delete partialPile.neededVolume;
    }
    
    // Marcar material como usado
    let remainingToUse = materialToUse;
    for (let material of vegetableMaterials) {
        if (material.status === 'disponible' && remainingToUse > 0) {
            const availableVolume = material.spreadVolume - (material.usedVolume || 0);
            const volumeToUse = Math.min(availableVolume, remainingToUse);
            material.usedVolume = (material.usedVolume || 0) + volumeToUse;
            if (material.usedVolume >= material.spreadVolume) {
                material.status = 'usado';
            } else {
                material.status = 'parcial';
            }
            remainingToUse -= volumeToUse;
        }
    }
    
    // Actualizar registro diario
    const completionRecord = {
        pileNumber: partialPile.number,
        date: new Date().toISOString().split('T')[0],
        temperature: 45.0,
        turnover: 'no',
        observations: `Pila completada automáticamente - Volumen agregado: ${materialToUse.toFixed(1)} m³ - Volumen total: ${partialPile.initialVolume.toFixed(1)} m³`,
        createdAt: new Date().toISOString()
    };
    
    dailyRecords.push(completionRecord);
    
    saveData();
    renderDashboard();
    renderMaterialsDashboard();
    updateVolumeSummary();
    
    // Mostrar alerta de completado
    showPileCompletionAlert(partialPile, materialToUse);
    
    // La lógica de crear más pilas ahora se maneja en registerMaterial
}

function showPileCompletionAlert(completedPile, addedVolume) {
    const alertDiv = document.createElement('div');
    alertDiv.className = 'pile-completion-alert';
    alertDiv.innerHTML = `
        <div class="alert-content">
            <div class="alert-header">
                <span class="alert-icon">✅</span>
                <h3>Pila Completada</h3>
            </div>
            <div class="alert-body">
                <p><strong>Pila:</strong> ${completedPile.number}</p>
                <p><strong>Volumen agregado:</strong> ${addedVolume.toFixed(1)} m³</p>
                <p><strong>Volumen total:</strong> ${completedPile.initialVolume.toFixed(1)} m³</p>
                <p class="alert-message">🎉 ¡La pila ha sido completada automáticamente!</p>
            </div>
            <button class="alert-close" onclick="this.parentElement.parentElement.remove()">✕</button>
        </div>
    `;
    
    document.body.appendChild(alertDiv);
    
    // Auto-remover después de 6 segundos
    setTimeout(() => {
        if (alertDiv.parentElement) {
            alertDiv.remove();
        }
    }, 6000);
}

function fusePilesToTarget(targetPile, targetVolume = MAX_PILE_VOLUME) {
    const availablePiles = findPilesForFusion(targetVolume);
    let currentVolume = calculateCurrentVolume(targetPile.initialVolume, targetPile.assemblyDate);
    const fusedPiles = [];
    
    for (const pile of availablePiles) {
        if (pile.number === targetPile.number) continue; // No fusionar consigo misma
        
        const pileVolume = calculateCurrentVolume(pile.initialVolume, pile.assemblyDate);
        
        if (currentVolume + pileVolume <= targetVolume) {
            // Fusionar esta pila
            currentVolume += pileVolume;
            fusedPiles.push(pile);
            
            // Eliminar la pila fusionada
            piles = piles.filter(p => p.number !== pile.number);
            dailyRecords = dailyRecords.filter(r => r.pileNumber !== pile.number);
        }
    }
    
    // Actualizar el volumen de la pila objetivo
    targetPile.initialVolume = currentVolume;
    
    return {
        targetPile,
        fusedPiles,
        finalVolume: currentVolume
    };
}

// ==========================================
// FUNCIONES DE CÁLCULO
// ==========================================

function calculateProjectedDate() {
    const assemblyDate = document.getElementById('assemblyDate').value;
    if (!assemblyDate) return;
    
    const date = new Date(assemblyDate + 'T00:00:00');
    date.setDate(date.getDate() + (WEEKS_TO_MATURATION * 7));
    
    const projectedDate = date.toISOString().split('T')[0];
    document.getElementById('projectedDate').value = projectedDate;
}

function calculateWeeksElapsed(assemblyDate) {
    const assembly = new Date(assemblyDate + 'T00:00:00');
    const today = new Date();
    const diffTime = today - assembly;
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    const weeks = Math.floor(diffDays / 7);
    return Math.max(0, weeks);
}

function calculateDaysElapsed(assemblyDate) {
    const assembly = new Date(assemblyDate + 'T00:00:00');
    const today = new Date();
    const diffTime = today - assembly;
    return Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));
}

function getMaturationPercentage(assemblyDate) {
    const totalDays = WEEKS_TO_MATURATION * 7;
    const elapsed = calculateDaysElapsed(assemblyDate);
    return Math.min(100, Math.round((elapsed / totalDays) * 100));
}

function getDecompositionPercentage(assemblyDate) {
    const weeksElapsed = calculateWeeksElapsed(assemblyDate);
    const week = Math.min(weeksElapsed, 12);
    const entry = DECOMPOSITION_TABLE.find(e => e.week === week);
    return entry ? entry.reduction : 72.2; // Si es mayor a 12 semanas, usar el máximo
}

function getWeeklyReductionPercentage(assemblyDate) {
    const weeksElapsed = calculateWeeksElapsed(assemblyDate);
    const week = Math.min(weeksElapsed, 12);
    const entry = DECOMPOSITION_TABLE.find(e => e.week === week);
    return entry ? entry.weeklyReduction : 0;
}

function getPileCombinationRecommendations() {
    const recommendations = [];
    
    // Agrupar pilas por fase de descomposición
    const pilesByPhase = {};
    piles.forEach(pile => {
        const weeksElapsed = calculateWeeksElapsed(pile.assemblyDate);
        const phase = getDecompositionPhase(weeksElapsed);
        const decompositionPercentage = getDecompositionPercentage(pile.assemblyDate);
        const currentVolume = calculateCurrentVolume(pile.initialVolume, pile.assemblyDate);
        
        if (!pilesByPhase[phase]) {
            pilesByPhase[phase] = [];
        }
        
        pilesByPhase[phase].push({
            ...pile,
            weeksElapsed,
            decompositionPercentage,
            currentVolume
        });
    });
    
    // Generar recomendaciones por fase
    Object.keys(pilesByPhase).forEach(phase => {
        const phasePiles = pilesByPhase[phase];
        const totalVolume = phasePiles.reduce((sum, pile) => sum + pile.currentVolume, 0);
        
        if (phasePiles.length > 1) {
            recommendations.push({
                type: 'combine',
                phase: phase,
                piles: phasePiles,
                totalVolume: totalVolume,
                reason: `Múltiples pilas en fase "${phase}". Combinar para optimizar espacio.`,
                benefit: `Ahorro de espacio: ${(totalVolume - Math.min(totalVolume, MAX_PILE_VOLUME)).toFixed(1)} m³`
            });
        }
        
        if (phase === 'Compost maduro' && totalVolume < MAX_PILE_VOLUME * 0.5) {
            recommendations.push({
                type: 'ready_to_use',
                phase: phase,
                piles: phasePiles,
                totalVolume: totalVolume,
                reason: `Pilas listas para uso con volumen reducido (${totalVolume.toFixed(1)} m³). Considerar usar o combinar.`,
                benefit: 'Liberar espacio para nuevas pilas'
            });
        }
    });
    
    // Recomendaciones de combinación entre fases similares
    const similarPhases = {
        'Termofílica inicial': ['Termofílica activa', 'Termofílica'],
        'Termofílica activa': ['Termofílica inicial', 'Termofílica', 'Termofílica tardía'],
        'Termofílica': ['Termofílica activa', 'Termofílica tardía', 'Transición'],
        'Mesofílica': ['Transición', 'Maduración inicial'],
        'Maduración inicial': ['Mesofílica', 'Maduración'],
        'Maduración': ['Maduración inicial', 'Maduración final'],
        'Maduración final': ['Maduración', 'Compost maduro']
    };
    
    Object.keys(similarPhases).forEach(phase => {
        if (pilesByPhase[phase] && pilesByPhase[phase].length > 0) {
            const compatiblePhases = similarPhases[phase];
            compatiblePhases.forEach(compatiblePhase => {
                if (pilesByPhase[compatiblePhase] && pilesByPhase[compatiblePhase].length > 0) {
                    const phasePiles = pilesByPhase[phase];
                    const compatiblePiles = pilesByPhase[compatiblePhase];
                    const combinedVolume = phasePiles.reduce((sum, p) => sum + p.currentVolume, 0) + 
                                         compatiblePiles.reduce((sum, p) => sum + p.currentVolume, 0);
                    
                    if (combinedVolume <= MAX_PILE_VOLUME * 1.2) { // Permitir hasta 20% más del máximo
                        recommendations.push({
                            type: 'cross_phase_combine',
                            phases: [phase, compatiblePhase],
                            piles: [...phasePiles, ...compatiblePiles],
                            totalVolume: combinedVolume,
                            reason: `Combinar pilas de fases compatibles: "${phase}" + "${compatiblePhase}"`,
                            benefit: `Optimización de espacio: ${combinedVolume.toFixed(1)} m³ total`
                        });
                    }
                }
            });
        }
    });
    
    return recommendations.sort((a, b) => b.totalVolume - a.totalVolume);
}

function shouldTurnover(temperature) {
    if (temperature >= TURNOVER_TEMP_HIGH) {
        return { should: true, reason: `Temperatura ≥ ${TURNOVER_TEMP_HIGH}°C - SE DEBE hacer volteo` };
    } else if (temperature < TURNOVER_TEMP_LOW) {
        return { should: false, reason: `Temperatura < ${TURNOVER_TEMP_LOW}°C - NO se debe hacer volteo` };
    } else {
        return { should: null, reason: `Temperatura entre ${TURNOVER_TEMP_LOW}°C y ${TURNOVER_TEMP_HIGH}°C - Evaluación opcional` };
    }
}

const HUMIDITY_PHASE_RANGES = {
    1: { min: 1, max: 25, mid: 13 },
    2: { min: 26, max: 50, mid: 38 },
    3: { min: 51, max: 75, mid: 63 },
    4: { min: 76, max: 100, mid: 88 }
};

function getHumidityPhaseFromPercent(percent) {
    if (percent === undefined || percent === null || isNaN(percent) || percent <= 0) return null;
    if (percent <= 25) return 1;
    if (percent <= 50) return 2;
    if (percent <= 75) return 3;
    return 4;
}

function getHumidityPhaseFromRecord(record) {
    if (!record) return null;
    const phase = parseInt(record.humidityPhase, 10);
    if (phase >= 1 && phase <= 4) return phase;
    return getHumidityPhaseFromPercent(record.humidity);
}

function formatHumidityPhase(phase) {
    const range = HUMIDITY_PHASE_RANGES[phase];
    if (!range) return '-';
    return `Fase ${phase} (${range.min}% – ${range.max}%)`;
}

function getPileStatus(assemblyDate) {
    const percentage = getMaturationPercentage(assemblyDate);
    if (percentage >= 100) {
        return { class: 'status-ready', text: 'Lista para usar' };
    } else {
        return { class: 'status-active', text: 'En proceso' };
    }
}

function getLastTemperature(pileNumber) {
    const pileRecords = dailyRecords.filter(r => r.pileNumber === pileNumber);
    if (pileRecords.length === 0) return null;
    
    // Ordenar por fecha descendente
    pileRecords.sort((a, b) => new Date(b.date) - new Date(a.date));
    return pileRecords[0].temperature;
}


// ==========================================
// FORMULARIO REGISTRO DIARIO
// ==========================================

function showDailyRecordForm() {
    if (piles.length === 0) {
        alert('⚠️ No hay pilas registradas. Primero debe registrar una pila de compost.');
        return;
    }
    
    // Llenar select de pilas
    const selectPile = document.getElementById('selectPile');
    selectPile.innerHTML = '<option value="">-- Seleccione una pila --</option>';
    
    piles.forEach(pile => {
        const option = document.createElement('option');
        option.value = pile.number;
        option.textContent = `${pile.number} (Armada: ${formatDate(pile.assemblyDate)})`;
        selectPile.appendChild(option);
    });
    
    document.getElementById('dailyRecordForm').style.display = 'block';
}

function closeDailyRecordForm() {
    document.getElementById('dailyRecordForm').style.display = 'none';
    document.getElementById('dailyRecordForm').querySelector('form').reset();
    document.getElementById('turnoverRecommendation').style.display = 'none';
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('recordDate').value = today;
}

function updateTurnoverRecommendation() {
    const temperature = parseFloat(document.getElementById('temperature').value);
    const recommendationDiv = document.getElementById('turnoverRecommendation');
    
    if (isNaN(temperature)) {
        recommendationDiv.style.display = 'none';
        return;
    }
    
    const result = shouldTurnover(temperature);
    recommendationDiv.style.display = 'block';
    
    if (result.should === true) {
        recommendationDiv.className = 'alert alert-warning';
        recommendationDiv.innerHTML = `<strong>⚠️ Recomendación:</strong> ${result.reason}`;
    } else if (result.should === false) {
        recommendationDiv.className = 'alert alert-info';
        recommendationDiv.innerHTML = `<strong>ℹ️ Recomendación:</strong> ${result.reason}`;
    } else {
        recommendationDiv.className = 'alert alert-success';
        recommendationDiv.innerHTML = `<strong>✓ Recomendación:</strong> ${result.reason}`;
    }
}

async function registerDailyRecord(event) {
    event.preventDefault();
    
    const pileNumber = document.getElementById('selectPile').value;
    const date = document.getElementById('recordDate').value;
    const temperature = parseFloat(document.getElementById('temperature').value);
    const oxygen = parseFloat(document.getElementById('oxygen').value);
    const humidityPhase = parseInt(document.getElementById('humidity').value, 10);
    const probioBalance = parseFloat(document.getElementById('probioBalance').value) || 0;
    const turnover = document.querySelector('input[name="turnover"]:checked').value;
    const observations = document.getElementById('observations').value.trim();

    if (![1, 2, 3, 4].includes(humidityPhase)) {
        alert('❌ Error: Debe seleccionar una fase de humedad (1 a 4).');
        return;
    }
    const humidity = HUMIDITY_PHASE_RANGES[humidityPhase].mid;
    
    // Verificar que la fecha no sea anterior a la fecha de armado
    const pile = piles.find(p => p.number === pileNumber);
    if (new Date(date) < new Date(pile.assemblyDate)) {
        alert('❌ Error: La fecha del registro no puede ser anterior a la fecha de armado de la pila.');
        return;
    }
    
    // Verificar si ya existe un registro para esta pila en esta fecha
    const existingRecord = dailyRecords.find(r => r.pileNumber === pileNumber && r.date === date);
    if (existingRecord) {
        if (!confirm('⚠️ Ya existe un registro para esta pila en esta fecha. ¿Desea actualizarlo?')) {
            return;
        }
        // Actualizar registro existente
        existingRecord.temperature = temperature;
        existingRecord.oxygen = oxygen;
        existingRecord.humidity = humidity;
        existingRecord.humidityPhase = humidityPhase;
        existingRecord.probioBalance = probioBalance;
        existingRecord.turnover = turnover;
        existingRecord.observations = observations;
        existingRecord.updatedAt = new Date().toISOString();
    } else {
        // Crear nuevo registro
        const newRecord = {
            pileNumber: pileNumber,
            date: date,
            temperature: temperature,
            oxygen: oxygen,
            humidity: humidity,
            humidityPhase: humidityPhase,
            probioBalance: probioBalance,
            turnover: turnover,
            observations: observations,
            createdAt: new Date().toISOString()
        };
        
        dailyRecords.push(newRecord);
    }
    
    await saveData();
    renderDashboard();
    renderProfessionalDashboard();
    closeDailyRecordForm();
    openSection('pilesSection');
    
    alert(`✅ Registro guardado exitosamente para la pila ${pileNumber}`);
}

// ==========================================
// FORMULARIO MATERIAL VEGETAL
// ==========================================

function showMaterialForm() {
    document.getElementById('materialForm').style.display = 'block';
    toggleMaterialOriginOtherField();
    document.getElementById('materialOrigin').focus();
}

function closeMaterialForm() {
    document.getElementById('materialForm').style.display = 'none';
    document.getElementById('materialForm').querySelector('form').reset();
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('materialDate').value = today;
    toggleMaterialOriginOtherField();
}

function toggleMaterialOriginOtherField() {
    const originSelect = document.getElementById('materialOrigin');
    const otherGroup = document.getElementById('materialOriginOtherGroup');
    const otherInput = document.getElementById('materialOriginOther');
    if (!originSelect || !otherGroup || !otherInput) return;

    const isOther = originSelect.value === 'Otro';
    otherGroup.style.display = isOther ? 'block' : 'none';
    otherInput.required = isOther;
    if (!isOther) otherInput.value = '';
}

function calculateSpreadVolumeInput() {
    const remolqueVolume = parseFloat(document.getElementById('remolqueVolume').value);
    if (!isNaN(remolqueVolume) && remolqueVolume > 0) {
        const spreadVolume = calculateSpreadVolume(remolqueVolume);
        document.getElementById('spreadVolume').value = spreadVolume.toFixed(1);
    } else {
        document.getElementById('spreadVolume').value = '';
    }
}

async function registerMaterial(event) {
    event.preventDefault();
    
    const originSelection = document.getElementById('materialOrigin').value.trim();
    const originOther = document.getElementById('materialOriginOther').value.trim();
    const origin = originSelection === 'Otro' ? originOther : originSelection;
    const date = document.getElementById('materialDate').value;
    const remolqueVolume = parseFloat(document.getElementById('remolqueVolume').value);
    const spreadVolume = calculateSpreadVolume(remolqueVolume);
    const observations = document.getElementById('materialObservations').value.trim();

    if (!origin) {
        alert('❌ Error: Debe seleccionar o especificar el origen del material.');
        return;
    }
    
    // Validar volumen
    if (remolqueVolume <= 0) {
        alert('❌ Error: El volumen del remolque debe ser mayor a 0 m³.');
        return;
    }
    
    // Crear nuevo material
    const newMaterial = {
        id: generateMaterialId(),
        origin: origin,
        date: date,
        remolqueVolume: remolqueVolume,
        spreadVolume: spreadVolume,
        status: 'disponible',
        usedVolume: 0,
        observations: observations,
        createdAt: new Date().toISOString()
    };
    
    vegetableMaterials.push(newMaterial);
    
    // DISTRIBUCIÓN AUTOMÁTICA SOLO CON ESTE INGRESO
    let remainingFromThisEntry = spreadVolume;
    let siteOccupancy = getSiteOccupancy();

    // 1) Completar pilas parciales existentes con prioridad a las que menos necesitan
    const partialPiles = piles
        .filter(pile => pile.isPartial && pile.neededVolume > 0)
        .sort((a, b) => a.neededVolume - b.neededVolume);
    for (const pile of partialPiles) {
        if (remainingFromThisEntry <= 0) break;
        const toFill = Math.min(remainingFromThisEntry, pile.neededVolume);
        pile.initialVolume += toFill;
        pile.neededVolume -= toFill;
        if (pile.neededVolume <= 0) {
            pile.isPartial = false;
            pile.neededVolume = 0;
        }
        newMaterial.usedVolume += toFill;
        remainingFromThisEntry -= toFill;
    }

    // Refrescar capacidad (no cambia por completar parciales)
    siteOccupancy = getSiteOccupancy();

    // 2) Crear tantas pilas completas de 50 m³ como alcance y haya espacio
        let createdPiles = [];
    while (remainingFromThisEntry >= MAX_PILE_VOLUME && siteOccupancy.available > 0 && !siteOccupancy.isFull) {
            const autoPile = createAutoPile();
            autoPile.initialVolume = MAX_PILE_VOLUME;
            piles.push(autoPile);
            createdPiles.push(autoPile.number);
        newMaterial.usedVolume += MAX_PILE_VOLUME;
        remainingFromThisEntry -= MAX_PILE_VOLUME;
            
            const firstRecord = {
                pileId: autoPile.id,
                pileNumber: autoPile.number,
                date: autoPile.assemblyDate,
            temperature: 45.0,
                turnover: 'no',
                observations: 'Registro inicial - Pila creada automáticamente con material vegetal',
                createdAt: new Date().toISOString()
            };
            dailyRecords.push(firstRecord);
        siteOccupancy = getSiteOccupancy();
    }

    let distributionAlertShown = false;

    // 3) Si sobra material y hay espacio, crear una pila parcial con el remanente
    if (remainingFromThisEntry > 0 && siteOccupancy.available > 0 && !siteOccupancy.isFull) {
        const partial = createPartialPile(remainingFromThisEntry, true);
        newMaterial.usedVolume += remainingFromThisEntry;
        remainingFromThisEntry = 0;
        alert(`✅ Material registrado y distribuido.\n\nPila parcial creada: ${partial.number}\nVolumen: ${partial.initialVolume.toFixed(1)} m³\nFaltan: ${partial.neededVolume.toFixed(1)} m³`);
        distributionAlertShown = true;
    }

    // Actualizar estado del material de este ingreso
    if (newMaterial.usedVolume >= newMaterial.spreadVolume) {
        newMaterial.status = 'usado';
    } else if (newMaterial.usedVolume > 0) {
        newMaterial.status = 'parcial';
    }

    // Mensaje si se crearon pilas completas
    if (createdPiles.length > 0) {
        alert(`✅ Material vegetal distribuido en pilas.\n\nPilas creadas: ${createdPiles.join(', ')}\nVolumen por pila: ${MAX_PILE_VOLUME} m³`);
        distributionAlertShown = true;
    }

    await saveData();
    renderMaterialsDashboard();
    renderDashboard();
    renderProfessionalDashboard();
    closeMaterialForm();
    openSection('materialsSection');

    if (!distributionAlertShown) {
        const availableAfter = getAvailableMaterialVolume();
        const finalOccupancy = getSiteOccupancy();
        if (finalOccupancy.isFull) {
            alert(`✅ Material vegetal registrado exitosamente!\n\n⚠️ COMPOSTERA AL 100% DE CAPACIDAD\n\nID: ${newMaterial.id}\nOrigen: ${origin}\nVolumen remolque: ${remolqueVolume} m³\nVolumen después de desbrozar: ${spreadVolume} m³\n\n💰 Material disponible: ${availableAfter.toFixed(1)} m³`);
        } else {
            alert(`✅ Material vegetal registrado exitosamente!\n\nID: ${newMaterial.id}\nOrigen: ${origin}\nVolumen remolque: ${remolqueVolume} m³\nVolumen después de desbrozar: ${spreadVolume} m³\n\n💰 Material disponible: ${availableAfter.toFixed(1)} m³`);
        }
    }
}

// ==========================================
// ACTUALIZACIÓN DE PANEL DE VOLUMEN
// ==========================================

function updateVolumeSummary() {
    const totalVolume = calculateTotalVolume();
    const activePiles = piles.length;
    const nextAutoThreshold = AUTO_PILE_THRESHOLD;
    const siteOccupancy = getSiteOccupancy();
    
    document.getElementById('totalVolume').textContent = `${totalVolume.toFixed(1)} m³`;
    document.getElementById('activePiles').textContent = activePiles;
    document.getElementById('nextAutoPile').textContent = `${nextAutoThreshold} m³`;
    
    // Actualizar indicador de capacidad del sitio
    const capacityElement = document.getElementById('siteCapacity');
    if (capacityElement) {
        capacityElement.innerHTML = `
            <div class="capacity-indicator">
                <div class="capacity-header">
                    <span class="capacity-icon">🏭</span>
                    <span class="capacity-title">Capacidad Compostera</span>
                </div>
                <div class="capacity-stats">
                    <span class="capacity-current">${siteOccupancy.current}</span>
                    <span class="capacity-separator">/</span>
                    <span class="capacity-max">${siteOccupancy.max}</span>
                    <span class="capacity-percentage">(${siteOccupancy.percentage}%)</span>
                </div>
                <div class="capacity-bar">
                    <div class="capacity-fill" style="width: ${siteOccupancy.percentage}%"></div>
                </div>
                <div class="capacity-available">
                    📍 ${siteOccupancy.available} disponibles
                </div>
            </div>
        `;
    }
    
    // Mantener números en blanco para buen contraste sobre el fondo verde
    const summaryValues = ['totalVolume', 'activePiles', 'nextAutoPile'];
    summaryValues.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.color = '#ffffff';
    });
}

function createManualAutoPile() {
    if (!confirm('🔄 ¿Crear una pila automática ahora?\n\nEsto fusionará pilas existentes para optimizar el volumen.')) {
        return;
    }
    
    const autoPile = createAutoPile();
    piles.push(autoPile);
    
    // Intentar fusionar pilas para llenar la pila automática
    const fusionResult = fusePilesToTarget(autoPile);
    
    saveData();
    renderDashboard();
    renderProfessionalDashboard();
    
    if (fusionResult.fusedPiles.length > 0) {
        alert(`✅ Pila automática ${autoPile.number} creada exitosamente!\n\nSe fusionaron ${fusionResult.fusedPiles.length} pilas existentes.\nVolumen final: ${fusionResult.finalVolume.toFixed(1)} m³`);
    } else {
        alert(`✅ Pila automática ${autoPile.number} creada exitosamente!\n\nVolumen total del sistema: ${calculateTotalVolume().toFixed(1)} m³`);
    }
}

function updateMaterialSummary() {
    // Calcular información basada en las pilas
    const totalPileVolume = piles.reduce((total, pile) => total + pile.initialVolume, 0);
    const availableMaterial = getAvailableMaterialVolume();
    const usedMaterial = vegetableMaterials.reduce((total, material) => total + (material.usedVolume || 0), 0);
    
    // Calcular pilas activas y parciales
    const activePiles = piles.length;
    const partialPiles = piles.filter(pile => pile.isPartial).length;
    const completePiles = activePiles - partialPiles;
    
    // Calcular material sobrante si hay suficiente para una pila
    const remainingForNextPile = availableMaterial >= MAX_PILE_VOLUME ? 
        availableMaterial - MAX_PILE_VOLUME : 0;
    
    document.getElementById('totalMaterial').textContent = `${totalPileVolume.toFixed(1)} m³`;
    document.getElementById('availableMaterial').textContent = `${availableMaterial.toFixed(1)} m³`;
    document.getElementById('usedMaterial').textContent = `${usedMaterial.toFixed(1)} m³`;
    
    // Mostrar información de pilas y material sobrante
    const summaryContainer = document.querySelector('.material-summary');
    if (summaryContainer) {
        let pileInfo = '';
        
        if (activePiles > 0) {
            pileInfo = `<div class="alert alert-info" style="margin-top: 10px;">
                <strong>📦 Pilas Activas:</strong> ${activePiles} (${completePiles} completas, ${partialPiles} parciales)
                <br><strong>🏭 Volumen Total en Pilas:</strong> ${totalPileVolume.toFixed(1)} m³
            </div>`;
        }
        
        if (remainingForNextPile > 0) {
            pileInfo += `<div class="alert alert-warning" style="margin-top: 10px;">
                <strong>💰 Material sobrante:</strong> ${remainingForNextPile.toFixed(1)} m³ disponible para la siguiente pila
                <br><strong>📊 Necesitas:</strong> ${(MAX_PILE_VOLUME - remainingForNextPile).toFixed(1)} m³ más para crear otra pila
            </div>`;
        }
        
        // Buscar si ya existe el div de información y actualizarlo o crearlo
        let infoDiv = summaryContainer.querySelector('.pile-info');
        if (infoDiv) {
            infoDiv.innerHTML = pileInfo;
        } else if (pileInfo) {
            infoDiv = document.createElement('div');
            infoDiv.className = 'pile-info';
            infoDiv.innerHTML = pileInfo;
            summaryContainer.appendChild(infoDiv);
        }
    }
}

function renderMaterialsDashboard() {
    const container = document.getElementById('materialsContainer');
    
    console.log('Renderizando dashboard de materiales:', vegetableMaterials.length);
    
    if (vegetableMaterials.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <p>🌿 No hay material vegetal registrado</p>
                <p class="small">Comienza registrando material vegetal</p>
            </div>
        `;
        // Limpiar gráficas si no hay datos
        clearCharts();
        return;
    }
    
    // Ordenar materiales por fecha (más recientes primero)
    const sortedMaterials = [...vegetableMaterials].sort((a, b) => 
        new Date(b.date) - new Date(a.date)
    );
    
    // Configuración del slider
    const itemsPerPage = 4; // Mostrar 4 registros por página en layout horizontal
    const totalPages = Math.ceil(sortedMaterials.length / itemsPerPage);
    
    container.innerHTML = `
        <div class="materials-slider-container">
            <div class="materials-slider-header">
                <div class="slider-info">
                    <span class="slider-counter">Mostrando ${Math.min(itemsPerPage, sortedMaterials.length)} de ${sortedMaterials.length} registros</span>
                    <span class="slider-pages">Página 1 de ${totalPages}</span>
                </div>
                <div class="slider-controls">
                    <button class="slider-btn prev-btn" onclick="changeMaterialsPage(-1)" disabled>
                        ← Anterior
                    </button>
                    <button class="slider-btn next-btn" onclick="changeMaterialsPage(1)" ${totalPages <= 1 ? 'disabled' : ''}>
                        Siguiente →
                    </button>
                </div>
            </div>
            <div class="materials-slider" id="materialsSlider">
                ${renderMaterialsPage(sortedMaterials, 0, itemsPerPage)}
            </div>
            <div class="slider-dots" id="sliderDots">
                ${Array.from({length: totalPages}, (_, i) => 
                    `<span class="dot ${i === 0 ? 'active' : ''}" onclick="goToMaterialsPage(${i})"></span>`
                ).join('')}
            </div>
        </div>
    `;
    
    // Guardar datos para el slider
    window.materialsSliderData = {
        materials: sortedMaterials,
        currentPage: 0,
        itemsPerPage: itemsPerPage,
        totalPages: totalPages
    };
    
    // Renderizar gráficas estadísticas
    renderMaterialCharts();
}

function renderMaterialsPage(materials, startIndex, itemsPerPage) {
    const endIndex = Math.min(startIndex + itemsPerPage, materials.length);
    const pageMaterials = materials.slice(startIndex, endIndex);
    
    return pageMaterials.map(material => {
        const usage = calculateMaterialUsage(material);
        return `
            <div class="material-card-compact" onclick="showMaterialDetail('${material.id}')">
                <div class="material-card-header">
                    <div class="material-id">${material.id}</div>
                    <div class="material-origin">${material.origin}</div>
                </div>
                
                <div class="material-card-content">
                    <div class="material-dates">
                        <div class="material-date">
                            <span class="date-label">📅 Ingreso:</span>
                            <span class="date-value">${formatDate(material.date)}</span>
                        </div>
                    </div>
                    
                    <div class="material-volumes">
                        <div class="volume-row">
                            <span class="volume-label">🚛 Remolque:</span>
                            <span class="volume-value">${material.remolqueVolume.toFixed(1)} m³</span>
                        </div>
                        <div class="volume-row">
                            <span class="volume-label">✂️ Desbrozado:</span>
                            <span class="volume-value highlight">${material.spreadVolume.toFixed(1)} m³</span>
                        </div>
                        <div class="volume-row">
                            <span class="volume-label">✅ Usado:</span>
                            <span class="volume-value">${usage.used.toFixed(1)} m³</span>
                        </div>
                        <div class="volume-row">
                            <span class="volume-label">💰 Disponible:</span>
                            <span class="volume-value highlight">${usage.remaining.toFixed(1)} m³</span>
                        </div>
                    </div>
                    
                    <div class="material-progress">
                        <div class="progress-info">
                            <span class="progress-label">Uso: ${usage.percentage.toFixed(1)}%</span>
                        </div>
                        <div class="progress-bar-compact">
                            <div class="progress-fill-compact" style="width: ${usage.percentage}%"></div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function changeMaterialsPage(direction) {
    if (!window.materialsSliderData) return;
    
    const { materials, currentPage, itemsPerPage, totalPages } = window.materialsSliderData;
    const newPage = currentPage + direction;
    
    if (newPage < 0 || newPage >= totalPages) return;
    
    window.materialsSliderData.currentPage = newPage;
    
    // Actualizar contenido
    const slider = document.getElementById('materialsSlider');
    const counter = document.querySelector('.slider-counter');
    const pages = document.querySelector('.slider-pages');
    const prevBtn = document.querySelector('.prev-btn');
    const nextBtn = document.querySelector('.next-btn');
    const dots = document.querySelectorAll('.dot');
    
    slider.innerHTML = renderMaterialsPage(materials, newPage * itemsPerPage, itemsPerPage);
    
    // Actualizar controles
    const startItem = newPage * itemsPerPage + 1;
    const endItem = Math.min((newPage + 1) * itemsPerPage, materials.length);
    
    counter.textContent = `Mostrando ${startItem}-${endItem} de ${materials.length} registros`;
    pages.textContent = `Página ${newPage + 1} de ${totalPages}`;
    
    // Actualizar botones
    prevBtn.disabled = newPage === 0;
    nextBtn.disabled = newPage === totalPages - 1;
    
    // Actualizar dots
    dots.forEach((dot, index) => {
        dot.classList.toggle('active', index === newPage);
    });
}

function goToMaterialsPage(page) {
    if (!window.materialsSliderData) return;
    
    const { materials, itemsPerPage, totalPages } = window.materialsSliderData;
    
    if (page < 0 || page >= totalPages) return;
    
    window.materialsSliderData.currentPage = page;
    
    // Actualizar contenido
    const slider = document.getElementById('materialsSlider');
    const counter = document.querySelector('.slider-counter');
    const pages = document.querySelector('.slider-pages');
    const prevBtn = document.querySelector('.prev-btn');
    const nextBtn = document.querySelector('.next-btn');
    const dots = document.querySelectorAll('.dot');
    
    slider.innerHTML = renderMaterialsPage(materials, page * itemsPerPage, itemsPerPage);
    
    // Actualizar controles
    const startItem = page * itemsPerPage + 1;
    const endItem = Math.min((page + 1) * itemsPerPage, materials.length);
    
    counter.textContent = `Mostrando ${startItem}-${endItem} de ${materials.length} registros`;
    pages.textContent = `Página ${page + 1} de ${totalPages}`;
    
    // Actualizar botones
    prevBtn.disabled = page === 0;
    nextBtn.disabled = page === totalPages - 1;
    
    // Actualizar dots
    dots.forEach((dot, index) => {
        dot.classList.toggle('active', index === page);
    });
}

// ==========================================
// RENDERIZADO DEL DASHBOARD
// ==========================================

function renderDashboard() {
    console.log('🎨 renderDashboard() llamada');
    console.log('📦 Número de pilas:', piles.length);
    console.log('📦 Datos de pilas:', piles);
    
    const container = document.getElementById('pilesContainer');
    
    // Actualizar panel de volumen
    updateVolumeSummary();
    
    // Actualizar panel de materiales
    updateMaterialSummary();
    
    if (piles.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <p>📦 No hay pilas registradas</p>
                <p class="small">Comienza registrando material vegetal para crear pilas automáticamente</p>
            </div>
        `;
        return;
    }
    
    // Ordenar pilas por fecha de armado (más recientes primero)
    const sortedPiles = [...piles].sort((a, b) => 
        new Date(b.assemblyDate) - new Date(a.assemblyDate)
    );
    
    container.innerHTML = sortedPiles.map(pile => {
        const status = getPileStatus(pile.assemblyDate);
        const percentage = getMaturationPercentage(pile.assemblyDate);
        const weeksElapsed = calculateWeeksElapsed(pile.assemblyDate);
        const daysElapsed = calculateDaysElapsed(pile.assemblyDate);
        const lastTemp = getLastTemperature(pile.number);
        const recordCount = dailyRecords.filter(r => r.pileNumber === pile.number).length;
        const currentVolume = calculateCurrentVolume(pile.initialVolume, pile.assemblyDate);
        const phase = getDecompositionPhase(weeksElapsed);
        const decompositionPercentage = getDecompositionPercentage(pile.assemblyDate);
        const weeklyReduction = getWeeklyReductionPercentage(pile.assemblyDate);
        const isAutoCreated = pile.isAutoCreated || false;
        
        const isPartial = pile.isPartial || false;
        const partialProgress = isPartial ? (pile.initialVolume / MAX_PILE_VOLUME * 100) : 100;
        
        return `
            <div class="pile-card ${isAutoCreated ? 'auto-created' : ''} ${pile.isExisting ? 'existing-pile' : ''} ${isPartial ? 'partial-pile' : ''}" onclick="showPileDetail('${pile.number}')">
                <div class="pile-card-header">
                    <div class="pile-number">
                        ${pile.number}
                        ${isAutoCreated ? '<span class="auto-badge">AUTO</span>' : ''}
                        ${pile.isExisting ? '<span class="existing-badge">EXISTENTE</span>' : ''}
                        ${isPartial ? '<span class="partial-badge">PARCIAL</span>' : ''}
                    </div>
                    <div class="pile-status ${status.class}">${status.text}</div>
                </div>
                
                ${isPartial ? `
                <div class="partial-pile-indicator">
                    <div class="partial-progress">
                        <div class="partial-progress-bar">
                            <div class="partial-progress-fill" style="width: ${partialProgress}%"></div>
                        </div>
                        <div class="partial-progress-text">
                            ${pile.initialVolume.toFixed(1)} m³ / ${MAX_PILE_VOLUME} m³ (${partialProgress.toFixed(1)}%)
                        </div>
                        <div class="partial-needed">
                            Faltan: ${pile.neededVolume.toFixed(1)} m³
                        </div>
                    </div>
                </div>
                ` : ''}
                
                <div class="pile-info">
                    <div class="pile-info-row">
                        <span class="pile-info-label">Fecha de armado:</span>
                        <span class="pile-info-value">${formatDate(pile.assemblyDate)}</span>
                    </div>
                    <div class="pile-info-row">
                        <span class="pile-info-label">Fecha proyectada:</span>
                        <span class="pile-info-value">${formatDate(pile.projectedDate)}</span>
                    </div>
                    <div class="pile-info-row">
                        <span class="pile-info-label">Tiempo transcurrido:</span>
                        <span class="pile-info-value">${weeksElapsed} semanas (${daysElapsed} días)</span>
                    </div>
                    ${!pile.isExisting ? `
                    <div class="pile-info-row">
                        <span class="pile-info-label">Volumen inicial:</span>
                        <span class="pile-info-value">${pile.initialVolume.toFixed(1)} m³</span>
                    </div>
                    ` : ''}
                    <div class="pile-info-row">
                        <span class="pile-info-label">Volumen actual:</span>
                        <span class="pile-info-value"><strong>${currentVolume.toFixed(1)} m³</strong></span>
                    </div>
                    <div class="pile-info-row">
                        <span class="pile-info-label">Fase:</span>
                        <span class="pile-info-value">${phase}</span>
                    </div>
                    <div class="pile-info-row">
                        <span class="pile-info-label">Descomposición:</span>
                        <span class="pile-info-value"><strong>${decompositionPercentage}%</strong></span>
                    </div>
                    <div class="pile-info-row">
                        <span class="pile-info-label">Reducción semanal:</span>
                        <span class="pile-info-value">${weeklyReduction}%</span>
                    </div>
                    <div class="pile-info-row">
                        <span class="pile-info-label">Registros:</span>
                        <span class="pile-info-value">${recordCount}</span>
                    </div>
                </div>
                
                ${lastTemp !== null ? `
                    <div class="temperature-display">
                        🌡️ Última temperatura: ${lastTemp.toFixed(1)}°C
                    </div>
                ` : ''}
                
                <div class="progress-bar">
                    <div class="progress-label">
                        <span>Progreso de maduración</span>
                        <span><strong>${percentage}%</strong></span>
                    </div>
                    <div class="progress-track">
                        <div class="progress-fill" style="width: ${percentage}%"></div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// ==========================================
// DETALLE DE PILA
// ==========================================

function showPileDetail(pileNumber) {
    const pile = piles.find(p => p.number === pileNumber);
    if (!pile) return;
    
    const pileRecords = dailyRecords
        .filter(r => r.pileNumber === pileNumber)
        .sort((a, b) => new Date(b.date) - new Date(a.date));
    
    const status = getPileStatus(pile.assemblyDate);
    const percentage = getMaturationPercentage(pile.assemblyDate);
    const weeksElapsed = calculateWeeksElapsed(pile.assemblyDate);
    const daysElapsed = calculateDaysElapsed(pile.assemblyDate);
    const daysRemaining = Math.max(0, (WEEKS_TO_MATURATION * 7) - daysElapsed);
    
    // Calcular estadísticas
    const temps = pileRecords.map(r => r.temperature);
    const avgTemp = temps.length > 0 ? (temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1) : 'N/A';
    const maxTemp = temps.length > 0 ? Math.max(...temps).toFixed(1) : 'N/A';
    const minTemp = temps.length > 0 ? Math.min(...temps).toFixed(1) : 'N/A';
     
     const oxygens = pileRecords.map(r => r.oxygen).filter(o => o !== undefined);
     const avgOxygen = oxygens.length > 0 ? (oxygens.reduce((a, b) => a + b, 0) / oxygens.length).toFixed(1) : 'N/A';
     const maxOxygen = oxygens.length > 0 ? Math.max(...oxygens).toFixed(1) : 'N/A';
     const minOxygen = oxygens.length > 0 ? Math.min(...oxygens).toFixed(1) : 'N/A';
     
     const humidityPhases = pileRecords.map(r => getHumidityPhaseFromRecord(r)).filter(p => p);
     const avgHumidityPhase = humidityPhases.length > 0 ? Math.round(humidityPhases.reduce((a, b) => a + b, 0) / humidityPhases.length) : null;
     const maxHumidityPhase = humidityPhases.length > 0 ? Math.max(...humidityPhases) : null;
     const minHumidityPhase = humidityPhases.length > 0 ? Math.min(...humidityPhases) : null;
     
     const probioBalances = pileRecords.map(r => r.probioBalance).filter(p => p !== undefined && p > 0);
     const totalProbioBalance = probioBalances.reduce((a, b) => a + b, 0).toFixed(1);
     const avgProbioBalance = probioBalances.length > 0 ? (probioBalances.reduce((a, b) => a + b, 0) / probioBalances.length).toFixed(1) : 'N/A';
     const maxProbioBalance = probioBalances.length > 0 ? Math.max(...probioBalances).toFixed(1) : 'N/A';
     const probioBalanceCount = probioBalances.length;
     
    const turnoverCount = pileRecords.filter(r => r.turnover === 'si').length;
    
    document.getElementById('detailPileTitle').textContent = `Detalle de ${pileNumber}`;
    
    const currentVolume = calculateCurrentVolume(pile.initialVolume, pile.assemblyDate);
    const phase = getDecompositionPhase(weeksElapsed);
    const characteristics = getDecompositionCharacteristics(weeksElapsed);
    const isAutoCreated = pile.isAutoCreated || false;
    
    const content = `
        <div style="padding: 30px;">
            <div class="detail-summary">
                <div class="detail-grid">
                    <div class="detail-item">
                        <div class="detail-item-label">Fecha de armado</div>
                        <div class="detail-item-value">${formatDate(pile.assemblyDate)}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-item-label">Fecha proyectada</div>
                        <div class="detail-item-value">${formatDate(pile.projectedDate)}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-item-label">Estado</div>
                        <div class="detail-item-value">${status.text}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-item-label">Progreso</div>
                        <div class="detail-item-value">${percentage}%</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-item-label">Semanas transcurridas</div>
                        <div class="detail-item-value">${weeksElapsed} de ${WEEKS_TO_MATURATION}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-item-label">Días restantes</div>
                        <div class="detail-item-value">${daysRemaining} días</div>
                    </div>
                    ${!pile.isExisting ? `
                    <div class="detail-item">
                        <div class="detail-item-label">Volumen inicial</div>
                        <div class="detail-item-value">${pile.initialVolume.toFixed(1)} m³</div>
                    </div>
                    ` : ''}
                    <div class="detail-item">
                        <div class="detail-item-label">Volumen actual</div>
                        <div class="detail-item-value"><strong>${currentVolume.toFixed(1)} m³</strong></div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-item-label">Fase de descomposición</div>
                        <div class="detail-item-value">${phase}</div>
                    </div>
                    <div class="detail-item" style="grid-column: 1 / -1;">
                        <div class="detail-item-label">Descripción de la fase</div>
                        <div class="detail-item-value" style="font-style: italic; color: #666; line-height: 1.4;">${getPhaseDescription(weeksElapsed)}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-item-label">Tipo de pila</div>
                        <div class="detail-item-value">${isAutoCreated ? '🔄 Automática' : '👤 Manual'}</div>
                    </div>
                </div>
            </div>
            
            <h3 style="margin-bottom: 15px; color: var(--dark-color);">📊 Información de Descomposición</h3>
            <div class="detail-grid" style="margin-bottom: 30px;">
                <div class="detail-item">
                    <div class="detail-item-label">Reducción de volumen</div>
                    <div class="detail-item-value">${((pile.initialVolume - currentVolume) / pile.initialVolume * 100).toFixed(1)}%</div>
                </div>
                <div class="detail-item">
                    <div class="detail-item-label">Volumen perdido</div>
                    <div class="detail-item-value">${(pile.initialVolume - currentVolume).toFixed(1)} m³</div>
                </div>
                <div class="detail-item">
                    <div class="detail-item-label">Factor de reducción</div>
                    <div class="detail-item-value">${getVolumeReductionFactor(weeksElapsed).toFixed(2)}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-item-label">Características actuales</div>
                    <div class="detail-item-value">${characteristics}</div>
                </div>
            </div>
            
            <h3 style="margin-bottom: 15px; color: var(--dark-color);">📊 Estadísticas</h3>
            <div class="detail-grid" style="margin-bottom: 30px;">
                <div class="detail-item">
                    <div class="detail-item-label">Total de registros</div>
                    <div class="detail-item-value">${pileRecords.length}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-item-label">Temp. promedio</div>
                    <div class="detail-item-value">${avgTemp}°C</div>
                </div>
                <div class="detail-item">
                    <div class="detail-item-label">Temp. máxima</div>
                    <div class="detail-item-value">${maxTemp}°C</div>
                </div>
                <div class="detail-item">
                    <div class="detail-item-label">Temp. mínima</div>
                    <div class="detail-item-value">${minTemp}°C</div>
                </div>
                 <div class="detail-item">
                     <div class="detail-item-label">Oxígeno promedio</div>
                     <div class="detail-item-value">${avgOxygen}%</div>
                 </div>
                 <div class="detail-item">
                     <div class="detail-item-label">Oxígeno máximo</div>
                     <div class="detail-item-value">${maxOxygen}%</div>
                 </div>
                 <div class="detail-item">
                     <div class="detail-item-label">Oxígeno mínimo</div>
                     <div class="detail-item-value">${minOxygen}%</div>
                 </div>
                 <div class="detail-item">
                     <div class="detail-item-label">Humedad promedio</div>
                     <div class="detail-item-value">${avgHumidityPhase ? formatHumidityPhase(avgHumidityPhase) : 'N/A'}</div>
                 </div>
                 <div class="detail-item">
                     <div class="detail-item-label">Humedad máxima</div>
                     <div class="detail-item-value">${maxHumidityPhase ? formatHumidityPhase(maxHumidityPhase) : 'N/A'}</div>
                 </div>
                 <div class="detail-item">
                     <div class="detail-item-label">Humedad mínima</div>
                     <div class="detail-item-value">${minHumidityPhase ? formatHumidityPhase(minHumidityPhase) : 'N/A'}</div>
                 </div>
                 <div class="detail-item">
                     <div class="detail-item-label">Bacterias total</div>
                     <div class="detail-item-value">${totalProbioBalance} L</div>
                 </div>
                 <div class="detail-item">
                     <div class="detail-item-label">Bacterias promedio</div>
                     <div class="detail-item-value">${avgProbioBalance} L</div>
                 </div>
                 <div class="detail-item">
                     <div class="detail-item-label">Bacterias máximo</div>
                     <div class="detail-item-value">${maxProbioBalance} L</div>
                 </div>
                 <div class="detail-item">
                     <div class="detail-item-label">Aplicaciones de bacterias</div>
                     <div class="detail-item-value">${probioBalanceCount}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-item-label">Volteos realizados</div>
                    <div class="detail-item-value">${turnoverCount}</div>
                </div>
            </div>
            
            <h3 style="margin-bottom: 15px; color: var(--dark-color);">📝 Historial de Registros</h3>
            ${pileRecords.length > 0 ? `
                <div style="overflow-x: auto;">
                    <table class="records-table">
                        <thead>
                            <tr>
                                <th>Fecha</th>
                                <th>Temperatura</th>
                                 <th>Oxígeno</th>
                                 <th>Humedad</th>
                                 <th>Bacterias</th>
                                <th>Volteo</th>
                                <th>Recomendación</th>
                                <th>Observaciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${pileRecords.map(record => {
                                const recommendation = shouldTurnover(record.temperature);
                                const recommendationText = recommendation.should === true ? '⚠️ Debe voltearse' 
                                    : recommendation.should === false ? 'ℹ️ No voltear' 
                                    : '✓ Opcional';
                                
                                return `
                                    <tr>
                                        <td>${formatDate(record.date)}</td>
                                        <td><strong>${record.temperature.toFixed(1)}°C</strong></td>
                                         <td>${record.oxygen ? record.oxygen.toFixed(1) + '%' : '-'}</td>
                                         <td>${formatHumidityPhase(getHumidityPhaseFromRecord(record))}</td>
                                         <td>${record.probioBalance && record.probioBalance > 0 ? record.probioBalance.toFixed(1) + ' L' : '-'}</td>
                                        <td>
                                            <span class="badge ${record.turnover === 'si' ? 'badge-yes' : 'badge-no'}">
                                                ${record.turnover === 'si' ? 'Sí' : 'No'}
                                            </span>
                                        </td>
                                        <td>${recommendationText}</td>
                                        <td>${record.observations || '-'}</td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            ` : `
                <p style="text-align: center; color: #95a5a6; padding: 20px;">
                    No hay registros diarios para esta pila todavía.
                </p>
            `}
            
            <div style="margin-top: 30px; padding-top: 20px; border-top: 2px solid var(--light-color);">
                <button class="btn btn-danger" onclick="deletePile('${pileNumber}')">
                    🗑️ Eliminar Pila
                </button>
            </div>
        </div>
    `;
    
    document.getElementById('pileDetailContent').innerHTML = content;
    document.getElementById('pileDetailModal').style.display = 'block';
}

function closePileDetail() {
    document.getElementById('pileDetailModal').style.display = 'none';
}

function deletePile(pileNumber) {
    if (!confirm(`⚠️ ¿Está seguro de que desea eliminar la pila ${pileNumber}?\n\nEsto eliminará también todos los registros asociados a esta pila.\n\nEsta acción no se puede deshacer.`)) {
        return;
    }
    
    // Eliminar pila
    piles = piles.filter(p => p.number !== pileNumber);
    
    // Eliminar registros asociados
    dailyRecords = dailyRecords.filter(r => r.pileNumber !== pileNumber);
    
    saveData();
    renderDashboard();
    renderProfessionalDashboard();
    
    // Actualizar inventario de compost
    updateCompostAvailability();
    renderCompostInventory();
    
    closePileDetail();
    
    alert(`✅ La pila ${pileNumber} ha sido eliminada exitosamente.`);
}

// ==========================================
// DETALLE DE MATERIAL VEGETAL
// ==========================================

function showMaterialDetail(materialId) {
    const material = vegetableMaterials.find(m => m.id === materialId);
    if (!material) return;
    
    const usage = calculateMaterialUsage(material);
    
    document.getElementById('detailPileTitle').textContent = `Detalle de ${materialId}`;
    
    const content = `
        <div style="padding: 30px;">
            <div class="detail-summary">
                <div class="detail-grid">
                    <div class="detail-item">
                        <div class="detail-item-label">ID del Material</div>
                        <div class="detail-item-value">${material.id}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-item-label">Origen</div>
                        <div class="detail-item-value">${material.origin}</div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-item-label">Fecha de ingreso</div>
                        <div class="detail-item-value">${formatDate(material.date)}</div>
                    </div>
                </div>
            </div>
            
            <h3 style="margin-bottom: 15px; color: var(--dark-color);">📊 Información de Volumen</h3>
            <div class="detail-grid" style="margin-bottom: 30px;">
                <div class="detail-item">
                    <div class="detail-item-label">Volumen en remolque</div>
                    <div class="detail-item-value">${material.remolqueVolume.toFixed(1)} m³</div>
                </div>
                <div class="detail-item">
                    <div class="detail-item-label">Volumen después de desbrozar</div>
                    <div class="detail-item-value"><strong>${material.spreadVolume.toFixed(1)} m³</strong></div>
                </div>
                <div class="detail-item">
                    <div class="detail-item-label">Volumen usado</div>
                    <div class="detail-item-value">${usage.used.toFixed(1)} m³</div>
                </div>
                <div class="detail-item">
                    <div class="detail-item-label">Volumen disponible</div>
                    <div class="detail-item-value"><strong>${usage.remaining.toFixed(1)} m³</strong></div>
                </div>
                <div class="detail-item">
                    <div class="detail-item-label">Porcentaje de uso</div>
                    <div class="detail-item-value">${usage.percentage.toFixed(1)}%</div>
                </div>
                <div class="detail-item">
                    <div class="detail-item-label">Reducción después de desbrozar</div>
                    <div class="detail-item-value">50%</div>
                </div>
            </div>
            
            ${material.observations ? `
                <h3 style="margin-bottom: 15px; color: var(--dark-color);">📝 Observaciones</h3>
                <div style="background: var(--light-color); padding: 15px; border-radius: var(--border-radius); margin-bottom: 20px;">
                    <p>${material.observations}</p>
                </div>
            ` : ''}
            
            <div style="margin-top: 30px; padding-top: 20px; border-top: 2px solid var(--light-color);">
                <button class="btn btn-danger" onclick="deleteMaterial('${material.id}')">
                    🗑️ Eliminar Material
                </button>
            </div>
        </div>
    `;
    
    document.getElementById('pileDetailContent').innerHTML = content;
    document.getElementById('pileDetailModal').style.display = 'block';
}

async function deleteMaterial(materialId) {
    if (!confirm(`⚠️ ¿Está seguro de que desea eliminar el material ${materialId}?\n\nEsta acción no se puede deshacer.`)) {
        return;
    }
    
    // Eliminar material
    vegetableMaterials = vegetableMaterials.filter(m => m.id !== materialId);
    
    await saveData();
    renderMaterialsDashboard();
    updateMaterialSummary();
    closePileDetail();
    
    alert(`✅ El material ${materialId} ha sido eliminado exitosamente.`);
}

// ==========================================
// SISTEMA DE FILTROS DE INFORMES
// ==========================================

function showReportFilters() {
    document.getElementById('reportFiltersModal').style.display = 'block';
    // Configurar fechas por defecto
    const today = new Date();
    const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate());
    
    document.getElementById('fechaInicio').value = lastMonth.toISOString().split('T')[0];
    document.getElementById('fechaFin').value = today.toISOString().split('T')[0];
}

function closeReportFilters() {
    document.getElementById('reportFiltersModal').style.display = 'none';
    document.getElementById('reportFiltersForm').reset();
}

function updateReportFilters() {
    const reportType = document.getElementById('reportType').value;
    const fincaFilter = document.getElementById('fincaFilter');
    const fechaFilter = document.getElementById('fechaFilter');
    const fechaFinFilter = document.getElementById('fechaFinFilter');
    const periodoFilter = document.getElementById('periodoFilter');
    
    // Ocultar todos los filtros primero
    fincaFilter.style.display = 'none';
    fechaFilter.style.display = 'none';
    fechaFinFilter.style.display = 'none';
    periodoFilter.style.display = 'none';
    
    // Mostrar filtros según el tipo de informe
    if (reportType.includes('finca')) {
        fincaFilter.style.display = 'block';
    }
    
    if (reportType.includes('fecha') || reportType === 'analisis_completo') {
        fechaFilter.style.display = 'block';
        fechaFinFilter.style.display = 'block';
        periodoFilter.style.display = 'block';
    }
}

function generateFilteredReport() {
    const reportType = document.getElementById('reportType').value;
    const selectedFinca = document.getElementById('selectedFinca').value;
    const fechaInicio = document.getElementById('fechaInicio').value;
    const fechaFin = document.getElementById('fechaFin').value;
    const periodo = document.getElementById('periodo').value;
    const incluirGraficos = document.getElementById('incluirGraficos').checked;
    const incluirDetalles = document.getElementById('incluirDetalles').checked;
    
    if (!reportType) {
        alert('❌ Por favor seleccione un tipo de informe.');
        return;
    }
    
    // Calcular fechas según el período seleccionado
    let startDate, endDate;
    if (periodo === 'personalizado') {
        startDate = new Date(fechaInicio);
        endDate = new Date(fechaFin);
    } else {
        const dates = calculatePeriodDates(periodo);
        startDate = dates.start;
        endDate = dates.end;
    }
    
    // Generar informe según el tipo
    switch (reportType) {
        case 'remolques_por_finca':
            generateRemolquesPorFincaReport(selectedFinca, startDate, endDate, incluirGraficos, incluirDetalles);
            break;
        case 'volumen_por_finca':
            generateVolumenPorFincaReport(selectedFinca, startDate, endDate, incluirGraficos, incluirDetalles);
            break;
        case 'remolques_por_fecha':
            generateRemolquesPorFechaReport(startDate, endDate, incluirGraficos, incluirDetalles);
            break;
        case 'volumen_por_fecha':
            generateVolumenPorFechaReport(startDate, endDate, incluirGraficos, incluirDetalles);
            break;
        case 'resumen_general':
            generateResumenGeneralReport(startDate, endDate, incluirGraficos, incluirDetalles);
            break;
        case 'analisis_completo':
            generateAnalisisCompletoReport(startDate, endDate, incluirGraficos, incluirDetalles);
            break;
    }
    
    closeReportFilters();
}

function calculatePeriodDates(periodo) {
    const today = new Date();
    const start = new Date();
    
    switch (periodo) {
        case 'ultima_semana':
            start.setDate(today.getDate() - 7);
            break;
        case 'ultimo_mes':
            start.setMonth(today.getMonth() - 1);
            break;
        case 'ultimos_3_meses':
            start.setMonth(today.getMonth() - 3);
            break;
        case 'ultimo_ano':
            start.setFullYear(today.getFullYear() - 1);
            break;
    }
    
    return { start, end: today };
}

// ==========================================
// GENERACIÓN DE INFORME PDF
// ==========================================

function generatePDFReport() {
    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('l', 'mm', 'a4');
        
        // Configuración del documento
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        let yPosition = 20;
        
        // Función para agregar nueva página si es necesario
        function checkNewPage(requiredSpace = 20) {
            if (yPosition + requiredSpace > pageHeight - 20) {
                doc.addPage();
                yPosition = 20;
                return true;
            }
            return false;
        }
        
        // Función para agregar texto con salto de línea automático
        function addText(text, x, y, maxWidth = pageWidth - 40) {
            const lines = doc.splitTextToSize(text, maxWidth);
            doc.text(lines, x, y);
            return y + (lines.length * 5);
        }
        
        // Función para agregar tabla
        function addTable(headers, data, startY) {
            let currentY = startY;
            const colWidths = [30, 40, 30, 30, 30, 30];
            const xStart = 20;
            
            // Headers
            doc.setFontSize(10);
            doc.setFont(undefined, 'bold');
            let xPos = xStart;
            headers.forEach((header, index) => {
                doc.text(header, xPos, currentY);
                xPos += colWidths[index];
            });
            currentY += 8;
            
            // Data
            doc.setFont(undefined, 'normal');
            doc.setFontSize(8);
            data.forEach(row => {
                if (checkNewPage(10)) currentY = 20;
                xPos = xStart;
                row.forEach((cell, index) => {
                    doc.text(cell.toString(), xPos, currentY);
                    xPos += colWidths[index];
                });
                currentY += 6;
            });
            
            return currentY + 10;
        }
        
        // 1. ENCABEZADO
        doc.setFontSize(20);
        doc.setFont(undefined, 'bold');
        doc.setTextColor(46, 204, 113); // Verde
        doc.text('SISTEMA DE GESTION DE COMPOST', pageWidth / 2, yPosition, { align: 'center' });
        yPosition += 15;
        
        doc.setFontSize(12);
        doc.setTextColor(0, 0, 0);
        doc.text('Informe Detallado de Movimientos', pageWidth / 2, yPosition, { align: 'center' });
        yPosition += 10;
        
        const currentDate = new Date().toLocaleDateString('es-ES', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        doc.setFontSize(10);
        doc.text(`Generado el: ${currentDate}`, pageWidth / 2, yPosition, { align: 'center' });
        yPosition += 8;
        doc.text('Creador por Andres Florez - Analista MTTO 2025', pageWidth / 2, yPosition, { align: 'center' });
        yPosition += 20;
        
        // 2. RESUMEN GENERAL
        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');
        doc.text('RESUMEN GENERAL', 20, yPosition);
        yPosition += 15;
        
        const totalPiles = piles.length;
        const totalMaterial = vegetableMaterials.reduce((sum, m) => sum + m.spreadVolume, 0);
        const totalRecords = dailyRecords.length;
        const totalVolume = calculateTotalVolume();
        
        doc.setFontSize(10);
        doc.setFont(undefined, 'normal');
        yPosition = addText(`• Total de Pilas: ${totalPiles}`, 20, yPosition);
        yPosition = addText(`• Total de Material Vegetal: ${totalMaterial.toFixed(1)} m³`, 20, yPosition);
        yPosition = addText(`• Total de Registros Diarios: ${totalRecords}`, 20, yPosition);
        yPosition = addText(`• Volumen Total Actual: ${totalVolume.toFixed(1)} m³`, 20, yPosition);
        yPosition += 15;
        
        // 3. PILAS DE COMPOST
        if (piles.length > 0) {
            checkNewPage(50);
            doc.setFontSize(14);
            doc.setFont(undefined, 'bold');
            doc.text('PILAS DE COMPOST', 20, yPosition);
            yPosition += 15;
            
            const sortedPiles = [...piles].sort((a, b) => new Date(b.assemblyDate) - new Date(a.assemblyDate));
            
            sortedPiles.forEach((pile, index) => {
                if (checkNewPage(30)) yPosition = 20;
                
                doc.setFontSize(12);
                doc.setFont(undefined, 'bold');
                doc.text(`Pila ${pile.number}`, 20, yPosition);
                yPosition += 8;
                
                doc.setFontSize(9);
                doc.setFont(undefined, 'normal');
                const weeksElapsed = calculateWeeksElapsed(pile.assemblyDate);
                const currentVolume = calculateCurrentVolume(pile.initialVolume, pile.assemblyDate);
                const phase = getDecompositionPhase(weeksElapsed);
                const status = getPileStatus(pile.assemblyDate);
                
                yPosition = addText(`• Fecha de armado: ${formatDate(pile.assemblyDate)}`, 25, yPosition);
                yPosition = addText(`• Volumen inicial: ${pile.initialVolume.toFixed(1)} m³`, 25, yPosition);
                yPosition = addText(`• Volumen actual: ${currentVolume.toFixed(1)} m³`, 25, yPosition);
                yPosition = addText(`• Fase: ${phase}`, 25, yPosition);
                yPosition = addText(`• Tipo: ${pile.isAutoCreated ? 'Automática' : 'Manual'}`, 25, yPosition);
                yPosition += 10;
            });
        }
        
        // 4. MATERIAL VEGETAL
        if (vegetableMaterials.length > 0) {
            checkNewPage(50);
            doc.setFontSize(14);
            doc.setFont(undefined, 'bold');
            doc.text('MATERIAL VEGETAL', 20, yPosition);
            yPosition += 15;
            
            const sortedMaterials = [...vegetableMaterials].sort((a, b) => new Date(b.date) - new Date(a.date));
            
            sortedMaterials.forEach((material, index) => {
                if (checkNewPage(25)) yPosition = 20;
                
                doc.setFontSize(10);
                doc.setFont(undefined, 'bold');
                doc.text(`${material.id} - ${material.origin}`, 20, yPosition);
                yPosition += 8;
                
                doc.setFontSize(9);
                doc.setFont(undefined, 'normal');
                const usage = calculateMaterialUsage(material);
                
                yPosition = addText(`• Fecha de ingreso: ${formatDate(material.date)}`, 25, yPosition);
                yPosition = addText(`• Volumen remolque: ${material.remolqueVolume.toFixed(1)} m³`, 25, yPosition);
                yPosition = addText(`• Volumen después de desbrozar: ${material.spreadVolume.toFixed(1)} m³`, 25, yPosition);
                yPosition = addText(`• Volumen usado: ${usage.used.toFixed(1)} m³`, 25, yPosition);
                yPosition = addText(`• Volumen disponible: ${usage.remaining.toFixed(1)} m³`, 25, yPosition);
                yPosition += 10;
            });
        }
        
        // 5. REGISTROS DIARIOS (Últimos 20)
        if (dailyRecords.length > 0) {
            checkNewPage(50);
            doc.setFontSize(14);
            doc.setFont(undefined, 'bold');
            doc.text('REGISTROS DIARIOS (Ultimos 20)', 20, yPosition);
            yPosition += 15;
            
            const sortedRecords = [...dailyRecords]
                .sort((a, b) => new Date(b.date) - new Date(a.date))
                .slice(0, 20);
            
            const headers = ['Fecha', 'Pila', 'Temp (°C)', 'Volteo', 'Observaciones'];
            const tableData = sortedRecords.map(record => [
                formatDate(record.date),
                record.pileNumber,
                record.temperature.toFixed(1),
                record.turnover === 'si' ? 'Sí' : 'No',
                record.observations || '-'
            ]);
            
            yPosition = addTable(headers, tableData, yPosition);
        }
        
        // 6. ESTADÍSTICAS AVANZADAS
        checkNewPage(30);
        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');
        doc.text('ESTADISTICAS AVANZADAS', 20, yPosition);
        yPosition += 15;
        
        // Calcular estadísticas
        const avgTemp = dailyRecords.length > 0 ? 
            (dailyRecords.reduce((sum, r) => sum + r.temperature, 0) / dailyRecords.length).toFixed(1) : 'N/A';
        const maxTemp = dailyRecords.length > 0 ? 
            Math.max(...dailyRecords.map(r => r.temperature)).toFixed(1) : 'N/A';
        const minTemp = dailyRecords.length > 0 ? 
            Math.min(...dailyRecords.map(r => r.temperature)).toFixed(1) : 'N/A';
        const turnoverCount = dailyRecords.filter(r => r.turnover === 'si').length;
        
        doc.setFontSize(10);
        doc.setFont(undefined, 'normal');
        yPosition = addText(`• Temperatura promedio: ${avgTemp}°C`, 20, yPosition);
        yPosition = addText(`• Temperatura máxima: ${maxTemp}°C`, 20, yPosition);
        yPosition = addText(`• Temperatura mínima: ${minTemp}°C`, 20, yPosition);
        yPosition = addText(`• Total de volteos realizados: ${turnoverCount}`, 20, yPosition);
        yPosition = addText(`• Material disponible: ${getAvailableMaterialVolume().toFixed(1)} m³`, 20, yPosition);
        yPosition += 15;
        
        // 7. PIE DE PÁGINA
        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(128, 128, 128);
            doc.text(`Pagina ${i} de ${pageCount}`, pageWidth / 2, pageHeight - 10, { align: 'center' });
            doc.text('Creador por Andres Florez - Analista MTTO 2025', pageWidth / 2, pageHeight - 5, { align: 'center' });
        }
        
        // Descargar el PDF
        const fileName = `Informe_Compost_${new Date().toISOString().split('T')[0]}.pdf`;
        doc.save(fileName);
        
        alert('✅ Informe PDF generado y descargado exitosamente!');
        
    } catch (error) {
        console.error('Error generando PDF:', error);
        alert('❌ Error al generar el informe PDF. Verifique la consola para más detalles.');
    }
}

function convertVolumeM3ToKg(volumeM3) {
    return volumeM3 * COMPOST_DENSITY_KG_PER_M3;
}

function createTemporaryChartImage(chartKey) {
    if (typeof Chart === 'undefined') return null;

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = 1200;
    tempCanvas.height = 700;
    const ctx = tempCanvas.getContext('2d');
    if (!ctx) return null;

    let config = null;

    if (chartKey === 'origin') {
        const originData = {};
        vegetableMaterials.forEach(material => {
            originData[material.origin] = (originData[material.origin] || 0) + material.spreadVolume;
        });
        const labels = Object.keys(originData);
        const data = labels.map(label => originData[label]);
        if (labels.length === 0) return null;
        config = {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{ data, backgroundColor: ['#4CAF50', '#2196F3', '#FF9800', '#9C27B0', '#F44336', '#00BCD4'] }]
            },
            options: { responsive: false, animation: false }
        };
    } else if (chartKey === 'month') {
        const monthData = {};
        vegetableMaterials.forEach(material => {
            const date = new Date(material.date);
            const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            const name = date.toLocaleDateString('es-ES', { month: 'short', year: 'numeric' });
            if (!monthData[key]) monthData[key] = { name, total: 0 };
            monthData[key].total += material.spreadVolume;
        });
        const keys = Object.keys(monthData).sort();
        if (keys.length === 0) return null;
        config = {
            type: 'bar',
            data: {
                labels: keys.map(k => monthData[k].name),
                datasets: [{ label: 'Volumen (m³)', data: keys.map(k => monthData[k].total), backgroundColor: 'rgba(33,150,243,0.8)' }]
            },
            options: { responsive: false, animation: false }
        };
    } else if (chartKey === 'totalVolume') {
        const originData = {};
        vegetableMaterials.forEach(material => {
            originData[material.origin] = (originData[material.origin] || 0) + material.spreadVolume;
        });
        const labels = Object.keys(originData);
        if (labels.length === 0) return null;
        config = {
            type: 'bar',
            data: {
                labels,
                datasets: [{ label: 'Volumen Total (m³)', data: labels.map(l => originData[l]), backgroundColor: '#4CAF50' }]
            },
            options: { responsive: false, animation: false }
        };
    } else if (chartKey === 'recent') {
        const recent = [...vegetableMaterials]
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .slice(0, 10)
            .reverse();
        if (recent.length === 0) return null;
        config = {
            type: 'line',
            data: {
                labels: recent.map(m => m.date),
                datasets: [{ label: 'Ingresos recientes (m³)', data: recent.map(m => m.spreadVolume), borderColor: '#FF9800', backgroundColor: 'rgba(255,152,0,0.2)', fill: true }]
            },
            options: { responsive: false, animation: false }
        };
    }

    if (!config) return null;

    const chart = new Chart(ctx, config);
    chart.update('none');
    const imageData = chart.toBase64Image();
    chart.destroy();
    return imageData;
}

function addChartsToPdfReport(doc, includeCharts) {
    if (!includeCharts) return;

    // Asegurar que las gráficas estén renderizadas antes de capturarlas
    renderMaterialCharts();

    const chartConfigs = [
        { key: 'origin', id: 'materialByOriginChart', title: 'Gráfica: Material por Sede' },
        { key: 'month', id: 'volumeByMonthChart', title: 'Gráfica: Volumen por Mes' },
        { key: 'totalVolume', id: 'totalVolumeByOriginChart', title: 'Gráfica: Volumen Total por Sede' },
        { key: 'recent', id: 'recentEntriesChart', title: 'Gráfica: Ingresos Recientes' }
    ];

    const availableCharts = chartConfigs
        .map(config => {
            const chartInstance = materialCharts[config.key];
            const canvas = document.getElementById(config.id);
            return { ...config, chartInstance, canvas };
        })
        .filter(item => item.chartInstance || item.canvas);

    if (availableCharts.length === 0) return;

    // Dibujar gráficas en cuadrícula (2x2) para que quepan en una sola hoja
    // Si hay más de 4, se agregan hojas adicionales con la misma distribución.
    const chartsPerPage = 4;
    const slots = [
        { x: 15, y: 20 },
        { x: 150, y: 20 },
        { x: 15, y: 110 },
        { x: 150, y: 110 }
    ];
    const imageWidth = 125;
    const imageHeight = 72;

    let chartsAdded = 0;

    for (let i = 0; i < availableCharts.length; i++) {
        const chart = availableCharts[i];
        const pageSlotIndex = i % chartsPerPage;

        if (pageSlotIndex === 0) {
            doc.addPage();
            doc.setFontSize(12);
            doc.text('GRÁFICAS DEL INFORME', 15, 12);
        }
        try {
            let imageData = chart.chartInstance
                ? chart.chartInstance.toBase64Image()
                : chart.canvas.toDataURL('image/png', 1.0);

            // Fallback robusto: generar gráfica temporal para PDF
            if (!imageData || !imageData.startsWith('data:image/') || imageData.length < 5000) {
                imageData = createTemporaryChartImage(chart.key);
            }

            if (!imageData || !imageData.startsWith('data:image/')) {
                console.warn(`⚠️ No se pudo capturar la gráfica: ${chart.title}`);
                continue;
            }

            const slot = slots[pageSlotIndex];
            doc.setFontSize(9);
            doc.text(chart.title, slot.x, slot.y);
            doc.addImage(imageData, 'PNG', slot.x, slot.y + 4, imageWidth, imageHeight);
            chartsAdded++;
        } catch (chartError) {
            console.warn(`⚠️ Error agregando gráfica al PDF: ${chart.title}`, chartError);
            // Continuar con las demás gráficas sin romper el informe
        }
    }

    // Si no se pudo agregar ninguna gráfica, eliminar la página vacía final añadida
    if (chartsAdded === 0) {
        const totalPages = doc.internal.getNumberOfPages();
        if (totalPages > 1) {
            doc.deletePage(totalPages);
        }
    }
}

// ==========================================
// UTILIDADES
// ==========================================

function formatDate(dateString) {
    const date = new Date(dateString + 'T00:00:00');
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return date.toLocaleDateString('es-ES', options);
}

// Cerrar modales al hacer clic fuera de ellos
window.onclick = function(event) {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });
}

// ==========================================
// FUNCIONES DE UTILIDAD PARA PILAS
// ==========================================

// Obtener la edad de una pila en semanas
function getPileAge(assemblyDate) {
    const today = new Date();
    const assembly = new Date(assemblyDate + 'T00:00:00');
    const diffTime = today - assembly;
    const diffWeeks = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 7));
    return Math.max(0, diffWeeks);
}

// Obtener el volumen actual de una pila considerando la descomposición
function getCurrentVolume(pile) {
    const age = getPileAge(pile.assemblyDate);
    const initialVolume = pile.initialVolume || 0;
    
    if (initialVolume === 0) {
        // Si no hay volumen inicial, usar el volumen actual como base
        return pile.currentVolume || 0;
    }
    
    const week = Math.min(age, 12);
    const decomposition = DECOMPOSITION_TABLE[week];
    return initialVolume * decomposition.volume;
}

// Obtener la fase de una pila basada en su edad
function getPilePhase(age) {
    const week = Math.min(age, 12);
    const decomposition = DECOMPOSITION_TABLE[week];
    return decomposition.phase;
}

// Obtener el porcentaje de descomposición de una pila
function getDecompositionPercentage(assemblyDate) {
    const age = getPileAge(assemblyDate);
    const week = Math.min(age, 12);
    const decomposition = DECOMPOSITION_TABLE[week];
    return decomposition.reduction;
}

// Obtener la reducción semanal de una pila
function getWeeklyReductionPercentage(assemblyDate) {
    const age = getPileAge(assemblyDate);
    const week = Math.min(age, 12);
    const decomposition = DECOMPOSITION_TABLE[week];
    return decomposition.weeklyReduction;
}

// ==========================================
// DASHBOARD PROFESIONAL
// ==========================================

// Función principal para renderizar el dashboard profesional
function renderProfessionalDashboard() {
    updateMetrics();
    updateTrends();
    renderSmartRecommendations();
}

// Actualizar métricas principales
function updateMetrics() {
    const totalPiles = piles.length;
    const totalVolume = piles.reduce((sum, pile) => sum + getCurrentVolume(pile), 0);
    const avgTemp = getAverageTemperature();
    
    // Animar valores
    animateValue('metricTotalPiles', 0, totalPiles, 1000);
    animateValue('metricTotalVolume', 0, totalVolume, 1000, ' m³');
    animateValue('metricAvgTemp', 0, avgTemp, 1000, '°C');
}

// Animar valores numéricos
function animateValue(elementId, start, end, duration, suffix = '') {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    const startTime = performance.now();
    const startValue = start;
    const endValue = end;
    
    function updateValue(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Función de easing (ease-out)
        const easeOut = 1 - Math.pow(1 - progress, 3);
        const currentValue = startValue + (endValue - startValue) * easeOut;
        
        element.textContent = Math.round(currentValue * 10) / 10 + suffix;
        
        if (progress < 1) {
            requestAnimationFrame(updateValue);
        }
    }
    
    requestAnimationFrame(updateValue);
}

// Actualizar tendencias
function updateTrends() {
    // Simular tendencias (en un sistema real, esto vendría de datos históricos)
    const trends = {
        piles: Math.random() > 0.5 ? '+' + Math.floor(Math.random() * 20) + '%' : '-' + Math.floor(Math.random() * 10) + '%',
        volume: Math.random() > 0.5 ? '+' + Math.floor(Math.random() * 15) + '%' : '-' + Math.floor(Math.random() * 8) + '%',
        temp: Math.random() > 0.5 ? '+' + Math.floor(Math.random() * 12) + '%' : '-' + Math.floor(Math.random() * 5) + '%'
    };
    
    // Actualizar elementos de tendencia
    updateTrendElement('trendPiles', trends.piles);
    updateTrendElement('trendVolume', trends.volume);
    updateTrendElement('trendTemp', trends.temp);
}

function updateTrendElement(elementId, trend) {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    element.textContent = trend;
    element.className = 'metric-trend ' + (trend.startsWith('+') ? 'positive' : 'negative');
}

// Calcular eficiencia del sistema
function calculateSystemEfficiency() {
    if (piles.length === 0) return 0;
    
    let totalEfficiency = 0;
    piles.forEach(pile => {
        const age = getPileAge(pile.assemblyDate);
        const phase = getPilePhase(age);
        
        // Eficiencia basada en la fase y temperatura promedio
        let efficiency = 0;
        switch (phase) {
            case 'Termofílica':
                efficiency = 85;
                break;
            case 'Mesofílica':
                efficiency = 70;
                break;
            case 'Maduración':
                efficiency = 60;
                break;
            default:
                efficiency = 40;
        }
        
        totalEfficiency += efficiency;
    });
    
    return Math.round(totalEfficiency / piles.length);
}


// Obtener distribución de fases
function getPhasesDistribution() {
    const phases = {};
    
    piles.forEach(pile => {
        const age = getPileAge(pile.assemblyDate);
        const phase = getPilePhase(age);
        
        if (!phases[phase]) {
            phases[phase] = 0;
        }
        phases[phase]++;
    });
    
    return Object.entries(phases).map(([phase, count]) => ({ phase, count }));
}




// Obtener volumen a una edad específica
function getVolumeAtAge(initialVolume, age) {
    const week = Math.min(age, 12);
    const decomposition = DECOMPOSITION_TABLE[week];
    return initialVolume * decomposition.volume;
}



// Obtener temperatura promedio
function getAverageTemperature() {
    if (piles.length === 0) return 0;
    
    let totalTemp = 0;
    let recordCount = 0;
    
    piles.forEach(pile => {
        const records = dailyRecords.filter(record => {
            if (record.pileId != null && pile.id != null) {
                return record.pileId === pile.id;
            }
            // Compatibilidad hacia atrás: usar número de pila si no hay id
            return record.pileNumber === pile.number;
        });
        records.forEach(record => {
            totalTemp += record.temperature;
            recordCount++;
        });
    });
    
    return recordCount > 0 ? Math.round(totalTemp / recordCount * 10) / 10 : 0;
}

// Renderizar recomendaciones inteligentes
function renderSmartRecommendations() {
    const container = document.getElementById('smartRecommendations');
    if (!container) return;
    
    const recommendations = generateSmartRecommendations();
    
    container.innerHTML = '';
    recommendations.forEach(rec => {
        const card = document.createElement('div');
        card.className = 'recommendation-card';
        card.innerHTML = `
            <div class="recommendation-title">${rec.title}</div>
            <div class="recommendation-description">${rec.description}</div>
        `;
        container.appendChild(card);
    });
}

// Generar recomendaciones inteligentes
function generateSmartRecommendations() {
    const recommendations = [];
    
    // Recomendación basada en temperatura
    const avgTemp = getAverageTemperature();
    if (avgTemp > 70) {
        recommendations.push({
            title: '🌡️ Temperatura Alta Detectada',
            description: `La temperatura promedio es de ${avgTemp}°C. Considera realizar volteos más frecuentes para evitar sobrecalentamiento.`
        });
    }
    
    // Recomendación basada en fases
    const phasesData = getPhasesDistribution();
    const termofilicas = phasesData.find(p => p.phase === 'Termofílica')?.count || 0;
    if (termofilicas > 0) {
        recommendations.push({
            title: '⚡ Optimización de Fase Termofílica',
            description: `${termofilicas} pila(s) en fase termofílica. Aprovecha esta fase para acelerar la descomposición.`
        });
    }
    
    // Recomendación basada en volumen
    const totalVolume = piles.reduce((sum, pile) => sum + getCurrentVolume(pile), 0);
    if (totalVolume > 500) {
        recommendations.push({
            title: '📦 Alto Volumen de Compost',
            description: `Tienes ${totalVolume.toFixed(1)} m³ de compost. Considera planificar la cosecha de pilas maduras.`
        });
    }
    
    // Recomendación basada en eficiencia
    const efficiency = calculateSystemEfficiency();
    if (efficiency < 60) {
        recommendations.push({
            title: '🔧 Mejora de Eficiencia',
            description: `La eficiencia del sistema es del ${efficiency}%. Revisa las condiciones de las pilas y considera ajustar el proceso.`
        });
    }
    
    // Si no hay recomendaciones específicas, mostrar una general
    if (recommendations.length === 0) {
        recommendations.push({
            title: '✅ Sistema Funcionando Correctamente',
            description: 'Tu sistema de compost está funcionando bien. Continúa con el monitoreo regular.'
        });
    }
    
    return recommendations;
}

// Actualizar gráfico de volumen según período

// Alternar vista del dashboard
function toggleDashboardView() {
    const button = document.getElementById('dashboardToggle');
    if (!button) return;
    
    // Cambiar texto del botón
    const currentText = button.textContent;
    if (currentText.includes('Cambiar Vista')) {
        button.textContent = '🔄 Vista Simple';
        // Aquí podrías implementar lógica para cambiar a vista simple
    } else {
        button.textContent = '🔄 Cambiar Vista';
        // Volver a vista completa
    }
}


// ==========================================
// SISTEMA DE SUGERENCIAS DE UNIÓN DE PILAS
// ==========================================

// Generar sugerencias de unión de pilas basadas en la reducción de volumen
function generatePileMergeSuggestions() {
    const suggestions = [];
    const suggestionIds = new Set();
    // Incluir pilas con volumen actual > 0, incluso si están parciales
    const activePiles = piles.filter(pile => getCurrentVolume(pile) > 0);
    const targetVolume = MAX_PILE_VOLUME;
    const minRecommendedVolume = MIN_MERGE_SUGGESTION_VOLUME;
    const maxRecommendedVolume = targetVolume * 1.1;
    
    if (activePiles.length < 2) {
        return suggestions; // No hay suficientes pilas para sugerir uniones
    }
    
    // Agrupar pilas por fase de descomposición y edad similar
    const pilesByPhase = {};
    activePiles.forEach(pile => {
        const age = getPileAge(pile.assemblyDate);
        const phase = getDecompositionPhase(age);
        const currentVolume = getCurrentVolume(pile);
        const reductionPercentage = getDecompositionPercentage(pile.assemblyDate);
        
        if (!pilesByPhase[phase]) {
            pilesByPhase[phase] = [];
        }
        pilesByPhase[phase].push({
            ...pile,
            age: age,
            currentVolume: currentVolume,
            phase: phase,
            reductionPercentage: reductionPercentage
        });
    });
    
    // Generar sugerencias para cada fase
    Object.entries(pilesByPhase).forEach(([phase, phasePiles]) => {
        if (phasePiles.length >= 2) {
            // Ordenar por volumen actual (de menor a mayor)
            phasePiles.sort((a, b) => a.currentVolume - b.currentVolume);
            
            // SUGERENCIAS DE 2 PILAS
            for (let i = 0; i < phasePiles.length - 1; i++) {
                for (let j = i + 1; j < phasePiles.length; j++) {
                    const pile1 = phasePiles[i];
                    const pile2 = phasePiles[j];
                    const combinedVolume = pile1.currentVolume + pile2.currentVolume;
                    
                    // Sugerir unión si el volumen combinado queda cerca del objetivo operativo
                    if (combinedVolume >= minRecommendedVolume && combinedVolume <= maxRecommendedVolume) {
                        const targetGap = Math.abs(targetVolume - combinedVolume);
                        const volumeMissingToTarget = Math.max(0, targetVolume - combinedVolume);
                        const efficiency = Math.round((Math.min(combinedVolume, targetVolume) / targetVolume) * 100);
                        
                        suggestions.push({
                            id: `merge_2_${pile1.number}_${pile2.number}`,
                            type: '2_piles',
                            piles: [pile1, pile2],
                            combinedVolume: combinedVolume,
                            spaceSaved: volumeMissingToTarget,
                            efficiency: efficiency,
                            phase: phase,
                            targetGap: targetGap,
                            benefit: combinedVolume <= targetVolume ?
                                `Acerca la pila al objetivo de ${targetVolume} m³ (faltan ${volumeMissingToTarget.toFixed(1)} m³)` :
                                `Supera levemente el objetivo (${(combinedVolume - targetVolume).toFixed(1)} m³ por encima)`,
                            priority: targetGap <= targetVolume * 0.1 ? 'high' : targetGap <= targetVolume * 0.2 ? 'medium' : 'low',
                            description: `Unir Pila ${pile1.number} + Pila ${pile2.number}`
                        });
                        suggestionIds.add(`merge_2_${pile1.number}_${pile2.number}`);
                    }
                }
            }
            
            // SUGERENCIAS DE 3 PILAS (solo si hay al menos 3 pilas en la misma fase)
            if (phasePiles.length >= 3) {
                for (let i = 0; i < phasePiles.length - 2; i++) {
                    for (let j = i + 1; j < phasePiles.length - 1; j++) {
                        for (let k = j + 1; k < phasePiles.length; k++) {
                            const pile1 = phasePiles[i];
                            const pile2 = phasePiles[j];
                            const pile3 = phasePiles[k];
                            const combinedVolume = pile1.currentVolume + pile2.currentVolume + pile3.currentVolume;
                            
                            // Sugerir unión de 3 pilas si el volumen combinado queda cerca del objetivo operativo
                            if (combinedVolume >= minRecommendedVolume && combinedVolume <= maxRecommendedVolume) {
                                const targetGap = Math.abs(targetVolume - combinedVolume);
                                const volumeMissingToTarget = Math.max(0, targetVolume - combinedVolume);
                                const efficiency = Math.round((Math.min(combinedVolume, targetVolume) / targetVolume) * 100);
                                
                                suggestions.push({
                                    id: `merge_3_${pile1.number}_${pile2.number}_${pile3.number}`,
                                    type: '3_piles',
                                    piles: [pile1, pile2, pile3],
                                    combinedVolume: combinedVolume,
                                    spaceSaved: volumeMissingToTarget,
                                    efficiency: efficiency,
                                    phase: phase,
                                    targetGap: targetGap,
                                    benefit: combinedVolume <= targetVolume ?
                                        `Acerca la pila al objetivo de ${targetVolume} m³ (faltan ${volumeMissingToTarget.toFixed(1)} m³)` :
                                        `Supera levemente el objetivo (${(combinedVolume - targetVolume).toFixed(1)} m³ por encima)`,
                                    priority: targetGap <= targetVolume * 0.1 ? 'high' : targetGap <= targetVolume * 0.2 ? 'medium' : 'low',
                                    description: `Unir Pila ${pile1.number} + Pila ${pile2.number} + Pila ${pile3.number}`
                                });
                                suggestionIds.add(`merge_3_${pile1.number}_${pile2.number}_${pile3.number}`);
                            }
                        }
                    }
                }
            }
        }
    });

    // Regla adicional: sugerir remontes con pilas antiguas para acercarse al objetivo operativo
    const oldPiles = activePiles
        .map(pile => {
            const age = getPileAge(pile.assemblyDate);
            return {
                ...pile,
                age,
                currentVolume: getCurrentVolume(pile),
                phase: getDecompositionPhase(age),
                reductionPercentage: getDecompositionPercentage(pile.assemblyDate)
            };
        })
        .filter(pile => pile.age >= WEEKS_TO_DISPATCH && pile.currentVolume > 0);

    if (oldPiles.length >= 2) {
        oldPiles.sort((a, b) => a.currentVolume - b.currentVolume);

        for (let i = 0; i < oldPiles.length - 1; i++) {
            for (let j = i + 1; j < oldPiles.length; j++) {
                const pile1 = oldPiles[i];
                const pile2 = oldPiles[j];
                const combinedVolume = pile1.currentVolume + pile2.currentVolume;
                const suggestionId = `merge_old_2_${pile1.number}_${pile2.number}`;

                if (suggestionIds.has(suggestionId)) continue;
                if (combinedVolume < minRecommendedVolume || combinedVolume > maxRecommendedVolume) continue;

                const targetGap = Math.abs(targetVolume - combinedVolume);
                const volumeMissingToTarget = Math.max(0, targetVolume - combinedVolume);
                const efficiency = Math.round((Math.min(combinedVolume, targetVolume) / targetVolume) * 100);

                suggestions.push({
                    id: suggestionId,
                    type: '2_piles',
                    piles: [pile1, pile2],
                    combinedVolume,
                    spaceSaved: volumeMissingToTarget,
                    efficiency,
                    phase: `Pilas antiguas (>= ${WEEKS_TO_DISPATCH} semanas)`,
                    targetGap,
                    benefit: `Remonte sugerido: unir pilas antiguas para acercarse a ${targetVolume} m³`,
                    priority: targetGap <= targetVolume * 0.1 ? 'high' : 'medium',
                    description: `Remonte antiguo: Pila ${pile1.number} + Pila ${pile2.number}`
                });

                suggestionIds.add(suggestionId);
            }
        }

        if (oldPiles.length >= 3) {
            for (let i = 0; i < oldPiles.length - 2; i++) {
                for (let j = i + 1; j < oldPiles.length - 1; j++) {
                    for (let k = j + 1; k < oldPiles.length; k++) {
                        const pile1 = oldPiles[i];
                        const pile2 = oldPiles[j];
                        const pile3 = oldPiles[k];
                        const combinedVolume = pile1.currentVolume + pile2.currentVolume + pile3.currentVolume;
                        const suggestionId = `merge_old_3_${pile1.number}_${pile2.number}_${pile3.number}`;

                        if (suggestionIds.has(suggestionId)) continue;
                        if (combinedVolume < minRecommendedVolume || combinedVolume > maxRecommendedVolume) continue;

                        const targetGap = Math.abs(targetVolume - combinedVolume);
                        const volumeMissingToTarget = Math.max(0, targetVolume - combinedVolume);
                        const efficiency = Math.round((Math.min(combinedVolume, targetVolume) / targetVolume) * 100);

                        suggestions.push({
                            id: suggestionId,
                            type: '3_piles',
                            piles: [pile1, pile2, pile3],
                            combinedVolume,
                            spaceSaved: volumeMissingToTarget,
                            efficiency,
                            phase: `Pilas antiguas (>= ${WEEKS_TO_DISPATCH} semanas)`,
                            targetGap,
                            benefit: `Remonte sugerido: unir pilas antiguas para acercarse a ${targetVolume} m³`,
                            priority: targetGap <= targetVolume * 0.1 ? 'high' : 'medium',
                            description: `Remonte antiguo: Pila ${pile1.number} + Pila ${pile2.number} + Pila ${pile3.number}`
                        });

                        suggestionIds.add(suggestionId);
                    }
                }
            }
        }
    }

    // Regla de respaldo: sugerir unión por volumen mínimo (>= 80 m³) sin exigir misma fase
    if (activePiles.length >= 2) {
        const allPiles = activePiles.map(pile => {
            const age = getPileAge(pile.assemblyDate);
            return {
                ...pile,
                age,
                currentVolume: getCurrentVolume(pile),
                phase: getDecompositionPhase(age),
                reductionPercentage: getDecompositionPercentage(pile.assemblyDate)
            };
        });

        for (let i = 0; i < allPiles.length - 1; i++) {
            for (let j = i + 1; j < allPiles.length; j++) {
                const pile1 = allPiles[i];
                const pile2 = allPiles[j];
                const combinedVolume = pile1.currentVolume + pile2.currentVolume;
                const suggestionId = `merge_fallback_2_${pile1.number}_${pile2.number}`;

                if (suggestionIds.has(suggestionId)) continue;
                if (combinedVolume < MIN_MERGE_SUGGESTION_VOLUME || combinedVolume > targetVolume * 1.2) continue;

                const targetGap = Math.abs(targetVolume - combinedVolume);
                const volumeMissingToTarget = Math.max(0, targetVolume - combinedVolume);
                const efficiency = Math.round((Math.min(combinedVolume, targetVolume) / targetVolume) * 100);

                suggestions.push({
                    id: suggestionId,
                    type: '2_piles',
                    piles: [pile1, pile2],
                    combinedVolume,
                    spaceSaved: volumeMissingToTarget,
                    efficiency,
                    phase: `Unión por mínimo de ${MIN_MERGE_SUGGESTION_VOLUME} m³`,
                    targetGap,
                    benefit: `Cumple mínimo de unión (${MIN_MERGE_SUGGESTION_VOLUME} m³) y se acerca al objetivo de ${targetVolume} m³`,
                    priority: targetGap <= targetVolume * 0.1 ? 'high' : 'medium',
                    description: `Unión mínima: Pila ${pile1.number} + Pila ${pile2.number}`
                });

                suggestionIds.add(suggestionId);
            }
        }
    }
    
    // Ordenar sugerencias por prioridad y beneficio
    suggestions.sort((a, b) => {
        const priorityOrder = { 'high': 3, 'medium': 2, 'low': 1 };
        if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
            return priorityOrder[b.priority] - priorityOrder[a.priority];
        }
        return (a.targetGap ?? 999) - (b.targetGap ?? 999);
    });
    
    return suggestions.slice(0, 8); // Máximo 8 sugerencias
}

// Confirmar unión de pilas sugeridas con advertencias
function confirmPileMerge(suggestionId) {
    const suggestion = generatePileMergeSuggestions().find(s => s.id === suggestionId);
    if (!suggestion) {
        alert('❌ Sugerencia no encontrada');
        return;
    }
    
    const { piles: pilesToMerge, combinedVolume, phase, type } = suggestion;
    const pileNumbers = pilesToMerge.map(p => p.number).join(', ');
    
    // Crear mensaje de confirmación detallado
    let confirmMessage = `🔗 CONFIRMAR UNIÓN DE PILAS\n\n`;
    confirmMessage += `📊 INFORMACIÓN DE LA UNIÓN:\n`;
    confirmMessage += `• Tipo: ${type === '2_piles' ? 'Unión de 2 pilas' : 'Unión de 3 pilas'}\n`;
    confirmMessage += `• Pilas a unir: ${pileNumbers}\n`;
    confirmMessage += `• Volumen combinado: ${combinedVolume.toFixed(1)} m³\n`;
    confirmMessage += `• Fase: ${phase}\n\n`;
    
    confirmMessage += `📋 DETALLES DE LAS PILAS:\n`;
    pilesToMerge.forEach((pile, index) => {
        confirmMessage += `${index + 1}. Pila ${pile.number}:\n`;
        confirmMessage += `   • Volumen actual: ${pile.currentVolume.toFixed(1)} m³\n`;
        confirmMessage += `   • Edad: ${pile.age} semanas\n`;
        confirmMessage += `   • Reducción: ${pile.reductionPercentage}%\n`;
        confirmMessage += `   • Fecha de armado: ${new Date(pile.assemblyDate).toLocaleDateString()}\n\n`;
    });
    
    confirmMessage += `⚠️ ADVERTENCIAS IMPORTANTES:\n`;
    confirmMessage += `• Esta acción NO se puede deshacer\n`;
    confirmMessage += `• Se liberará ${pilesToMerge.length - 1} espacio(s) físico(s)\n`;
    confirmMessage += `• La nueva pila mantendrá la fase de descomposición\n`;
    confirmMessage += `• Se conservará el historial de registros\n\n`;
    
    confirmMessage += `¿Está seguro de que desea proceder con esta unión?`;
    
    if (!confirm(confirmMessage)) {
        return;
    }
    
    // Segunda confirmación para uniones de 3 pilas
    if (type === '3_piles') {
        const secondConfirm = `⚠️ CONFIRMACIÓN ADICIONAL\n\n` +
            `Está a punto de unir 3 pilas (${pileNumbers}).\n\n` +
            `Esta es una operación compleja que:\n` +
            `• Liberará 2 espacios físicos\n` +
            `• Creará una pila de gran volumen (${combinedVolume.toFixed(1)} m³)\n` +
            `• Requerirá más espacio para manejo\n\n` +
            `¿Confirma que desea continuar?`;
            
        if (!confirm(secondConfirm)) {
            return;
        }
    }
    
    // Ejecutar la unión
    executePileMerge(suggestionId);
}

// Confirmar unión de pilas seleccionadas manualmente por el usuario
function confirmManualPileMerge() {
    const container = document.getElementById('mergeSuggestionsContent');
    if (!container) return;
    
    const checkboxes = container.querySelectorAll('.manual-merge-checkbox:checked');
    const selectedNumbers = Array.from(checkboxes).map(cb => cb.value);
    
    if (selectedNumbers.length < 2 || selectedNumbers.length > 3) {
        alert('⚠️ Seleccione 2 o 3 pilas para realizar la unión.');
        return;
    }
    
    const pilesToMerge = piles.filter(p => selectedNumbers.includes(p.number));
    if (pilesToMerge.length < 2) {
        alert('❌ No se encontraron las pilas seleccionadas.');
        return;
    }
    
    const combinedVolume = pilesToMerge.reduce((sum, pile) => sum + getCurrentVolume(pile), 0);
    const oldestPile = pilesToMerge.reduce((oldest, pile) => {
        return new Date(pile.assemblyDate) < new Date(oldest.assemblyDate) ? pile : oldest;
    }, pilesToMerge[0]);
    const phase = getDecompositionPhase(getPileAge(oldestPile.assemblyDate));
    const type = pilesToMerge.length === 2 ? '2_piles' : '3_piles';
    const pileNumbersSorted = pilesToMerge
        .map(p => p.number)
        .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))
        .join(', ');
    
    let confirmMessage = `🔗 CONFIRMAR UNIÓN MANUAL DE PILAS\n\n`;
    confirmMessage += `📊 INFORMACIÓN DE LA UNIÓN:\n`;
    confirmMessage += `• Tipo: ${type === '2_piles' ? 'Unión de 2 pilas' : 'Unión de 3 pilas'}\n`;
    confirmMessage += `• Pilas a unir: ${pileNumbersSorted}\n`;
    confirmMessage += `• Volumen combinado (aprox.): ${combinedVolume.toFixed(1)} m³\n`;
    confirmMessage += `• Fase (según la pila más antigua): ${phase}\n\n`;
    confirmMessage += `⚠️ ADVERTENCIAS IMPORTANTES:\n`;
    confirmMessage += `• Esta acción NO se puede deshacer\n`;
    confirmMessage += `• Se liberará ${pilesToMerge.length - 1} espacio(s) físico(s)\n`;
    confirmMessage += `• La nueva pila heredará la fecha de armado de la pila más antigua\n\n`;
    confirmMessage += `¿Está seguro de que desea proceder con esta unión manual?`;
    
    if (!confirm(confirmMessage)) {
        return;
    }
    
    executeManualPileMerge(pilesToMerge, combinedVolume, phase, type);
}

// Ejecutar unión de pilas seleccionadas manualmente
function executeManualPileMerge(pilesToMerge, combinedVolume, phase, type) {
    const pileNumbersSorted = pilesToMerge
        .map(p => p.number)
        .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
    const newNumber = pileNumbersSorted.join('-');
    
    const oldestPile = pilesToMerge.reduce((oldest, pile) => {
        return new Date(pile.assemblyDate) < new Date(oldest.assemblyDate) ? pile : oldest;
    }, pilesToMerge[0]);
    
    const newPile = {
        id: getNextPileId(),
        number: newNumber,
        assemblyDate: oldestPile.assemblyDate,
        projectedDate: oldestPile.projectedDate,
        initialVolume: combinedVolume,
        createdAt: new Date().toISOString(),
        isAutoCreated: false,
        mergedFrom: pilesToMerge.map(p => p.number),
        mergeType: type,
        mergeDate: new Date().toISOString()
    };
    
    const originalPileNumbers = pilesToMerge.map(p => p.number);
    piles = piles.filter(pile => !originalPileNumbers.includes(pile.number));
    piles.push(newPile);
    
    const mergeRecord = {
        pileId: newPile.id,
        pileNumber: newPile.number,
        date: new Date().toISOString().split('T')[0],
        temperature: 45.0,
        turnover: 'no',
        observations: `Pila creada por UNIÓN MANUAL de ${type === '2_piles' ? '2' : '3'} pilas: ${pileNumbersSorted.join(', ')}. Volumen combinado aprox.: ${combinedVolume.toFixed(1)} m³`,
        createdAt: new Date().toISOString()
    };
    
    dailyRecords.push(mergeRecord);
    
    saveData();
    renderDashboard();
    renderMaterialsDashboard();
    renderProfessionalDashboard();
    updateCompostAvailability();
    renderCompostInventory();
    closeMergeSuggestions();
    
    alert(
        `✅ Unión manual realizada exitosamente.\n\n` +
        `📦 Pilas unidas: ${pileNumbersSorted.join(', ')}\n` +
        `📦 Nueva pila: ${newPile.number}\n` +
        `📊 Volumen combinado aprox.: ${combinedVolume.toFixed(1)} m³\n` +
        `💾 Espacios liberados: ${pilesToMerge.length - 1}`
    );
}

// Ejecutar unión de pilas sugerida
function executePileMerge(suggestionId) {
    const suggestion = generatePileMergeSuggestions().find(s => s.id === suggestionId);
    if (!suggestion) {
        alert('❌ Sugerencia no encontrada');
        return;
    }
    
    const { piles: pilesToMerge, combinedVolume, phase, type } = suggestion;
    const pileNumbers = pilesToMerge.map(p => p.number).sort((a, b) => a.localeCompare(b, 'es', { numeric: true })).join('-');
    
    // Crear nueva pila combinada con nombre que refleje el origen (ej: "2-11" o "2-11-15")
    const newPile = {
        id: getNextPileId(),
        number: pileNumbers,
        assemblyDate: pilesToMerge[0].assemblyDate, // Usar la fecha de la pila más antigua
        projectedDate: pilesToMerge[0].projectedDate,
        initialVolume: combinedVolume,
        createdAt: new Date().toISOString(),
        isAutoCreated: false,
        mergedFrom: pilesToMerge.map(p => p.number), // Registrar pilas originales
        mergeType: type,
        mergeDate: new Date().toISOString()
    };
    
    // Eliminar pilas originales
    const originalPileNumbers = pilesToMerge.map(p => p.number);
    piles = piles.filter(pile => !originalPileNumbers.includes(pile.number));
    
    // Añadir nueva pila
    piles.push(newPile);
    
    // Crear registro de la unión
    const mergeRecord = {
        pileId: newPile.id,
        pileNumber: newPile.number,
        date: new Date().toISOString().split('T')[0],
        temperature: 45.0,
        turnover: 'no',
        observations: `Pila creada por unión de ${type === '2_piles' ? '2' : '3'} pilas: ${pileNumbers}. Volumen combinado: ${combinedVolume.toFixed(1)} m³`,
        createdAt: new Date().toISOString()
    };
    
    dailyRecords.push(mergeRecord);
    
    // Guardar cambios
    saveData();
    
    // Actualizar interfaces
    renderDashboard();
    renderMaterialsDashboard();
    renderProfessionalDashboard();
    
    // Actualizar inventario de compost
    updateCompostAvailability();
    renderCompostInventory();
    
    // Cerrar modal de sugerencias
    closeMergeSuggestions();
    
    // Mostrar confirmación exitosa
    const successMessage = `✅ UNIÓN EXITOSA!\n\n` +
        `🔗 Nueva pila creada: ${newPile.number}\n` +
        `📊 Volumen total: ${combinedVolume.toFixed(1)} m³\n` +
        `🌱 Fase: ${phase}\n` +
        `📦 Pilas unidas: ${pileNumbers}\n` +
        `💾 Espacios liberados: ${pilesToMerge.length - 1}\n\n` +
        `La nueva pila está lista para continuar el proceso de compostaje.`;
    
    alert(successMessage);
}

// Mostrar modal de sugerencias de unión
function showMergeSuggestions() {
    const modal = document.getElementById('mergeSuggestionsModal');
    const content = document.getElementById('mergeSuggestionsContent');
    
    if (!modal || !content) return;
    
    const suggestions = generatePileMergeSuggestions();
    const activePiles = piles.filter(pile => getCurrentVolume(pile) > 0);
    
    let html = '';
    
    // Bloque de unión manual (usuario elige las pilas que considera óptimas)
    if (activePiles.length >= 2) {
        html += `
            <div class="manual-merge-section">
                <h3>👤 Unión manual de pilas</h3>
                <p>Marca 2 o 3 pilas que quieras unir según tu criterio. El nombre de la nueva pila reflejará el origen (ej: 2-11).</p>
                <div class="manual-merge-list">
                    ${activePiles.map(pile => {
                        const age = getPileAge(pile.assemblyDate);
                        const volume = getCurrentVolume(pile);
                        const phase = getDecompositionPhase(age);
                        return `
                            <label class="manual-merge-item">
                                <input type="checkbox" class="manual-merge-checkbox" value="${pile.number}">
                                <div class="manual-merge-item-content">
                                    <div class="manual-merge-item-title"><strong>Pila ${pile.number}</strong></div>
                                    <div class="manual-merge-item-meta">
                                        <span>Volumen: ${volume.toFixed(1)} m³</span>
                                        <span>Edad: ${age} semanas</span>
                                        <span>Fase: ${phase}</span>
                                    </div>
                                </div>
                            </label>
                        `;
                    }).join('')}
                </div>
                <button class="btn btn-merge" onclick="confirmManualPileMerge()">
                    🔗 Unir pilas seleccionadas
                </button>
            </div>
            <hr/>
        `;
    } else {
        html += `
            <div class="no-suggestions">
                <div class="no-suggestions-icon">ℹ️</div>
                <p>Se necesitan al menos 2 pilas activas para poder realizar una unión manual.</p>
            </div>
        `;
    }
    
    // Bloque de sugerencias automáticas (opcional)
    if (suggestions.length === 0) {
        html += `
            <div class="no-suggestions">
                <div class="no-suggestions-icon">🔗</div>
                <h3>No hay sugerencias automáticas disponibles</h3>
                <p>Puedes seguir usando la unión manual eligiendo las pilas que consideres más óptimas.</p>
                <p>Para sugerencias automáticas, se necesitan pilas en fases similares y con volúmenes que al combinarse queden cerca del objetivo operativo de ${MAX_PILE_VOLUME} m³.</p>
            </div>
        `;
    } else {
        html += `
            <div class="suggestions-header">
                <h3>🤖 Sugerencias automáticas de unión</h3>
                <p>El sistema propone combinaciones óptimas basadas en fase, volumen y edad. Si lo prefieres, también puedes usar la unión manual de arriba.</p>
            </div>
            <div class="suggestions-grid">
                ${suggestions.map(suggestion => `
                    <div class="merge-suggestion ${suggestion.priority}-priority" data-suggestion-id="${suggestion.id}">
                        <div class="merge-suggestion-header">
                            <h4 class="merge-suggestion-title">
                                ${suggestion.description}
                            </h4>
                            <span class="priority-badge ${suggestion.priority}">
                                ${suggestion.priority === 'high' ? '🔥 Alta Prioridad' : 
                                  suggestion.priority === 'medium' ? '⚡ Media Prioridad' : '💡 Baja Prioridad'}
                            </span>
                        </div>
                        
                        <div class="merge-suggestion-content">
                            <div class="piles-info">
                                ${suggestion.piles.map(pile => `
                                    <div class="pile-info">
                                        <h5>Pila ${pile.number}</h5>
                                        <div class="pile-details">
                                            <div class="pile-detail-item">
                                                <span class="pile-detail-label">Volumen:</span>
                                                <span class="pile-detail-value">${pile.currentVolume.toFixed(1)} m³</span>
                                            </div>
                                            <div class="pile-detail-item">
                                                <span class="pile-detail-label">Edad:</span>
                                                <span class="pile-detail-value">${pile.age} semanas</span>
                                            </div>
                                            <div class="pile-detail-item">
                                                <span class="pile-detail-label">Reducción:</span>
                                                <span class="pile-detail-value">${pile.reductionPercentage}%</span>
                                            </div>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                            
                            <div class="merge-result">
                                <h5>📊 Resultado de la Unión</h5>
                                <div class="result-stats">
                                    <div class="stat-item">
                                        <span class="stat-label">Volumen Total:</span>
                                        <span class="stat-value">${suggestion.combinedVolume.toFixed(1)} m³</span>
                                    </div>
                                    <div class="stat-item">
                                        <span class="stat-label">Eficiencia:</span>
                                        <span class="stat-value">${suggestion.efficiency}%</span>
                                    </div>
                                    <div class="stat-item">
                                        <span class="stat-label">Faltante al Objetivo (${MAX_PILE_VOLUME} m³):</span>
                                        <span class="stat-value">${suggestion.spaceSaved.toFixed(1)} m³</span>
                                    </div>
                                </div>
                                <div class="merge-benefit">${suggestion.benefit}</div>
                            </div>
                        </div>
                        
                        <div class="merge-suggestion-actions">
                            <button class="btn-details" onclick="showMergeDetails('${suggestion.id}')">
                                📋 Ver Detalles Completos
                            </button>
                            <button class="btn-merge" onclick="confirmPileMerge('${suggestion.id}')">
                                🔗 Unir Estas Pilas
                            </button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    }
    
    content.innerHTML = html;
    modal.style.display = 'block';
}

// Cerrar modal de sugerencias
function closeMergeSuggestions() {
    const modal = document.getElementById('mergeSuggestionsModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Mostrar detalles de una sugerencia de unión
function showMergeDetails(suggestionId) {
    const suggestions = generatePileMergeSuggestions();
    const suggestion = suggestions.find(s => s.id === suggestionId);
    
    if (!suggestion) {
        alert('❌ Sugerencia no encontrada');
        return;
    }
    
    const { pile1, pile2, combinedVolume, spaceSaved, efficiency, phase } = suggestion;
    
    const detailsMessage = `📋 DETALLES DE LA UNIÓN\n\n` +
        `🔹 PILA ${pile1.number}:\n` +
        `   • Volumen actual: ${pile1.currentVolume.toFixed(1)} m³\n` +
        `   • Edad: ${pile1.age} semanas\n` +
        `   • Fase: ${pile1.phase}\n` +
        `   • Fecha de ensamblaje: ${new Date(pile1.assemblyDate).toLocaleDateString()}\n\n` +
        `🔹 PILA ${pile2.number}:\n` +
        `   • Volumen actual: ${pile2.currentVolume.toFixed(1)} m³\n` +
        `   • Edad: ${pile2.age} semanas\n` +
        `   • Fase: ${pile2.phase}\n` +
        `   • Fecha de ensamblaje: ${new Date(pile2.assemblyDate).toLocaleDateString()}\n\n` +
        `🔹 RESULTADO DE LA UNIÓN:\n` +
        `   • Volumen combinado: ${combinedVolume.toFixed(1)} m³\n` +
        `   • Eficiencia: ${efficiency}%\n` +
        `   • Espacio liberado: ${spaceSaved.toFixed(1)} m³\n` +
        `   • Fase resultante: ${phase}\n\n` +
        `💡 BENEFICIOS:\n` +
        `   • Libera un espacio físico para nuevas pilas\n` +
        `   • Optimiza el uso del espacio disponible\n` +
        `   • Mantiene pilas en la misma fase de descomposición\n` +
        `   • Facilita el manejo y monitoreo del compost`;
    
    alert(detailsMessage);
}

// ==========================================
// MASCOTA IA - COMPOSTBOT
// ==========================================

let aiPetActive = true;
let petAlerts = [];
let chatHistory = [];

// Inicializar mascota IA
function initializeAIPet() {
    const pet = document.getElementById('dexter');
    if (pet) {
        pet.addEventListener('click', showAIChat);
        checkSystemAlerts();
        startPetAnimations();
    }
}

// Mostrar chat de IA
function showAIChat() {
    const modal = document.getElementById('aiChatModal');
    if (modal) {
        modal.style.display = 'block';
        document.getElementById('chatInput').focus();
    }
}

// Cerrar chat de IA
function closeAIChat() {
    const modal = document.getElementById('aiChatModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Manejar tecla Enter en chat
function handleChatKeyPress(event) {
    if (event.key === 'Enter') {
        sendChatMessage();
    }
}

// Enviar mensaje de chat
function sendChatMessage() {
    const input = document.getElementById('chatInput');
    const message = input.value.trim();
    
    if (!message) return;
    
    // Agregar mensaje del usuario
    addChatMessage(message, 'user');
    input.value = '';
    
    // Procesar mensaje y generar respuesta
    const response = processAIMessage(message);
    setTimeout(() => {
        addChatMessage(response, 'ai');
    }, 1000);
}

// Agregar mensaje al chat
function addChatMessage(message, sender) {
    const chatMessages = document.getElementById('chatMessages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}-message`;
    
    const avatar = sender === 'ai' ? '🍃' : '👤';
    messageDiv.innerHTML = `
        <div class="message-avatar">${avatar}</div>
        <div class="message-content">${message}</div>
    `;
    
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    // Guardar en historial
    chatHistory.push({ message, sender, timestamp: new Date() });
}

// Procesar mensaje de IA
function processAIMessage(message) {
    const lowerMessage = message.toLowerCase();
    
    // Análisis de datos
    if (lowerMessage.includes('datos') || lowerMessage.includes('estadísticas')) {
        return getSystemStats();
    }
    
    // Preguntas sobre pilas
    if (lowerMessage.includes('pila') || lowerMessage.includes('pilas')) {
        return getPilesInfo();
    }
    
    // Preguntas sobre temperatura
    if (lowerMessage.includes('temperatura') || lowerMessage.includes('temp')) {
        return getTemperatureInfo();
    }
    
    // Preguntas sobre material
    if (lowerMessage.includes('material') || lowerMessage.includes('vegetal')) {
        return getMaterialInfo();
    }
    
    // Preguntas sobre eficiencia
    if (lowerMessage.includes('eficiencia') || lowerMessage.includes('rendimiento')) {
        return getEfficiencyInfo();
    }
    
    // Recomendaciones
    if (lowerMessage.includes('recomendación') || lowerMessage.includes('consejo')) {
        return getRecommendations();
    }
    
    // Saludo
    if (lowerMessage.includes('hola') || lowerMessage.includes('hi')) {
        return "¡Hola! 🍃 Soy DEXTER, tu asistente para el sistema de compost. Puedo ayudarte con análisis de datos, recomendaciones y alertas. ¿Qué te gustaría saber?";
    }
    
    // Ayuda
    if (lowerMessage.includes('ayuda') || lowerMessage.includes('help')) {
        return "Puedo ayudarte con:\n• 📊 Análisis de datos del sistema\n• 🌡️ Información de temperaturas\n• 📦 Estado de las pilas\n• 🌿 Material vegetal disponible\n• ⚡ Recomendaciones de optimización\n• 🚨 Alertas del sistema\n\nSolo pregúntame lo que necesites saber!";
    }
    
    // Respuesta por defecto
    return "Interesante pregunta! 🤔 Puedo ayudarte con información sobre pilas, temperaturas, material vegetal, eficiencia del sistema y recomendaciones. ¿Hay algo específico que te gustaría saber?";
}

// Obtener estadísticas del sistema
function getSystemStats() {
    const totalPiles = piles.length;
    const totalVolume = piles.reduce((sum, pile) => sum + getCurrentVolume(pile), 0);
    const avgTemp = getAverageTemperature();
    const efficiency = calculateSystemEfficiency();
    
    return `📊 **Estadísticas del Sistema:**
• Total de pilas: ${totalPiles}
• Volumen total: ${totalVolume.toFixed(1)} m³
• Temperatura promedio: ${avgTemp}°C
• Eficiencia del sistema: ${efficiency}%

${totalPiles > 0 ? '¡El sistema está funcionando bien! 🌱' : 'Aún no hay pilas registradas. ¡Comienza agregando material vegetal! 🌿'}`;
}

// Obtener información de pilas
function getPilesInfo() {
    if (piles.length === 0) {
        return "🌱 No hay pilas registradas aún. Para crear una pila, necesitas registrar material vegetal que alcance los 340 m³.";
    }
    
    let info = `📦 **Estado de las Pilas (${piles.length} total):**\n\n`;
    
    piles.forEach(pile => {
        const age = getPileAge(pile.assemblyDate);
        const volume = getCurrentVolume(pile);
        const phase = getPilePhase(age);
        const decomposition = getDecompositionPercentage(pile.assemblyDate);
        
        info += `• **Pila ${pile.number}:**\n`;
        info += `  - Edad: ${age} semanas\n`;
        info += `  - Volumen: ${volume.toFixed(1)} m³\n`;
        info += `  - Fase: ${phase}\n`;
        info += `  - Descomposición: ${decomposition}%\n\n`;
    });
    
    return info;
}

// Obtener información de temperatura
function getTemperatureInfo() {
    const avgTemp = getAverageTemperature();
    const records = dailyRecords.length;
    
    if (records === 0) {
        return "🌡️ No hay registros de temperatura aún. Agrega registros diarios para monitorear las temperaturas de las pilas.";
    }
    
    let info = `🌡️ **Información de Temperatura:**
• Temperatura promedio: ${avgTemp}°C
• Total de registros: ${records}

${avgTemp > 70 ? '⚠️ Temperatura alta detectada. Considera realizar volteos más frecuentes.' : 
  avgTemp > 50 ? '✅ Temperatura óptima para el proceso de compostaje.' : 
  '❄️ Temperatura baja. El proceso puede estar ralentizado.'}`;
    
    return info;
}

// Obtener información de material
function getMaterialInfo() {
    const totalMaterial = vegetableMaterials.length;
    const availableMaterial = getAvailableMaterialVolume();
    const usedMaterial = vegetableMaterials.reduce((sum, material) => sum + material.usedVolume, 0);
    
    if (totalMaterial === 0) {
        return "🌿 No hay material vegetal registrado. Usa el botón 'Ingreso material vegetal' para comenzar.";
    }
    
    return `🌿 **Material Vegetal:**
• Total registros: ${totalMaterial}
• Material disponible: ${availableMaterial.toFixed(1)} m³
• Material usado: ${usedMaterial.toFixed(1)} m³
• Eficiencia de uso: ${((usedMaterial / (availableMaterial + usedMaterial)) * 100).toFixed(1)}%

${availableMaterial >= 340 ? '✅ Hay suficiente material para crear una nueva pila automática.' : 
  `📊 Necesitas ${(340 - availableMaterial).toFixed(1)} m³ más para crear una pila.`}`;
}

// Obtener información de eficiencia
function getEfficiencyInfo() {
    const efficiency = calculateSystemEfficiency();
    const phasesData = getPhasesDistribution();
    
    let info = `⚡ **Eficiencia del Sistema: ${efficiency}%**\n\n`;
    
    if (phasesData.length > 0) {
        info += "📊 **Distribución por Fases:**\n";
        phasesData.forEach(phase => {
            info += `• ${phase.phase}: ${phase.count} pila(s)\n`;
        });
    }
    
    info += `\n${efficiency >= 70 ? '🎉 ¡Excelente eficiencia! El sistema está funcionando muy bien.' :
      efficiency >= 50 ? '👍 Buena eficiencia. Hay margen para mejorar.' :
      '⚠️ Eficiencia baja. Revisa las condiciones de las pilas.'}`;
    
    return info;
}

// Obtener recomendaciones
function getRecommendations() {
    const recommendations = generateSmartRecommendations();
    
    let info = "💡 **Recomendaciones Inteligentes:**\n\n";
    
    recommendations.forEach((rec, index) => {
        info += `${index + 1}. ${rec.title}\n   ${rec.description}\n\n`;
    });
    
    return info;
}

// Verificar alertas del sistema
function checkSystemAlerts() {
    petAlerts = [];
    
    // Resumen básico de registros diarios
    if (dailyRecords.length > 0) {
        const today = new Date().toISOString().split('T')[0];
        const todayRecords = dailyRecords.filter(r => r.date === today).length;
        const sorted = [...dailyRecords].sort((a, b) => new Date(b.date) - new Date(a.date));
        const lastRecord = sorted[0];
        const lastTemp = typeof lastRecord.temperature === 'number' ? `${lastRecord.temperature.toFixed(1)}°C` : 's/ dato de temperatura';
        const lastPile = lastRecord.pileNumber || lastRecord.pileId || '-';
        
        petAlerts.push({
            type: 'info',
            message: `📝 Registros diarios: ${dailyRecords.length} en total, ${todayRecords} hoy`,
            action: `Último registro: Pila ${lastPile}, ${lastTemp}`
        });
    }
    
    // Alerta de temperatura alta
    const avgTemp = getAverageTemperature();
    if (avgTemp > 75) {
        petAlerts.push({
            type: 'warning',
            message: '🌡️ Temperatura muy alta detectada!',
            action: 'Considera volteos más frecuentes'
        });
    }
    
    // Alerta de pilas maduras
    const maturePiles = piles.filter(pile => {
        const age = getPileAge(pile.assemblyDate);
        return age >= 12;
    });
    
    if (maturePiles.length > 0) {
        petAlerts.push({
            type: 'info',
            message: '✅ Pilas maduras listas para cosecha!',
            action: `${maturePiles.length} pila(s) completaron el proceso`
        });
    }
    
    // Alerta de material disponible
    const availableMaterial = getAvailableMaterialVolume();
    if (availableMaterial >= 340) {
        petAlerts.push({
            type: 'success',
            message: '🌿 Material suficiente para nueva pila!',
            action: 'Se puede crear una pila automática'
        });
    }
    
    // Mostrar alertas
    if (petAlerts.length > 0) {
        showPetAlert(petAlerts[0]);
    }
}

// Mostrar alerta de la mascota
function showPetAlert(alert) {
    const bubble = document.getElementById('petChatBubble');
    const content = document.getElementById('petChatContent');
    const status = document.getElementById('petStatus');
    
    if (bubble && content && status) {
        content.innerHTML = `<strong>${alert.message}</strong><br><small>${alert.action}</small>`;
        bubble.style.display = 'block';
        
        // Cambiar color del status según el tipo
        status.style.background = alert.type === 'warning' ? '#FF5722' : 
                                 alert.type === 'success' ? '#4CAF50' : '#2196F3';
        
        // Ocultar después de 5 segundos
        setTimeout(() => {
            bubble.style.display = 'none';
        }, 5000);
    }
}

// Iniciar animaciones de la mascota
function startPetAnimations() {
    // Animación de parpadeo ocasional
    setInterval(() => {
        const eyes = document.querySelectorAll('.pet-eye');
        eyes.forEach(eye => {
            eye.style.animation = 'none';
            setTimeout(() => {
                eye.style.animation = 'blink 0.3s ease';
            }, 100);
        });
    }, 8000);
    
    // Verificar alertas cada 30 segundos
    setInterval(checkSystemAlerts, 30000);
}

// ==========================================
// FUNCIONES DE GENERACIÓN DE INFORMES ESPECÍFICOS
// ==========================================

function generateRemolquesPorFincaReport(selectedFinca, startDate, endDate, incluirGraficos, incluirDetalles) {
    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('l', 'mm', 'a4');
        
        // Filtrar materiales por finca y fecha
        let filteredMaterials = vegetableMaterials.filter(material => {
            const materialDate = new Date(material.date);
            const inDateRange = materialDate >= startDate && materialDate <= endDate;
            const inFinca = !selectedFinca || material.origin === selectedFinca;
            return inDateRange && inFinca;
        });
        
        // Agrupar por finca
        const fincaStats = {};
        filteredMaterials.forEach(material => {
            if (!fincaStats[material.origin]) {
                fincaStats[material.origin] = {
                    remolques: 0,
                    volumenTotal: 0,
                    volumenDesbrozado: 0
                };
            }
            fincaStats[material.origin].remolques++;
            fincaStats[material.origin].volumenTotal += material.remolqueVolume;
            fincaStats[material.origin].volumenDesbrozado += material.spreadVolume;
        });
        
        // Configurar documento
        doc.setFontSize(16);
        doc.text('INFORME DE REMOLQUES POR FINCA', 20, 30);
        doc.setFontSize(10);
        doc.text(`Período: ${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`, 20, 40);
        doc.text(`Generado: ${new Date().toLocaleString()}`, 20, 45);
        
        let yPosition = 60;
        
        // Tabla de resultados
        doc.setFontSize(12);
        doc.text('RESUMEN POR FINCA', 20, yPosition);
        yPosition += 10;
        
        Object.entries(fincaStats).forEach(([finca, stats]) => {
            doc.setFontSize(10);
            doc.text(`${finca}:`, 20, yPosition);
            doc.text(`Remolques: ${stats.remolques}`, 80, yPosition);
            doc.text(`Volumen Total: ${stats.volumenTotal.toFixed(1)} m³`, 120, yPosition);
            doc.text(`Volumen Desbrozado: ${stats.volumenDesbrozado.toFixed(1)} m³`, 180, yPosition);
            yPosition += 8;
        });
        
        // Detalles por material si se solicita
        if (incluirDetalles) {
            doc.addPage();
            doc.setFontSize(12);
            doc.text('DETALLES POR MATERIAL', 20, 30);
            yPosition = 50;
            
            filteredMaterials.forEach(material => {
                if (yPosition > 280) {
                    doc.addPage();
                    yPosition = 30;
                }
                
                doc.setFontSize(8);
                doc.text(`ID: ${material.id}`, 20, yPosition);
                doc.text(`Finca: ${material.origin}`, 60, yPosition);
                doc.text(`Fecha: ${material.date}`, 100, yPosition);
                doc.text(`Remolque: ${material.remolqueVolume} m³`, 140, yPosition);
                doc.text(`Desbrozado: ${material.spreadVolume} m³`, 180, yPosition);
                yPosition += 6;
            });
        }
        
        // Añadir gráficas si se solicita
        addChartsToPdfReport(doc, incluirGraficos);

        // Añadir crédito del creador
        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(128, 128, 128);
            doc.text('Creador por Andres Florez - Analista MTTO 2025', 20, 280, { align: 'center' });
        }
        
        doc.save(`Informe_Remolques_por_Finca_${new Date().toISOString().split('T')[0]}.pdf`);
        alert('✅ Informe de remolques por finca generado exitosamente!');
        
    } catch (error) {
        console.error('Error generando informe:', error);
        alert('❌ Error al generar el informe. Por favor, intente nuevamente.');
    }
}

function generateVolumenPorFincaReport(selectedFinca, startDate, endDate, incluirGraficos, incluirDetalles) {
    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('l', 'mm', 'a4');
        
        // Filtrar materiales por finca y fecha
        let filteredMaterials = vegetableMaterials.filter(material => {
            const materialDate = new Date(material.date);
            const inDateRange = materialDate >= startDate && materialDate <= endDate;
            const inFinca = !selectedFinca || material.origin === selectedFinca;
            return inDateRange && inFinca;
        });
        
        // Agrupar por finca
        const fincaStats = {};
        filteredMaterials.forEach(material => {
            if (!fincaStats[material.origin]) {
                fincaStats[material.origin] = {
                    volumenTotal: 0,
                    volumenDesbrozado: 0,
                    materiales: 0
                };
            }
            fincaStats[material.origin].volumenTotal += material.remolqueVolume;
            fincaStats[material.origin].volumenDesbrozado += material.spreadVolume;
            fincaStats[material.origin].materiales++;
        });
        
        // Configurar documento
        doc.setFontSize(16);
        doc.text('INFORME DE VOLUMEN POR FINCA', 20, 30);
        doc.setFontSize(10);
        doc.text(`Período: ${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`, 20, 40);
        doc.text(`Generado: ${new Date().toLocaleString()}`, 20, 45);
        
        let yPosition = 60;
        
        // Tabla de resultados
        doc.setFontSize(12);
        doc.text('RESUMEN DE VOLUMENES POR FINCA', 20, yPosition);
        yPosition += 10;
        
        Object.entries(fincaStats).forEach(([finca, stats]) => {
            doc.setFontSize(10);
            doc.text(`${finca}:`, 20, yPosition);
            doc.text(`Ingresos: ${stats.materiales}`, 80, yPosition);
            doc.text(`Volumen Total: ${stats.volumenTotal.toFixed(1)} m³`, 120, yPosition);
            doc.text(`Volumen Total: ${convertVolumeM3ToKg(stats.volumenTotal).toFixed(0)} kg`, 180, yPosition);
            yPosition += 8;
        });

        // Añadir gráficas si se solicita
        addChartsToPdfReport(doc, incluirGraficos);
        
        // Añadir crédito del creador
        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(128, 128, 128);
            doc.text('Creador por Andres Florez - Analista MTTO 2025', 20, 280, { align: 'center' });
        }
        
        doc.save(`Informe_Volumen_por_Finca_${new Date().toISOString().split('T')[0]}.pdf`);
        alert('✅ Informe de volumen por finca generado exitosamente!');
        
    } catch (error) {
        console.error('Error generando informe:', error);
        alert('❌ Error al generar el informe. Por favor, intente nuevamente.');
    }
}

function generateRemolquesPorFechaReport(startDate, endDate, incluirGraficos, incluirDetalles) {
    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('l', 'mm', 'a4');
        
        // Filtrar materiales por fecha
        let filteredMaterials = vegetableMaterials.filter(material => {
            const materialDate = new Date(material.date);
            return materialDate >= startDate && materialDate <= endDate;
        });
        
        // Agrupar por fecha
        const fechaStats = {};
        filteredMaterials.forEach(material => {
            const fecha = material.date;
            if (!fechaStats[fecha]) {
                fechaStats[fecha] = {
                    remolques: 0,
                    volumenTotal: 0,
                    volumenDesbrozado: 0
                };
            }
            fechaStats[fecha].remolques++;
            fechaStats[fecha].volumenTotal += material.remolqueVolume;
            fechaStats[fecha].volumenDesbrozado += material.spreadVolume;
        });
        
        // Configurar documento
        doc.setFontSize(16);
        doc.text('INFORME DE REMOLQUES POR FECHA', 20, 30);
        doc.setFontSize(10);
        doc.text(`Período: ${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`, 20, 40);
        doc.text(`Generado: ${new Date().toLocaleString()}`, 20, 45);
        
        let yPosition = 60;
        
        // Tabla de resultados
        doc.setFontSize(12);
        doc.text('RESUMEN POR FECHA', 20, yPosition);
        yPosition += 10;
        
        Object.entries(fechaStats).sort((a, b) => new Date(a[0]) - new Date(b[0])).forEach(([fecha, stats]) => {
            doc.setFontSize(10);
            doc.text(`${fecha}:`, 20, yPosition);
            doc.text(`Remolques: ${stats.remolques}`, 80, yPosition);
            doc.text(`Volumen Total: ${stats.volumenTotal.toFixed(1)} m³`, 120, yPosition);
            doc.text(`Volumen Desbrozado: ${stats.volumenDesbrozado.toFixed(1)} m³`, 180, yPosition);
            yPosition += 8;
        });
        
        // Añadir gráficas si se solicita
        addChartsToPdfReport(doc, incluirGraficos);

        // Añadir crédito del creador
        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(128, 128, 128);
            doc.text('Creador por Andres Florez - Analista MTTO 2025', 20, 280, { align: 'center' });
        }
        
        doc.save(`Informe_Remolques_por_Fecha_${new Date().toISOString().split('T')[0]}.pdf`);
        alert('✅ Informe de remolques por fecha generado exitosamente!');
        
    } catch (error) {
        console.error('Error generando informe:', error);
        alert('❌ Error al generar el informe. Por favor, intente nuevamente.');
    }
}

function generateVolumenPorFechaReport(startDate, endDate, incluirGraficos, incluirDetalles) {
    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('l', 'mm', 'a4');
        
        // Filtrar materiales por fecha
        let filteredMaterials = vegetableMaterials.filter(material => {
            const materialDate = new Date(material.date);
            return materialDate >= startDate && materialDate <= endDate;
        });
        
        // Agrupar por fecha
        const fechaStats = {};
        filteredMaterials.forEach(material => {
            const fecha = material.date;
            if (!fechaStats[fecha]) {
                fechaStats[fecha] = {
                    volumenTotal: 0,
                    volumenDesbrozado: 0,
                    materiales: 0
                };
            }
            fechaStats[fecha].volumenTotal += material.remolqueVolume;
            fechaStats[fecha].volumenDesbrozado += material.spreadVolume;
            fechaStats[fecha].materiales++;
        });
        
        // Configurar documento
        doc.setFontSize(16);
        doc.text('INFORME DE VOLUMEN POR FECHA', 20, 30);
        doc.setFontSize(10);
        doc.text(`Período: ${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`, 20, 40);
        doc.text(`Generado: ${new Date().toLocaleString()}`, 20, 45);
        
        let yPosition = 60;
        
        // Tabla de resultados
        doc.setFontSize(12);
        doc.text('RESUMEN DE VOLUMENES POR FECHA', 20, yPosition);
        yPosition += 10;
        
        Object.entries(fechaStats).sort((a, b) => new Date(a[0]) - new Date(b[0])).forEach(([fecha, stats]) => {
            doc.setFontSize(10);
            doc.text(`${fecha}:`, 20, yPosition);
            doc.text(`Ingresos: ${stats.materiales}`, 80, yPosition);
            doc.text(`Volumen Total: ${stats.volumenTotal.toFixed(1)} m³`, 120, yPosition);
            doc.text(`Volumen Desbrozado: ${stats.volumenDesbrozado.toFixed(1)} m³`, 180, yPosition);
            yPosition += 8;
        });

        // Añadir gráficas si se solicita
        addChartsToPdfReport(doc, incluirGraficos);
        
        // Añadir crédito del creador
        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(128, 128, 128);
            doc.text('Creador por Andres Florez - Analista MTTO 2025', 20, 280, { align: 'center' });
        }
        
        doc.save(`Informe_Volumen_por_Fecha_${new Date().toISOString().split('T')[0]}.pdf`);
        alert('✅ Informe de volumen por fecha generado exitosamente!');
        
    } catch (error) {
        console.error('Error generando informe:', error);
        alert('❌ Error al generar el informe. Por favor, intente nuevamente.');
    }
}

function generateResumenGeneralReport(startDate, endDate, incluirGraficos, incluirDetalles) {
    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('l', 'mm', 'a4');
        
        // Filtrar materiales por fecha
        let filteredMaterials = vegetableMaterials.filter(material => {
            const materialDate = new Date(material.date);
            return materialDate >= startDate && materialDate <= endDate;
        });
        
        // Estadísticas generales
        const totalRemolques = filteredMaterials.length;
        const totalVolumenRemolque = filteredMaterials.reduce((sum, m) => sum + m.remolqueVolume, 0);
        const totalVolumenDesbrozado = filteredMaterials.reduce((sum, m) => sum + m.spreadVolume, 0);
        
        // Estadísticas por finca
        const fincaStats = {};
        filteredMaterials.forEach(material => {
            if (!fincaStats[material.origin]) {
                fincaStats[material.origin] = { remolques: 0, volumen: 0 };
            }
            fincaStats[material.origin].remolques++;
            fincaStats[material.origin].volumen += material.spreadVolume;
        });
        
        // Configurar documento
        doc.setFontSize(16);
        doc.text('RESUMEN GENERAL DEL SISTEMA', 20, 30);
        doc.setFontSize(10);
        doc.text(`Período: ${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`, 20, 40);
        doc.text(`Generado: ${new Date().toLocaleString()}`, 20, 45);
        
        let yPosition = 60;
        
        // Estadísticas generales
        doc.setFontSize(12);
        doc.text('ESTADÍSTICAS GENERALES', 20, yPosition);
        yPosition += 10;
        
        doc.setFontSize(10);
        doc.text(`Total de Remolques: ${totalRemolques}`, 20, yPosition);
        yPosition += 8;
        doc.text(`Volumen Total en Remolques: ${totalVolumenRemolque.toFixed(1)} m³`, 20, yPosition);
        yPosition += 8;
        doc.text(`Volumen Total Desbrozado: ${totalVolumenDesbrozado.toFixed(1)} m³`, 20, yPosition);
        yPosition += 8;
        doc.text(`Reducción Promedio: ${((totalVolumenRemolque - totalVolumenDesbrozado) / totalVolumenRemolque * 100).toFixed(1)}%`, 20, yPosition);
        yPosition += 15;
        
        // Estadísticas por finca
        doc.setFontSize(12);
        doc.text('ESTADÍSTICAS POR FINCA', 20, yPosition);
        yPosition += 10;
        
        Object.entries(fincaStats).forEach(([finca, stats]) => {
            doc.setFontSize(10);
            doc.text(`${finca}: ${stats.remolques} remolques, ${stats.volumen.toFixed(1)} m³`, 20, yPosition);
            yPosition += 8;
        });
        
        // Añadir gráficas si se solicita
        addChartsToPdfReport(doc, incluirGraficos);

        // Añadir crédito del creador
        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(128, 128, 128);
            doc.text('Creador por Andres Florez - Analista MTTO 2025', 20, 280, { align: 'center' });
        }
        
        doc.save(`Resumen_General_${new Date().toISOString().split('T')[0]}.pdf`);
        alert('✅ Resumen general generado exitosamente!');
        
    } catch (error) {
        console.error('Error generando informe:', error);
        alert('❌ Error al generar el informe. Por favor, intente nuevamente.');
    }
}

function generateAnalisisCompletoReport(startDate, endDate, incluirGraficos, incluirDetalles) {
    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('l', 'mm', 'a4');
        
        // Filtrar materiales por fecha
        let filteredMaterials = vegetableMaterials.filter(material => {
            const materialDate = new Date(material.date);
            return materialDate >= startDate && materialDate <= endDate;
        });
        
        // Configurar documento
        doc.setFontSize(16);
        doc.text('ANÁLISIS COMPLETO DEL SISTEMA', 20, 30);
        doc.setFontSize(10);
        doc.text(`Período: ${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`, 20, 40);
        doc.text(`Generado: ${new Date().toLocaleString()}`, 20, 45);
        
        // Estadísticas generales
        const totalRemolques = filteredMaterials.length;
        const totalVolumenRemolque = filteredMaterials.reduce((sum, m) => sum + m.remolqueVolume, 0);
        const totalVolumenDesbrozado = filteredMaterials.reduce((sum, m) => sum + m.spreadVolume, 0);
        
        // Análisis por finca
        const fincaStats = {};
        filteredMaterials.forEach(material => {
            if (!fincaStats[material.origin]) {
                fincaStats[material.origin] = { 
                    remolques: 0, 
                    volumenRemolque: 0, 
                    volumenDesbrozado: 0 
                };
            }
            fincaStats[material.origin].remolques++;
            fincaStats[material.origin].volumenRemolque += material.remolqueVolume;
            fincaStats[material.origin].volumenDesbrozado += material.spreadVolume;
        });
        
        // Análisis por fecha
        const fechaStats = {};
        filteredMaterials.forEach(material => {
            const fecha = material.date;
            if (!fechaStats[fecha]) {
                fechaStats[fecha] = { remolques: 0, volumen: 0 };
            }
            fechaStats[fecha].remolques++;
            fechaStats[fecha].volumen += material.spreadVolume;
        });
        
        let yPosition = 60;
        
        // Resumen ejecutivo
        doc.setFontSize(12);
        doc.text('RESUMEN EJECUTIVO', 20, yPosition);
        yPosition += 10;
        
        doc.setFontSize(10);
        doc.text(`Total de Remolques Procesados: ${totalRemolques}`, 20, yPosition);
        yPosition += 8;
        doc.text(`Volumen Total en Remolques: ${totalVolumenRemolque.toFixed(1)} m³`, 20, yPosition);
        yPosition += 8;
        doc.text(`Volumen Total Desbrozado: ${totalVolumenDesbrozado.toFixed(1)} m³`, 20, yPosition);
        yPosition += 8;
        doc.text(`Eficiencia de Reducción: ${((totalVolumenRemolque - totalVolumenDesbrozado) / totalVolumenRemolque * 100).toFixed(1)}%`, 20, yPosition);
        yPosition += 15;
        
        // Análisis por finca
        doc.setFontSize(12);
        doc.text('ANÁLISIS POR FINCA', 20, yPosition);
        yPosition += 10;
        
        Object.entries(fincaStats).forEach(([finca, stats]) => {
            doc.setFontSize(10);
            doc.text(`${finca}:`, 20, yPosition);
            doc.text(`Remolques: ${stats.remolques}`, 80, yPosition);
            doc.text(`Vol. Remolque: ${stats.volumenRemolque.toFixed(1)} m³`, 120, yPosition);
            doc.text(`Vol. Desbrozado: ${stats.volumenDesbrozado.toFixed(1)} m³`, 180, yPosition);
            yPosition += 8;
        });
        
        // Análisis temporal
        doc.addPage();
        doc.setFontSize(12);
        doc.text('ANÁLISIS TEMPORAL', 20, 30);
        yPosition = 50;
        
        Object.entries(fechaStats).sort((a, b) => new Date(a[0]) - new Date(b[0])).forEach(([fecha, stats]) => {
            doc.setFontSize(10);
            doc.text(`${fecha}: ${stats.remolques} remolques, ${stats.volumen.toFixed(1)} m³`, 20, yPosition);
            yPosition += 8;
        });
        
        // Añadir gráficas si se solicita
        addChartsToPdfReport(doc, incluirGraficos);

        // Añadir crédito del creador
        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(128, 128, 128);
            doc.text('Creador por Andres Florez - Analista MTTO 2025', 20, 280, { align: 'center' });
        }
        
        doc.save(`Analisis_Completo_${new Date().toISOString().split('T')[0]}.pdf`);
        alert('✅ Análisis completo generado exitosamente!');
        
    } catch (error) {
        console.error('Error generando informe:', error);
        alert('❌ Error al generar el informe. Por favor, intente nuevamente.');
    }
}

// ==========================================
// DEXTER - MASCOTA IA
// ==========================================

// Animación de ojos que siguen el cursor y boca que cambia según distancia
function initDexterEyeTracking() {
    const dexter = document.getElementById('dexter');
    if (!dexter) return;
    
    const eyes = dexter.querySelectorAll('.dexter-eye');
    const mouth = dexter.querySelector('.dexter-mouth');
    const eyebrows = dexter.querySelectorAll('.dexter-eyebrow');
    if (eyes.length === 0 || !mouth) return;
    
    document.addEventListener('mousemove', (e) => {
        const rect = dexter.getBoundingClientRect();
        const dexterCenterX = rect.left + rect.width / 2;
        const dexterCenterY = rect.top + rect.height / 2;
        
        const mouseX = e.clientX;
        const mouseY = e.clientY;
        
        // Calcular distancia desde el centro de DEXTER al mouse
        const deltaX = mouseX - dexterCenterX;
        const deltaY = mouseY - dexterCenterY;
        const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
        
        // Calcular ángulo para los ojos
        const angle = Math.atan2(deltaY, deltaX);
        const normalizedDistance = Math.min(distance / 100, 1);
        
        // Animación de cejas según distancia
        eyebrows.forEach((eyebrow, index) => {
            const isLeft = eyebrow.classList.contains('left');
            const baseRotation = isLeft ? -15 : 15;
            
            if (distance < 150) {
                // Cerca - cejas súper levantadas (muy feliz)
                eyebrow.style.transform = `rotate(${baseRotation}deg) translateY(-3px) scaleY(1.3)`;
                eyebrow.style.background = '#8b4513';
            } else if (distance > 300) {
                // Lejos - cejas fruncidas (triste)
                eyebrow.style.transform = `rotate(${baseRotation}deg) translateY(2px) scaleY(0.7)`;
                eyebrow.style.background = '#654321';
            } else {
                // Medio - cejas felices normales
                eyebrow.style.transform = `rotate(${baseRotation}deg) translateY(-1px) scaleY(1)`;
                eyebrow.style.background = '#8b4513';
            }
        });

        // Animación de ojos más expresiva
        eyes.forEach(eye => {
            const pupilX = Math.cos(angle) * normalizedDistance * 8;
            const pupilY = Math.sin(angle) * normalizedDistance * 8;
            
            const highlights = eye.querySelectorAll('.eye-highlight');
            highlights.forEach(highlight => {
                highlight.style.transform = `translate(${pupilX}px, ${pupilY}px)`;
            });
            
            // Hacer los ojos más expresivos según la distancia
            if (distance < 100) {
                // Muy cerca - ojos más grandes y brillantes (feliz)
                eye.style.transform = 'scale(1.2)';
                eye.style.boxShadow = '0 0 10px rgba(255,255,255,0.8)';
            } else if (distance < 200) {
                // Cerca - ojos normales pero brillantes
                eye.style.transform = 'scale(1.1)';
                eye.style.boxShadow = '0 0 8px rgba(255,255,255,0.6)';
            } else if (distance < 400) {
                // Medio - ojos normales
                eye.style.transform = 'scale(1)';
                eye.style.boxShadow = '0 0 0 2px #000';
            } else {
                // Lejos - ojos más pequeños y tristes
                eye.style.transform = 'scale(0.9)';
                eye.style.boxShadow = '0 0 0 2px #000';
            }
        });
        
        // Animación de boca según distancia (LÓGICA SIMPLIFICADA)
        console.log(`🖱️ Mouse: (${e.clientX}, ${e.clientY}) | DEXTER: (${dexterCenterX.toFixed(1)}, ${dexterCenterY.toFixed(1)}) | Distancia: ${distance.toFixed(1)}px`);
        
        // RESET primero
        mouth.style.borderRadius = '0';
        mouth.style.transform = 'translate(-50%, -50%) scaleX(1) scaleY(1)';
        mouth.style.background = '#000';
        mouth.style.boxShadow = '0 2px 4px rgba(0,0,0,0.3)';
        mouth.style.height = '3px';
        mouth.style.width = '20px';
        
        if (distance < 150) {
            // CERCA = FELIZ (sonrisa hacia arriba)
            console.log('😊 CERCA - Aplicando SONRISA');
            mouth.style.borderRadius = '50px 50px 0 0';
            mouth.style.transform = 'translate(-50%, -50%) scaleX(2.5) scaleY(2)';
            mouth.style.background = '#000';
            mouth.style.boxShadow = '0 -4px 8px rgba(0,0,0,0.5)';
            mouth.style.height = '6px';
            mouth.style.width = '30px';
        } else if (distance > 300) {
            // LEJOS = TRISTE (ceño hacia abajo)
            console.log('😢 LEJOS - Aplicando CEÑO');
            mouth.style.borderRadius = '0 0 50px 50px';
            mouth.style.transform = 'translate(-50%, -50%) scaleX(2) scaleY(1.5)';
            mouth.style.background = '#000';
            mouth.style.boxShadow = '0 4px 8px rgba(0,0,0,0.5)';
            mouth.style.height = '6px';
            mouth.style.width = '30px';
        } else {
            // MEDIO = NEUTRAL (línea recta)
            console.log('😐 MEDIO - Manteniendo NEUTRAL');
        }
    });
    
    // Reset cuando el mouse sale de la ventana
    document.addEventListener('mouseleave', () => {
        // Reset cejas a feliz por defecto
        eyebrows.forEach(eyebrow => {
            const isLeft = eyebrow.classList.contains('left');
            const baseRotation = isLeft ? -15 : 15;
            eyebrow.style.transform = `rotate(${baseRotation}deg) translateY(-1px) scaleY(1)`;
            eyebrow.style.background = '#8b4513';
        });
        
        eyes.forEach(eye => {
            const highlights = eye.querySelectorAll('.eye-highlight');
            highlights.forEach(highlight => {
                highlight.style.transform = 'translate(0px, 0px)';
            });
        });
        
        // Reset boca a neutral
        mouth.style.borderRadius = '0';
        mouth.style.transform = 'translate(-50%, -50%) scaleX(1) scaleY(1)';
        mouth.style.background = '#000';
        mouth.style.boxShadow = '0 2px 4px rgba(0,0,0,0.3)';
        mouth.style.height = '3px';
        mouth.style.width = '20px';
    });
}

// Mostrar/ocultar chat de DEXTER
function toggleDexterChat() {
    const chatModal = document.getElementById('dexterChatModal');
    if (chatModal.style.display === 'block') {
        chatModal.style.display = 'none';
    } else {
        chatModal.style.display = 'block';
    }
}

// Cerrar chat de DEXTER
function closeDexterChat() {
    document.getElementById('dexterChatModal').style.display = 'none';
}

// Enviar mensaje a DEXTER
function sendDexterMessage() {
    const input = document.getElementById('dexterMessageInput');
    const message = input.value.trim();
    
    if (message) {
        // Agregar mensaje del usuario
        addDexterMessage(message, 'user');
        
        // Procesar respuesta de DEXTER
        const response = getDexterResponse(message);
        setTimeout(() => {
            addDexterMessage(response, 'dexter');
        }, 1000);
        
        input.value = '';
    }
}

// Base de conocimiento local sobre compost para DEXTER
const DEXTER_COMPOST_KNOWLEDGE = [
    // Conceptos básicos
    {
        keywords: ['que es el compost', 'qué es el compost', 'definicion compost', 'definición compost'],
        answer: '🌱 El compost es un abono orgánico que se obtiene de la descomposición controlada de residuos vegetales y animales (hojas, restos de cosecha, estiércoles, etc.). Es estable, libre de olores fuertes y mejora la estructura, aireación y capacidad de retención de agua del suelo.'
    },
    {
        keywords: ['para que sirve el compost', 'para qué sirve el compost', 'beneficios del compost'],
        answer: '🌍 El compost mejora la estructura del suelo, aumenta la materia orgánica, mejora la retención de agua, aporta nutrientes de manera gradual, reduce la erosión y ayuda a reciclar residuos agrícolas que de otra forma serían un problema.'
    },
    // Materiales
    {
        keywords: ['materiales permitidos', 'que materiales', 'qué materiales', 'que se puede compostar', 'que puedo compostar'],
        answer: '🌿 En compostaje agrícola se usan principalmente residuos vegetales (rastrojos, podas, hojas, restos de cosecha) y en algunos casos estiércoles bien manejados. Evita plásticos, metales, vidrio, piedras, químicos, aceites, residuos hospitalarios o animales enfermos.'
    },
    {
        keywords: ['materiales prohibidos', 'no se puede compostar', 'que no debo compostar'],
        answer: '🚫 No se deben compostar: plásticos, metales, vidrio, pilas, residuos hospitalarios, aceites usados, carnes, huesos grandes, excretas humanas ni animales enfermos. Estos materiales generan riesgos sanitarios o no se degradan en un tiempo razonable.'
    },
    // Relación C/N
    {
        keywords: ['relacion c/n', 'relación c/n', 'carbono nitrógeno', 'carbono nitrogeno', 'relación carbono', 'relacion carbono'],
        answer: '⚖️ La relación carbono/nitrógeno (C/N) ideal para iniciar una pila está entre 25:1 y 35:1. Materiales ricos en carbono (paja, hojas secas, ramas) se combinan con materiales ricos en nitrógeno (restos verdes, estiércoles) para mantener buena actividad microbiana sin exceso de olor ni pérdidas de nitrógeno.'
    },
    // Tamaño de pila y ubicación
    {
        keywords: ['tamaño de la pila', 'tamaño pila', 'tamano pila', 'dimensiones pila'],
        answer: '📦 En sistemas como el tuyo se trabaja con pilas de alrededor de 50 m³. En términos físicos, se recomiendan pilas de 1,5–2,5 m de alto y 2,5–3,5 m de ancho, con el largo según el espacio disponible. Pilas muy pequeñas pierden calor y pilas excesivamente grandes dificultan la aireación.'
    },
    {
        keywords: ['donde ubicar la pila', 'ubicacion pila', 'ubicación pila'],
        answer: '📍 La pila debe ubicarse en un sitio con buen drenaje, acceso a agua, piso firme (preferiblemente en tierra compactada), con ligera pendiente para escurrimientos controlados y, si es posible, con sombra parcial para evitar desecación excesiva.'
    },
    // Manejo y volteo
    {
        keywords: ['cada cuanto', 'cada cuánto', 'frecuencia volteo', 'cuando voltear', 'cuándo voltear'],
        answer: '🔄 El volteo es más frecuente en la fase termófila (semanas 2–8). Una guía práctica: voltear cuando la temperatura supere 65 °C o cuando el oxígeno baje de ~15 %. En general, se puede voltear cada 7–10 días al inicio y luego espaciar según la temperatura y estabilidad de la pila.'
    },
    {
        keywords: ['como voltear', 'cómo voltear', 'forma de voltear'],
        answer: '🧱 Al voltear, mezcla bien todo el material: lo que está afuera debe ir al centro y lo del centro hacia afuera. Rompe terrones grandes y verifica humedad: si está muy seco, aprovecha para humedecer; si está muy mojado, agrega material seco estructurante.'
    },
    // Tiempos y fases
    {
        keywords: ['tiempo de compostaje', 'cuanto se demora', 'cuánto se demora', 'semanas compost', 'tiempo de maduracion', 'tiempo de maduración'],
        answer: '⏱️ En tu modelo se consideran 12 semanas como referencia para completar el proceso: 0–2 semanas mesófila, 2–8 termófila, 8–10 enfriamiento y 10–12 maduración. En campo real puede variar (8–16 semanas) según clima, tamaño de la pila, volteos y humedad.'
    },
    {
        keywords: ['fase mesofila', 'fase mesófila'],
        answer: '🌿 Fase mesófila (0–2 semanas): Temperaturas 20–40 °C. Se degradan compuestos más simples, aumenta la actividad microbiana y la pila empieza a calentarse hasta entrar a la fase termófila.'
    },
    {
        keywords: ['fase termofila', 'fase termófila'],
        answer: '🔥 Fase termófila (2–8 semanas): Temperaturas 45–65 °C. Se descomponen materiales más complejos (celulosa, lignina) y se eliminan semillas y patógenos. Es la fase con mayor actividad, donde son clave los volteos y el control de humedad.'
    },
    {
        keywords: ['fase de enfriamiento', 'fase enfriamiento'],
        answer: '🌤️ Fase de enfriamiento (8–10 semanas): La temperatura comienza a bajar gradualmente, reaparecen microorganismos mesófilos y se continúa la descomposición de compuestos más resistentes.'
    },
    {
        keywords: ['fase de maduracion', 'fase de maduración'],
        answer: '🌳 Fase de maduración (10–12+ semanas): La temperatura se estabiliza ligeramente por encima de la ambiental. Se forman sustancias húmicas estables. Es importante no agregar materiales frescos en esta etapa para no reiniciar el proceso.'
    },
    // Problemas y soluciones
    {
        keywords: ['olor', 'huele mal', 'mal olor', 'olores'],
        answer: '👃 Un compost bien manejado huele a tierra húmeda. Olores fuertes (a podrido o amoniaco) indican problemas: exceso de humedad, falta de oxígeno o demasiado nitrógeno. Solución: voltear la pila para airearla, agregar material estructurante seco (paja, ramas, hojas) y corregir encharcamientos.'
    },
    {
        keywords: ['humedad compost', 'humedad ideal', 'agua compost'],
        answer: '💧 La humedad ideal del compost está entre 50–60%. Una prueba rápida es tomar un puñado de material: debe sentirse húmedo como una esponja bien exprimida, sin gotear agua. Si gotea, está demasiado húmedo; si se desmorona y está muy seco, falta agua.'
    },
    {
        keywords: ['moscas', 'insectos', 'roedores', 'plagas compost'],
        answer: '🐛 La presencia de moscas y otros insectos suele deberse a residuos frescos expuestos, exceso de humedad o materiales inadecuados. Para mitigarlo: cubre los nuevos residuos con material seco, mantiene la pila bien aireada, evita restos de comida animal y controla charcos alrededor de la pila.'
    },
    {
        keywords: ['compost seco', 'muy seco', 'se esta secando', 'se está secando'],
        answer: '🌵 Si la pila está muy seca, la temperatura tiende a bajar y el proceso se ralentiza. Solución: humedecer por capas al voltear, usando agua limpia (o mezclas tipo biol/probio si manejas), buscando que el material quede como esponja exprimida, sin encharcar.'
    },
    {
        keywords: ['compost muy mojado', 'muy húmedo', 'muy humedo'],
        answer: '🌊 Una pila muy húmeda se compacta, pierde oxígeno y puede generar malos olores. Solución: voltear para airear, agregar material seco estructurante (paja, viruta gruesa, ramas picadas) y mejorar el drenaje del piso si hay encharcamientos.'
    },
    // Calidad y madurez
    {
        keywords: ['compost maduro', 'saber si esta maduro', 'saber si está maduro', 'esta listo el compost'],
        answer: '✅ Un compost maduro tiene olor a tierra de bosque, color café oscuro uniforme, temperatura cercana a la ambiental, no se reconocen fácilmente los materiales originales y no calienta de nuevo al humedecerlo. Una prueba casera es germinar semillas (por ejemplo lechuga) en compost puro: si germinan bien, el compost está estable.'
    },
    {
        keywords: ['ph compost', 'ph del compost'],
        answer: '⚗️ El pH del compost evoluciona durante el proceso: puede ser algo ácido al inicio (5,5–6,5) y acercarse a neutro o ligeramente alcalino (6,5–8,0) al final. Un compost muy ácido o muy alcalino puede indicar problemas en los materiales o en la aireación.'
    },
    // Uso en campo
    {
        keywords: ['uso del compost', 'aplicacion compost', 'aplicación compost', 'dosis compost', 'cuanto aplicar', 'cuánto aplicar'],
        answer: '🌾 El compost maduro se aplica generalmente entre 5 y 20 t/ha según el cultivo y la fertilidad del suelo. En hortalizas intensivas pueden usarse dosis mayores. Siempre es buena práctica combinarlo con un análisis de suelo y, si es posible, con recomendaciones de un agrónomo.'
    },
    {
        keywords: ['momento de aplicacion', 'momento de aplicación', 'cuando aplicar compost', 'cuándo aplicar compost'],
        answer: '🕒 El compost suele aplicarse antes de la siembra o trasplante, incorporándolo ligeramente al suelo. En cultivos perennes también puede aplicarse en cobertura alrededor de la planta, evitando el contacto directo con el tallo y dejando una pequeña distancia al tronco.'
    },
    // Cernido y presentación
    {
        keywords: ['tamiz', 'cernido', 'tamizado', 'granulometría', 'granulometria'],
        answer: '🪙 El cernido o tamizado permite obtener un compost más fino y homogéneo para usos comerciales o en almácigos. Se suelen usar mallas de 10–20 mm. El material grueso retenido puede reincorporarse a nuevas pilas como estructurante, aportando microorganismos y mejorando la aireación.'
    },
    // Seguridad y normas
    {
        keywords: ['seguridad', 'normas', 'recomendaciones de seguridad'],
        answer: '🦺 En el manejo de compost se recomienda usar guantes, botas y, al voltear pilas secas, mascarilla para polvo. Evita el contacto prolongado con lixiviados y lava manos y ropa de trabajo después de las labores.'
    }
];

// Agregar mensaje al chat
function addDexterMessage(message, sender) {
    const chatContainer = document.getElementById('dexterChatMessages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `dexter-message ${sender}`;
    messageDiv.innerHTML = `
        <div class="dexter-message-content">
            ${sender === 'dexter' ? '🍃 DEXTER:' : '👤 Tú:'} ${message}
        </div>
    `;
    chatContainer.appendChild(messageDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

// Obtener respuesta de DEXTER
function getDexterResponse(message) {
    const lowerMessage = message.toLowerCase();
    
    // Respuestas sobre pilas
    if (lowerMessage.includes('pila') || lowerMessage.includes('pilas')) {
        const totalPiles = piles.length;
        const partialPiles = piles.filter(p => p.isPartial).length;
        const maturePiles = piles.filter(p => {
            const weeks = calculateWeeksElapsed(p.assemblyDate);
            return weeks >= 12;
        }).length;
        
        return `🌱 Actualmente tienes ${totalPiles} pilas en el sistema. ${partialPiles} están parciales y ${maturePiles} están maduras. ¿Necesitas ayuda con alguna pila específica?`;
    }
    
    // Respuestas sobre material
    if (lowerMessage.includes('material') || lowerMessage.includes('volumen')) {
        const totalMaterial = vegetableMaterials.reduce((sum, material) => sum + material.volume, 0);
        const availableMaterial = getAvailableMaterialVolume();
        const usedMaterial = totalMaterial - availableMaterial;
        
        return `📊 Has ingresado ${totalMaterial.toFixed(1)} m³ de material vegetal. ${usedMaterial.toFixed(1)} m³ ya están en pilas y ${availableMaterial.toFixed(1)} m³ están disponibles.`;
    }
    
    // Respuestas sobre temperatura (si no ha respondido antes)
    if (lowerMessage.includes('temperatura') || lowerMessage.includes('calor')) {
        return `🌡️ La temperatura ideal para el compost está entre 55-65°C. Si está muy alta (>70°C), necesitas voltear la pila. Si está muy baja (<45°C), puede necesitar más nitrógeno.`;
    }
    
    // Preguntas generales sobre "mejorar el compost"
    if (lowerMessage.includes('mejorar') && lowerMessage.includes('compost')) {
        return '🌱 Para mejorar el estado del compost revisa cuatro cosas clave: (1) Temperatura: ideal 55–65 °C; si está baja, revisa humedad y relación C/N; si está muy alta, voltea. (2) Humedad: como esponja exprimida (50–60 %); si está seco, agrega agua por capas al voltear; si muy mojado, agrega material seco estructurante. (3) Oxígeno: voltea regularmente y evita compactación y charcos. (4) Mezcla de materiales: combina residuos ricos en carbono (hojas secas, paja) con ricos en nitrógeno (restos verdes, estiércoles).';
    }
    
    // Compost demasiado seco
    if (lowerMessage.includes('compost') && lowerMessage.includes('seco')) {
        return '🌵 Si tu compost está seco, el proceso se frena porque los microorganismos necesitan agua. Al voltear la pila, humedece por capas usando agua limpia (o soluciones biológicas si manejas), buscando que el material quede como esponja bien exprimida, sin goteo. También ayuda reducir la exposición directa al sol y al viento fuerte para que no se reseque tan rápido.';
    }
    
    // Respuestas sobre humedad
    if (lowerMessage.includes('humedad') || lowerMessage.includes('agua')) {
        return `💧 La humedad ideal está entre 50-60%. Si está muy seca, agrega agua. Si está muy húmeda, agrega material seco como hojas o paja.`;
    }
    
    // Respuestas sobre oxígeno
    if (lowerMessage.includes('oxígeno') || lowerMessage.includes('aire')) {
        return `💨 El oxígeno es crucial para el compost. Voltea las pilas regularmente para mantener niveles de oxígeno entre 15-20%. Esto evita la descomposición anaeróbica.`;
    }
    
    // Base de conocimiento de compost (búsqueda local ampliada)
    const kbMatch = DEXTER_COMPOST_KNOWLEDGE.find(entry =>
        entry.keywords.some(k => lowerMessage.includes(k))
    );
    if (kbMatch) {
        return kbMatch.answer;
    }
    
    // Respuestas sobre fases (si no encontró nada en la base ampliada)
    if (lowerMessage.includes('fase') || lowerMessage.includes('maduración')) {
        return `🌱 Las fases del compost son: Mesófila (0-2 semanas), Termófila (2-8 semanas), Enfriamiento (8-10 semanas) y Maduración (10-12 semanas). Cada fase tiene características específicas.`;
    }
    
    // Respuestas sobre sugerencias
    if (lowerMessage.includes('unir') || lowerMessage.includes('unión') || lowerMessage.includes('sugerencia')) {
        const suggestions = generatePileMergeSuggestions();
        if (suggestions.length > 0) {
            return `🔗 Tengo ${suggestions.length} sugerencias de unión de pilas. Usa el botón "Sugerencias de Unión" para verlas y optimizar el espacio.`;
        } else {
            return `✅ No hay sugerencias de unión en este momento. Todas las pilas están en buen estado.`;
        }
    }
    
    // Respuestas sobre capacidad
    if (lowerMessage.includes('capacidad') || lowerMessage.includes('espacio')) {
        const occupancy = getSiteOccupancy();
        return `🏗️ Capacidad del sitio: ${occupancy.percentage.toFixed(1)}% (${occupancy.used}/${occupancy.max} pilas). ${occupancy.available} espacios disponibles.`;
    }
    
    // Respuestas sobre reportes
    if (lowerMessage.includes('reporte') || lowerMessage.includes('informe') || lowerMessage.includes('pdf')) {
        return `📄 Puedes generar reportes PDF con filtros específicos. Ve a "Generar Informe PDF" para crear reportes por finca, fecha, volumen, etc.`;
    }
    
    // Respuestas generales
    if (lowerMessage.includes('hola') || lowerMessage.includes('saludo')) {
        return `¡Hola! Soy DEXTER, tu asistente inteligente para el sistema de compost. Puedo ayudarte con información sobre pilas, material, temperatura, humedad y más. ¿En qué puedo ayudarte?`;
    }
    
    if (lowerMessage.includes('ayuda') || lowerMessage.includes('help')) {
        return `🤖 Puedo ayudarte con: información de pilas, material vegetal, temperatura, humedad, oxígeno, fases de maduración, sugerencias de unión, capacidad del sitio y reportes. ¿Qué te interesa saber?`;
    }
    
    // Respuesta por defecto
    return `🤔 Interesante pregunta. Puedo ayudarte con información sobre pilas, material, temperatura, humedad, oxígeno, fases de maduración, sugerencias de unión, capacidad del sitio y reportes. ¿Qué te gustaría saber?`;
}

// ==========================================
// MÓDULO DE PILAS EXISTENTES
// ==========================================

// Mostrar formulario de pila existente
function showExistingPileForm() {
    const modal = document.getElementById('existingPileModal');
    modal.style.display = 'block';
    
    // Establecer fecha de armado por defecto (8 semanas atrás)
    const today = new Date();
    const assemblyDate = new Date(today);
    assemblyDate.setDate(assemblyDate.getDate() - (7 * 8)); // 8 semanas atrás por defecto
    document.getElementById('existingPileDate').value = assemblyDate.toISOString().split('T')[0];
    
    // Limpiar formulario
    document.getElementById('existingPileForm').reset();
    document.getElementById('existingPileVolume').value = MAX_PILE_VOLUME;
    document.getElementById('existingPileDate').value = assemblyDate.toISOString().split('T')[0];
    
    // Agregar listener para preview y recálculo automático de fecha de armado
    document.getElementById('existingPileWeeks').oninput = updateExistingPilePreview;
    document.getElementById('existingPileVolume').oninput = updateExistingPilePreview;
}

// Cerrar formulario de pila existente
function closeExistingPileForm() {
    document.getElementById('existingPileModal').style.display = 'none';
}

// Actualizar preview de pila existente
function updateExistingPilePreview() {
    const weeks = parseInt(document.getElementById('existingPileWeeks').value) || 0;
    const currentVolume = parseFloat(document.getElementById('existingPileVolume').value) || MAX_PILE_VOLUME;
    const existingPileDateInput = document.getElementById('existingPileDate');

    // Calcular fecha de armado real: fecha actual - semanas de maduración
    const calculatedAssemblyDate = new Date();
    calculatedAssemblyDate.setHours(0, 0, 0, 0);
    calculatedAssemblyDate.setDate(calculatedAssemblyDate.getDate() - (weeks * 7));
    existingPileDateInput.value = calculatedAssemblyDate.toISOString().split('T')[0];
    
    if (weeks > 0) {
        // Calcular volumen inicial basado en el volumen actual y las semanas
        const reductionFactor = getVolumeReductionFactor(weeks);
        const initialVolume = currentVolume / reductionFactor;
        const phase = getDecompositionPhase(weeks);
        const reductionPercentage = ((initialVolume - currentVolume) / initialVolume * 100);
        
        let previewHTML = `
            <div class="existing-pile-preview">
                <h4>📊 Vista Previa de la Pila</h4>
                <div class="preview-stats">
                    <div class="preview-stat">
                        <span class="preview-stat-label">Volumen Inicial:</span>
                        <span class="preview-stat-value">${initialVolume.toFixed(1)} m³</span>
                    </div>
                    <div class="preview-stat">
                        <span class="preview-stat-label">Volumen Actual:</span>
                        <span class="preview-stat-value">${currentVolume.toFixed(1)} m³</span>
                    </div>
                    <div class="preview-stat">
                        <span class="preview-stat-label">Reducción:</span>
                        <span class="preview-stat-value">${reductionPercentage.toFixed(1)}%</span>
                    </div>
                    <div class="preview-stat">
                        <span class="preview-stat-label">Fase:</span>
                        <span class="preview-stat-value">${phase}</span>
                    </div>
                    <div class="preview-stat">
                        <span class="preview-stat-label">Semanas:</span>
                        <span class="preview-stat-value">${weeks} de 12</span>
                    </div>
                </div>
        `;
        
        if (weeks >= 12) {
            previewHTML += `
                <div class="week-warning">
                    <span class="warning-icon">⚠️</span>
                    Esta pila ya ha completado el proceso de maduración (12 semanas).
                </div>
            `;
        }
        
        previewHTML += `</div>`;
        
        // Buscar o crear contenedor de preview
        let previewContainer = document.getElementById('existingPilePreview');
        if (!previewContainer) {
            previewContainer = document.createElement('div');
            previewContainer.id = 'existingPilePreview';
            document.getElementById('existingPileForm').appendChild(previewContainer);
        }
        previewContainer.innerHTML = previewHTML;
    }
}

// Registrar pila existente
function registerExistingPile() {
    const pileNumber = document.getElementById('existingPileNumber').value.trim();
    const currentVolume = parseFloat(document.getElementById('existingPileVolume').value);
    const weeks = parseInt(document.getElementById('existingPileWeeks').value);
    const assemblyDate = document.getElementById('existingPileDate').value;
    const temperature = parseFloat(document.getElementById('existingPileTemperature').value);
    const oxygen = parseFloat(document.getElementById('existingPileOxygen').value);
    const humidity = parseFloat(document.getElementById('existingPileHumidity').value);
    const observations = document.getElementById('existingPileObservations').value.trim();
    
    // Validaciones
    if (!pileNumber || !currentVolume || weeks < 0 || !assemblyDate || !temperature || !oxygen || !humidity) {
        alert('❌ Error: Por favor complete todos los campos obligatorios.');
        return;
    }

    if (currentVolume <= 0 || currentVolume > MAX_PILE_VOLUME) {
        alert(`❌ Error: El volumen actual debe estar entre 0.1 y ${MAX_PILE_VOLUME} m³.`);
        return;
    }
    
    if (weeks > 24) {
        alert('❌ Error: Las semanas de maduración no pueden ser mayores a 24.');
        return;
    }
    
    // Verificar si ya existe una pila con ese número
    if (piles.find(pile => pile.number === pileNumber)) {
        alert('❌ Error: Ya existe una pila con ese número.');
        return;
    }
    
    // Calcular fecha proyectada (12 semanas desde la fecha de armado)
    const projectedDate = new Date(assemblyDate);
    projectedDate.setDate(projectedDate.getDate() + (12 * 7));
    
    // Calcular volumen inicial basado en el volumen actual y las semanas
    const reductionFactor = getVolumeReductionFactor(weeks);
    const initialVolume = currentVolume / reductionFactor;
    
    // Crear la pila existente
    const existingPile = {
        id: getNextPileId(),
        number: pileNumber,
        assemblyDate: assemblyDate,
        projectedDate: projectedDate.toISOString().split('T')[0],
        initialVolume: initialVolume,
        createdAt: new Date().toISOString(),
        isAutoCreated: false,
        isExisting: true,
        existingWeeks: weeks,
        observations: observations
    };
    
    // Si la pila ya está madura (12+ semanas), marcarla como completa
    if (weeks >= 12) {
        existingPile.isPartial = false;
    } else {
        existingPile.isPartial = true;
        existingPile.neededVolume = MAX_PILE_VOLUME - currentVolume;
    }
    
    piles.push(existingPile);
    
    // Crear registro inicial con información de la pila existente
    const initialRecord = {
        pileId: existingPile.id,
        pileNumber: existingPile.number,
        date: assemblyDate,
        temperature: temperature,
        oxygen: oxygen,
        humidity: humidity,
        probioBalance: 0,
        turnover: 'no',
        observations: `Pila existente registrada - Volumen inicial: ${initialVolume.toFixed(1)} m³ - Semanas de maduración: ${weeks} - Volumen actual: ${currentVolume.toFixed(1)} m³ - Fase: ${getDecompositionPhase(weeks)} - Temperatura: ${temperature}°C - Oxígeno: ${oxygen}% - Humedad: ${humidity}%`,
        createdAt: new Date().toISOString()
    };
    
    dailyRecords.push(initialRecord);
    
    // Guardar datos
    saveData();
    
    // Actualizar dashboards
    renderDashboard();
    renderMaterialsDashboard();
    renderProfessionalDashboard();
    
    // Actualizar inventario de compost
    updateCompostAvailability();
    renderCompostInventory();
    
    // Mostrar confirmación
    const successMessage = `✅ Pila existente registrada exitosamente!\n\n🏗️ Pila: ${pileNumber}\n📊 Volumen inicial: ${initialVolume.toFixed(1)} m³\n📊 Volumen actual: ${currentVolume.toFixed(1)} m³\n🌱 Fase: ${getDecompositionPhase(weeks)}\n⏰ Semanas: ${weeks} de 12\n🌡️ Temperatura: ${temperature}°C\n💨 Oxígeno: ${oxygen}%\n💧 Humedad: ${humidity}%\n📅 Fecha de armado: ${formatDate(assemblyDate)}\n📅 Fecha proyectada: ${formatDate(projectedDate.toISOString().split('T')[0])}`;
    
    alert(successMessage);
    
    // Cerrar modal
    closeExistingPileForm();
}

// ==========================================
// MÓDULO DE DESPACHO DE COMPOST
// ==========================================

// Variables globales para despachos
let compostSales = [];
let compostInventory = {
    bulk: 0,    // Compost en granel disponible
    sifted: 0   // Compost cernido disponible
};

// Agenda de entregas de cernido
let siftedDeliverySchedules = [];
let deliveryCalendarCurrent = new Date();

function generateScheduleId() {
    return 'SCH-' + Math.random().toString(36).slice(2, 8).toUpperCase();
}

// UI: Programación de entregas
function showScheduleDeliveryModal() {
    const modal = document.getElementById('scheduleDeliveryModal');
    if (!modal) return;
    document.getElementById('scheduleDeliveryForm').reset();
    document.getElementById('scheduleDate').value = new Date().toISOString().split('T')[0];
    modal.style.display = 'block';
}

function closeScheduleDeliveryModal() {
    const modal = document.getElementById('scheduleDeliveryModal');
    if (modal) modal.style.display = 'none';
}

function registerSiftedDeliverySchedule(event) {
    event.preventDefault();
    const customer = document.getElementById('scheduleCustomer').value.trim();
    const contact = document.getElementById('scheduleContact').value.trim();
    const date = document.getElementById('scheduleDate').value;
    const volume = parseFloat(document.getElementById('scheduleVolume').value);
    const notes = document.getElementById('scheduleNotes').value.trim();
    
    if (!customer || !date || !volume || volume <= 0) {
        alert('❌ Por favor completa cliente, fecha y volumen válido.');
        return;
    }
    
    const schedule = {
        id: generateScheduleId(),
        customer,
        contact,
        date,
        plannedVolume: volume,
        deliveredVolume: 0,
        remainingVolume: volume,
        notes,
        status: 'programado',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    siftedDeliverySchedules.push(schedule);
    saveData();
    renderDeliveryAgenda();
    closeScheduleDeliveryModal();
    alert(`✅ Entrega programada para ${customer} el ${formatDate(date)} por ${volume.toFixed(1)} m³.`);
}

function renderDeliveryAgenda() {
    const container = document.getElementById('deliveryAgendaContainer');
    if (!container) return;
    renderDeliveryCalendar();
    
    if (siftedDeliverySchedules.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <p>🗓️ No hay entregas programadas</p>
                <p class="small">Programa una entrega de compost cernido</p>
            </div>
        `;
        return;
    }
    
    // Agrupar por fecha
    const grouped = {};
    siftedDeliverySchedules.forEach(s => {
        if (!grouped[s.date]) grouped[s.date] = [];
        grouped[s.date].push(s);
    });
    const dates = Object.keys(grouped).sort((a,b) => new Date(a) - new Date(b));
    
    let html = '';
    dates.forEach(d => {
        const items = grouped[d];
        const total = items.reduce((sum, i) => sum + i.plannedVolume, 0);
        const totalRemaining = items.reduce((sum, i) => sum + i.remainingVolume, 0);
        html += `
            <div class="transaction-card" style="margin-bottom:12px;">
                <div class="transaction-header">
                    <div class="transaction-type">${formatDate(d)}</div>
                    <div class="transaction-date">Total: ${total.toFixed(1)} m³ | Restante: ${totalRemaining.toFixed(1)} m³</div>
                </div>
                ${items.map(s => `
                    <div class="transaction-details">
                        <div class="transaction-detail">
                            <span class="transaction-detail-label">Cliente</span>
                            <span class="transaction-detail-value">${s.customer}</span>
                        </div>
                        <div class="transaction-detail">
                            <span class="transaction-detail-label">Programado</span>
                            <span class="transaction-detail-value">${s.plannedVolume.toFixed(1)} m³</span>
                        </div>
                        <div class="transaction-detail">
                            <span class="transaction-detail-label">Entregado</span>
                            <span class="transaction-detail-value">${s.deliveredVolume.toFixed(1)} m³</span>
                        </div>
                        <div class="transaction-detail">
                            <span class="transaction-detail-label">Restante</span>
                            <span class="transaction-detail-value">${s.remainingVolume.toFixed(1)} m³</span>
                        </div>
                    </div>
                    <div style="display:flex; gap:8px; padding:0 15px 10px 15px;">
                        <button class="btn btn-info" onclick="showPartialDeliveryModal('${s.id}')">🧩 Entrega Parcial</button>
                        <button class="btn btn-cancel" onclick="deleteSchedule('${s.id}')">Eliminar</button>
                    </div>
                `).join('')}
            </div>
        `;
    });
    container.innerHTML = html;
}

function deleteSchedule(id) {
    if (!confirm('⚠️ ¿Eliminar esta programación?')) return;
    siftedDeliverySchedules = siftedDeliverySchedules.filter(s => s.id !== id);
    saveData();
    renderDeliveryAgenda();
}

function showPartialDeliveryModal(scheduleId) {
    const s = siftedDeliverySchedules.find(x => x.id === scheduleId);
    if (!s) return;
    document.getElementById('partialScheduleId').value = s.id;
    document.getElementById('partialPlanned').value = s.plannedVolume.toFixed(1);
    document.getElementById('partialDelivered').value = s.deliveredVolume.toFixed(1);
    document.getElementById('partialRemaining').value = s.remainingVolume.toFixed(1);
    document.getElementById('partialDate').value = new Date().toISOString().split('T')[0];
    document.getElementById('partialDeliveryModal').style.display = 'block';
}

function closePartialDeliveryModal() {
    const modal = document.getElementById('partialDeliveryModal');
    if (modal) modal.style.display = 'none';
}

function registerPartialDelivery(event) {
    event.preventDefault();
    const id = document.getElementById('partialScheduleId').value;
    const s = siftedDeliverySchedules.find(x => x.id === id);
    if (!s) { alert('Programación no encontrada'); return; }
    const date = document.getElementById('partialDate').value;
    const volume = parseFloat(document.getElementById('partialVolume').value);
    const notes = document.getElementById('partialNotes').value.trim();
    
    if (!date || !volume || volume <= 0) {
        alert('❌ Ingresa fecha y volumen válido.');
        return;
    }
    if (volume > s.remainingVolume + 1e-6) {
        alert(`❌ El volumen excede lo restante (${s.remainingVolume.toFixed(1)} m³).`);
        return;
    }
    if (volume > compostInventory.sifted + 1e-6) {
        alert(`❌ No hay suficiente cernido disponible. Disponible: ${compostInventory.sifted.toFixed(1)} m³.`);
        return;
    }
    
    // Debitar inventario cernido
    compostInventory.sifted -= volume;
    
    // Actualizar programación
    s.deliveredVolume += volume;
    s.remainingVolume = Math.max(0, s.plannedVolume - s.deliveredVolume);
    if (s.remainingVolume <= 0) s.status = 'completado';
    if (!s.partials) s.partials = [];
    s.partials.push({ id: Date.now().toString(), date, volume, notes });
    s.updatedAt = new Date().toISOString();
    
    saveData();
    renderCompostInventory();
    renderDeliveryAgenda();
    closePartialDeliveryModal();
    alert(`✅ Entrega parcial registrada. Restante: ${s.remainingVolume.toFixed(1)} m³`);
}

// =====================
// Calendario Mensual
// =====================
function startOfMonth(d) {
    return new Date(d.getFullYear(), d.getMonth(), 1);
}
function endOfMonth(d) {
    return new Date(d.getFullYear(), d.getMonth() + 1, 0);
}
function prevDeliveryCalendarMonth() {
    deliveryCalendarCurrent = new Date(deliveryCalendarCurrent.getFullYear(), deliveryCalendarCurrent.getMonth() - 1, 1);
    renderDeliveryCalendar();
}
function nextDeliveryCalendarMonth() {
    deliveryCalendarCurrent = new Date(deliveryCalendarCurrent.getFullYear(), deliveryCalendarCurrent.getMonth() + 1, 1);
    renderDeliveryCalendar();
}
function goToTodayDeliveryCalendar() {
    deliveryCalendarCurrent = new Date();
    renderDeliveryCalendar();
}
function renderDeliveryCalendar() {
    const grid = document.getElementById('deliveryCalendarGrid');
    const label = document.getElementById('deliveryCalendarMonthLabel');
    if (!grid || !label) return;
    
    const monthStart = startOfMonth(deliveryCalendarCurrent);
    const monthEnd = endOfMonth(deliveryCalendarCurrent);
    const monthName = monthStart.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    label.textContent = monthName.charAt(0).toUpperCase() + monthName.slice(1);
    
    // Calcular primer día visible (lunes a domingo)
    const startWeekday = (monthStart.getDay() + 6) % 7; // 0 = lunes
    const daysInMonth = monthEnd.getDate();
    const cells = [];

    // Festivos de Colombia
    const holidays = getColombiaHolidays(monthStart.getFullYear());

    // Cabecera de días (con columna Semana)
    const weekdays = ['Semana','Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
    let html = weekdays.map((w,i) => `<div style="background:#f8f9fa;padding:8px;font-weight:700;border-bottom:1px solid #e0e0e0;${i===0?'text-align:center':''}">${w}</div>`).join('');

    // Celdas vacías antes del 1
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(monthStart.getFullYear(), monthStart.getMonth(), d));
    const trailing = (7 - (cells.length % 7)) % 7;
    for (let i = 0; i < trailing; i++) cells.push(null);

    // Agrupar schedules por fecha (YYYY-MM-DD local, sin UTC)
    const byDate = {};
    const monthPrefix = `${monthStart.getFullYear()}-${String(monthStart.getMonth() + 1).padStart(2, '0')}-`;
    siftedDeliverySchedules.forEach(s => {
        if (typeof s.date === 'string' && s.date.startsWith(monthPrefix)) {
            if (!byDate[s.date]) byDate[s.date] = [];
            byDate[s.date].push(s);
        }
    });

    // Renderizar semanas con columna de semana ISO
    for (let i = 0; i < cells.length; i += 7) {
        const weekDate = cells[i] || new Date(monthStart.getFullYear(), monthStart.getMonth(), 1 + i - startWeekday);
        const weekNum = getISOWeekNumber(weekDate);
        html += `<div style="min-height:110px;border:1px solid #eee;background:#fafafa;text-align:center;display:flex;align-items:center;justify-content:center;font-weight:700;">${weekNum}</div>`;
        for (let j = 0; j < 7; j++) {
            const day = cells[i + j];
            if (!day) { html += `<div style="min-height:110px;border:1px solid #eee;background:#fafafa;"></div>`; continue; }
            const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
            const items = byDate[key] || [];
            const totalPlanned = items.reduce((sum,i)=>sum+i.plannedVolume,0);
            const totalRemaining = items.reduce((sum,i)=>sum+i.remainingVolume,0);
            const isToday = new Date().toDateString() === day.toDateString();
            const holidayName = holidays[key];
            const holidayStyle = holidayName ? 'color:#c62828;font-weight:700;' : '';
            html += `
                <div style="min-height:110px;border:1px solid #eee;padding:8px;${isToday?'background:#fffde7;':''}">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                        <strong style="${holidayStyle}">${day.getDate()}</strong>
                        ${items.length>0?`<span class="badge" style="background:#e3f2fd;color:#1976d2;">${items.length}</span>`:''}
                    </div>
                    ${holidayName?`<div style=\"font-size:11px;color:#c62828;margin-top:2px;\">${holidayName}</div>`:''}
                    <div style="font-size:12px;color:#666;margin-top:6px;">
                        ${items.length>0?`Prog: ${totalPlanned.toFixed(1)} m³`:'—'}
                    </div>
                    <div style="font-size:12px;color:#666;">
                        ${items.length>0?`Rest: ${totalRemaining.toFixed(1)} m³`:''}
                    </div>
                    <div style="margin-top:6px;display:flex;gap:4px;flex-wrap:wrap;">
                        ${items.slice(0,3).map(i=>`<span class=\"badge\" style=\"background:#f1f8e9;color:#2e7d32;\">${i.customer}</span>`).join('')}
                    </div>
                </div>
            `;
        }
    }
    
    grid.innerHTML = html;
}

// Semana ISO 8601
function getISOWeekNumber(date) {
    // Copia en UTC para cálculos ISO correctos
    const dt = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    // 1..7 (1 = lunes, 7 = domingo)
    let day = dt.getUTCDay();
    if (day === 0) day = 7;
    // Ajustar al jueves de la semana actual
    dt.setUTCDate(dt.getUTCDate() + 4 - day);
    // Inicio del año (UTC)
    const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
    // Número de semana ISO
    const week = Math.ceil((((dt - yearStart) / 86400000) + 1) / 7);
    return week;
}

// Festivos de Colombia (Ley Emiliani + fechas móviles aproximadas)
function getColombiaHolidays(year) {
    const holidays = {};
    function add(date, name) { holidays[date.toISOString().split('T')[0]] = name; }
    function toDate(m,d){ return new Date(year, m-1, d); }
    function moveToMonday(date){ const w=date.getDay(); if (w===1) return date; const n=(8-w)%7; const d=new Date(date); d.setDate(d.getDate()+n); return d; }
    function easterSunday(y){ const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*m+114)/31),day=1+((h+l-7*m+114)%31); return new Date(y,month-1,day);}    
    const easter=easterSunday(year);
    function addDays(base,days){ const d=new Date(base); d.setDate(d.getDate()+days); return d; }
    // Fijos
    add(toDate(1,1),'Año Nuevo');
    add(toDate(5,1),'Día del Trabajo');
    add(toDate(7,20),'Independencia de Colombia');
    add(toDate(8,7),'Batalla de Boyacá');
    add(toDate(12,8),'Inmaculada Concepción');
    add(toDate(12,25),'Navidad');
    // Ley Emiliani
    add(moveToMonday(toDate(1,6)),'Reyes Magos');
    add(moveToMonday(toDate(3,19)),'San José');
    add(moveToMonday(toDate(6,29)),'San Pedro y San Pablo');
    add(moveToMonday(toDate(8,15)),'Asunción de la Virgen');
    add(moveToMonday(toDate(10,12)),'Día de la Raza');
    add(moveToMonday(toDate(11,1)),'Todos los Santos');
    add(moveToMonday(toDate(11,11)),'Independencia de Cartagena');
    // Semana Santa (no se mueve)
    add(addDays(easter,-3),'Jueves Santo');
    add(addDays(easter,-2),'Viernes Santo');
    // Basados en Pascua trasladados al lunes
    add(moveToMonday(addDays(easter,43)),'Ascensión del Señor');
    add(moveToMonday(addDays(easter,64)),'Corpus Christi');
    add(moveToMonday(addDays(easter,71)),'Sagrado Corazón');
    return holidays;
}

// Mostrar formulario de despacho
function showCompostSaleForm() {
    const modal = document.getElementById('compostSaleModal');
    modal.style.display = 'block';
    
    // Establecer fecha actual
    document.getElementById('saleDate').value = new Date().toISOString().split('T')[0];
    
    // Limpiar formulario
    document.getElementById('compostSaleForm').reset();
    document.getElementById('saleDate').value = new Date().toISOString().split('T')[0];
}

// Cerrar formulario de despacho
function closeCompostSaleForm() {
    document.getElementById('compostSaleModal').style.display = 'none';
}

// Actualizar formulario según tipo de transacción
function updateSaleForm() {
    const priceGroup = document.getElementById('priceGroup');
    const priceInput = document.getElementById('price');

    // Operación en modo donativo: no se captura precio
    if (priceGroup) priceGroup.style.display = 'none';
    if (priceInput) {
        priceInput.required = false;
        priceInput.value = '';
    }
}

// Registrar despacho de compost
function registerCompostSale() {
    const saleType = document.getElementById('saleType').value;
    const compostType = document.getElementById('compostType').value;
    const volume = parseFloat(document.getElementById('volume').value);
    const customerName = document.getElementById('customerName').value.trim();
    const customerContact = document.getElementById('customerContact').value.trim();
    const saleDate = document.getElementById('saleDate').value;
    const observations = document.getElementById('saleObservations').value.trim();
    
    // Validaciones
    if (!saleType || !compostType || !volume || !customerName || !saleDate) {
        alert('❌ Error: Por favor complete todos los campos obligatorios.');
        return;
    }
    
    if (volume <= 0) {
        alert('❌ Error: El volumen debe ser mayor a 0 m³.');
        return;
    }
    
    // Verificar disponibilidad de inventario
    const availableInventory = compostType === 'granel' ? compostInventory.bulk : compostInventory.sifted;
    if (volume > availableInventory) {
        alert(`❌ Error: No hay suficiente compost ${compostType} disponible.\nDisponible: ${availableInventory.toFixed(1)} m³\nSolicitado: ${volume.toFixed(1)} m³`);
        return;
    }
    
    // Crear registro de despacho
    const saleRecord = {
        id: generateSaleId(),
        type: saleType,
        compostType: compostType,
        volume: volume,
        price: 0,
        totalValue: 0,
        customerName: customerName,
        customerContact: customerContact,
        date: saleDate,
        observations: observations,
        createdAt: new Date().toISOString()
    };
    
    // Agregar a la lista de despachos
    compostSales.push(saleRecord);
    
    // Actualizar inventario
    if (compostType === 'granel') {
        compostInventory.bulk -= volume;
    } else {
        compostInventory.sifted -= volume;
    }
    
    // Guardar datos
    saveData();
    
    // Actualizar interfaces
    renderCompostSalesDashboard();
    updateCompostSalesSummary();
    
    // Mostrar confirmación
    const successMessage = `✅ Donativo registrado exitosamente!\n\n👤 Receptor: ${customerName}\n📦 Tipo: ${compostType}\n📊 Volumen: ${volume.toFixed(1)} m³`;
    
    alert(successMessage);
    
    // Cerrar modal
    closeCompostSaleForm();
}

// Generar ID único para despachos
function generateSaleId() {
    return 'SALE-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5);
}

// Mostrar inventario de compost
function showCompostInventory() {
    const modal = document.getElementById('compostInventoryModal');
    
    // Actualizar datos del inventario
    document.getElementById('bulkDetail').textContent = `${compostInventory.bulk.toFixed(1)} m³`;
    document.getElementById('siftedDetail').textContent = `${compostInventory.sifted.toFixed(1)} m³`;
    
    // Calcular estadísticas
    const totalSold = compostSales.filter(sale => sale.type === 'despacho').reduce((sum, sale) => sum + sale.volume, 0);
    const totalDonated = compostSales.filter(sale => sale.type === 'despacho').reduce((sum, sale) => sum + sale.volume, 0);
    const totalRevenue = 0;
    
    document.getElementById('totalSoldDetail').textContent = `${totalSold.toFixed(1)} m³`;
    document.getElementById('totalDonatedDetail').textContent = `${totalDonated.toFixed(1)} m³`;
    document.getElementById('totalRevenueDetail').textContent = `${totalRevenue.toFixed(1)} m³`;
    
    modal.style.display = 'block';
}

// Renderizar inventario de compost (función auxiliar)
function renderCompostInventory() {
    // Actualizar resumen en el dashboard principal
    document.getElementById('bulkAvailable').textContent = `${compostInventory.bulk.toFixed(1)} m³`;
    document.getElementById('siftedAvailable').textContent = `${compostInventory.sifted.toFixed(1)} m³`;
}

// Cerrar inventario de compost
function closeCompostInventory() {
    document.getElementById('compostInventoryModal').style.display = 'none';
}

// Eliminar cantidades del inventario de compost
function eliminateCompost() {
    const type = document.getElementById('eliminationType').value;
    const volume = parseFloat(document.getElementById('eliminationVolume').value);
    const reason = document.getElementById('eliminationReason').value;
    const observations = document.getElementById('eliminationObservations').value.trim();
    
    // Validaciones
    if (!volume || volume <= 0) {
        alert('❌ Error: Por favor ingresa una cantidad válida mayor a 0.');
        return;
    }
    
    if (type === 'bulk' && volume > compostInventory.bulk) {
        alert(`❌ Error: No puedes eliminar ${volume} m³ de granel. Solo hay ${compostInventory.bulk} m³ disponibles.`);
        return;
    }
    
    if (type === 'sifted' && volume > compostInventory.sifted) {
        alert(`❌ Error: No puedes eliminar ${volume} m³ de cernido. Solo hay ${compostInventory.sifted} m³ disponibles.`);
        return;
    }
    
    if (!observations) {
        alert('❌ Error: Por favor describe el motivo de la eliminación.');
        return;
    }
    
    // Confirmar eliminación
    const typeName = type === 'bulk' ? 'granel' : 'cernido';
    const reasonName = {
        'waste': 'Desecho/Residuo',
        'loss': 'Pérdida por deterioro',
        'correction': 'Corrección de inventario',
        'other': 'Otro'
    }[reason];
    
    const confirmMessage = `⚠️ CONFIRMAR ELIMINACIÓN DE COMPOST\n\n📦 Tipo: ${typeName}\n📊 Cantidad: ${volume} m³\n📋 Motivo: ${reasonName}\n📝 Observaciones: ${observations}\n\n¿Estás seguro de que deseas eliminar esta cantidad del inventario?`;
    
    if (!confirm(confirmMessage)) {
        return;
    }
    
    // Eliminar del inventario
    if (type === 'bulk') {
        compostInventory.bulk -= volume;
    } else {
        compostInventory.sifted -= volume;
    }
    
    // Crear registro de eliminación
    const eliminationRecord = {
        id: generateId(),
        date: new Date().toISOString().split('T')[0],
        type: type,
        volume: volume,
        reason: reason,
        observations: observations,
        timestamp: new Date().toISOString()
    };
    
    // Agregar a las ventas como eliminación (para historial)
    compostSales.push({
        id: generateId(),
        date: eliminationRecord.date,
        type: 'elimination',
        compostType: type,
        volume: volume,
        reason: reason,
        observations: observations,
        timestamp: new Date().toISOString()
    });
    
    // Guardar datos
    saveData();
    
    // Actualizar interfaz
    renderCompostInventory();
    updateCompostSalesSummary();
    
    // Limpiar formulario
    document.getElementById('eliminationVolume').value = '';
    document.getElementById('eliminationObservations').value = '';
    
    // Mostrar confirmación
    alert(`✅ Eliminación registrada exitosamente!\n\n📦 Tipo: ${typeName}\n📊 Cantidad eliminada: ${volume} m³\n📋 Motivo: ${reasonName}\n\nID: ${eliminationRecord.id}`);
}

// Renderizar dashboard de despachos
function renderCompostSalesDashboard() {
    const container = document.getElementById('salesHistoryContainer');
    
    if (compostSales.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <p>📝 No hay despachos registrados</p>
                <p class="small">Comienza registrando un despacho</p>
            </div>
        `;
        return;
    }
    
    // Ordenar por fecha (más recientes primero)
    const sortedSales = [...compostSales].sort((a, b) => new Date(b.date) - new Date(a.date));
    
    container.innerHTML = sortedSales.map(sale => `
        <div class="transaction-card ${sale.type}">
            <div class="transaction-header">
                <span class="transaction-type ${sale.type}">
                    🚚 Despacho
                </span>
                <span class="transaction-date">${formatDate(sale.date)}</span>
            </div>
            
            <div class="transaction-details">
                <div class="transaction-detail">
                    <span class="transaction-detail-label">Tipo de Compost:</span>
                    <span class="transaction-detail-value">${sale.compostType === 'granel' ? '📦 Granel' : '🔍 Cernido'}</span>
                </div>
                
                <div class="transaction-detail">
                    <span class="transaction-detail-label">Volumen:</span>
                    <span class="transaction-detail-value">${(sale.volume || 0).toFixed(1)} m³</span>
                </div>
                
                <div class="transaction-detail">
                    <span class="transaction-detail-label">Modalidad:</span>
                    <span class="transaction-detail-value">Donativo</span>
                </div>
            </div>
            
            <div class="transaction-customer">
                👤 ${sale.customerName}${sale.customerContact ? ` - ${sale.customerContact}` : ''}
            </div>
            
            ${sale.observations ? `
                <div class="transaction-observations">
                    <strong>Observaciones:</strong> ${sale.observations}
                </div>
            ` : ''}
        </div>
    `).join('');
}

// Generar PDF de historial de despachos
function generateCompostSalesPDF() {
    try {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('p', 'mm', 'a4');
        const title = 'Historial de Despachos de Compost';
        doc.setFontSize(16);
        doc.text(title, 20, 20);

        // Leer filtros (opcionales)
        const start = document.getElementById('salesFilterStart')?.value;
        const end = document.getElementById('salesFilterEnd')?.value;
        const customer = (document.getElementById('salesFilterCustomer')?.value || '').trim().toLowerCase();
        
        const filtered = [...compostSales].filter(s => {
            const okCustomer = !customer || (s.customerName || '').toLowerCase().includes(customer);
            const okStart = !start || new Date(s.date) >= new Date(start);
            const okEnd = !end || new Date(s.date) <= new Date(end);
            return okCustomer && okStart && okEnd;
        }).sort((a,b) => new Date(b.date) - new Date(a.date));

        // Resumen filtrado + snapshot de inventario
        const totalGranel = filtered.filter(s => s.compostType === 'granel').reduce((sum, s) => sum + s.volume, 0);
        const totalCernido = filtered.filter(s => s.compostType === 'cernido').reduce((sum, s) => sum + s.volume, 0);
        const totalRevenue = 0;
        const invBulk = compostInventory?.bulk || 0;
        const invSifted = compostInventory?.sifted || 0;

        doc.setFontSize(11);
        let y = 32;
        doc.text(`Filtros: ${start ? start : '—'} a ${end ? end : '—'} | Cliente: ${customer || '—'}`, 20, y); y += 7;
        doc.text(`Resumen:`, 20, y); y += 7;
        doc.text(`- Total Despachado (granel): ${totalGranel.toFixed(1)} m³`, 20, y); y += 6;
        doc.text(`- Total Despachado (cernido): ${totalCernido.toFixed(1)} m³`, 20, y); y += 6;
        doc.text(`- Donativos registrados: ${filtered.length}`, 20, y); y += 7;
        doc.text(`Inventario actual`, 20, y); y += 7;
        doc.text(`- Granel disponible: ${invBulk.toFixed(1)} m³`, 20, y); y += 6;
        doc.text(`- Cernido disponible: ${invSifted.toFixed(1)} m³`, 20, y); y += 10;

        // Tabla simple
        doc.setFontSize(12);
        doc.text('Detalle:', 20, y); y += 8;
        doc.setFontSize(9);
        const headers = ['Fecha', 'Tipo', 'Compost', 'Volumen (m³)', 'Modalidad', 'Cliente'];
        doc.text(headers.join(' | '), 20, y);
        y += 5;
        doc.setLineWidth(0.2);
        doc.line(20, y, 190, y);
        y += 5;

        filtered.forEach(s => {
            if (y > 280) { doc.addPage(); y = 20; }
            const row = [
                (s.date || '-'),
                (s.type || '-'),
                (s.compostType || '-'),
                (s.volume || 0).toFixed(1),
                'Donativo',
                (s.customerName || '-')
            ].join(' | ');
            doc.text(row, 20, y);
            y += 5;
        });

        doc.save(`Despachos_${new Date().toISOString().split('T')[0]}.pdf`);
        alert('✅ PDF de despachos generado.');
    } catch (e) {
        console.error(e);
        alert('❌ Error al generar el PDF de despachos.');
    }
}

// Borrar historial de despachos (no altera inventario)
function clearCompostSalesHistory() {
    if (!confirm('⚠️ ¿Deseas borrar el historial de despachos? Esta acción no se puede deshacer.')) return;
    compostSales = [];
    saveData();
    renderCompostSalesDashboard();
    alert('✅ Historial de despachos eliminado.');
}

// Actualizar resumen de despachos
function updateCompostSalesSummary() {
    const totalSold = compostSales.filter(sale => sale.type === 'despacho').reduce((sum, sale) => sum + sale.volume, 0);
    const totalDonated = compostSales.filter(sale => sale.type === 'despacho').reduce((sum, sale) => sum + sale.volume, 0);
    const totalRevenue = 0;
    
    document.getElementById('totalSold').textContent = `${totalSold.toFixed(1)} m³`;
    document.getElementById('totalDonated').textContent = `${totalDonated.toFixed(1)} m³`;
    document.getElementById('totalRevenue').textContent = `${totalRevenue.toFixed(1)} m³`;
    
    document.getElementById('bulkAvailable').textContent = `${compostInventory.bulk.toFixed(1)} m³`;
    document.getElementById('siftedAvailable').textContent = `${compostInventory.sifted.toFixed(1)} m³`;
}

// Disponibilidad para despacho (pilas aptas desde semana configurada)
function updateCompostAvailability() {
    console.log('🔍 Actualizando disponibilidad de compost...');
    console.log('📊 Total de pilas:', piles.length);
    
    // Calcular compost disponible para despacho desde la semana definida
    const dispatchReadyPiles = piles.filter(pile => {
        const age = getPileAge(pile.assemblyDate);
        console.log(`📅 Pila ${pile.number}: ${age} semanas (${pile.assemblyDate})`);
        return age >= WEEKS_TO_DISPATCH; // Disponible para despacho desde semana 9
    });
    
    console.log('🌱 Pilas aptas para despacho:', dispatchReadyPiles.length);
    
    const totalMatureVolume = dispatchReadyPiles.reduce((sum, pile) => {
        const volume = getCurrentVolume(pile);
        console.log(`📦 Pila ${pile.number}: ${volume} m³`);
        return sum + volume;
    }, 0);
    
    console.log('📊 Volumen total maduro:', totalMatureVolume);
    
    // Todo el compost maduro va a granel inicialmente
    compostInventory.bulk = totalMatureVolume;
    // El cernido siempre debe iniciar en 0 - solo se incrementa cuando se procesa manualmente
    // Forzar cernido a 0 para evitar valores residuales
    compostInventory.sifted = 0;
    
    console.log('🏗️ Granel disponible:', compostInventory.bulk);
    console.log('🔍 Cernido disponible:', compostInventory.sifted);
    
    // Actualizar resumen
    updateCompostSalesSummary();
}

// ==========================================
// FUNCIONES DE CERNIDO MANUAL
// ==========================================

// Limpiar inventario de cernido (forzar a 0)
function clearSiftedInventory() {
    console.log('🧹 Limpiando inventario de cernido...');
    compostInventory.sifted = 0;
    console.log('✅ Inventario de cernido limpiado: 0 m³');
    
    // Guardar cambios
    saveData();
    
    // Actualizar interfaz
    updateCompostSalesSummary();
    renderCompostInventory();
}

// Mostrar modal de cernido
function showSiftingModal() {
    const modal = document.getElementById('siftingModal');
    const maxBulkElement = document.getElementById('maxBulkAvailable');
    
    // Mostrar cantidad máxima disponible
    maxBulkElement.textContent = `${compostInventory.bulk.toFixed(1)} m³`;
    
    // Configurar fecha de hoy por defecto
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('siftingDate').value = today;
    
    // Configurar máximo en el input
    document.getElementById('siftingVolume').max = compostInventory.bulk;
    
    // Agregar evento para actualizar el ejemplo en tiempo real (sin pérdida)
    document.getElementById('siftingVolume').addEventListener('input', function() {
        const volume = parseFloat(this.value) || 0;
        const result = volume;
        document.getElementById('exampleVolume').textContent = volume.toFixed(1);
        document.getElementById('exampleResult').textContent = result.toFixed(1);
    });
    
    modal.style.display = 'block';
}

// Cerrar modal de cernido
function closeSiftingModal() {
    document.getElementById('siftingModal').style.display = 'none';
    document.getElementById('siftingForm').reset();
}

// Procesar cernido
function processSifting() {
    const volume = parseFloat(document.getElementById('siftingVolume').value);
    const date = document.getElementById('siftingDate').value;
    const observations = document.getElementById('siftingObservations').value.trim();
    
    // Validaciones
    if (!volume || volume <= 0) {
        alert('❌ Error: Ingresa una cantidad válida para cernido.');
        return;
    }
    
    if (volume > compostInventory.bulk) {
        alert('❌ Error: No hay suficiente compost a granel disponible.');
        return;
    }
    
    if (!date) {
        alert('❌ Error: Selecciona una fecha de cernido.');
        return;
    }
    
    // Procesar el cernido sin pérdida: entrada = salida
    const siftedVolume = volume;
    const wasteVolume = 0;
    
    compostInventory.bulk -= volume;
    compostInventory.sifted += siftedVolume;
    
    // Crear registro del cernido
    const siftingRecord = {
        id: Date.now().toString(),
        date: date,
        inputVolume: volume, // Volumen de entrada (granel)
        outputVolume: siftedVolume, // Volumen de salida (cernido)
        wasteVolume: wasteVolume, // Volumen perdido (residuos)
        observations: observations,
        type: 'sifting',
        createdAt: new Date().toISOString()
    };
    
    // Agregar al historial (si existe la variable)
    if (typeof compostSales === 'undefined') {
        window.compostSales = [];
    }
    compostSales.push(siftingRecord);
    
    // Guardar datos
    saveData();
    
    // Actualizar inventario
    renderCompostInventory();
    updateCompostSalesSummary();
    
    // Mostrar confirmación
    alert(`✅ Cernido procesado exitosamente!\n\n📥 Entrada (granel): ${volume} m³\n📤 Salida (cernido): ${siftedVolume.toFixed(1)} m³\n📅 Fecha: ${formatDate(date)}\n\n🏗️ Granel restante: ${compostInventory.bulk.toFixed(1)} m³\n🔍 Cernido disponible: ${compostInventory.sifted.toFixed(1)} m³`);
    
    // Cerrar modal
    closeSiftingModal();
}

function openSection(sectionId) {
    const el = document.getElementById(sectionId);
    if (el && !el.classList.contains('open')) {
        el.classList.add('open');
    }
}

function toggleSection(sectionId) {
    const el = document.getElementById(sectionId);
    if (!el) return;
    if (el.classList.contains('open')) {
        el.classList.remove('open');
    } else {
        el.classList.add('open');
    }
}


