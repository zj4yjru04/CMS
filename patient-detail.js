import { toLocalDateString, calculateAge } from './main_script.js';

// --- 1. 初始設定 ---
const params = new URLSearchParams(window.location.search);
const patientIdNumber = params.get('id');
const isNewPatientMode = !patientIdNumber;
let currentPatientData = null;

// --- 2. DOM 元素選擇 ---
const dom = {
    nameHeader: document.getElementById('patientNameHeader'),
    mainContent: document.querySelector('main'),
    tabNav: document.querySelector('.tab-nav'),
    tabContents: document.querySelectorAll('.tab-content'),
    saveBtn: document.getElementById('saveBtn'),
    idNumberInput: document.getElementById('idNumberInput'),
    patientBirthdayInput: document.getElementById('patientBirthday'),
    patientAgeSpan: document.getElementById('patientAge'),
    appointmentHistoryBody: document.getElementById('appointmentHistory'),
    emrHistoryBody: document.getElementById('emrHistory'),
    billingSelector: document.getElementById('appointmentForBilling'),
    billingForm: document.getElementById('billingForm'),
    noBillableAppointments: document.getElementById('noBillableAppointments'),
    billingAppointmentId: document.getElementById('billingAppointmentId'),
    billingStatus: document.getElementById('billingStatus'),
    billingAmount: document.getElementById('billingAmount'),
    paymentMethodGroup: document.getElementById('paymentMethodGroup'),
    paymentMethodHidden: document.getElementById('paymentMethodHidden'),
    billingNotes: document.getElementById('billingNotes'),
    saveBillingBtn: document.getElementById('saveBillingBtn'),
    markAsPaidBtn: document.getElementById('markAsPaidBtn'),
    printReceiptBtn: document.getElementById('printReceiptBtn'),
    inPlaceBookingForm: document.getElementById('inPlaceBookingForm'),
    bookingDateInput: document.getElementById('bookingDate'),
    bookingDepartmentGroup: document.getElementById('bookingDepartmentGroup'),
    bookingDoctorGroup: document.getElementById('bookingDoctorGroup'),
    bookingSessionGroup: document.getElementById('bookingSessionGroup'),
    submitInPlaceBookingCounterBtn: document.getElementById('submitInPlaceBookingCounter'),
    submitInPlaceBookingPhoneBtn: document.getElementById('submitInPlaceBookingPhone'),
    bookingBtnPrevMonth: document.getElementById('bookingBtnPrevMonth'),
    bookingBtnPrevDay: document.getElementById('bookingBtnPrevDay'),
    bookingBtnNextDay: document.getElementById('bookingBtnNextDay'),
    bookingBtnNextMonth: document.getElementById('bookingBtnNextMonth'),
};

// --- 3. 所有函式預先定義 ---

async function loadData() {
    if (isNewPatientMode) return null;
    try {
        const response = await fetch(`/api/patients/${patientIdNumber}`);
        if (!response.ok) throw new Error((await response.json()).error || '找不到病患資料');
        return await response.json();
    } catch (error) {
        console.error('載入病患資料失敗:', error);
        if (dom.mainContent) dom.mainContent.innerHTML = `<p style="color: red;">無法載入病患資料：${error.message}</p>`;
        throw error;
    }
}

function populateBasicInfo(patient) {
    document.querySelectorAll('#basicInfo [data-field]').forEach(inputElement => {
        const field = inputElement.dataset.field;
        if (field === 'birthday' && patient[field]) {
            inputElement.value = toLocalDateString(new Date(patient[field]));
        } else {
            inputElement.value = patient[field] || '';
        }
    });
    if (dom.patientAgeSpan) dom.patientAgeSpan.textContent = calculateAge(patient.birthday);
}

