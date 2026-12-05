const form = document.getElementById('loginForm');
const pwd = document.getElementById('password');
const eye = document.querySelector('#togglePwd i');

// Afficher / masquer le mot de passe
document.getElementById('togglePwd').addEventListener('click', () => {
  const show = pwd.type === 'password';
  pwd.type = show ? 'text' : 'password';
  eye.className = 'bi ' + (show ? 'bi-eye-slash' : 'bi-eye');
});

// Validation Bootstrap puis redirection (à remplacer par l’appel au backend)
form.addEventListener('submit', e => {
  e.preventDefault();
  form.classList.add('was-validated');
  if (!form.checkValidity()) return;
  // TODO backend : fetch('/api/login', { method:'POST', body: JSON.stringify({ email, password }) })
  location.href = 'dashboard.html';
});
