/* =====================================================================
   register.js — Page 06 : Inscription (register.html)
   ---------------------------------------------------------------------
   Rôle : valider le formulaire, appeler POST /api/register, enregistrer
          le téléphone optionnel via PUT /api/profile puis connecter.
   ===================================================================== */

const form = document.getElementById('registerForm');
const nameEl = document.getElementById('rName');
const mailEl = document.getElementById('rMail');
const telEl  = document.getElementById('rTel');
const pwd    = document.getElementById('rPwd');
const pwd2   = document.getElementById('rPwd2');

if (Auth.isAuthenticated()) {
  location.replace('dashboard.html');
}

/* ---------- Afficher / masquer le mot de passe (icône œil) ---------- */
document.getElementById('togglePwd').addEventListener('click', () => {
  const show = pwd.type === 'password';
  pwd.type = show ? 'text' : 'password';
  document.querySelector('#togglePwd i').className = 'bi ' + (show ? 'bi-eye-slash' : 'bi-eye');
});

/* ---------- Confirmation du mot de passe ---------- */
const checkMatch = () =>
  pwd2.setCustomValidity(pwd2.value && pwd2.value === pwd.value ? '' : 'Les mots de passe ne correspondent pas.');
[pwd, pwd2].forEach(el => el.addEventListener('input', checkMatch));

/* ---------- Envoi du formulaire ---------- */
form.addEventListener('submit', async e => {
  e.preventDefault();
  clearFormError(form);
  checkMatch();
  form.classList.add('was-validated');
  if (!form.checkValidity()) return;

  const btn = form.querySelector('button[type="submit"]');
  const prevText = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Création en cours…';

  try {
    const res = await apiFetch('/register', {
      method: 'POST',
      skipAuthRedirect: true,
      body: {
        name: nameEl.value.trim(),
        email: mailEl.value.trim(),
        password: pwd.value,
        password_confirmation: pwd2.value
      }
    });

    Auth.setSession(res.token, res.user, true);

    const phone = telEl.value.trim();
    if (phone) {
      try {
        const updated = await apiFetch('/profile', {
          method: 'PUT',
          body: { phone }
        });
        Auth.setUser(updated);
      } catch {
        // Ne pas bloquer l'inscription si la mise à jour du téléphone échoue
      }
    }

    flash('Compte créé ! Bienvenue sur Taskly.');
    setTimeout(() => { location.href = 'dashboard.html'; }, 600);
  } catch (err) {
    showFormError(form, err.message || 'Impossible de créer le compte.');
  } finally {
    btn.disabled = false;
    btn.textContent = prevText;
  }
});
