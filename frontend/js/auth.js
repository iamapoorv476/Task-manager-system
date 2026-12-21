/* ============================================================
   Login / signup page behaviour
   ============================================================ */

const tabLogin = document.getElementById('tab-login');
const tabSignup = document.getElementById('tab-signup');
const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');
const alertBox = document.getElementById('auth-alert');

// Already signed in? Skip straight to the dashboard.
if (Auth.isLoggedIn()) window.location.replace('dashboard.html');

// Arrived here because a token expired mid-session.
if (new URLSearchParams(window.location.search).get('expired')) {
  showAlert('Your session expired. Please log in again.');
}

function showAlert(message, ok = false) {
  alertBox.textContent = message;
  alertBox.classList.toggle('is-ok', ok);
  alertBox.hidden = false;
}

function hideAlert() {
  alertBox.hidden = true;
}

function setTab(which) {
  const isLogin = which === 'login';
  tabLogin.classList.toggle('is-active', isLogin);
  tabSignup.classList.toggle('is-active', !isLogin);
  tabLogin.setAttribute('aria-selected', String(isLogin));
  tabSignup.setAttribute('aria-selected', String(!isLogin));
  loginForm.hidden = !isLogin;
  signupForm.hidden = isLogin;
  hideAlert();
}

tabLogin.addEventListener('click', () => setTab('login'));
tabSignup.addEventListener('click', () => setTab('signup'));

/** Shared submit handling for both forms. */
function wireForm(form, call, submitLabel) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideAlert();

    const button = form.querySelector('button[type="submit"]');
    const payload = Object.fromEntries(new FormData(form).entries());

    // Cheap client-side guard; the server validates properly as well.
    if (!payload.email || !payload.password) {
      return showAlert('Please fill in every field.');
    }
    if (form === signupForm && payload.password.length < 6) {
      return showAlert('Password must be at least 6 characters.');
    }

    button.disabled = true;
    button.textContent = 'Please wait…';

    try {
      const data = await call(payload);
      Auth.save(data.token, data.user);
      window.location.replace('dashboard.html');
    } catch (err) {
      showAlert(err.message);
      button.disabled = false;
      button.textContent = submitLabel;
    }
  });
}

wireForm(loginForm, (p) => API.login(p), 'Log in');
wireForm(signupForm, (p) => API.signup(p), 'Create account');
