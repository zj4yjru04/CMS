import { toLocalDateString } from './main_script.js';

const bookingForm = document.getElementById('bookingForm');
if (bookingForm) {
    const successMessage = document.getElementById('successMessage');
    const bookingDateInput = document.getElementById('bookingDate');
    const departmentGroup = document.getElementById('departmentGroup');
    const doctorGroup = document.getElementById('doctorGroup');
    const sessionGroup = document.getElementById('sessionGroup');
    if (bookingDateInput) {
        bookingDateInput.value = toLocalDateString(new Date());
    }
    const doctors = { '中醫內科': ['王醫師', '陳醫師'], '傷科': ['林醫師', '李醫師'] };
    
    function updateDoctorButtons(department) {
        if (!doctorGroup) return;
        doctorGroup.innerHTML = '';
        if (department && doctors[department]) {
            doctors[department].forEach(docName => {
                const btn = document.createElement('button');
                btn.type = 'button'; btn.className = 'btn'; btn.dataset.value = docName; btn.textContent = docName;
                doctorGroup.appendChild(btn);
            });
        } else {
            doctorGroup.innerHTML = '<p class="placeholder-text">請先選擇科別</p>';
        }
        const doctorInput = document.getElementById('doctor');
        if (doctorInput) doctorInput.value = '';
    }

    function handleBtnGroupClick(group, hiddenInputId) {
        if (!group) return;
        group.addEventListener('click', function(e) {
            const target = e.target;
            if (target.tagName === 'BUTTON') {
                group.querySelectorAll('button').forEach(btn => btn.classList.remove('selected'));
                target.classList.add('selected');
                const hiddenInput = document.getElementById(hiddenInputId);
                if (hiddenInput) hiddenInput.value = target.dataset.value;
                if (group.id === 'departmentGroup') {
                    updateDoctorButtons(target.dataset.value);
                }
            }
        });
    }

    handleBtnGroupClick(departmentGroup, 'department');
    handleBtnGroupClick(doctorGroup, 'doctor');
    handleBtnGroupClick(sessionGroup, 'session');

    function validateInput(name, phone, idNumber, email) {
        if (!name.trim()) { alert('姓名不得為空。'); return false; }
        if (!/^09\d{8}$/.test(phone)) { alert('手機號碼格式不正確，應為09開頭的10位數字。'); return false; }
        if (!/^[A-Z]\d{9}$/i.test(idNumber)) { alert('身分證號碼格式不正確，應為1個英文字母加上9位數字。'); return false; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { alert('Email 格式不正確，請檢查您的輸入。'); return false; }
        return true;
    }
    
    async function saveAppointment() {
        const appointmentData = {
            date: document.getElementById('bookingDate').value,
            session: document.getElementById('session').value,
            department: document.getElementById('department').value,
            doctor: document.getElementById('doctor').value,
            name: document.getElementById('patientName').value.trim(),
            phone: document.getElementById('phone').value,
            idNumber: document.getElementById('idNumber').value.toUpperCase(),
            email: document.getElementById('email').value.trim(),
            origin: 'online', // 加上來源
        };
        try {
            const response = await fetch('/api/appointments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(appointmentData),
            });
            if (!response.ok) throw new Error((await response.json()).error || `伺服器回傳錯誤: ${response.status}`);
            return true;
        } catch (error) {
            console.error('預約失敗:', error);
            alert(`預約失敗：${error.message}`);
            return false;
        }
    }

    bookingForm.addEventListener('submit', async function(event) {
        event.preventDefault();
        const name = document.getElementById('patientName').value;
        const phone = document.getElementById('phone').value;
        const idNumber = document.getElementById('idNumber').value;
        const email = document.getElementById('email').value;
        const requiredHiddens = bookingForm.querySelectorAll('input[type="hidden"][required]');
        let allOptionsSelected = true;
        requiredHiddens.forEach(input => { if (!input.value) allOptionsSelected = false; });
        if (!allOptionsSelected) { alert('請選擇科別、醫師與時段！'); return; }
        
        if (validateInput(name, phone, idNumber, email)) {
            const success = await saveAppointment(); 
            if (success && bookingForm && successMessage) {
                bookingForm.style.display = 'none';
                successMessage.style.display = 'block';
            }
        }
    });
}