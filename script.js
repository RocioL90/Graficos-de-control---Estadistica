let currentData = null;
let canvas = null;
let ctx = null;

function initializeCanvas() {
    canvas = document.getElementById('chartCanvas');
    ctx = canvas.getContext('2d');
    
    // Set canvas size based on container
    const container = canvas.parentElement;
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width - 40;
    canvas.height = 400;
}

async function loadControlChart() {
    const selector = document.getElementById('caseSelector');
    const caseNumber = selector.value;
    
    if (!caseNumber) {
        alert('Por favor seleccione un caso');
        return;
    }

    // Show loading
    document.getElementById('loadingIndicator').style.display = 'block';
    document.getElementById('chartSection').style.display = 'none';
    
    try {
        const response = await fetch(`https://apidemo.geoeducacion.com.ar/api/testing/control/${caseNumber}`);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.success && data.data && data.data.length > 0) {
            currentData = data.data[0];
            displayChart();
            analyzeControlChart();
            updateStats();
            updateChartTitle(caseNumber);
        } else {
            throw new Error('Datos no válidos recibidos de la API');
        }
        
    } catch (error) {
        console.error('Error loading data:', error);
        showAlert('Error al cargar los datos: ' + error.message, 'danger');
    } finally {
        document.getElementById('loadingIndicator').style.display = 'none';
    }
}

function updateStats() {
    if (!currentData) return;
    
    document.getElementById('mediaValue').textContent = currentData.media.toFixed(2);
    document.getElementById('lscValue').textContent = currentData.lsc.toFixed(2);
    document.getElementById('licValue').textContent = currentData.lic.toFixed(2);
    document.getElementById('pointsCount').textContent = currentData.valores.length;
}

function updateChartTitle(caseNumber) {
    const titles = {
        '1': 'Caso 1: Proceso Fuera de Control',
        '2': 'Caso 2: Proceso Normal',
        '3': 'Caso 3: Tendencia - 2 de 3 puntos fuera de 2σ',
        '4': 'Caso 4: Tendencia - 4 de 5 puntos fuera de 1σ',
        '5': 'Caso 5: Tendencia - 8 puntos del mismo lado'
    };
    
    document.getElementById('chartTitle').textContent = titles[caseNumber] || 'Gráfico de Control';
}

function displayChart() {
    if (!currentData) return;

    initializeCanvas();
    
    const { media, lsc, lic, valores } = currentData;
    
    // Calculate margins and dimensions
    const margin = { top: 30, right: 50, bottom: 50, left: 60 };
    const chartWidth = canvas.width - margin.left - margin.right;
    const chartHeight = canvas.height - margin.top - margin.bottom;
    
    // Calculate scales
    const xMax = Math.max(...valores.map(v => v.x));
    const yMax = Math.max(lsc, ...valores.map(v => v.y)) * 1.1;
    const yMin = Math.min(lic, ...valores.map(v => v.y)) * 0.9;
    
    const xScale = chartWidth / xMax;
    const yScale = chartHeight / (yMax - yMin);
    
    // Calculate sigma lines
    const sigma1Upper = media + (lsc - media) / 3;
    const sigma1Lower = media - (media - lic) / 3;
    const sigma2Upper = media + 2 * (lsc - media) / 3;
    const sigma2Lower = media - 2 * (media - lic) / 3;
    
    // Clear canvas
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw grid
    drawGrid(margin, chartWidth, chartHeight, xMax, yMin, yMax, xScale, yScale);
    
    // Draw control lines
    drawControlLines(margin, chartWidth, media, lsc, lic, sigma1Upper, sigma1Lower, sigma2Upper, sigma2Lower, yMin, yMax, yScale);
    
    // Draw data points and line
    drawDataPoints(margin, valores, xScale, yScale, yMin, yMax);
    
    // Draw axes
    drawAxes(margin, chartWidth, chartHeight, xMax, yMin, yMax);
    
    document.getElementById('chartSection').style.display = 'block';
}

