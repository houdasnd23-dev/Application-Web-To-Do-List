/* =====================================================================
   profile.js — Page 07 : Gérer son profil (profile.html)
   ---------------------------------------------------------------------
   Deux formulaires indépendants :
     1. #infoForm : nom, e-mail, téléphone  (sauvegardés en localStorage)
     2. #pwdForm  : changement de mot de passe (validation seulement)
   Dépend de : utils.js (lsGet, lsSet, flash).
   ===================================================================== */

const PROFILE_KEY = 'taskly.profile.v1';   // clé localStorage du profil (données non sensibles)
const infoForm = document.getElementById('infoForm');
const pwdForm  = document.getElementById('pwdForm');
const pName = document.getElementById('pName');
const pMail = document.getElementById('pMail');
const pTel  = document.getElementById('pTel');
const stamp = document.getElementById('profStamp'); // « Dernière mise à jour du profil : … »

/* ---------- 1) Informations personnelles ---------- */

// Valeurs par défaut = maquette Figma ; remplacées par celles déjà enregistrées s'il y en a.
const prof = lsGet(PROFILE_KEY, { name: 'Amine Benali', mail: 'amine@exemple.fr', tel: '+212 6 12 34 56 78', at: '' });
pName.value = prof.name; pMail.value = prof.mail; pTel.value = prof.tel;
if (prof.at) stamp.textContent = prof.at;

infoForm.addEventListener('submit', e => {
  e.preventDefault();
  infoForm.classList.add('was-validated');
  if (!infoForm.checkValidity()) return;

  const at = 'aujourd’hui à ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  lsSet(PROFILE_KEY, { name: pName.value.trim(), mail: pMail.value.trim(), tel: pTel.value.trim(), at });
  stamp.textContent = at;
  // TODO backend : fetch('/api/profile', { method: 'PUT', body: JSON.stringify({ name, mail, tel }) })
  flash('Profil enregistré.');
});

/* ---------- 2) Changement de mot de passe ---------- */
const oldPwd  = document.getElementById('oldPwd');
const newPwd  = document.getElementById('newPwd');
const newPwd2 = document.getElementById('newPwd2');

/** Règles : confirmation identique au nouveau mot de passe, et nouveau ≠ ancien. */
function checkPwd() {
  newPwd2.setCustomValidity(newPwd2.value === newPwd.value ? '' : 'diff');
  newPwd.setCustomValidity(newPwd.value && newPwd.value === oldPwd.value ? 'same' : '');
  // Le message d'erreur du champ dépend de la règle qui échoue (longueur ou identique à l'ancien)
  document.getElementById('newPwdMsg').textContent =
    newPwd.validity.customError ? 'Le nouveau mot de passe doit être différent de l’ancien.' : 'Au moins 8 caractères.';
}
[oldPwd, newPwd, newPwd2].forEach(el => el.addEventListener('input', checkPwd));

pwdForm.addEventListener('submit', e => {
  e.preventDefault();
  checkPwd();
  pwdForm.classList.add('was-validated');
  if (!pwdForm.checkValidity()) return;

  // TODO backend : fetch('/api/password', { method: 'POST', body: JSON.stringify({ oldPassword, newPassword }) })
  // Le serveur vérifie l'ancien mot de passe. Aucun mot de passe n'est conservé côté navigateur.
  pwdForm.reset();
  pwdForm.classList.remove('was-validated');
  document.getElementById('pwdOk').classList.remove('d-none'); // message « session toujours active »
});
