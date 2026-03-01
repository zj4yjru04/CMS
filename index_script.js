const loginForm = document.getElementById('loginForm');
const errorMessageP = document.getElementById('errorMessage');

if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        errorMessageP.style.display = 'none';

        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;

        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || '登入失敗');
            }

            localStorage.setItem('authToken', data.token);
            localStorage.setItem('currentUser', JSON.stringify(data.user));

            // *** 核心修改 v65: 登入成功後，一律跳轉到 portal.html ***
            window.location.href = '/portal.html';

        } catch (error) {
            errorMessageP.textContent = error.message;
            errorMessageP.style.display = 'block';
        }
    });
}