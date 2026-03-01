import { toLocalDateString } from './main_script.js';

const dom = {
    viewDateInput: document.getElementById('viewDate'),
    appointmentListContainer: document.getElementById('appointmentListContainer'),
    listTitle: document.getElementById('listTitle'),
    globalSearchInput: document.getElementById('globalSearchInput'),
    liveSearchResults: document.getElementById('liveSearchResults'),
    doctorFilter: document.getElementById('doctorFilter'),
    addPatientBtn: document.getElementById('addPatientBtn'),
    btnPrevMonth: document.getElementById('btnPrevMonth'),
    btnPrevDay: document.getElementById('btnPrevDay'),
    btnNextDay: document.getElementById('btnNextDay'),
    btnNextMonth: document.getElementById('btnNextMonth'),
};

let currentDoctorFilter = 'All';
let allAppointmentsForDay = [];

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

    const closeModalAndRefresh = (patientIdNumber = null) => {
        if (topDoc.body.contains(overlay)) {
            topDoc.body.removeChild(overlay);
        }
        fetchAppointments(dom.viewDateInput.value).then(() => {
            if (patientIdNumber) {
                createModal(`/patient-detail.html?id=${patientIdNumber}`);
            }
        });
    };

    modalContent.querySelector('.modal-close-btn').addEventListener('click', () => closeModalAndRefresh());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModalAndRefresh(); });
    
    window.top.closeCurrentModalAndRefresh = closeModalAndRefresh;
}

async function fetchAppointments(filterDate) {
    dom.listTitle.textContent = `${filterDate} 掛號列表`;
    dom.appointmentListContainer.innerHTML = `<p class="placeholder-text">資料載入中...</p>`;
    try {
        const response = await fetch(`/api/appointments?date=${filterDate}`);
        if (!response.ok) throw new Error(`伺服器錯誤: ${response.statusText}`);
        allAppointmentsForDay = await response.json();
        createDoctorFilters();
        renderAppointments();
    } catch (error) {
        console.error('無法從後端獲取約診資料:', error);
        dom.appointmentListContainer.innerHTML = `<p class="placeholder-text" style="color: red;">資料載入失敗</p>`;
    }
}

function createDoctorFilters() {
    const doctors = ['All', ...new Set(allAppointmentsForDay.map(appt => appt.doctor).filter(Boolean))];
    dom.doctorFilter.innerHTML = '';
    doctors.forEach(doctor => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn';
        if (doctor === currentDoctorFilter) btn.classList.add('selected');
        btn.textContent = doctor === 'All' ? '全部醫師' : doctor;
        btn.dataset.doctor = doctor;
        dom.doctorFilter.appendChild(btn);
    });
}