function renderAppointmentHistory(appointments) {
    if (!dom.appointmentHistoryBody) return;
    dom.appointmentHistoryBody.innerHTML = '';
    if (!appointments || appointments.length === 0) {
        dom.appointmentHistoryBody.innerHTML = '<tr><td colspan="3" style="text-align:center;">無任何約診紀錄</td></tr>';
        return;
    }
    const todayStr = toLocalDateString(new Date());
    appointments.forEach(appt => {
        const row = document.createElement('tr'); row.dataset.id = appt.id;
        let actionsHtml = '';
        const appointmentDateStr = toLocalDateString(new Date(appt.date));
        if (appointmentDateStr >= todayStr) {
            switch (appt.status) {
                case '已掛號, 未報到': actionsHtml = `<button class="btn btn-sm" data-action="check-in">未報到</button> <button class="btn btn-sm btn-danger" data-action="cancel">取消</button>`; break;
                case '待審核': actionsHtml = `<span class="text-static">${appt.status}</span> <button class="btn btn-sm btn-danger" data-action="cancel">取消</button>`; break;
                case '已報到': actionsHtml = `<button class="btn btn-sm" data-action="un-check-in">已報到</button>`; break;
                default: actionsHtml = `<span class="text-static">${appt.status}</span>`;
            }
        } else {
            actionsHtml = `<span class="text-static">${appt.status}</span>`;
        }
        row.innerHTML = `<td>${appointmentDateStr}</td><td>${appt.department} - ${appt.doctor}</td><td class="status-cell">${actionsHtml}</td>`;
        dom.appointmentHistoryBody.appendChild(row);
    });
}

function renderEmrHistory(appointments) {
    if (!dom.emrHistoryBody) return;
    dom.emrHistoryBody.innerHTML = '';
    const emrRecords = appointments.filter(a => a.emr).sort((a, b) => new Date(b.date) - new Date(a.date));
    if (emrRecords.length === 0) {
        dom.emrHistoryBody.innerHTML = '<tr><td colspan="4" style="text-align:center;">尚無病歷紀錄</td></tr>';
        return;
    }
    emrRecords.forEach(appt => {
        const row = document.createElement('tr');
        const isEditable = toLocalDateString(new Date(appt.date)) === toLocalDateString(new Date());
        row.innerHTML = `<td>${toLocalDateString(new Date(appt.date))}</td><td>${appt.department} - ${appt.doctor}</td><td>${appt.emr.chiefComplaint || 'N/A'}</td><td class="actions"><a href="/emr.html?appointmentId=${appt.id}&editable=${isEditable}" class="btn btn-sm btn-secondary">查看</a></td>`;
        dom.emrHistoryBody.appendChild(row);
    });
}

function renderBillingForm(appointment) {
    if (!dom.billingForm) return;
    if (!appointment) { dom.billingForm.style.display = 'none'; return; }
    dom.billingForm.style.display = 'grid';
    dom.billingAppointmentId.value = appointment.id;
    const billing = appointment.billing;
    dom.billingAmount.readOnly = false; dom.saveBillingBtn.disabled = false; dom.markAsPaidBtn.disabled = false;
    if (billing) {
        dom.billingAmount.value = billing.amount || '';
        dom.billingNotes.value = billing.notes || '';
        dom.billingStatus.textContent = billing.status === 'Paid' ? '已付款' : '未付款';
        dom.billingStatus.className = `status-badge ${billing.status === 'Paid' ? 'status-paid' : 'status-unpaid'}`;
        dom.printReceiptBtn.disabled = billing.status !== 'Paid';
        const paymentButtons = dom.paymentMethodGroup.querySelectorAll('button');
        paymentButtons.forEach(btn => btn.classList.remove('selected'));
        const selectedBtn = dom.paymentMethodGroup.querySelector(`button[data-value="${billing.paymentMethod}"]`);
        if (selectedBtn) selectedBtn.classList.add('selected'); else paymentButtons[0].classList.add('selected');
        dom.paymentMethodHidden.value = billing.paymentMethod || '現金';
        if(billing.status === 'Paid'){ dom.billingAmount.readOnly = true; dom.saveBillingBtn.disabled = true; dom.markAsPaidBtn.disabled = true; }
    } else {
        dom.billingAmount.value = '';
        dom.billingNotes.value = '';
        dom.billingStatus.textContent = '未入帳';
        dom.billingStatus.className = 'status-badge status-none';
        dom.printReceiptBtn.disabled = true;
        const paymentButtons = dom.paymentMethodGroup.querySelectorAll('button');
        paymentButtons.forEach(btn => btn.classList.remove('selected'));
        paymentButtons[0].classList.add('selected');
        dom.paymentMethodHidden.value = '現金';
    }
}