function drawGrid(margin, chartWidth, chartHeight, xMax, yMin, yMax, xScale, yScale) {
    ctx.strokeStyle = '#f0f0f0';
    ctx.lineWidth = 0.5;
    ctx.setLineDash([2, 2]);
    
    // Vertical grid lines
    for (let x = 1; x <= xMax; x++) {
        const xPos = margin.left + x * xScale;
        ctx.beginPath();
        ctx.moveTo(xPos, margin.top);
        ctx.lineTo(xPos, margin.top + chartHeight);
        ctx.stroke();
    }
    
    // Horizontal grid lines
    const yStep = (yMax - yMin) / 10;
    for (let i = 0; i <= 10; i++) {
        const y = yMin + i * yStep;
        const yPos = margin.top + chartHeight - (y - yMin) * yScale;
        ctx.beginPath();
        ctx.moveTo(margin.left, yPos);
        ctx.lineTo(margin.left + chartWidth, yPos);
        ctx.stroke();
    }
    
    ctx.setLineDash([]);
}

function drawControlLines(margin, chartWidth, media, lsc, lic, sigma1Upper, sigma1Lower, sigma2Upper, sigma2Lower, yMin, yMax, yScale) {
    // LSC and LIC (red lines)
    ctx.strokeStyle = '#e74c3c';
    ctx.lineWidth = 2;
    drawHorizontalLine(margin, chartWidth, lsc, yMin, yMax, yScale);
    drawHorizontalLine(margin, chartWidth, lic, yMin, yMax, yScale);
    
    // 2-sigma lines (orange)
    ctx.strokeStyle = '#f39c12';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    drawHorizontalLine(margin, chartWidth, sigma2Upper, yMin, yMax, yScale);
    drawHorizontalLine(margin, chartWidth, sigma2Lower, yMin, yMax, yScale);
    
    // 1-sigma lines (yellow)
    ctx.strokeStyle = '#f1c40f';
    ctx.lineWidth = 1;
    drawHorizontalLine(margin, chartWidth, sigma1Upper, yMin, yMax, yScale);
    drawHorizontalLine(margin, chartWidth, sigma1Lower, yMin, yMax, yScale);
    
    // Center line (dark blue)
    ctx.strokeStyle = '#2c3e50';
    ctx.lineWidth = 2;
    ctx.setLineDash([]);
    drawHorizontalLine(margin, chartWidth, media, yMin, yMax, yScale);
}

function drawHorizontalLine(margin, chartWidth, yValue, yMin, yMax, yScale) {
    const yPos = margin.top + (canvas.height - margin.top - margin.bottom) - (yValue - yMin) * yScale;
    ctx.beginPath();
    ctx.moveTo(margin.left, yPos);
    ctx.lineTo(margin.left + chartWidth, yPos);
    ctx.stroke();
}

function drawDataPoints(margin, valores, xScale, yScale, yMin, yMax) {
    // Draw connecting line
    ctx.strokeStyle = '#3498db';
    ctx.lineWidth = 2;
    ctx.setLineDash([]);
    ctx.beginPath();
    
    valores.forEach((point, index) => {
        const xPos = margin.left + point.x * xScale;
        const yPos = margin.top + (canvas.height - margin.top - margin.bottom) - (point.y - yMin) * yScale;
        
        if (index === 0) {
            ctx.moveTo(xPos, yPos);
        } else {
            ctx.lineTo(xPos, yPos);
        }
    });
    ctx.stroke();
    
    // Draw points
    valores.forEach(point => {
        const xPos = margin.left + point.x * xScale;
        const yPos = margin.top + (canvas.height - margin.top - margin.bottom) - (point.y - yMin) * yScale;
        
        // Determine point color based on control limits
        let pointColor = '#3498db';
        if (point.y > currentData.lsc || point.y < currentData.lic) {
            pointColor = '#e74c3c'; // Red for out of control
        }
        
        ctx.fillStyle = pointColor;
        ctx.beginPath();
        ctx.arc(xPos, yPos, 4, 0, 2 * Math.PI);
        ctx.fill();
        
        // Point border
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
    });
}