function renderAppointments() {
    const mainListContainer = dom.appointmentListContainer;
    mainListContainer.innerHTML = '';

    let appointmentsToDisplay = allAppointmentsForDay;
    if (currentDoctorFilter !== 'All') {
        appointmentsToDisplay = allAppointmentsForDay.filter(appt => appt.doctor === currentDoctorFilter);
    }
    
    const sessionOrder = { '上午': 1, '下午': 2, '晚上': 3 };
    appointmentsToDisplay.sort((a, b) => {
        const sessionA = sessionOrder[a.session] || 4;
        const sessionB = sessionOrder[b.session] || 4;
        if (sessionA < sessionB) return -1;
        if (sessionA > sessionB) return 1;
        if (a.doctor < b.doctor) return -1;
        if (a.doctor > b.doctor) return 1;
        return (a.queueNumber || 999) - (b.queueNumber || 999);
    });
    
    const groupedBySession = appointmentsToDisplay.reduce((acc, appt) => {
        const session = appt.session || '未指定時段';
        if (!acc[session]) acc[session] = [];
        acc[session].push(appt);
        return acc;
    }, {});

    if (Object.keys(groupedBySession).length === 0) {
        mainListContainer.innerHTML = `<p class="placeholder-text">該篩選條件無掛號資料</p>`;
        return;
    }

    for (const session of ['上午', '下午', '晚上']) {
        if (groupedBySession[session]) {
            const sessionAppointments = groupedBySession[session];
            const sessionCard = document.createElement('div');
            sessionCard.className = 'session-card';
            const sessionHeader = document.createElement('div');
            const sessionClassMap = { '上午': 'morning', '下午': 'afternoon', '晚上': 'evening' };
            sessionHeader.className = `session-card-header ${sessionClassMap[session] || ''}`;
            sessionHeader.textContent = session;
            sessionCard.appendChild(sessionHeader);
            
            const tableWrapper = document.createElement('div');
            tableWrapper.className = 'table-wrapper';
            const table = document.createElement('table');
            const tbody = document.createElement('tbody');

            const groupedByDoctor = sessionAppointments.reduce((acc, appt) => {
                const doctor = appt.doctor || '未指定醫師';
                if(!acc[doctor]) acc[doctor] = [];
                acc[doctor].push(appt);
                return acc;
            }, {});

            for (const doctor in groupedByDoctor) {
                const doctorHeaderRow = document.createElement('tr');
                doctorHeaderRow.className = 'doctor-group-header-v59';
                doctorHeaderRow.innerHTML = `<td colspan="5">${doctor}</td>`;
                tbody.appendChild(doctorHeaderRow);
                groupedByDoctor[doctor].forEach(appt => {
                    tbody.appendChild(createAppointmentRow(appt));
                });
            }
            
            table.innerHTML = `<thead><tr><th>序號</th><th>姓名</th><th>預約醫師</th><th>來源</th><th>狀態 / 操作</th></tr></thead>`;
            table.appendChild(tbody);
            tableWrapper.appendChild(table);
            sessionCard.appendChild(tableWrapper);
            mainListContainer.appendChild(sessionCard);
        }
    }
    setupActionListeners(); // *** 核心修改 v67.3 ***
}

function createAppointmentRow(appt) {
    const row = document.createElement('tr');
    row.dataset.id = appt.id;
    const statusHtml = getStatusHtml(appt);
    const originMap = { online: '線上', counter: '現場', phone: '電話' };
    const originText = originMap[appt.origin] || '未知';
    const patientName = appt.patient ? appt.patient.name : '未知病患';
    const patientIdNumber = appt.patient ? appt.patient.idNumber : '';
    const patientNameHtml = `<a href="#" class="patient-link" data-id="${patientIdNumber}">${patientName}</a>`;
    row.innerHTML = `
        <td style="width: 60px;">${appt.queueNumber || '--'}</td>
        <td>${patientNameHtml}</td>
        <td style="width: 100px;">${appt.doctor || '--'}</td>
        <td style="width: 80px;">${originText}</td>
        <td class="status-cell" style="width: 180px;">${statusHtml}</td>
    `;
    return row;
}

function getStatusHtml(appt) {
    const todayStr = toLocalDateString(new Date());
    if (toLocalDateString(new Date(appt.date)) !== todayStr) {
        return `<span class="text-static">${appt.status}</span>`;
    }
    switch(appt.status) {
        case '待審核': return `<div class="actions"><button type="button" class="btn btn-sm btn-success" data-action="confirm">接受</button><button type="button" class="btn btn-sm btn-danger" data-action="reject">拒絕</button></div>`;
        case '已掛號, 未報到': return `<button type="button" class="btn btn-sm btn-status btn-un-checked-in" data-action="toggle-check-in">未報到</button>`;
        case '已報到': return `<button type="button" class="btn btn-sm btn-status btn-checked-in" data-action="toggle-check-in">已報到</button>`;
        default: return `<span class="text-static">${appt.status}</span>`;
    }
}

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
            allAppointmentsForDay[index] = updatedAppointment;
        }
        renderAppointments();
    } catch (error) {
        console.error(`更新狀態失敗 (ID: ${id}):`, error);
        alert(`操作失敗: ${error.message}`);
    }
}