function populateBillingSelector(appointments) {
    if (!dom.billingSelector || !dom.noBillableAppointments) return;
    dom.billingSelector.innerHTML = '';
    dom.noBillableAppointments.style.display = 'none';
    const billableAppointments = appointments.filter(a => a.status === '看診完');
    if (billableAppointments.length === 0) {
        dom.billingSelector.style.display = 'none';
        dom.noBillableAppointments.style.display = 'block';
        renderBillingForm(null); return;
    }
    dom.billingSelector.style.display = 'block';
    dom.billingSelector.innerHTML = '<option value="">-- 手動選擇過去紀錄 --</option>';
    billableAppointments.forEach(appt => {
        const option = document.createElement('option'); option.value = appt.id;
        option.textContent = `${toLocalDateString(new Date(appt.date))} - ${appt.doctor}醫師 - ${appt.billing ? `(${appt.billing.status === 'Paid' ? '已付' : '未付'})` : '(未入帳)'}`;
        dom.billingSelector.appendChild(option);
    });
    const todayStr = toLocalDateString(new Date());
    const todaysBillable = billableAppointments.find(a => toLocalDateString(new Date(a.date)) === todayStr);
    if (todaysBillable) {
        dom.billingSelector.value = todaysBillable.id;
        renderBillingForm(todaysBillable);
    } else if (billableAppointments.length === 1) {
        dom.billingSelector.value = billableAppointments[0].id;
        renderBillingForm(billableAppointments[0]);
    } else {
        renderBillingForm(null);
    }
}

function renderSchedule(date) {
    if (!dom.bookingDateInput) return;
    const scheduleGrid = document.getElementById('scheduleGrid');
    if (!scheduleGrid) return;
    scheduleGrid.innerHTML = '';
    const MOCK_SCHEDULE = { '王醫師': { department: '中醫內科', sessions: ['上午', '下午'] }, '陳醫師': { department: '中醫內科', sessions: ['晚上'] }, '林醫師': { department: '傷科', sessions: ['上午', '晚上'] }, '李醫師': { department: '傷科', sessions: ['下午'] } };
    Object.keys(MOCK_SCHEDULE).forEach(doctor => {
        const card = document.createElement('div'); card.className = 'doctor-schedule-card'; const scheduleInfo = MOCK_SCHEDULE[doctor];
        let timeSlotsHtml = scheduleInfo.sessions.map(session => `<button class="btn time-slot" data-date="${date}" data-doctor="${doctor}" data-session="${session}" data-department="${scheduleInfo.department}">${session}</button>`).join('');
        card.innerHTML = `<h4>${doctor} <span class="details">${scheduleInfo.department}</span></h4><div class="time-slots">${timeSlotsHtml}</div>`;
        scheduleGrid.appendChild(card);
    });
}

function renderAll(patientData) {
    if (!patientData) return;
    populateBasicInfo(patientData);
    renderAppointmentHistory(patientData.appointments || []);
    renderEmrHistory(patientData.appointments || []);
    populateBillingSelector(patientData.appointments || []);
    if (dom.bookingDateInput) {
        dom.bookingDateInput.value = toLocalDateString(new Date());
        renderSchedule(dom.bookingDateInput.value);
    }
}

async function saveBilling(status) {
    const appointmentId = dom.billingAppointmentId.value;
    if (!appointmentId) return;
    const billingData = {
        amount: dom.billingAmount.value,
        paymentMethod: dom.paymentMethodHidden.value,
        notes: dom.billingNotes.value,
        status: status,
    };
    try {
        const response = await fetch(`/api/appointments/${appointmentId}/billing`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(billingData) });
        if (!response.ok) throw new Error((await response.json()).error || '儲存失敗');
        await initializePage();
        if (dom.billingSelector) {
            dom.billingSelector.value = appointmentId;
            dom.billingSelector.dispatchEvent(new Event('change'));
        }
    } catch (error) {
        alert(`操作失敗: ${error.message}`);
    }
}

