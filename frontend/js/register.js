/* =====================================================================
   register.js — Page 06 : Inscription (register.html)
   ---------------------------------------------------------------------
   Rôle : valider le formulaire de création de compte, puis rediriger
          vers la page de connexion.
   Dépend de : utils.js (flash). Bootstrap gère l'affichage des erreurs
               grâce à la classe `was-validated` sur le <form>.
   ===================================================================== */

const form = document.getElementById('registerForm');
const pwd  = document.getElementById('rPwd');   // champ « Mot de passe »
const pwd2 = document.getElementById('rPwd2');  // champ « Confirmer le mot de passe »

/* ---------- Afficher / masquer le mot de passe (icône œil) ---------- */
document.getElementById('togglePwd').addEventListener('click', () => {
  const show = pwd.type === 'password';
  pwd.type = show ? 'text' : 'password';
  document.querySelector('#togglePwd i').className = 'bi ' + (show ? 'bi-eye-slash' : 'bi-eye');
});

/* ---------- Confirmation du mot de passe ----------
   setCustomValidity('texte') rend le champ INVALIDE ; setCustomValidity('') le rend valide.
   Ainsi Bootstrap affiche le message « ne correspondent pas » tout seul. */
const checkMatch = () =>
  pwd2.setCustomValidity(pwd2.value && pwd2.value === pwd.value ? '' : 'Les mots de passe ne correspondent pas.');
[pwd, pwd2].forEach(el => el.addEventListener('input', checkMatch)); // revérifie à chaque frappe

/* ---------- Envoi du formulaire ---------- */
form.addEventListener('submit', e => {
  e.preventDefault();                       // empêche le rechargement de la page
  checkMatch();
  form.classList.add('was-validated');      // active l'affichage des erreurs Bootstrap
  if (!form.checkValidity()) return;        // stop si un champ est invalide

  // TODO backend : fetch('/api/register', { method: 'POST', body: JSON.stringify({ name, email, phone, password }) })
  // - Le rôle « Membre » est attribué CÔTÉ SERVEUR (jamais choisi par le navigateur).
  // - Le mot de passe n'est volontairement PAS stocké dans le navigateur.
  flash('Compte créé. Vous pouvez vous connecter.');
  setTimeout(() => { location.href = 'login.html'; }, 900); // laisse le temps de lire le message
});
