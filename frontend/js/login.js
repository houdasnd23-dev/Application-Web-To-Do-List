const form = document.getElementById('loginForm');
const emailEl = document.getElementById('email');
const pwd = document.getElementById('password');
const rememberEl = document.getElementById('remember');
const eye = document.querySelector('#togglePwd i');

// Si déjà connecté, aller directement au tableau de bord
if (Auth.isAuthenticated() && !new URLSearchParams(location.search).get('expired')) {
  location.replace('dashboard.html');
}

// Afficher un message si la session a expiré
if (new URLSearchParams(location.search).get('expired') === '1') {
  showFormError(form, 'Votre session a expiré. Veuillez vous reconnecter.');
}

// Afficher / masquer le mot de passe
document.getElementById('togglePwd').addEventListener('click', () => {
  const show = pwd.type === 'password';
  pwd.type = show ? 'text' : 'password';
  eye.className = 'bi ' + (show ? 'bi-eye-slash' : 'bi-eye');
});

// Connexion via l'API Laravel (/api/login)
form.addEventListener('submit', async e => {
  e.preventDefault();
  clearFormError(form);
  form.classList.add('was-validated');
  if (!form.checkValidity()) return;

  const btn = form.querySelector('button[type="submit"]');
  const prevHtml = btn.innerHTML;
  btn.disabled = true;
  btn.textContent = 'Connexion en cours…';

  try {
    const res = await apiFetch('/login', {
      method: 'POST',
      skipAuthRedirect: true,
      body: {
        email: emailEl.value.trim(),
        password: pwd.value
      }
    });

    Auth.setSession(res.token, res.user, rememberEl.checked);
    location.href = 'dashboard.html';
  } catch (err) {
    showFormError(form, err.message || 'Identifiants invalides.');
  } finally {
    btn.disabled = false;
    btn.innerHTML = prevHtml;
  }
});
