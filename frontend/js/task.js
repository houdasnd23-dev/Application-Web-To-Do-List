/* =====================================================================
   task.js — Fiche détaillée d'une tâche connectée à l'API Laravel
   ===================================================================== */
(async function () {
  if (!Auth.requireAuth()) return;

  const user = Auth.getUser();
  const qId = new URLSearchParams(location.search).get('id');
  const taskId = qId && /^\d+$/.test(qId) ? Number(qId) : null;

  if (!taskId) {
    document.getElementById('tTitle').textContent = 'Aucune tâche sélectionnée';
    document.getElementById('tDesc').textContent = 'Ouvrez une tâche depuis le tableau Kanban pour afficher ses détails.';
    return;
  }

  let task = null;
  let project = null;
  let canManage = false;
  let canEdit = false;

  const selStatus = document.getElementById('selStatus');
  const selPrio = document.getElementById('selPrio');
  const editBtn = document.getElementById('editBtn');
  const deleteBtn = document.getElementById('deleteTaskBtn');
  const editModal = new bootstrap.Modal('#editTaskModal');
  const editForm = document.getElementById('editTaskForm');

  function paint() {
    const colName = selStatus.selectedOptions[0]?.textContent || task?.column?.name || '';
    const stKey = TasklyFmt.colStyleKey(colName);
    selStatus.className = 'form-select st-' + stKey;
    selPrio.className = 'form-select prio-' + selPrio.value;
  }

  function log(msg) {
    document.getElementById('activity').insertAdjacentHTML(
      'afterbegin',
      `<small>À l’instant</small><p>${esc(msg)}</p>`
    );
  }

  function renderComments(list) {
    const commentsEl = document.getElementById('comments');
    document.getElementById('cCount').textContent = list.length;
    if (!list.length) {
      commentsEl.innerHTML = '<p class="text-muted-tk small mb-4">Aucun commentaire pour le moment.</p>';
      return;
    }
    const isAdmin = Auth.roleName(user) === 'admin';
    commentsEl.innerHTML = list.map(c => {
      const canDel = isAdmin || Number(c.user_id) === Number(user?.id);
      return `<div class="comment mb-4" data-comment-id="${c.id}">
        <div class="d-flex justify-content-between align-items-center">
          <span class="who">${esc(c.user?.name || 'Membre')}</span>
          <div class="d-flex align-items-center gap-2">
            <span class="when">${esc(TasklyFmt.relTime(c.created_at))}</span>
            ${canDel ? `<button type="button" class="btn btn-link btn-sm p-0 text-danger" data-del-comment="${c.id}" title="Supprimer" style="font-size:.7rem"><i class="bi bi-trash"></i></button>` : ''}
          </div>
        </div>
        <p>${esc(c.content).replace(/\n/g, '<br>')}</p>
      </div>`;
    }).join('');
  }

  // Critères de validation locaux par tâche
  const critKey = `taskly.criteria.v1.${taskId}`;
  let criteria = lsGet(critKey, []);
  function renderCriteria() {
    const el = document.getElementById('criteriaList');
    const done = criteria.filter(x => x.done).length;
    document.getElementById('critCount').textContent = `${done} sur ${criteria.length}`;
    if (!criteria.length) {
      el.innerHTML = '<p class="text-muted-tk small mb-2">Aucun critère défini.</p>';
      return;
    }
    el.innerHTML = criteria.map((c, i) => `
      <div class="d-flex align-items-center justify-content-between gap-2">
        <label class="check-row flex-grow-1">
          <input type="checkbox" data-crit-idx="${i}" ${c.done ? 'checked' : ''}>
          <span class="check-box"><i class="bi bi-check-lg"></i></span>
          <span class="check-text">${esc(c.text)}</span>
        </label>
        <button type="button" class="btn btn-link btn-sm p-0 text-muted-tk" data-crit-rm="${i}" title="Retirer" style="font-size:.75rem">×</button>
      </div>`).join('');
  }

  document.getElementById('criteriaList').addEventListener('change', e => {
    const cb = e.target.closest('[data-crit-idx]');
    if (!cb) return;
    criteria[+cb.dataset.critIdx].done = cb.checked;
    lsSet(critKey, criteria);
    renderCriteria();
  });
  document.getElementById('criteriaList').addEventListener('click', e => {
    const rm = e.target.closest('[data-crit-rm]');
    if (!rm) return;
    criteria.splice(+rm.dataset.critRm, 1);
    lsSet(critKey, criteria);
    renderCriteria();
  });
  document.getElementById('criteriaForm').addEventListener('submit', e => {
    e.preventDefault();
    const inp = document.getElementById('criteriaInput');
    const txt = inp.value.trim();
    if (!txt) return;
    criteria.push({ text: txt, done: false });
    lsSet(critKey, criteria);
    inp.value = '';
    renderCriteria();
  });

  async function load() {
    try {
      task = await apiFetch(`/tasks/${taskId}`);
      project = await apiFetch(`/projects/${task.project_id}`);
      setActiveProjectId(project.id);

      canManage = Auth.canManageProject(user, project);
      canEdit = canManage || Number(task.assigned_to) === Number(user?.id);

      const code = `#${task.id}`;
      document.title = `${code} – ${task.title} – Taskly`;
      document.getElementById('backBoardLink').href = `board.html?project=${project.id}`;
      window.TasklyLayout?.setCrumbs(['Projets', project.name, code]);

      document.getElementById('tId').textContent = `${project.name.toUpperCase()} · ${code}`;
      document.getElementById('tTitle').textContent = task.title;
      document.getElementById('tDesc').textContent = task.description || 'Aucune description renseignée.';
      document.getElementById('pProject').textContent = project.name;
      document.getElementById('pCreator').textContent = task.creator?.name || '—';
      document.getElementById('pDue').textContent = task.due_date ? TasklyFmt.longDate(task.due_date) : 'Aucune';
      document.getElementById('tDates').textContent =
        `Créée le ${TasklyFmt.shortDate(task.created_at)} · Modifiée ${TasklyFmt.relTime(task.updated_at)}`;

      // Colonnes
      const cols = (project.columns || []).sort((a, b) => a.position - b.position);
      selStatus.innerHTML = '';
      cols.forEach(c => selStatus.add(new Option(c.name, String(c.id))));
      selStatus.value = String(task.column_id);
      selStatus.disabled = !canEdit;

      // Priorité
      selPrio.value = TasklyFmt.prioLabel(task.priority);
      selPrio.disabled = !canEdit;
      paint();

      // Responsable (select si admin/chef créateur, texte sinon)
      const pWhoWrap = document.getElementById('pWhoWrap');
      if (canManage) {
        const members = project.members || [];
        pWhoWrap.innerHTML = `<select class="form-select" id="selWho">
          <option value="">Non assignée</option>
          ${members.map(m => `<option value="${m.id}" ${Number(m.id) === Number(task.assigned_to) ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}
        </select>`;
        document.getElementById('selWho').addEventListener('change', async e => {
          const val = e.target.value ? Number(e.target.value) : null;
          try {
            const updated = await apiFetch(`/tasks/${task.id}/assign`, {
              method: 'PATCH',
              body: { assigned_to: val }
            });
            task.assigned_to = updated.assigned_to;
            task.assignee = updated.assignee;
            log(updated.assignee ? `Tâche assignée à ${updated.assignee.name}.` : 'Assignation retirée.');
            flash('Assignation mise à jour.');
          } catch (err) {
            flash(err.message);
            e.target.value = task.assigned_to ? String(task.assigned_to) : '';
          }
        });
      } else {
        document.getElementById('pWho').textContent = task.assignee?.name || 'Non assignée';
      }

      editBtn.classList.toggle('d-none', !canEdit);
      deleteBtn.classList.toggle('d-none', !canManage);

      // Activité initiale
      const actEl = document.getElementById('activity');
      actEl.innerHTML = `<small>${esc(TasklyFmt.relTime(task.updated_at))}</small><p>Dernière mise à jour de la tâche.</p>` +
        `<small>${esc(TasklyFmt.relTime(task.created_at))}</small><p>Tâche créée par ${esc(task.creator?.name || 'un membre')}.</p>`;

      renderComments(task.comments || []);
      renderCriteria();
    } catch (err) {
      document.getElementById('tTitle').textContent = 'Tâche inaccessible';
      document.getElementById('tDesc').textContent = err.message || 'Impossible de charger cette tâche.';
      flash(err.message);
    }
  }

  // Changement de colonne → PATCH /api/tasks/{task}/move
  selStatus.addEventListener('change', async () => {
    const newColId = Number(selStatus.value);
    const colLabel = selStatus.selectedOptions[0]?.textContent || '';
    try {
      await apiFetch(`/tasks/${task.id}/move`, {
        method: 'PATCH',
        body: { column_id: newColId }
      });
      task.column_id = newColId;
      paint();
      log(`Statut changé : ${colLabel}.`);
      flash('Colonne mise à jour.');
    } catch (err) {
      selStatus.value = String(task.column_id);
      paint();
      flash(err.message);
    }
  });

  // Changement de priorité → PUT /api/tasks/{task}
  selPrio.addEventListener('change', async () => {
    const newPrio = selPrio.value;
    try {
      await apiFetch(`/tasks/${task.id}`, {
        method: 'PUT',
        body: { priority: TasklyFmt.prioApi(newPrio) }
      });
      task.priority = TasklyFmt.prioApi(newPrio);
      paint();
      log(`Priorité changée : ${newPrio}.`);
      flash('Priorité mise à jour.');
    } catch (err) {
      selPrio.value = TasklyFmt.prioLabel(task.priority);
      paint();
      flash(err.message);
    }
  });

  // Modifier la tâche (modale) → PUT /api/tasks/{task}
  editBtn.addEventListener('click', () => {
    clearFormError(editForm);
    editForm.classList.remove('was-validated');
    document.getElementById('eTitle').value = task.title || '';
    document.getElementById('eDesc').value = task.description || '';
    document.getElementById('ePrio').value = TasklyFmt.prioLabel(task.priority);
    document.getElementById('eDue').value = task.due_date ? String(task.due_date).slice(0, 10) : '';
    editModal.show();
  });

  editForm.addEventListener('submit', async e => {
    e.preventDefault();
    clearFormError(editForm);
    editForm.classList.add('was-validated');
    if (!editForm.checkValidity()) return;

    const btn = editForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      const updated = await apiFetch(`/tasks/${task.id}`, {
        method: 'PUT',
        body: {
          title: document.getElementById('eTitle').value.trim(),
          description: document.getElementById('eDesc').value.trim() || null,
          priority: TasklyFmt.prioApi(document.getElementById('ePrio').value),
          due_date: document.getElementById('eDue').value || null
        }
      });
      Object.assign(task, updated);
      document.getElementById('tTitle').textContent = task.title;
      document.getElementById('tDesc').textContent = task.description || 'Aucune description renseignée.';
      document.getElementById('pDue').textContent = task.due_date ? TasklyFmt.longDate(task.due_date) : 'Aucune';
      selPrio.value = TasklyFmt.prioLabel(task.priority);
      paint();
      editModal.hide();
      log('Informations de la tâche modifiées.');
      flash('Tâche mise à jour.');
    } catch (err) {
      showFormError(editForm, err.message);
    } finally {
      btn.disabled = false;
    }
  });

  // Supprimer la tâche → DELETE /api/tasks/{task}
  deleteBtn.addEventListener('click', async () => {
    if (!confirm(`Supprimer définitivement la tâche « ${task.title} » ?`)) return;
    try {
      await apiFetch(`/tasks/${task.id}`, { method: 'DELETE' });
      flash('Tâche supprimée.');
      location.href = `board.html?project=${task.project_id}`;
    } catch (err) {
      flash(err.message);
    }
  });

  // Publier un commentaire → POST /api/tasks/{task}/comments
  document.getElementById('commentForm').addEventListener('submit', async e => {
    e.preventDefault();
    const ta = document.getElementById('commentText');
    const text = ta.value.trim();
    if (!text) return;

    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      const created = await apiFetch(`/tasks/${task.id}/comments`, {
        method: 'POST',
        body: { content: text }
      });
      task.comments = [created, ...(task.comments || [])];
      renderComments(task.comments);
      ta.value = '';
      log(`${user?.name || 'Vous'} avez ajouté un commentaire.`);
    } catch (err) {
      flash(err.message);
    } finally {
      btn.disabled = false;
    }
  });

  // Supprimer un commentaire → DELETE /api/comments/{comment}
  document.getElementById('comments').addEventListener('click', async e => {
    const btn = e.target.closest('[data-del-comment]');
    if (!btn) return;
    const cid = Number(btn.dataset.delComment);
    if (!confirm('Supprimer ce commentaire ?')) return;
    try {
      await apiFetch(`/comments/${cid}`, { method: 'DELETE' });
      task.comments = (task.comments || []).filter(c => Number(c.id) !== cid);
      renderComments(task.comments);
      flash('Commentaire supprimé.');
    } catch (err) {
      flash(err.message);
    }
  });

  await load();
})();
