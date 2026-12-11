/* =====================================================================
   admin-projects.js — Page 11 : Administration globale des projets (API)
   ===================================================================== */
(async function () {
  if (!Auth.requireAuth()) return;

  const currentUser = Auth.getUser();
  if (Auth.roleName(currentUser) !== 'admin') {
    flash('Accès réservé aux administrateurs.');
    setTimeout(() => location.replace('dashboard.html'), 700);
    return;
  }

  let projects = [];
  const rows = document.getElementById('projRows');
  const pSearch = document.getElementById('pSearch');
  const pStatus = document.getElementById('pStatus');
  const pTeam = document.getElementById('pTeam');

  function computeStatus(p) {
    const today = new Date().toISOString().slice(0, 10);
    if (p.end_date && p.end_date < today) return 'Échéance dépassée';
    if (p.start_date && p.start_date > today) return 'À venir';
    return 'En cours';
  }

  const statusClass = s => ({
    'En cours': 'st-doing',
    'À venir': 'st-todo',
    'Échéance dépassée': 'st-review'
  }[s] || 'st-todo');

  function render() {
    const q = pSearch.value.trim().toLowerCase();
    const enriched = projects.map(p => ({
      ...p,
      code: 'PRJ-' + String(p.id).padStart(3, '0'),
      lead: p.creator?.name || 'Non défini',
      status: computeStatus(p)
    }));

    const list = enriched.filter(p =>
      (!pStatus.value || p.status === pStatus.value) &&
      (!pTeam.value || p.lead === pTeam.value) &&
      (!q || `${p.name} ${p.code} ${p.description || ''}`.toLowerCase().includes(q))
    );

    rows.innerHTML = list.map(p => `<tr>
      <td>
        <div class="fw-semibold">${esc(p.name)}</div>
        <div class="text-muted-tk" style="font-size:.65rem">${esc(p.code)}</div>
      </td>
      <td>${esc(p.lead)}</td>
      <td>${p.members_count ?? 0}</td>
      <td><span class="pill ${statusClass(p.status)} px-3 py-2">${esc(p.status)}</span></td>
      <td>
        <div class="small fw-medium">${p.tasks_count ?? 0} tâche${(p.tasks_count ?? 0) > 1 ? 's' : ''}</div>
        <div class="text-muted-tk" style="font-size:.65rem">${esc(TasklyFmt.dateRange(p.start_date, p.end_date))}</div>
      </td>
      <td>
        <div class="dropdown">
          <button class="btn p-0 border-0 fw-bold" data-bs-toggle="dropdown" aria-label="Actions pour ${esc(p.name)}">···</button>
          <ul class="dropdown-menu dropdown-menu-end" style="font-size:.78rem">
            <li><a class="dropdown-item" href="board.html?project=${p.id}">Ouvrir le tableau</a></li>
            <li><a class="dropdown-item" href="columns.html?project=${p.id}">Gérer les colonnes</a></li>
            <li><hr class="dropdown-divider"></li>
            <li><button class="dropdown-item text-danger" data-del-proj="${p.id}">Supprimer</button></li>
          </ul>
        </div>
      </td>
    </tr>`).join('');

    document.getElementById('noProj').classList.toggle('d-none', list.length > 0);

    const overdue = enriched.filter(p => p.status === 'Échéance dépassée').length;
    const active = enriched.length - overdue;
    document.getElementById('kTotal').textContent = enriched.length;
    document.getElementById('kActive').textContent = active;
    document.getElementById('kArch').textContent = overdue;
    document.getElementById('projFoot').textContent =
      `Affichage de ${list.length} projet${list.length > 1 ? 's' : ''} sur ${enriched.length}`;
  }

  async function load() {
    try {
      const [projs, dash] = await Promise.all([
        apiFetch('/projects'),
        apiFetch('/dashboard')
      ]);
      projects = Array.isArray(projs) ? projs : [];

      const leads = [...new Set(projects.map(p => p.creator?.name || 'Non défini'))];
      pTeam.innerHTML = '<option value="">Tous les responsables</option>';
      leads.forEach(l => pTeam.add(new Option(l, l)));

      if (dash) {
        document.getElementById('kTasksTotal').textContent = dash.tasks_total ?? 0;
        document.getElementById('kUsersHint').textContent = `${dash.users_total ?? 0} utilisateur(s) inscrits`;
      }

      render();
    } catch (err) {
      flash(err.message || 'Impossible de charger les projets.');
    }
  }

  rows.addEventListener('click', async e => {
    const btn = e.target.closest('[data-del-proj]');
    if (!btn) return;
    const id = Number(btn.dataset.delProj);
    const p = projects.find(x => Number(x.id) === id);
    if (!p || !confirm(`Supprimer définitivement le projet « ${p.name} » et toutes ses tâches ?`)) return;

    try {
      await apiFetch(`/projects/${id}`, { method: 'DELETE' });
      projects = projects.filter(x => Number(x.id) !== id);
      render();
      window.TasklyLayout?.renderSidebarProjects(projects);
      flash('Projet supprimé.');
    } catch (err) {
      flash(err.message);
    }
  });

  [pSearch, pStatus, pTeam].forEach(el => el.addEventListener('input', render));
  await load();
})();
