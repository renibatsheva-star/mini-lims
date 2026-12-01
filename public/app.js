
let allSamples = [];

async function fetchSamples() {
    try {
        const response = await fetch('/api/samples');
        allSamples = await response.json();
        displaySamples(allSamples);
    } catch (error) {
        console.error('שגיאה בטעינת הנתונים:', error);
    }
}

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}



async function fetchAuditLogs() {
    try {
        const response = await fetch('/api/audit-logs');
        const logs = await response.json();

        const tbody = document.querySelector('#logsTable tbody');
        tbody.innerHTML = '';

        logs.forEach(log => {
            const tr = document.createElement('tr');
            tr.className = "hover:bg-slate-50 transition";
            const logDate = new Date(log.createdAt || log.timestamp).toLocaleString('he-IL');
            const barcode = log.sample ? log.sample.barcode : (log.barcode || 'N/A');
            const action = log.action || log.actionType || log.type || '-';
            const details = log.details || '-';

            tr.innerHTML = `
                    <td class="p-3 text-slate-600">${escapeHtml(logDate)}</td>
                    <td class="p-3 font-bold text-slate-800">${escapeHtml(barcode)}</td>
                    <td class="p-3"><span class="bg-slate-200 text-slate-700 px-2 py-1 rounded text-xs font-semibold">${escapeHtml(action)}</span></td>
                    <td class="p-3 text-slate-600">${escapeHtml(details)}</td>
                `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error('שגיאה בטעינת הלוגים:', error);
    }
}

function getStatusClasses(status) {
    switch (status) {
        case 'RECEIVED':
            return 'bg-blue-50 text-blue-800 border-blue-300 font-semibold';
        case 'IN_PROCESS':
            return 'bg-amber-50 text-amber-800 border-amber-300 font-semibold';
        case 'COMPLETED':
            return 'bg-emerald-50 text-emerald-800 border-emerald-300 font-semibold';
        case 'REJECTED':
            return 'bg-rose-50 text-rose-800 border-rose-300 font-semibold';
        default:
            return 'bg-slate-50 text-slate-800 border-slate-300 font-semibold';
    }
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    const bgColors = {
        success: 'bg-emerald-600 text-white',
        error: 'bg-rose-600 text-white',
        info: 'bg-blue-600 text-white',
        warning: 'bg-amber-600 text-white'
    };
    const icons = {
        success: '✔️',
        error: '❌',
        info: 'ℹ️',
        warning: '⚠️'
    };

    const chosenBg = bgColors[type] || bgColors.success;
    const chosenIcon = icons[type] || '🔔';

    toast.className = `${chosenBg} px-4 py-3 rounded-xl shadow-xl flex items-center gap-2 text-sm font-semibold pointer-events-auto transform transition-all duration-300 translate-y-2 opacity-0`;
    toast.innerHTML = `<span>${chosenIcon}</span><span>${escapeHtml(message)}</span>`;

    container.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.remove('translate-y-2', 'opacity-0');
    });

    setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-2');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function displaySamples(samples) {
    const tbody = document.querySelector('#samplesTable tbody');
    tbody.innerHTML = '';

    samples.forEach(sample => {
        const tr = document.createElement('tr');
        tr.className = "hover:bg-slate-50 transition";

        const resultsHtml = (sample.results || []).map(r =>
            `<div class="mb-1"><span class="font-semibold">${escapeHtml(r.testName)}:</span> ${r.value} ${escapeHtml(r.unit)} 
                <span class="${r.isOutOfRange ? 'bg-red-500 text-white' : 'bg-emerald-500 text-white'} px-2 py-0.5 rounded text-xs font-bold inline-block mr-1">
                    ${r.isOutOfRange ? 'חריג' : 'תקין'}
                </span></div>`
        ).join('');

        const statusClass = getStatusClasses(sample.status);

        tr.innerHTML = `
                <td class="p-3 font-bold text-slate-900">${escapeHtml(sample.barcode)}</td>
                <td class="p-3 text-slate-600">${escapeHtml(sample.sampleType)}</td>
                <td class="p-3">
                    <select class="status-select p-1.5 text-xs border rounded transition ${statusClass}" onchange="updateStatus('${sample.id}', this.value)">
                        <option value="RECEIVED" class="bg-white text-slate-800" ${sample.status === 'RECEIVED' ? 'selected' : ''}>RECEIVED (התקבלה)</option>
                        <option value="IN_PROCESS" class="bg-white text-slate-800" ${sample.status === 'IN_PROCESS' ? 'selected' : ''}>IN_PROCESS (בבדיקה)</option>
                        <option value="COMPLETED" class="bg-white text-slate-800" ${sample.status === 'COMPLETED' ? 'selected' : ''}>COMPLETED (הושלמה)</option>
                        <option value="REJECTED" class="bg-white text-slate-800" ${sample.status === 'REJECTED' ? 'selected' : ''}>REJECTED (נדחתה)</option>
                    </select>
                </td>
                <td class="p-3">${resultsHtml}</td>
                <td class="p-3 text-slate-600 text-xs">${escapeHtml(new Date(sample.createdAt).toLocaleString('he-IL'))}</td>
                <td class="p-3">
                    <button onclick="deleteSample('${sample.id}')"
                        class="bg-red-50 hover:bg-red-100 text-red-600 hover:text-red-800 text-xs font-bold py-1 px-2.5 rounded border border-red-200 transition">
                        🗑️ מחק
                    </button>
                </td>
            `;
        tbody.appendChild(tr);
    });
}

