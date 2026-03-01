import { toLocalDateString, calculateAge } from './main_script.js';

const params = new URLSearchParams(window.location.search);
const appointmentId = Number(params.get('appointmentId'));
const isEditable = params.get('editable') === 'true';

const dom = {
    nameLink: document.getElementById('patientNameLink'),
    infoHeader: document.getElementById('patientInfoHeader'),
    saveEmrBtn: document.getElementById('saveEmrBtn'),
    saveAndFinishBtn: document.getElementById('saveAndFinishBtn'),
    textareas: document.querySelectorAll('.emr-grid textarea'),
    emrHistoryBody: document.getElementById('emrHistory'),
    patientSummaryDiv: document.getElementById('patientSummary'),
};

let currentAppointmentData = null;

async function loadPatientAndEmrData() {
    if (!appointmentId) {
        dom.nameLink.textContent = "錯誤：資料不完整";
        return;
    }
    try {
        const response = await fetch(`/api/appointments/${appointmentId}`);
        if (!response.ok) throw new Error('找不到該筆掛號紀錄');
        const thisAppointment = await response.json();
        
        currentAppointmentData = thisAppointment;
        const patient = thisAppointment.patient;
        
        dom.nameLink.textContent = patient.name;
        dom.infoHeader.innerHTML = `<span><strong>手機:</strong> ${patient.phone}</span><span><strong>Email:</strong> ${patient.email || 'N/A'}</span>`;
        renderPatientSummary(patient);

        if (thisAppointment.emr) {
            dom.textareas.forEach(textarea => {
                const field = textarea.id;
                if (thisAppointment.emr[field]) textarea.value = thisAppointment.emr[field];
            });
        }

        dom.textareas.forEach(textarea => textarea.readOnly = !isEditable);
        if (!isEditable) {
            dom.saveEmrBtn.style.display = 'none';
            dom.saveAndFinishBtn.style.display = 'none';
        }

        const historyResponse = await fetch(`/api/patients/${patient.idNumber}`);
        if (!historyResponse.ok) throw new Error('無法獲取病患歷史資料');
        const patientWithHistory = await historyResponse.json();
        renderEmrHistory(patientWithHistory.appointments, appointmentId);
    } catch (error) {
        console.error('載入 EMR 資料失敗:', error);
        dom.nameLink.textContent = `錯誤：${error.message}`;
    }
}

function renderPatientSummary(patient) {
    if (!dom.patientSummaryDiv || !patient) return;
    const age = calculateAge(patient.birthday);
    dom.patientSummaryDiv.innerHTML = `
        <div class="summary-item"><strong>姓名</strong> ${patient.name}</div>
        <div class="summary-item"><strong>年齡</strong> ${age}</div>
        <div class="summary-item"><strong>性別</strong> ${patient.gender || 'N/A'}</div>
        <div class="summary-item summary-item-full"><strong>過敏史</strong> ${patient.allergies || '無'}</div>
        <div class="summary-item summary-item-full"><strong>患者備註</strong> ${patient.patientNotes || '無'}</div>
    `;
}

function renderEmrHistory(appointments, currentAppointmentId) {
    if (!dom.emrHistoryBody || !Array.isArray(appointments)) return;
    dom.emrHistoryBody.innerHTML = '';
    const emrRecords = appointments
        .filter(a => a.emr && a.id !== currentAppointmentId)
        .sort((a, b) => new Date(b.date) - new Date(a.date));

    if (emrRecords.length === 0) {
        dom.emrHistoryBody.innerHTML = '<tr><td colspan="3" style="text-align:center;">無歷史病歷</td></tr>';
        return;
    }
    emrRecords.forEach(appt => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${toLocalDateString(new Date(appt.date))}</td>
            <td>${appt.emr.chiefComplaint || ''}</td>
            <td>${appt.emr.diagnosis || ''}</td>
        `;
        dom.emrHistoryBody.appendChild(row);
    });
}

async function saveEmr(andFinish = false) {
    const emrData = {};
    dom.textareas.forEach(textarea => { emrData[textarea.id] = textarea.value; });
    try {
        const url = andFinish ? `/api/appointments/${appointmentId}/saveEmrAndFinish` : `/api/appointments/${appointmentId}/emr`;
        const method = andFinish ? 'POST' : 'PATCH';

        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(emrData),
        });
        if (!response.ok) throw new Error((await response.json()).error || '儲存失敗');

        // *** 核心修改 v54: 僅在"只儲存"時才跳出提示 ***
        if (!andFinish) {
            alert('病歷已儲存！');
        }

        if (window.parent && window.parent.closeCurrentModal) {
            window.parent.closeCurrentModal();
        }
    } catch (error) {
        console.error('儲存 EMR 失敗:', error);
        alert(`儲存失敗: ${error.message}`);
    }
}

dom.saveEmrBtn.addEventListener('click', () => saveEmr(false));
dom.saveAndFinishBtn.addEventListener('click', () => saveEmr(true));

dom.nameLink.addEventListener('click', function(e) {
    e.preventDefault();
    if (currentAppointmentData && currentAppointmentData.patient && window.parent && window.parent.openPatientDetailFromEmr) {
        window.parent.openPatientDetailFromEmr(currentAppointmentData.patient.idNumber);
    }
});

loadPatientAndEmrData();