function handleBookingBtnGroupClick(group, hiddenInputId) {
    if (!group) return;
    group.addEventListener('click', function (e) {
        if (e.target.tagName === 'BUTTON') {
            group.querySelectorAll('button').forEach(btn => btn.classList.remove('selected'));
            e.target.classList.add('selected');
            document.getElementById(hiddenInputId).value = e.target.dataset.value;
            if (group.id === 'bookingDepartmentGroup') {
                const doctors = { '中醫內科': ['王醫師', '陳醫師'], '傷科': ['林醫師', '李醫師'] };
                const department = e.target.dataset.value;
                if (!dom.bookingDoctorGroup) return;
                dom.bookingDoctorGroup.innerHTML = '';
                if (department && doctors[department]) {
                    doctors[department].forEach(docName => { const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn'; btn.dataset.value = docName; btn.textContent = docName; dom.bookingDoctorGroup.appendChild(btn); });
                } else {
                    dom.bookingDoctorGroup.innerHTML = '<p class="placeholder-text">請先選科別</p>';
                }
                document.getElementById('bookingDoctor').value = '';
            }
        }
    });
}

function navigateBookingDate(unit, amount) {
    if (!dom.bookingDateInput || !dom.bookingDateInput.value) return;
    const parts = dom.bookingDateInput.value.split('-').map(p => parseInt(p, 10));
    const currentDate = new Date(parts[0], parts[1] - 1, parts[2]);
    if (unit === 'day') currentDate.setDate(currentDate.getDate() + amount);
    else if (unit === 'month') currentDate.setMonth(currentDate.getMonth() + amount);
    dom.bookingDateInput.value = toLocalDateString(currentDate);
}

async function submitInPlaceBooking(origin) {
    const appointmentData = {
        name: currentPatientData.name,
        phone: currentPatientData.phone,
        idNumber: currentPatientData.idNumber,
        email: currentPatientData.email,
        date: dom.bookingDateInput.value,
        department: document.getElementById('bookingDepartment').value,
        doctor: document.getElementById('bookingDoctor').value,
        session: document.getElementById('bookingSession').value,
        status: '已掛號, 未報到',
        origin: origin
    };
    if (!appointmentData.department || !appointmentData.doctor || !appointmentData.session) {
        alert('請選擇科別、醫師與時段！');
        return;
    }
    try {
        const response = await fetch('/api/appointments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(appointmentData) });
        if (!response.ok) throw new Error((await response.json()).error || '預約失敗');
        await initializePage();
        if (dom.tabNav) dom.tabNav.querySelector('[data-tab="appointments"]').click();
    } catch (error) {
        alert(`操作失敗: ${error.message}`);
    }
}

function setupEvents() {
    if (dom.tabNav) {
        dom.tabNav.addEventListener('click', (e) => {
            const target = e.target.closest('.btn');
            if (target && target.parentElement === dom.tabNav) {
                const tabId = target.dataset.tab;
                dom.tabNav.querySelectorAll('.btn').forEach(btn => btn.classList.remove('selected'));
                target.classList.add('selected');
                dom.tabContents.forEach(content => {
                    content.classList.toggle('active', content.id === tabId);
                });
            }
        });
    }

    if (dom.saveBtn) {
        dom.saveBtn.addEventListener('click', async () => {
            const formData = {};
            document.querySelectorAll('#basicInfo [data-field]').forEach(input => {
                formData[input.dataset.field] = input.value.trim() || null;
            });
            
            const url = isNewPatientMode ? `/api/patients` : `/api/patients/${patientIdNumber}`;
            const method = isNewPatientMode ? 'POST' : 'PATCH';

            try {
                if (isNewPatientMode && (!formData.idNumber || !formData.name || !formData.phone)) {
                    alert('姓名、身分證號和手機為必填欄位！');
                    return;
                }
                if (formData.idNumber) {
                    formData.idNumber = formData.idNumber.toUpperCase();
                }

                const response = await fetch(url, {
                    method: method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(formData),
                });
                if (!response.ok) throw new Error((await response.json()).error || '操作失敗');
                
                const savedPatient = await response.json();
                alert(`病患「${savedPatient.name}」已成功${isNewPatientMode ? '建立' : '更新'}！`);
                
                if (window.parent && window.parent.closeCurrentModalAndRefresh) {
                    window.parent.closeCurrentModalAndRefresh(savedPatient.idNumber);
                } else if (isNewPatientMode) {
                    window.location.href = `/patient-detail.html?id=${savedPatient.idNumber}`;
                } else {
                    initializePage();
                }
            } catch (error) {
                alert(`操作失敗: ${error.message}`);
            }
        });
    }

    if (dom.patientBirthdayInput) {
        dom.patientBirthdayInput.addEventListener('change', (e) => {
            if (dom.patientAgeSpan) dom.patientAgeSpan.textContent = calculateAge(e.target.value);
        });
    }

    if (dom.appointmentHistoryBody) {
        dom.appointmentHistoryBody.addEventListener('click', async (e) => {
            const target = e.target;
            const action = target.dataset.action;
            if (target.tagName !== 'BUTTON' || !action) return;
            const row = target.closest('tr');
            if (!row) return;
            const appointmentId = row.dataset.id;
            if (action === 'cancel') {
                if (confirm('您確定要取消這筆預約嗎？此操作無法復原。')) {
                    try {
                        const response = await fetch(`/api/appointments/${appointmentId}`, { method: 'DELETE' });
                        if (!response.ok) throw new Error((await response.json()).error || '刪除失敗');
                        alert('預約已成功取消！');
                        initializePage();
                    } catch (error) {
                        alert(`操作失敗: ${error.message}`);
                    }
                }
            }
        });
    }
    
    if (dom.billingSelector) {
        dom.billingSelector.addEventListener('change', () => {
            const selectedId = parseInt(dom.billingSelector.value);
            if (!selectedId || !currentPatientData) { renderBillingForm(null); return; }
            const selectedAppointment = currentPatientData.appointments.find(a => a.id === selectedId);
            renderBillingForm(selectedAppointment);
        });
    }

    if (dom.paymentMethodGroup) {
        dom.paymentMethodGroup.addEventListener('click', (e) => {
            if (e.target.tagName === 'BUTTON') {
                dom.paymentMethodGroup.querySelectorAll('button').forEach(btn => btn.classList.remove('selected'));
                e.target.classList.add('selected');
                dom.paymentMethodHidden.value = e.target.dataset.value;
            }
        });
    }

    if (dom.saveBillingBtn) {
        dom.saveBillingBtn.addEventListener('click', () => saveBilling('Unpaid'));
    }

    if (dom.markAsPaidBtn) {
        dom.markAsPaidBtn.addEventListener('click', () => {
            if (!dom.billingAmount.value || parseFloat(dom.billingAmount.value) <= 0) {
                alert('請先輸入有效的應收金額！');
                return;
            }
            if (confirm("確認收款後將無法修改金額，確定嗎？")) {
                saveBilling('Paid');
            }
        });
    }

    if (dom.printReceiptBtn) {
        dom.printReceiptBtn.addEventListener('click', () => {
            const appointmentId = dom.billingAppointmentId.value;
            if (appointmentId) {
                window.open(`/receipt.html?appointmentId=${appointmentId}`, '_blank');
            }
        });
    }

    if (dom.inPlaceBookingForm) {
        handleBookingBtnGroupClick(dom.bookingDepartmentGroup, 'bookingDepartment');
        handleBookingBtnGroupClick(dom.bookingDoctorGroup, 'bookingDoctor');
        handleBookingBtnGroupClick(dom.bookingSessionGroup, 'bookingSession');
        dom.bookingBtnPrevDay.addEventListener('click', () => navigateBookingDate('day', -1));
        dom.bookingBtnNextDay.addEventListener('click', () => navigateBookingDate('day', 1));
        dom.bookingBtnPrevMonth.addEventListener('click', () => navigateBookingDate('month', -1));
        dom.bookingBtnNextMonth.addEventListener('click', () => navigateBookingDate('month', 1));
        dom.submitInPlaceBookingCounterBtn.addEventListener('click', (e) => {
            e.preventDefault();
            submitInPlaceBooking('counter');
        });
        dom.submitInPlaceBookingPhoneBtn.addEventListener('click', (e) => {
            e.preventDefault();
            submitInPlaceBooking('phone');
        });
    }
}

function renderPageForNewPatient() {
    dom.nameHeader.textContent = "建立新病患資料";
    dom.saveBtn.textContent = "建立病患";
    dom.idNumberInput.disabled = false;
    ['billing', 'booking', 'appointments', 'emr'].forEach(tabId => {
        const tabButton = dom.tabNav.querySelector(`[data-tab="${tabId}"]`);
        if(tabButton) tabButton.style.display = 'none';
    });
}

function renderPageForExistingPatient(patientData) {
    currentPatientData = patientData;
    dom.nameHeader.textContent = patientData.name || '無姓名';
    dom.saveBtn.textContent = "更新資料";
    dom.idNumberInput.disabled = true;
    renderAll(patientData);
}

async function initializePage() {
    try {
        setupEvents();
        const patientData = await loadData();
        if (isNewPatientMode) {
            renderPageForNewPatient();
        } else {
            renderPageForExistingPatient(patientData);
        }
    } catch (error) {
        console.error("頁面初始化失敗:", error);
    }
}

initializePage();