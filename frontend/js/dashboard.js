/* =====================================================================
   dashboard.js — Vue d'ensemble connectée à l'API Laravel
   ===================================================================== */
(async function () {
  if (!Auth.requireAuth()) return;

  // Date du jour (ex. JEUDI 26 NOVEMBRE 2026)
  document.getElementById('today').textContent =
    new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase();

  const user = Auth.getUser();
  const role = Auth.roleName(user);
  document.getElementById('greetTitle').textContent = `Bonjour ${Auth.firstName(user?.name)}, gardons le cap.`;

  // Bouton « + Nouveau projet » réservé aux rôles admin et chef
  const newProjBtn = document.getElementById('newProjBtn');
  if (newProjBtn && (role === 'admin' || role === 'chef')) {
    newProjBtn.classList.remove('d-none');
  }

  let allProjects = [];
  let dashStats = null;

  async function renderDashboard(selectedProjectId = null) {
    try {
      const [dash, projects] = await Promise.all([
        apiFetch('/dashboard'),
        apiFetch('/projects')
      ]);
      dashStats = dash;
      allProjects = Array.isArray(projects) ? projects : [];

      if (dash?.user?.name) {
        document.getElementById('greetTitle').textContent = `Bonjour ${Auth.firstName(dash.user.name)}, gardons le cap.`;
      }

      document.getElementById('kProjects').textContent = allProjects.length;
      document.getElementById('kProjectsSub').textContent =
        allProjects.length ? `Actif : ${allProjects[0].name}` : 'Aucun projet pour le moment';

      const projSelect = document.getElementById('dashProjSelect');
      if (allProjects.length > 1) {
        projSelect.classList.remove('d-none');
        const activeId = selectedProjectId || getActiveProjectId() || allProjects[0].id;
        projSelect.innerHTML = allProjects.map(p =>
          `<option value="${p.id}" ${Number(p.id) === Number(activeId) ? 'selected' : ''}>${esc(p.name)}</option>`
        ).join('');
      } else {
        projSelect.classList.add('d-none');
      }

      if (!allProjects.length) {
        renderEmptyProject(dash);
        return;
      }

      if (selectedProjectId) setActiveProjectId(selectedProjectId);
      const { project: activeSummary } = await resolveActiveProject(allProjects);
      const project = await apiFetch(`/projects/${activeSummary.id}`);

      document.getElementById('kProjectsSub').textContent = `Projet ${project.name}`;

      const cols = project.columns || [];
      const allTasks = [];
      cols.forEach(c => {
        (c.tasks || []).forEach(t => {
          allTasks.push({ ...t, columnName: c.name, styleKey: TasklyFmt.colStyleKey(c.name) });
        });
      });

      const doneCount = allTasks.filter(t => TasklyFmt.isDoneCol(t.columnName)).length;
      const totalCount = allTasks.length;
      const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

      const doingCol = cols.find(c => TasklyFmt.colStyleKey(c.name) === 'doing');
      const doingCount = doingCol ? (doingCol.tasks || []).length : 0;

      const reviewCol = cols.find(c => TasklyFmt.colStyleKey(c.name) === 'review');
      const todoCol = cols.find(c => TasklyFmt.colStyleKey(c.name) === 'todo');
      const thirdCol = reviewCol || todoCol;
      const thirdCount = thirdCol ? (thirdCol.tasks || []).length : 0;

      document.getElementById('kDone').textContent = `${doneCount} / ${totalCount}`;
      document.getElementById('kPct').textContent = `${pct} % du projet réalisé`;
      document.getElementById('kDoingLabel').textContent = doingCol ? doingCol.name : 'En cours';
      document.getElementById('kDoing').textContent = doingCount;
      document.getElementById('kReviewLabel').textContent = thirdCol ? thirdCol.name : 'À faire';
      document.getElementById('kReview').textContent = thirdCount;
      document.getElementById('kReviewSub').textContent = reviewCol ? 'En attente de validation' : 'À démarrer';

      // Carte projet
      document.getElementById('projName').textContent = project.name;
      document.getElementById('projDesc').textContent = project.description || 'Aucune description renseignée.';
      document.getElementById('projDates').textContent = TasklyFmt.dateRange(project.start_date, project.end_date);
      const membersCount = (project.members || []).length;
      const creatorName = project.creator?.name || 'Non défini';
      document.getElementById('projMeta').textContent = `${membersCount} membre${membersCount > 1 ? 's' : ''} · Chef de projet : ${creatorName}`;
      document.getElementById('projBadge').textContent = pct === 100 && totalCount > 0 ? 'Terminé' : 'En cours';
      document.getElementById('pPct').textContent = `${pct} %`;
      document.getElementById('pBar').style.width = `${pct}%`;

      // À l'horizon : tâches non terminées ayant une date d'échéance, triées chronologiquement
      const upcoming = allTasks
        .filter(t => t.due_date && !TasklyFmt.isDoneCol(t.columnName))
        .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))
        .slice(0, 3);

      const horizonEl = document.getElementById('horizonList');
      if (upcoming.length) {
        horizonEl.innerHTML = upcoming.map(t => {
          const d = new Date(String(t.due_date).slice(0, 10) + 'T00:00:00');
          const day = String(d.getDate()).padStart(2, '0');
          const mon = d.toLocaleDateString('fr-FR', { month: 'short' }).toUpperCase();
          const who = t.assignee?.name || 'Non assignée';
          return `<a href="task.html?id=${t.id}" class="d-flex gap-3 mb-3 text-reset">
            <div class="text-center rounded-2 px-2 py-1" style="background:var(--tk-surface);min-width:43px">
              <div class="fw-semibold">${day}</div>
              <div class="text-muted-tk" style="font-size:.5rem">${mon}</div>
            </div>
            <div>
              <div class="small fw-medium">${esc(t.title)}</div>
              <div class="text-muted-tk" style="font-size:.65rem">${esc(who)} · Priorité ${TasklyFmt.prioLabel(t.priority)}</div>
            </div>
          </a>`;
        }).join('');
      } else {
        horizonEl.innerHTML = '<p class="text-muted-tk small mb-0">Aucune échéance à venir sur ce projet.</p>';
      }

      // Tableau « Le travail à suivre » : tâches actives du projet (hors terminées)
      const follow = allTasks.filter(t => !TasklyFmt.isDoneCol(t.columnName)).slice(0, 5);
      const tbody = document.getElementById('followRows');
      if (follow.length) {
        tbody.innerHTML = follow.map(t => `
          <tr style="cursor:pointer" onclick="location.href='task.html?id=${t.id}'">
            <td><span class="id me-4">#${t.id}</span><span class="fw-medium">${esc(t.title)}</span></td>
            <td class="text-muted-tk">${esc(t.assignee?.name || 'Non assignée')}</td>
            <td><span class="pill st-${t.styleKey} px-3 py-2">${esc(t.columnName)}</span></td>
            <td class="text-muted-tk">${TasklyFmt.shortDate(t.due_date) || '—'}</td>
          </tr>`).join('');
      } else {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted-tk py-4">Aucune tâche en attente dans ce projet.</td></tr>';
      }
    } catch (err) {
      flash(err.message || 'Erreur lors du chargement du tableau de bord.');
    }
  }

  function renderEmptyProject(dash) {
    document.getElementById('kDone').textContent = '0 / 0';
    document.getElementById('kPct').textContent = `${dash?.my_tasks || 0} tâche(s) assignée(s)`;
    document.getElementById('kDoing').textContent = '0';
    document.getElementById('kReview').textContent = '0';
    document.getElementById('projName').textContent = 'Aucun projet actif';
    document.getElementById('projDesc').textContent = 'Créez un premier projet ou demandez à un chef de projet de vous ajouter.';
    document.getElementById('projDates').textContent = '—';
    document.getElementById('projMeta').textContent = '—';
    document.getElementById('pPct').textContent = '0 %';
    document.getElementById('pBar').style.width = '0%';
    document.getElementById('horizonList').innerHTML = '<p class="text-muted-tk small mb-0">Aucune échéance à venir.</p>';
    document.getElementById('followRows').innerHTML = '<tr><td colspan="4" class="text-center text-muted-tk py-4">Aucune tâche à afficher.</td></tr>';
  }

  document.getElementById('dashProjSelect')?.addEventListener('change', e => {
    renderDashboard(Number(e.target.value));
  });

  // Modale « Nouveau projet » → POST /api/projects
  const projectForm = document.getElementById('projectForm');
  projectForm?.addEventListener('submit', async e => {
    e.preventDefault();
    clearFormError(projectForm);
    projectForm.classList.add('was-validated');
    if (!projectForm.checkValidity()) return;

    const btn = projectForm.querySelector('button[type="submit"], button.btn-tk');
    btn.disabled = true;
    try {
      const created = await apiFetch('/projects', {
        method: 'POST',
        body: {
          name: document.getElementById('npName').value.trim(),
          description: document.getElementById('npDesc').value.trim() || null,
          start_date: document.getElementById('npStart').value || null,
          end_date: document.getElementById('npEnd').value || null
        }
      });
      setActiveProjectId(created.id);
      bootstrap.Modal.getInstance(document.getElementById('projectModal'))?.hide();
      projectForm.reset();
      projectForm.classList.remove('was-validated');
      flash(`Projet « ${created.name} » créé.`);
      await renderDashboard(created.id);
      window.TasklyLayout?.renderSidebarProjects(allProjects);
    } catch (err) {
      showFormError(projectForm, err.message);
    } finally {
      btn.disabled = false;
    }
  });

  await renderDashboard();
})();
