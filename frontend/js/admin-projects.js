/* =====================================================================
   admin-projects.js — Page 11 : Administration globale des projets
                       (admin-projects.html)
   ---------------------------------------------------------------------
   Rôle : l'administrateur voit tous les projets, les filtre (texte,
          statut, équipe) et peut archiver / restaurer un projet.
   Données : 'taskly.projects.v1' (partagé avec project-new.js).
   Dépend de : utils.js (esc, lsSet, getProjects, DEFAULT_PROJECTS, PROJECTS_KEY).
   NB : les chiffres des 4 cartes du haut partent des valeurs de la maquette
        (18 / 24 / 6 / 42) et s'ajustent avec les projets créés ou archivés.
        Avec le backend, ces totaux viendront de l'API.
   ===================================================================== */

let projects = getProjects();
const rows = document.getElementById('projRows');
const pSearch = document.getElementById('pSearch');
const pStatus = document.getElementById('pStatus');
const pTeam   = document.getElementById('pTeam');

/** Classe CSS (couleur) de la pastille de statut. */
const statusClass = s => ({ 'En cours': 'st-doing', 'À valider': 'st-review', 'En pause': 'st-review', 'Archivé': 'st-todo', 'Terminé': 'st-done' }[s] || 'st-todo');

// Remplit le filtre « équipes » avec les équipes réellement présentes (sans doublon grâce à Set)
[...new Set(projects.map(p => p.team))].forEach(t => pTeam.add(new Option(t, t)));

/** Affiche le tableau filtré + met à jour les statistiques et le pied de tableau. */
function render() {
  const q = pSearch.value.trim().toLowerCase();
  // On garde l'index d'origine (i) pour retrouver le bon projet après filtrage
  const list = projects.map((p, i) => ({ ...p, i })).filter(p =>
    (!pStatus.value || p.status === pStatus.value) &&
    (!pTeam.value || p.team === pTeam.value) &&
    (!q || (p.name + p.code).toLowerCase().includes(q)));

  rows.innerHTML = list.map(p => `<tr>
    <td><div class="fw-semibold">${esc(p.name)}</div><div class="text-muted-tk" style="font-size:.65rem">${esc(p.code)}</div></td>
    <td>${esc(p.lead)}</td><td>${p.members}</td>
    <td><span class="pill ${statusClass(p.status)} px-3 py-2">${esc(p.status)}</span></td>
    <td style="min-width:140px"><div class="d-flex align-items-center gap-2"><div class="progress tk flex-grow-1"><div class="progress-bar" style="width:${p.pct}%"></div></div><span class="small">${p.pct} %</span></div></td>
    <td><div class="dropdown"><button class="btn p-0 border-0 fw-bold" data-bs-toggle="dropdown" aria-label="Actions pour ${esc(p.name)}">···</button>
      <ul class="dropdown-menu dropdown-menu-end" style="font-size:.78rem">
        <li><a class="dropdown-item" href="board.html">Ouvrir le tableau</a></li>
        <li><a class="dropdown-item" href="columns.html">Gérer les colonnes</a></li>
        <li><hr class="dropdown-divider"></li>
        <li><button class="dropdown-item ${p.status === 'Archivé' ? '' : 'text-danger'}" data-toggle-arch="${p.i}">${p.status === 'Archivé' ? 'Restaurer' : 'Archiver'}</button></li>
      </ul></div></td></tr>`).join('');

  document.getElementById('noProj').classList.toggle('d-none', list.length > 0); // message « aucun résultat »

  // Statistiques : base de la maquette + projets ajoutés / archivés
  const extra = Math.max(0, projects.length - DEFAULT_PROJECTS.length);
  const arch  = projects.filter(p => p.status === 'Archivé').length;
  document.getElementById('kTotal').textContent  = 24 + extra;
  document.getElementById('kActive').textContent = 18 + extra - arch;
  document.getElementById('kArch').textContent   = 6 + arch;
  document.getElementById('projFoot').textContent = `Affichage de ${list.length} projet${list.length > 1 ? 's' : ''} sur ${24 + extra}`;
}

/* ---------- Archiver / restaurer ---------- */
rows.addEventListener('click', e => {
  const b = e.target.closest('[data-toggle-arch]');
  if (!b) return;
  const p = projects[+b.dataset.toggleArch];
  // Action sensible → confirmation (la restauration, elle, est sans risque)
  if (p.status !== 'Archivé' && !confirm(`Archiver le projet « ${p.name} » ?`)) return;

  if (p.status === 'Archivé') { p.status = p.prev || 'En cours'; delete p.prev; }  // restaure l'ancien statut
  else { p.prev = p.status; p.status = 'Archivé'; }                                // mémorise le statut avant archivage
  // TODO backend : fetch('/api/projects/:id', { method: 'PATCH', body: JSON.stringify({ status }) }) — réservé à l'Administrateur
  lsSet(PROJECTS_KEY, projects);
  render();
});

[pSearch, pStatus, pTeam].forEach(el => el.addEventListener('input', render)); // filtre en direct
render();