function filterSamples() {
    const searchText = document.getElementById('searchInput').value.toLowerCase();
    const statusText = document.getElementById('statusFilter').value;


    const filtered = allSamples.filter(sample => {
        const matchBarcode = (sample.barcode || '').toLowerCase().includes(searchText);
        const matchStatus = statusText === '' || sample.status === statusText;
        return matchBarcode && matchStatus;
    });

    displaySamples(filtered);
}

async function updateStatus(id, newStatus) {
    try {
        const res = await fetch(`/api/samples/${id}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus })
        });
        if (res.ok) {
            showToast('הסטטוס עודכן בהצלחה! ✔️', 'success');
            fetchSamples();
            fetchAuditLogs();
        } else {
            const err = await res.json();
            showToast(err.error || 'שגיאה בעדכון הסטטוס', 'error');
        }
    } catch (error) {
        console.error('שגיאה בעדכון הסטטוס:', error);
        showToast('שגיאת תקשורת עם השרת', 'error');
    }
}

async function deleteSample(id) {
    if (!confirm('האם אתה בטוח שברצונך למחוק דגימה זו?')) return;
    try {
        const res = await fetch(`/api/samples/${id}`, { method: 'DELETE' });
        if (res.ok) {
            showToast('הדגימה נמחקה בהצלחה! 🗑️', 'info');
            fetchSamples();
            fetchAuditLogs();
        } else {
            const err = await res.json();
            showToast(err.error || 'שגיאה במחיקת הדגימה', 'error');
        }
    } catch (error) {
        console.error('שגיאה במחיקת הדגימה:', error);
        showToast('שגיאת תקשורת עם השרת', 'error');
    }
}

function exportToCSV() {
    if (allSamples.length === 0) {
        showToast('אין נתונים לייצוא!', 'warning');
        return;
    }

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    let csvContent = 'data:text/csv;charset=utf-8,\uFEFF';
    csvContent += 'Barcode,Sample Type,Status,Test Name,Value,Unit,Date\r\n';

    allSamples.forEach(sample => {
        const date = new Date(sample.createdAt).toLocaleString('he-IL');
        if (sample.results && sample.results.length > 0) {
            sample.results.forEach(r => {
                csvContent += `${escapeCsv(sample.barcode)},${escapeCsv(sample.sampleType)},${escapeCsv(sample.status)},${escapeCsv(r.testName)},${r.value},${escapeCsv(r.unit)},${escapeCsv(date)}\r\n`;
            });
        } else {
            csvContent += `${escapeCsv(sample.barcode)},${escapeCsv(sample.sampleType)},${escapeCsv(sample.status)},"-","","",${escapeCsv(date)}\r\n`;
        }
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'mini_lims_report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function addTestRow(testName = '', value = '', unit = 'mg/dL', refMin = '70', refMax = '100') {
    const container = document.getElementById('testsContainer');
    const row = document.createElement('div');
    row.className = "test-row grid grid-cols-2 sm:grid-cols-6 gap-2 items-end bg-white p-3 rounded-lg border border-slate-200 shadow-sm";
    row.innerHTML = `
                <div>
                    <label class="block text-[11px] font-semibold text-slate-500 mb-1">שם בדיקה</label>
                    <input type="text" class="test-name w-full p-2 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-blue-500 focus:outline-none" required placeholder="למשל Glucose" value="${escapeHtml(testName)}">
                </div>
                <div>
                    <label class="block text-[11px] font-semibold text-slate-500 mb-1">תוצאה</label>
                    <input type="number" step="0.1" class="test-val w-full p-2 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-blue-500 focus:outline-none" required placeholder="100" value="${value}">
                </div>
                <div>
                    <label class="block text-[11px] font-semibold text-slate-500 mb-1">יחידה</label>
                    <input type="text" class="test-unit w-full p-2 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-blue-500 focus:outline-none" required placeholder="mg/dL" value="${escapeHtml(unit)}">
                </div>
                <div>
                    <label class="block text-[11px] font-semibold text-slate-500 mb-1">מינ' (Ref Min)</label>
                    <input type="number" step="0.1" class="test-min w-full p-2 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-blue-500 focus:outline-none" required value="${refMin}">
                </div>
                <div>
                    <label class="block text-[11px] font-semibold text-slate-500 mb-1">מקס' (Ref Max)</label>
                    <input type="number" step="0.1" class="test-max w-full p-2 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-blue-500 focus:outline-none" required value="${refMax}">
                </div>
                <div>
                    <button type="button" onclick="removeTestRow(this)" class="w-full p-2 text-xs text-red-500 hover:text-red-700 hover:bg-red-50 rounded border border-red-200 font-bold transition">
                        🗑️ הסר
                    </button>
                </div>
            `;
    container.appendChild(row);
}

function removeTestRow(btn) {
    const container = document.getElementById('testsContainer');
    if (container.querySelectorAll('.test-row').length > 1) {
        btn.closest('.test-row').remove();
    } else {
        showToast('חובה להשאיר לפחות בדיקה אחת לדגימה', 'warning');
    }
}

document.getElementById('sampleForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const testRows = document.querySelectorAll('.test-row');
    const results = [];

    for (const row of testRows) {
        const testName = row.querySelector('.test-name').value.trim();
        const value = parseFloat(row.querySelector('.test-val').value);
        const unit = row.querySelector('.test-unit').value.trim();
        const refMin = parseFloat(row.querySelector('.test-min').value);
        const refMax = parseFloat(row.querySelector('.test-max').value);

        if (refMin > refMax) {
            showToast(`בבדיקה "${testName}": טווח מינימלי גדול מטווח מקסימלי!`, 'error');
            return;
        }

        results.push({ testName, value, unit, refMin, refMax });
    }

    const newSampleData = {
        barcode: document.getElementById('barcode').value.trim(),
        sampleType: document.getElementById('sampleType').value.trim(),
        status: 'RECEIVED',
        results
    };

    try {
        const res = await fetch('/api/samples', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newSampleData)
        });

        if (!res.ok) {
            const errData = await res.json();
            showToast(errData.error === 'Barcode already exists' ? 'הברקוד כבר קיים במערכת!' : (errData.error || 'שגיאה בשמירה'), 'error');
            return;
        }

        document.getElementById('sampleForm').reset();
        // איפוס שורות הבדיקה לשורה בודדת ברירת מחדל
        document.getElementById('testsContainer').innerHTML = '';
        addTestRow();

        showToast('דגימה חדשה עם כל הבדיקות נרשמה בהצלחה! 🎉', 'success');
        fetchSamples();
        fetchAuditLogs();
    } catch (error) {
        console.error('שגיאה ביצירת דגימה:', error);
        showToast('שגיאת תקשורת עם השרת', 'error');
    }
});

// יצירת שורת בדיקה ראשונה בטעינת העמוד
addTestRow();
fetchSamples();
fetchAuditLogs();
