/* =====================================================================
   profile.js — Page 07 : Gérer son profil connectée à l'API Laravel
   ===================================================================== */
(async function () {
  if (!Auth.requireAuth()) return;

  const infoForm = document.getElementById('infoForm');
  const pwdForm  = document.getElementById('pwdForm');
  const pName = document.getElementById('pName');
  const pMail = document.getElementById('pMail');
  const pTel  = document.getElementById('pTel');
  const stamp = document.getElementById('profStamp');

  const oldPwd  = document.getElementById('oldPwd');
  const newPwd  = document.getElementById('newPwd');
  const newPwd2 = document.getElementById('newPwd2');

  function fillProfile(u) {
    if (!u) return;
    pName.value = u.name || '';
    pMail.value = u.email || '';
    pTel.value  = u.phone || '';
    if (u.updated_at) {
      stamp.textContent = TasklyFmt.relTime(u.updated_at);
    }
  }

  // Chargement initial depuis GET /api/profile
  fillProfile(Auth.getUser());
  try {
    const fresh = await Auth.refreshUser();
    fillProfile(fresh);
    window.TasklyLayout?.setUserDisplay(fresh);
  } catch (err) {
    flash(err.message || 'Impossible de charger le profil.');
  }

  /* ---------- 1) Informations personnelles → PUT /api/profile ---------- */
  infoForm.addEventListener('submit', async e => {
    e.preventDefault();
    clearFormError(infoForm);
    infoForm.classList.add('was-validated');
    if (!infoForm.checkValidity()) return;

    const btn = infoForm.querySelector('button[type="submit"], button.btn-tk');
    btn.disabled = true;
    try {
      const updated = await apiFetch('/profile', {
        method: 'PUT',
        body: {
          name: pName.value.trim(),
          email: pMail.value.trim(),
          phone: pTel.value.trim() || null
        }
      });
      Auth.setUser(updated);
      window.TasklyLayout?.setUserDisplay(updated);
      fillProfile(updated);
      flash('Profil enregistré.');
    } catch (err) {
      showFormError(infoForm, err.message);
    } finally {
      btn.disabled = false;
    }
  });

  /* ---------- 2) Changement de mot de passe → PUT /api/profile ---------- */
  function checkPwd() {
    newPwd2.setCustomValidity(newPwd2.value === newPwd.value ? '' : 'diff');
    newPwd.setCustomValidity(newPwd.value && newPwd.value === oldPwd.value ? 'same' : '');
    document.getElementById('newPwdMsg').textContent =
      newPwd.validity.customError ? 'Le nouveau mot de passe doit être différent de l’ancien.' : 'Au moins 8 caractères.';
  }
  [oldPwd, newPwd, newPwd2].forEach(el => el.addEventListener('input', checkPwd));

  pwdForm.addEventListener('submit', async e => {
    e.preventDefault();
    clearFormError(pwdForm);
    document.getElementById('pwdOk').classList.add('d-none');
    checkPwd();
    pwdForm.classList.add('was-validated');
    if (!pwdForm.checkValidity()) return;

    const btn = pwdForm.querySelector('button[type="submit"], button.btn-tk');
    btn.disabled = true;
    try {
      await apiFetch('/profile', {
        method: 'PUT',
        body: {
          current_password: oldPwd.value,
          password: newPwd.value,
          password_confirmation: newPwd2.value
        }
      });
      pwdForm.reset();
      pwdForm.classList.remove('was-validated');
      document.getElementById('pwdOk').classList.remove('d-none');
      flash('Mot de passe mis à jour.');
    } catch (err) {
      showFormError(pwdForm, err.message);
    } finally {
      btn.disabled = false;
    }
  });
})();
