/* =====================================================================
   project-new.js — Page 10 : Créer un projet (project-new.html)
   ---------------------------------------------------------------------
   Rôle : saisir nom, description, dates, membres et colonnes initiales,
          avec un aperçu en direct à droite, puis enregistrer le projet.
   Données : ajoute le projet à 'taskly.projects.v1' (lu par admin-projects.js).
   Dépend de : data.js (MEMBERS, COLUMNS), utils.js (esc, lsSet, getProjects, flash).
   ===================================================================== */

const form    = document.getElementById('projForm');
const prName  = document.getElementById('prName');
const prStart = document.getElementById('prStart');
const prEnd   = document.getElementById('prEnd');
const memberIn  = document.getElementById('prMember');   // champ de recherche d'un membre
const chipsEl   = document.getElementById('chips');      // pastilles des membres choisis
const colChipsEl = document.getElementById('colChips');  // pastilles des colonnes initiales
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;            // vérification simple d'une adresse e-mail

/* ---------- État de la page ---------- */
let members = ['Amine Benali', 'Sara Mansouri', 'Yassine El Amrani'];   // équipe pré-remplie (Figma)
const colsAvail = COLUMNS.map(c => ({ ...c, on: true }));               // `on` = colonne gardée dans le futur tableau
// Suggestions de l'autocomplétion du champ « membre »
document.getElementById('memberList').innerHTML = MEMBERS.map(m => `<option value="${esc(m)}">`).join('');

/* ---------- Membres ---------- */
function renderChips() {
  chipsEl.innerHTML = members.map((m, i) =>
    `<span class="pill st-doing px-2 py-2">${esc(m)} <button type="button" class="btn p-0 border-0 ms-1" data-rm="${i}" aria-label="Retirer ${esc(m)}" style="font-size:.7rem;line-height:1">×</button></span>`
  ).join('') || '<span class="text-muted-tk small">Aucun membre ajouté.</span>';
}

/** Ajoute le membre saisi : doit être dans la liste OU être un e-mail valide, et pas déjà présent. */
function addMember() {
  const v = memberIn.value.trim();
  const err = document.getElementById('memberErr');
  err.textContent = '';
  if (!v) return;
  if (!MEMBERS.includes(v) && !emailRe.test(v)) { err.textContent = 'Choisissez un membre de la liste ou saisissez une adresse e-mail valide.'; return; }
  if (members.includes(v)) { err.textContent = 'Ce membre est déjà dans l’équipe.'; return; }
  members.push(v); memberIn.value = ''; renderChips();
}
document.getElementById('addMember').addEventListener('click', addMember);
memberIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addMember(); } }); // Entrée = ajouter (et non envoyer le formulaire)
chipsEl.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { members.splice(+b.dataset.rm, 1); renderChips(); } });

/* ---------- Colonnes initiales + aperçu ---------- */
function renderCols() {
  colChipsEl.innerHTML = colsAvail.map((c, i) =>
    `<button type="button" class="pill st-${c.key} border-0 px-3 py-2" data-col="${i}" aria-pressed="${c.on}" style="opacity:${c.on ? 1 : .4}">${esc(c.label)}</button>`
  ).join('');
  // Aperçu : montre les 2 premières colonnes actives avec une carte d'exemple
  const on = colsAvail.filter(c => c.on).slice(0, 2);
  document.getElementById('pvCols').innerHTML = on.map((c, i) =>
    `<div class="col-6"><div class="small fw-medium mb-1">${esc(c.label)}</div><div class="bg-white rounded-2 p-2" style="font-size:.65rem">${i ? 'Première étape' : 'Nouvelle tâche'}</div></div>`
  ).join('');
}
colChipsEl.addEventListener('click', e => {          // clic = activer / désactiver la colonne
  const b = e.target.closest('[data-col]');
  if (!b) return;
  const c = colsAvail[+b.dataset.col];
  if (c.on && colsAvail.filter(x => x.on).length <= 2) return flash('Gardez au moins 2 colonnes.');
  c.on = !c.on; renderCols();
});

/* ---------- Aperçu du titre en direct ---------- */
prName.addEventListener('input', () => {
  document.getElementById('pvTitle').textContent = prName.value.trim() || 'Votre projet, votre espace.';
});

/* ---------- Cohérence des dates : la fin ne peut pas précéder le début ---------- */
function checkDates() {
  const bad = prStart.value && prEnd.value && prEnd.value < prStart.value; // les dates ISO (AAAA-MM-JJ) se comparent comme du texte
  prEnd.setCustomValidity(bad ? 'bad' : '');
  document.getElementById('prEndMsg').textContent = bad ? 'La date de fin doit suivre la date de début.' : 'Choisissez une date de fin.';
}
[prStart, prEnd].forEach(el => el.addEventListener('input', checkDates));

/* ---------- Enregistrement ---------- */
form.addEventListener('submit', e => {
  e.preventDefault();
  checkDates();
  form.classList.add('was-validated');
  if (!form.checkValidity()) return;

  const list = getProjects();                        // projets existants (ou valeurs par défaut)
  list.push({
    name: prName.value.trim(),
    code: 'PRJ-' + String(10 + list.length).padStart(3, '0'),   // code provisoire ; le backend générera le vrai
    lead: 'Amine Benali', team: 'Développement',                // TODO : prendre l'utilisateur connecté
    members: members.length, status: 'En cours', pct: 0,
    desc: document.getElementById('prDesc').value.trim(),
    start: prStart.value, end: prEnd.value,
    columns: colsAvail.filter(c => c.on).map(c => c.label)
  });
  lsSet(PROJECTS_KEY, list);
  // TODO backend : fetch('/api/projects', { method: 'POST', ... }) — réservé au Chef de projet ;
  //                le rôle DOIT être revérifié côté serveur (le front ne protège rien à lui seul).
  flash('Projet créé.');
  setTimeout(() => { location.href = 'admin-projects.html'; }, 800);
});

renderChips();
renderCols();
