/* =====================================================================
   board.js — Tableau Kanban connecté à l'API Laravel
   ===================================================================== */
(async function () {
  if (!Auth.requireAuth()) return;

  const user = Auth.getUser();
  const isMineMode = new URLSearchParams(location.search).get('mine') === '1';

  const boardEl = document.getElementById('board');
  const fPrio = document.getElementById('fPrio');
  const fWho = document.getElementById('fWho');
  const projSelect = document.getElementById('boardProjSelect');
  const inviteBtn = document.getElementById('inviteBtn');
  const newTaskBtn = document.getElementById('newTaskBtn');
  const manageColsLink = document.getElementById('manageColsLink');

  let projectsList = [];
  let project = null;
  let columns = [];
  let tasks = [];
  let currentView = 'board';
  let canManage = false;

  const modalEl = document.getElementById('taskModal');
  const taskModal = new bootstrap.Modal(modalEl);
  const taskForm = document.getElementById('taskForm');
  const inviteForm = document.getElementById('inviteForm');

  function stamp() {
    document.getElementById('lastUpdate').textContent =
      'aujourd’hui à ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  function renderApiCard(t, col) {
    const prio = TasklyFmt.prioLabel(t.priority);
    const done = TasklyFmt.isDoneCol(col.name);
    const canDrag = canManage || Number(t.assigned_to) === Number(user?.id);
    const who = t.assignee?.name || 'Non assignée';
    const due = TasklyFmt.shortDate(t.due_date);
    const foot = done
      ? `<span class="kb-done-flag"><i class="bi bi-check2"></i>&nbsp; Terminée</span>`
      : `<span>${esc(due || 'Sans échéance')}</span><span>#${t.id}</span>`;

    return `<a class="kb-card" href="task.html?id=${t.id}" draggable="${canDrag}" data-id="${t.id}" data-can-drag="${canDrag ? '1' : '0'}">
      <div class="d-flex justify-content-between align-items-start">
        <span class="kb-id">#${t.id}</span><span class="pill prio-${prio}">${prio}</span>
      </div>
      <div class="kb-title">${esc(t.title)}</div>
      <div class="kb-foot mb-1"><span>${esc(who)}</span></div>
      <div class="kb-foot">${foot}</div>
    </a>`;
  }

  function renderApiColumn(col, visibleTasks) {
    const list = visibleTasks.filter(t => Number(t.column_id) === Number(col.id));
    const dot = TasklyFmt.colDotColor(col.name);
    const colSpan = columns.length <= 3 ? 'col-12 col-md-4' : 'col-12 col-md-6 col-xl-3';
    return `<div class="${colSpan}">
      <div class="kb-col" data-col-id="${col.id}">
        <div class="kb-head">
          <span class="kb-dot" style="--dot:${dot}"></span>${esc(col.name)}
          <span class="kb-count">${list.length}</span>
          ${canManage ? `<a href="columns.html?project=${project.id}" class="kb-more text-reset" title="Gérer les colonnes">···</a>` : ''}
        </div>
        <div class="kb-body">${list.map(t => renderApiCard(t, col)).join('')}</div>
        ${canManage ? `<button class="kb-add" data-add="${col.id}" type="button">+&nbsp; Ajouter une tâche</button>` : ''}
      </div>
    </div>`;
  }

  function renderListView(visibleTasks) {
    if (!visibleTasks.length) {
      boardEl.innerHTML = `<div class="col-12"><div class="tk-card text-center text-muted-tk py-5">Aucune tâche à afficher.</div></div>`;
      return;
    }
    const colMap = Object.fromEntries(columns.map(c => [Number(c.id), c]));
    boardEl.innerHTML = `<div class="col-12">
      <div class="tk-card p-0 overflow-hidden"><div class="table-responsive">
        <table class="table tk-table mb-0">
          <thead><tr><th>Tâche</th><th>Colonne</th><th>Priorité</th><th>Responsable</th><th>Échéance</th></tr></thead>
          <tbody>
            ${visibleTasks.map(t => {
              const col = colMap[Number(t.column_id)] || { name: t.column?.name || '—' };
              const prio = TasklyFmt.prioLabel(t.priority);
              const stKey = TasklyFmt.colStyleKey(col.name);
              return `<tr style="cursor:pointer" onclick="location.href='task.html?id=${t.id}'">
                <td><span class="id me-3">#${t.id}</span><span class="fw-medium">${esc(t.title)}</span></td>
                <td><span class="pill st-${stKey}">${esc(col.name)}</span></td>
                <td><span class="pill prio-${prio}">${prio}</span></td>
                <td class="text-muted-tk">${esc(t.assignee?.name || 'Non assignée')}</td>
                <td class="text-muted-tk">${esc(TasklyFmt.shortDate(t.due_date) || '—')}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div></div>
    </div>`;
  }

  function render() {
    if (!project) return;
    const prioVal = fPrio.value;
    const whoVal = fWho.value;

    const visible = tasks.filter(t => {
      const okPrio = !prioVal || TasklyFmt.prioLabel(t.priority) === prioVal;
      const okWho = !whoVal || (whoVal === '__none__' ? !t.assigned_to : String(t.assigned_to) === whoVal);
      return okPrio && okWho;
    });

    document.getElementById('taskCount').textContent = `${visible.length} tâche${visible.length > 1 ? 's' : ''}`;

    if (currentView === 'list') {
      renderListView(visible);
    } else {
      boardEl.innerHTML = columns.map(c => renderApiColumn(c, visible)).join('');
      bindDnD();
    }
  }

  let dragId = null;
  function bindDnD() {
    boardEl.querySelectorAll('.kb-card').forEach(card => {
      if (card.dataset.canDrag !== '1') return;
      card.addEventListener('dragstart', e => {
        dragId = Number(card.dataset.id);
        card.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(dragId));
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        boardEl.querySelectorAll('.drag-over').forEach(c => c.classList.remove('drag-over'));
      });
    });

    boardEl.querySelectorAll('.kb-col').forEach(colEl => {
      colEl.addEventListener('dragover', e => {
        e.preventDefault();
        colEl.classList.add('drag-over');
      });
      colEl.addEventListener('dragleave', e => {
        if (!colEl.contains(e.relatedTarget)) colEl.classList.remove('drag-over');
      });
      colEl.addEventListener('drop', async e => {
        e.preventDefault();
        colEl.classList.remove('drag-over');
        const targetColId = Number(colEl.dataset.colId);
        const t = tasks.find(x => Number(x.id) === dragId);
        if (!t || Number(t.column_id) === targetColId) return;

        const prevColId = t.column_id;
        t.column_id = targetColId;
        render();

        try {
          await apiFetch(`/tasks/${t.id}/move`, {
            method: 'PATCH',
            body: { column_id: targetColId }
          });
          stamp();
          window.TasklyLayout?.refreshUnreadBadge();
        } catch (err) {
          t.column_id = prevColId;
          render();
          flash(err.message || 'Déplacement refusé.');
        }
      });
    });

    boardEl.querySelectorAll('[data-add]').forEach(btn => {
      btn.addEventListener('click', () => openModal(btn.dataset.add));
    });
  }

  function openModal(colId) {
    taskForm.reset();
    clearFormError(taskForm);
    taskForm.classList.remove('was-validated');
    if (colId) document.getElementById('tCol').value = String(colId);
    taskModal.show();
  }

  function populateSelects() {
    const members = project.members || [];
    const prevWho = fWho.value;

    fWho.innerHTML = '<option value="">Tous les membres</option><option value="__none__">Non assignées</option>';
    members.forEach(m => fWho.add(new Option(m.name, String(m.id))));
    if (isMineMode && user?.id && !prevWho) {
      fWho.value = String(user.id);
    } else if (prevWho) {
      fWho.value = prevWho;
    }

    const tWho = document.getElementById('tWho');
    tWho.innerHTML = '<option value="">Non assignée</option>';
    members.forEach(m => tWho.add(new Option(m.name, String(m.id))));

    const tCol = document.getElementById('tCol');
    tCol.innerHTML = '';
    columns.forEach(c => tCol.add(new Option(c.name, String(c.id))));
    if (columns[0]) newTaskBtn.dataset.add = String(columns[0].id);
  }

  function renderMembersModal() {
    const listEl = document.getElementById('projMembersList');
    if (!listEl || !project) return;
    const members = project.members || [];
    listEl.innerHTML = members.map(m => {
      const isCreator = Number(m.id) === Number(project.created_by);
      return `<div class="d-flex align-items-center justify-content-between p-2 rounded-2" style="background:var(--tk-surface)">
        <div>
          <div class="small fw-medium">${esc(m.name)} ${isCreator ? '<span class="badge bg-success-subtle text-success ms-1">Créateur</span>' : ''}</div>
          <div class="text-muted-tk" style="font-size:.68rem">${esc(m.email)}</div>
        </div>
        ${canManage && !isCreator ? `<button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" data-rm-member="${m.id}" style="font-size:.7rem">Retirer</button>` : ''}
      </div>`;
    }).join('') || '<span class="small text-muted-tk">Aucun membre.</span>';
  }

  async function loadProject(projectId) {
    try {
      projectsList = await apiFetch('/projects');
      if (!projectsList.length) {
        document.getElementById('boardEyebrow').textContent = 'PROJETS';
        document.getElementById('bProjName').textContent = 'Aucun projet';
        document.getElementById('bProjSub').textContent = '';
        boardEl.innerHTML = `<div class="col-12"><div class="tk-card text-center py-5">
          <h5>Aucun projet disponible</h5>
          <p class="text-muted-tk small mb-3">Créez un projet pour commencer à organiser vos tâches.</p>
          ${['admin', 'chef'].includes(Auth.roleName(user)) ? '<a href="project-new.html" class="btn btn-tk btn-sm px-4">+ Nouveau projet</a>' : ''}
        </div></div>`;
        return;
      }

      if (projectId) setActiveProjectId(projectId);
      const { project: activeSummary } = await resolveActiveProject(projectsList);

      if (projectsList.length > 1) {
        projSelect.classList.remove('d-none');
        projSelect.innerHTML = projectsList.map(p =>
          `<option value="${p.id}" ${Number(p.id) === Number(activeSummary.id) ? 'selected' : ''}>${esc(p.name)}</option>`
        ).join('');
      } else {
        projSelect.classList.add('d-none');
      }

      project = await apiFetch(`/projects/${activeSummary.id}`);
      columns = (project.columns || []).sort((a, b) => a.position - b.position);
      tasks = [];
      columns.forEach(c => {
        (c.tasks || []).forEach(t => tasks.push(t));
      });

      canManage = Auth.canManageProject(user, project);

      document.title = `${project.name} – Taskly`;
      document.getElementById('boardEyebrow').textContent = `PROJET / ${project.name.toUpperCase()}`;
      document.getElementById('bProjName').textContent = project.name;
      const mCount = (project.members || []).length;
      document.getElementById('bProjSub').textContent =
        `/  ${TasklyFmt.dateRange(project.start_date, project.end_date)}  /  ${mCount} membre${mCount > 1 ? 's' : ''}`;
      if (isMineMode) {
        document.getElementById('boardHeading').textContent = 'Mes tâches assignées';
      } else {
        document.getElementById('boardHeading').textContent = 'Chaque tâche trouve sa place.';
      }

      window.TasklyLayout?.setCrumbs(['Projets', project.name]);
      window.TasklyLayout?.renderSidebarProjects(projectsList);

      inviteBtn.classList.toggle('d-none', !canManage);
      newTaskBtn.classList.toggle('d-none', !canManage);
      manageColsLink.classList.toggle('d-none', !canManage);
      manageColsLink.href = `columns.html?project=${project.id}`;

      populateSelects();
      renderMembersModal();
      render();
      stamp();
    } catch (err) {
      flash(err.message || 'Impossible de charger le projet.');
    }
  }

  // Changement de projet
  projSelect.addEventListener('change', e => {
    const id = Number(e.target.value);
    history.replaceState(null, '', `board.html?project=${id}${isMineMode ? '&mine=1' : ''}`);
    loadProject(id);
  });

  // Onglets Tableau / Liste
  document.querySelectorAll('#boardTabs a[data-view]').forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      currentView = a.dataset.view;
      document.querySelectorAll('#boardTabs a[data-view]').forEach(x => x.classList.toggle('active', x === a));
      render();
    });
  });

  // Nouvelle tâche → POST /api/columns/{column}/tasks
  newTaskBtn.addEventListener('click', () => openModal(columns[0]?.id));
  taskForm.addEventListener('submit', async e => {
    e.preventDefault();
    clearFormError(taskForm);
    taskForm.classList.add('was-validated');
    if (!taskForm.checkValidity()) return;

    const colId = Number(document.getElementById('tCol').value);
    const assigned = document.getElementById('tWho').value;
    const due = document.getElementById('tDue').value;
    const btn = taskForm.querySelector('button[type="submit"], button.btn-tk');
    btn.disabled = true;

    try {
      const created = await apiFetch(`/columns/${colId}/tasks`, {
        method: 'POST',
        body: {
          title: document.getElementById('tTitle').value.trim(),
          description: document.getElementById('tDesc').value.trim() || null,
          priority: TasklyFmt.prioApi(document.getElementById('tPrio').value),
          due_date: due || null,
          assigned_to: assigned ? Number(assigned) : null
        }
      });
      tasks.push(created);
      taskModal.hide();
      stamp();
      render();
      flash('Tâche créée.');
    } catch (err) {
      showFormError(taskForm, err.message);
    } finally {
      btn.disabled = false;
    }
  });

  // Inviter un membre → POST /api/projects/{project}/members
  inviteForm.addEventListener('submit', async e => {
    e.preventDefault();
    clearFormError(inviteForm);
    inviteForm.classList.add('was-validated');
    if (!inviteForm.checkValidity()) return;

    const emailInput = document.getElementById('inviteEmail');
    const btn = inviteForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      const members = await apiFetch(`/projects/${project.id}/members`, {
        method: 'POST',
        body: { email: emailInput.value.trim() }
      });
      project.members = members;
      emailInput.value = '';
      inviteForm.classList.remove('was-validated');
      populateSelects();
      renderMembersModal();
      document.getElementById('bProjSub').textContent =
        `/  ${TasklyFmt.dateRange(project.start_date, project.end_date)}  /  ${members.length} membre${members.length > 1 ? 's' : ''}`;
      flash('Membre ajouté au projet.');
    } catch (err) {
      showFormError(inviteForm, err.message);
    } finally {
      btn.disabled = false;
    }
  });

  // Retirer un membre → DELETE /api/projects/{project}/members/{user}
  document.getElementById('projMembersList').addEventListener('click', async e => {
    const btn = e.target.closest('[data-rm-member]');
    if (!btn) return;
    const memberId = Number(btn.dataset.rmMember);
    if (!confirm('Retirer ce membre du projet ?')) return;
    try {
      await apiFetch(`/projects/${project.id}/members/${memberId}`, { method: 'DELETE' });
      project.members = (project.members || []).filter(m => Number(m.id) !== memberId);
      populateSelects();
      renderMembersModal();
      flash('Membre retiré.');
    } catch (err) {
      flash(err.message);
    }
  });

  [fPrio, fWho].forEach(s => s.addEventListener('change', render));

  await loadProject(getActiveProjectId());
})();
