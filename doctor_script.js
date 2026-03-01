import { toLocalDateString } from './main_script.js';

const dom = {
    doctorPatientListBody: document.getElementById('doctorPatientList'),
    doctorFilterDiv: document.getElementById('doctorFilter'),
    viewDateInput: document.getElementById('viewDate'),
    btnPrevMonth: document.getElementById('btnPrevMonth'),
    btnPrevDay: document.getElementById('btnPrevDay'),
    btnNextDay: document.getElementById('btnNextDay'),
    btnNextMonth: document.getElementById('btnNextMonth'),
};

let currentDoctorFilter = 'All';
let updateIntervalId = null; 
let allAppointmentsForDay = [];

async function updateAppointmentStatus(id, newStatus) {
    try {
        const response = await fetch(`/api/appointments/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus }),
        });
        if (!response.ok) throw new Error((await response.json()).error || '更新失敗');
        const updatedAppointment = await response.json();
        const index = allAppointmentsForDay.findIndex(a => a.id === updatedAppointment.id);
        if (index !== -1) {
            allAppointmentsForDay[index] = { ...allAppointmentsForDay[index], ...updatedAppointment };
        }
        renderDoctorList();
        return true;
    } catch (error) {
        alert(`操作失敗: ${error.message}`);
        return false;
    }
}

async function fetchAndRenderDoctorList() {
    if (!dom.viewDateInput || !dom.doctorPatientListBody) return;
    const filterDate = dom.viewDateInput.value;
    dom.doctorPatientListBody.innerHTML = '<tr><td colspan="5" style="text-align:center;">資料載入中...</td></tr>';
    try {
        const response = await fetch(`/api/appointments?date=${filterDate}`);
        if (!response.ok) throw new Error('伺服器錯誤');
        allAppointmentsForDay = await response.json();
        createDoctorFilters();
        renderDoctorList();
    } catch (error) {
        console.error('無法從後端獲取醫師端資料:', error);
        dom.doctorPatientListBody.innerHTML = `<tr><td colspan="5" style="text-align:center; color: red;">資料載入失敗，請確認後端伺服器是否正在運行。</td></tr>`;
    }
}

function renderDoctorList() {
    if (!dom.doctorPatientListBody) return;
    const appointmentsToDisplay = Array.isArray(allAppointmentsForDay) ? allAppointmentsForDay : [];
    let waitingPatients = appointmentsToDisplay.filter(p => p && ['已報到', '看診中', '看診完'].includes(p.status));
    if (currentDoctorFilter !== 'All') {
        waitingPatients = waitingPatients.filter(p => p && p.doctor === currentDoctorFilter);
    }
    dom.doctorPatientListBody.innerHTML = '';
    if (waitingPatients.length === 0) {
        dom.doctorPatientListBody.innerHTML = '<tr><td colspan="5" style="text-align:center;">該日期無候診病患</td></tr>';
        return;
    }
    waitingPatients.sort((a, b) => (a.queueNumber || 999) - (b.queueNumber || 999));
    
    waitingPatients.forEach((appt, index) => {
        const patientName = appt.patient ? appt.patient.name : '未知病患';
        const patientIdNumber = appt.patient ? appt.patient.idNumber : '';
        const row = document.createElement('tr'); row.dataset.id = appt.id;
        
        const viewEmrButton = `<button type="button" class="btn btn-sm btn-secondary" data-action="view-emr">病歷</button>`;
        let primaryActionHtml = '';

        if (appt.status === '已報到') {
            primaryActionHtml = `<button type="button" class="btn btn-sm btn-primary" data-action="start">叫號看診</button>`;
        } else if (appt.status === '看診中') {
            primaryActionHtml = `<button type="button" class="btn btn-sm btn-primary" data-action="finish">完成看診</button>`;
        } else if (appt.status === '看診完') {
            primaryActionHtml = `<span class="text-success">已完成</span>`;
        }
        
        const actionsHtml = `${viewEmrButton}<div class="primary-action-container">${primaryActionHtml}</div>`;
        const waitTimeHtml = `<div class="wait-bar-container"><div class="wait-bar-inner"></div><span class="wait-bar-text">--</span></div>`;
        const patientNameHtml = `<a href="#" class="patient-link" data-id="${patientIdNumber}">${patientName}</a>`;
        
        row.innerHTML = `<td>${appt.queueNumber || index + 1}</td><td>${patientNameHtml}</td><td class="status-cell">${appt.status}</td><td>${waitTimeHtml}</td><td class="actions">${actionsHtml}</td>`;
        dom.doctorPatientListBody.appendChild(row);
    });
    updateWaitBars();
    setupActionListeners();
}

function setupActionListeners() {
    dom.doctorPatientListBody.querySelectorAll('a.patient-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            createModal(`/patient-detail.html?id=${e.currentTarget.dataset.id}`);
        });
    });

    dom.doctorPatientListBody.querySelectorAll('button[data-action]').forEach(button => {
        button.addEventListener('click', async (e) => {
            e.preventDefault();
            const action = e.currentTarget.dataset.action;
            const row = e.currentTarget.closest('tr');
            if (!row) return;
            const appointmentId = row.dataset.id;
            const appointment = allAppointmentsForDay.find(a => a.id === parseInt(appointmentId));
            if (!appointment) return;

            switch (action) {
                case 'start':
                    const success = await updateAppointmentStatus(appointmentId, '看診中');
                    if (success) {
                        createModal(`/emr.html?appointmentId=${appointment.id}&editable=true`);
                    }
                    break;
                case 'finish':
                    updateAppointmentStatus(appointmentId, '看診完');
                    break;
                case 'view-emr':
                    const isEditable = toLocalDateString(new Date(appointment.date)) === toLocalDateString(new Date());
                    createModal(`/emr.html?appointmentId=${appointment.id}&editable=${isEditable}`);
                    break;
            }
        });
    });
}

function updateWaitBars() {
    const rows = dom.doctorPatientListBody.querySelectorAll('tr[data-id]');
    rows.forEach(row => {
        const apptId = parseInt(row.dataset.id);
        const appt = allAppointmentsForDay.find(a => a.id === apptId);
        if (!appt) return;
        const barInner = row.querySelector('.wait-bar-inner');
        const barText = row.querySelector('.wait-bar-text');
        if (!barInner || !barText) return;
        if (appt.status === '看診完') { barText.textContent = '已結束'; barInner.style.width = '100%'; barInner.className = 'wait-bar-inner bar-green'; } 
        else if (appt.status === '看診中') { barText.textContent = '看診中...'; barInner.style.width = '100%'; barInner.className = 'wait-bar-inner bar-blue'; } 
        else if (appt.status === '已報到' && appt.checkInTime) {
            const waitMinutes = (Date.now() - new Date(appt.checkInTime).getTime()) / (1000 * 60);
            barText.textContent = `約 ${Math.floor(waitMinutes)} 分鐘`;
            const maxWaitTime = 30; const percentage = Math.min((waitMinutes / maxWaitTime) * 100, 100);
            barInner.className = 'wait-bar-inner';
            if (waitMinutes <= 10) barInner.classList.add('bar-blue');
            else if (waitMinutes <= 20) barInner.classList.add('bar-orange');
            else barInner.classList.add('bar-red');
            barInner.style.width = `${percentage}%`;
        }
    });
}

function createDoctorFilters() {
    const doctors = ['All', ...new Set(allAppointmentsForDay.map(appt => appt.doctor).filter(Boolean))];
    dom.doctorFilterDiv.innerHTML = '';
    doctors.forEach(doctor => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn';
        if (doctor === currentDoctorFilter) btn.classList.add('selected');
        btn.textContent = doctor === 'All' ? '全部醫師' : doctor;
        btn.dataset.doctor = doctor;
        dom.doctorFilterDiv.appendChild(btn);
    });
}

function createModal(url) {
    const topDoc = window.top.document;
    const existingOverlay = topDoc.querySelector('.modal-overlay');
    if (existingOverlay) topDoc.body.removeChild(existingOverlay);
    const overlay = topDoc.createElement('div');
    overlay.className = 'modal-overlay';
    const modalContent = topDoc.createElement('div');
    modalContent.className = 'modal-content';
    modalContent.innerHTML = `<button type="button" class="modal-close-btn">&times;</button><iframe src="${url}" frameborder="0"></iframe>`;
    overlay.appendChild(modalContent);
    topDoc.body.appendChild(overlay);
    const closeModal = () => {
        if (topDoc.body.contains(overlay)) {
            topDoc.body.removeChild(overlay);
        }
        fetchAndRenderDoctorList();
    };
    modalContent.querySelector('.modal-close-btn').addEventListener('click', closeModal);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
    window.top.closeCurrentModal = closeModal;
}

window.top.openPatientDetailFromEmr = function(patientIdNumber) {
    const topDoc = window.top.document;
    const existingOverlay = topDoc.querySelector('.modal-overlay');
    if (existingOverlay) topDoc.body.removeChild(existingOverlay);
    createModal(`/patient-detail.html?id=${patientIdNumber}`);
};

function navigateDate(unit, amount) {
    if (!dom.viewDateInput.value) return;
    const parts = dom.viewDateInput.value.split('-').map(p => parseInt(p, 10));
    const currentDate = new Date(parts[0], parts[1] - 1, parts[2]);
    if (unit === 'day') currentDate.setDate(currentDate.getDate() + amount);
    else if (unit === 'month') currentDate.setMonth(currentDate.getMonth() + amount);
    dom.viewDateInput.value = toLocalDateString(currentDate);
    fetchAndRenderDoctorList();
}

function init() {
    dom.doctorFilterDiv.addEventListener('click', function(e) {
        if (e.target.tagName === 'BUTTON') {
            currentDoctorFilter = e.target.dataset.doctor;
            dom.doctorFilterDiv.querySelectorAll('button').forEach(btn => btn.classList.remove('selected'));
            e.target.classList.add('selected');
            renderDoctorList();
        }
    });

    if (!dom.viewDateInput) { console.error("錯誤：找不到日期選擇器 'viewDate'。"); return; }
    dom.viewDateInput.value = toLocalDateString(new Date());
    fetchAndRenderDoctorList();
    if (updateIntervalId) clearInterval(updateIntervalId);
    updateIntervalId = setInterval(updateWaitBars, 5000);
    dom.viewDateInput.addEventListener('change', fetchAndRenderDoctorList);
    dom.btnPrevDay.addEventListener('click', () => navigateDate('day', -1));
    dom.btnNextDay.addEventListener('click', () => navigateDate('day', 1));
    dom.btnPrevMonth.addEventListener('click', () => navigateDate('month', -1));
    dom.btnNextMonth.addEventListener('click', () => navigateDate('month', 1));
    // *** 核心修改 v67.4: 移除有問題的 focus 事件監聽 ***
    // window.addEventListener('focus', fetchAndRenderDoctorList);
}

init();