function setupActionListeners() {
    dom.appointmentListContainer.querySelectorAll('a.patient-link').forEach(link => {
        link.addEventListener('click', e => {
            e.preventDefault();
            createModal(`/patient-detail.html?id=${e.currentTarget.dataset.id}`);
        });
    });

    dom.appointmentListContainer.querySelectorAll('button[data-action]').forEach(button => {
        button.addEventListener('click', e => {
            e.preventDefault();
            const action = e.currentTarget.dataset.action;
            const row = e.currentTarget.closest('tr');
            const appointmentId = row.dataset.id;
            if (!appointmentId) return;
            switch (action) {
                case 'confirm': updateAppointmentStatus(appointmentId, '已掛號, 未報到'); break;
                case 'reject': updateAppointmentStatus(appointmentId, '預約已婉拒'); break;
                case 'toggle-check-in': 
                    const currentStatus = e.currentTarget.textContent; 
                    const nextStatus = (currentStatus === '已報到') ? '已掛號, 未報到' : '已報到'; 
                    updateAppointmentStatus(appointmentId, nextStatus); 
                    break;
            }
        });
    });
}

function debounce(func, delay) {
    let timeout;
    return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), delay);
    };
}

const handleSearch = async (event) => {
    const searchTerm = event.target.value.trim();
    if (searchTerm.length < 1) { dom.liveSearchResults.style.display = 'none'; return; }
    try {
        const response = await fetch(`/api/search/patients?q=${encodeURIComponent(searchTerm)}`);
        if (!response.ok) throw new Error('Search failed');
        const patients = await response.json();
        dom.liveSearchResults.innerHTML = '';
        if (patients.length === 0) {
            dom.liveSearchResults.innerHTML = '<div class="live-search-item">找不到病患</div>';
        } else {
            patients.forEach(patient => {
                const item = document.createElement('a');
                item.href = '#';
                item.className = 'live-search-item';
                item.textContent = `${patient.name} - ${patient.phone} - ${patient.idNumber}`;
                item.addEventListener('click', (e) => {
                    e.preventDefault();
                    createModal(`/patient-detail.html?id=${patient.idNumber}`);
                    dom.liveSearchResults.style.display = 'none';
                    dom.globalSearchInput.value = '';
                });
                dom.liveSearchResults.appendChild(item);
            });
        }
        dom.liveSearchResults.style.display = 'block';
    } catch (error) {
        console.error('Search error:', error);
        dom.liveSearchResults.innerHTML = '<div class="live-search-item">搜尋時發生錯誤</div>';
        dom.liveSearchResults.style.display = 'block';
    }
};

function navigateDate(unit, amount) {
    const parts = dom.viewDateInput.value.split('-').map(p => parseInt(p, 10));
    const currentDate = new Date(parts[0], parts[1] - 1, parts[2]);
    if (unit === 'day') { currentDate.setDate(currentDate.getDate() + amount); } else if (unit === 'month') { currentDate.setMonth(currentDate.getMonth() + amount); }
    dom.viewDateInput.value = toLocalDateString(currentDate);
    fetchAppointments(dom.viewDateInput.value);
}

function init() {
    dom.globalSearchInput.addEventListener('keyup', debounce(handleSearch, 300));
    dom.addPatientBtn.addEventListener('click', () => {
        createModal('/patient-detail.html');
    });
    document.addEventListener('click', (e) => { 
        if (!e.target.closest('.search-box')) {
            dom.liveSearchResults.style.display = 'none';
        }
    });
    dom.doctorFilter.addEventListener('click', function(e) {
        if (e.target.tagName === 'BUTTON') {
            currentDoctorFilter = e.target.dataset.doctor;
            dom.doctorFilter.querySelectorAll('button').forEach(btn => btn.classList.remove('selected'));
            e.target.classList.add('selected');
            renderAppointments();
        }
    });
    dom.btnPrevDay.addEventListener('click', () => navigateDate('day', -1));
    dom.btnNextDay.addEventListener('click', () => navigateDate('day', 1));
    dom.btnPrevMonth.addEventListener('click', () => navigateDate('month', -1));
    dom.btnNextMonth.addEventListener('click', () => navigateDate('month', 1));
    dom.viewDateInput.value = toLocalDateString(new Date());
    fetchAppointments(dom.viewDateInput.value);
}

init();