function drawAxes(margin, chartWidth, chartHeight, xMax, yMin, yMax) {
    ctx.strokeStyle = '#2c3e50';
    ctx.lineWidth = 2;
    ctx.font = '12px Arial';
    ctx.fillStyle = '#2c3e50';
    
    // X-axis
    ctx.beginPath();
    ctx.moveTo(margin.left, margin.top + chartHeight);
    ctx.lineTo(margin.left + chartWidth, margin.top + chartHeight);
    ctx.stroke();
    
    // Y-axis
    ctx.beginPath();
    ctx.moveTo(margin.left, margin.top);
    ctx.lineTo(margin.left, margin.top + chartHeight);
    ctx.stroke();
    
    // X-axis labels
    for (let x = 1; x <= xMax; x++) {
        const xPos = margin.left + x * (chartWidth / xMax);
        ctx.fillText(x.toString(), xPos - 5, margin.top + chartHeight + 20);
    }
    
    // Y-axis labels
    const yStep = (yMax - yMin) / 5;
    for (let i = 0; i <= 5; i++) {
        const y = yMin + i * yStep;
        const yPos = margin.top + chartHeight - (y - yMin) * (chartHeight / (yMax - yMin));
        ctx.fillText(y.toFixed(1), margin.left - 35, yPos + 4);
    }
    
    // Axis labels
    ctx.font = 'bold 14px Arial';
    ctx.fillText('Muestra', margin.left + chartWidth / 2 - 30, margin.top + chartHeight + 40);
    
    ctx.save();
    ctx.translate(20, margin.top + chartHeight / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Valor', -20, 0);
    ctx.restore();
}

function analyzeControlChart() {
    if (!currentData) return;
    
    clearAlerts();
    
    const { media, lsc, lic, valores } = currentData;
    const sigma1Upper = media + (lsc - media) / 3;
    const sigma1Lower = media - (media - lic) / 3;
    const sigma2Upper = media + 2 * (lsc - media) / 3;
    const sigma2Lower = media - 2 * (media - lic) / 3;
    
    let alerts = [];
    
    // Rule 1: Points beyond control limits
    const outOfControlPoints = valores.filter(p => p.y > lsc || p.y < lic);
    if (outOfControlPoints.length > 0) {
        alerts.push({
            type: 'danger',
            message: `⚠️ PROCESO FUERA DE CONTROL: ${outOfControlPoints.length} punto(s) fuera de los límites de control (puntos: ${outOfControlPoints.map(p => p.x).join(', ')})`
        });
    }
    
    // Rule 2: 2 of 3 consecutive points beyond 2-sigma
    for (let i = 0; i <= valores.length - 3; i++) {
        const threePoints = valores.slice(i, i + 3);
        const beyond2Sigma = threePoints.filter(p => p.y > sigma2Upper || p.y < sigma2Lower);
        if (beyond2Sigma.length >= 2) {
            alerts.push({
                type: 'warning',
                message: `⚡ TENDENCIA DETECTADA: 2 de 3 puntos consecutivos fuera de 2σ (puntos ${i + 1}-${i + 3})`
            });
            break;
        }
    }
    
    // Rule 3: 4 of 5 consecutive points beyond 1-sigma
    for (let i = 0; i <= valores.length - 5; i++) {
        const fivePoints = valores.slice(i, i + 5);
        const beyond1Sigma = fivePoints.filter(p => p.y > sigma1Upper || p.y < sigma1Lower);
        if (beyond1Sigma.length >= 4) {
            alerts.push({
                type: 'warning',
                message: `📈 TENDENCIA DETECTADA: 4 de 5 puntos consecutivos fuera de 1σ (puntos ${i + 1}-${i + 5})`
            });
            break;
        }
    }
    
    // Rule 4: 8 consecutive points on same side of center line
    for (let i = 0; i <= valores.length - 8; i++) {
        const eightPoints = valores.slice(i, i + 8);
        const aboveCenter = eightPoints.filter(p => p.y > media);
        const belowCenter = eightPoints.filter(p => p.y < media);
        
        if (aboveCenter.length === 8 || belowCenter.length === 8) {
            const side = aboveCenter.length === 8 ? 'arriba' : 'abajo';
            alerts.push({
                type: 'warning',
                message: `🔄 SESGO DETECTADO: 8 puntos consecutivos ${side} de la línea central (puntos ${i + 1}-${i + 8})`
            });
            break;
        }
    }
    
    // If no issues found
    if (alerts.length === 0) {
        alerts.push({
            type: 'success',
            message: '✅ PROCESO EN CONTROL: No se detectaron anomalías estadísticas'
        });
    }
    
    // Show all alerts
    alerts.forEach(alert => {
        showAlert(alert.message, alert.type);
    });
}

function showAlert(message, type) {
    const alertsContainer = document.getElementById('alertsContainer');
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type}`;
    alertDiv.innerHTML = message;
    alertsContainer.appendChild(alertDiv);
}

function clearAlerts() {
    document.getElementById('alertsContainer').innerHTML = '';
}

// Initialize canvas when page loads
window.addEventListener('load', function() {
    initializeCanvas();
});

// Responsive canvas resizing
window.addEventListener('resize', function() {
    if (currentData) {
        setTimeout(() => {
            displayChart();
        }, 100);
    }
});