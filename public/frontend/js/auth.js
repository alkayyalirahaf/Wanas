
import { api } from './api.js';

function showMessage(element, message, isSuccess = false) {
  element.textContent = message;
  element.classList.toggle('form-message--ok', isSuccess);
}

function redirectFor(user) {
  if (user.role === 'specialist') return 'complete-profile.html';

  return '../index.html';
}

// Register
const registerForm = document.querySelector('#register-form');

if (registerForm) {
  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const message = document.querySelector('#register-message');

    if (!registerForm.reportValidity()) return;

    const formData = new FormData(registerForm);

    const data = {
      name: String(formData.get('name')).trim(),
      email: String(formData.get('email')).trim().toLowerCase(),
      password: String(formData.get('password')),
      password_confirmation: String(formData.get('password_confirmation')),
      role: String(formData.get('role')),
    };

    try {
      const response = await api.post('/register', data);
      const { token, user } = response.data;

      sessionStorage.setItem('userToken', token);
      sessionStorage.setItem('currentUser', JSON.stringify(user));

      showMessage(message, 'تم إنشاء الحساب بنجاح.', true);

      window.location.assign(redirectFor(user));
    } catch (error) {
      const errors = error.response?.data?.errors;
      const firstError = errors ? Object.values(errors)[0]?.[0] : null;

      showMessage(
        message,
        firstError || error.response?.data?.message ||
        'حدث خطأ أثناء إنشاء الحساب.'
      );
    }
  });
}

// Login
const loginForm = document.querySelector('#login-form');

if (loginForm) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const message = document.querySelector('#login-message');

    if (!loginForm.reportValidity()) return;

    const formData = new FormData(loginForm);

    const data = {
      email: String(formData.get('email')).trim().toLowerCase(),
      password: String(formData.get('password')),
    };

    try {
      const response = await api.post('/login', data);
      const { token, user } = response.data;

      sessionStorage.setItem('userToken', token);
      sessionStorage.setItem('currentUser', JSON.stringify(user));

      showMessage(message, 'تم تسجيل الدخول بنجاح.', true);

      window.location.assign(redirectFor(user));
    } catch (error) {
      showMessage(
        message,
        error.response?.data?.message || 'تعذّر تسجيل الدخول.'
      );
    }
  });
}

// Logout
const logoutButton = document.querySelector('#header-logout');

if (logoutButton) {
  logoutButton.addEventListener('click', async () => {
    try {
      await api.post('/logout');
    } catch (error) {
      console.error('Logout request failed:', error);
    } finally {
      sessionStorage.removeItem('userToken');
      sessionStorage.removeItem('currentUser');

     window.location.assign('/frontend/html/login.html');
    }
  });
}

// Specialist role hint
const roleSelect = document.querySelector('#role');
const roleHint = document.querySelector('#role-hint');

if (roleSelect && roleHint) {
  roleSelect.addEventListener('change', () => {
    roleHint.style.display =
      roleSelect.value === 'specialist' ? 'block' : 'none';
  });
}
