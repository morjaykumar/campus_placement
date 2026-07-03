const roleButtons = document.querySelectorAll('.role-btn');
const roleInput = document.getElementById('role');
const enrollmentField = document.getElementById('enrollment-field');
const enrollmentInput = document.getElementById('enrollment');
const nameField = document.getElementById('name-field');
const nameInput = document.getElementById('name');
const authForm = document.getElementById('login-form');
const authMessage = document.getElementById('login-message');
const authModeToggle = document.getElementById('auth-mode-toggle');
const authSubmitBtn = document.getElementById('auth-submit');
const authModeLabel = document.getElementById('auth-mode-label');
const authTitle = document.getElementById('auth-title');
const authSubtitle = document.getElementById('auth-subtitle');

let authMode = 'login';

const setAuthMode = (mode) => {
  authMode = mode;
  authSubmitBtn.textContent = mode === 'login' ? 'Sign In' : 'Sign Up';
  authModeLabel.textContent = mode === 'login'
    ? 'Not registered yet?'
    : 'Already registered?';
  authModeToggle.textContent = mode === 'login' ? 'Create an account' : 'Sign in';
  nameField.style.display = mode === 'signup' ? 'grid' : 'none';
  if (authTitle) {
    authTitle.textContent = mode === 'login' ? 'Sign in to continue' : 'Create your account';
  }
  if (authSubtitle) {
    authSubtitle.textContent = mode === 'login'
      ? 'Choose your role and enter your credentials to access the placement dashboard.'
      : 'Register as a student, admin, or company to start using the portal.';
  }
  authModeToggle.dataset.mode = mode;
};

const updateRoleFields = (selectedRole) => {
  const isStudent = selectedRole === 'student';
  enrollmentField.style.display = isStudent ? 'grid' : 'none';
  enrollmentInput.required = isStudent;
  enrollmentInput.disabled = !isStudent;
  if (authMode === 'signup') {
    nameField.style.display = 'grid';
    nameInput.required = true;
  }
};

roleButtons.forEach((button) => {
  button.addEventListener('click', () => {
    roleButtons.forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    roleInput.value = button.dataset.role;
    updateRoleFields(button.dataset.role);
  });
});

authModeToggle.addEventListener('click', () => {
  setAuthMode(authMode === 'login' ? 'signup' : 'login');
  updateRoleFields(roleInput.value);
  authMessage.textContent = '';
});

authForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const formData = new FormData(authForm);
  const payload = Object.fromEntries(formData.entries());
  const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';

  authMessage.textContent = authMode === 'login' ? 'Signing in...' : 'Registering...';

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      authMessage.textContent = data.message || 'Authentication failed.';
      return;
    }

    if (authMode === 'login') {
      localStorage.setItem('portalUserToken', data.token || '');
      localStorage.setItem('portalUserName', data.name || 'User');
      localStorage.setItem('portalUserRole', data.role || 'guest');
      localStorage.setItem('portalUserEmail', payload.email || '');

      if (data.profile) {
        localStorage.setItem('portalUserEnrollment', data.profile.enrollment || '');
        localStorage.setItem('portalUserBranch', data.profile.branch || 'Computer Engineering');
        localStorage.setItem('portalUserPlacement', data.profile.placementStatus || 'Not placed yet');
        localStorage.setItem('portalUserPackage', data.profile.package || 'Not available');
      }

      if (data.role === 'admin') {
        window.location.href = 'admin.html';
      } else if (data.role === 'company') {
        window.location.href = 'company.html';
      } else {
        window.location.href = 'home.html';
      }
      return;
    }

    authMessage.textContent = data.message;
  } catch (error) {
    authMessage.textContent = 'Unable to reach the authentication service right now.';
    console.error(error);
  }
});

setAuthMode('login');
updateRoleFields(roleInput.value);
