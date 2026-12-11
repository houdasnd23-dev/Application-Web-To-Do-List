/* =====================================================================
   columns.js — Gestion des colonnes connectée à l'API Laravel
   ===================================================================== */
(async function () {
  if (!Auth.requireAuth()) return;

  const user = Auth.getUser();
  const grid = document.getElementById('colGrid');
  const modalEl = document.getElementById('colModal');
  const modal = new bootstrap.Modal(modalEl);
  const colForm = document.getElementById('colForm');
  const colName = document.getElementById('colName');
  const addColBtn = document.getElementById('addCol');
  const projSelect = document.getElementById('colProjSelect');

  let project = null;
  let cols = [];
  let canManage = false;
  let editing = null; // index dans cols, ou null si ajout

  function render() {
    document.getElementById('colCount').textContent = `${cols.length} colonne${cols.length > 1 ? 's' : ''}`;
    if (!cols.length) {
      grid.innerHTML = '<div class="col-12"><div class="tk-card text-center text-muted-tk py-4">Aucune colonne dans ce projet.</div></div>';
      return;
    }

    grid.innerHTML = cols.map((c, i) => {
      const list = c.tasks || [];
      const dot = TasklyFmt.colDotColor(c.name);
      return `<div class="col-12 col-md-6 col-xl-3"><div class="kb-col">
        <div class="kb-head"><span class="kb-dot" style="--dot:${dot}"></span>${esc(c.name)}
          ${canManage ? `<div class="dropdown ms-auto"><button class="kb-more btn p-0 border-0" data-bs-toggle="dropdown" aria-label="Actions de la colonne ${esc(c.name)}">···</button>
            <ul class="dropdown-menu dropdown-menu-end" style="font-size:.78rem">
              <li><button class="dropdown-item" data-act="rename" data-i="${i}">Renommer</button></li>
              <li><button class="dropdown-item ${i === 0 ? 'disabled' : ''}" data-act="left" data-i="${i}">Déplacer à gauche</button></li>
              <li><button class="dropdown-item ${i === cols.length - 1 ? 'disabled' : ''}" data-act="right" data-i="${i}">Déplacer à droite</button></li>
              <li><hr class="dropdown-divider"></li>
              <li><button class="dropdown-item text-danger" data-act="del" data-i="${i}">Supprimer</button></li>
            </ul></div>` : ''}
        </div>
        <div class="text-muted-tk mb-2" style="font-size:.65rem">${list.length} tâche${list.length > 1 ? 's' : ''}</div>
        <div class="kb-body">${list.slice(0, 2).map(t => `<a href="task.html?id=${t.id}" class="kb-card"><div class="kb-title">${esc(t.title)}</div><span class="kb-id">#${t.id}</span></a>`).join('')}</div>
        <a class="kb-add" href="board.html?project=${project.id}">+&nbsp; Ouvrir dans le tableau</a>
      </div></div>`;
    }).join('');
  }

  async function loadProject(projectId) {
    try {
      const projects = await apiFetch('/projects');
      if (!projects.length) {
        document.getElementById('colProjName').textContent = 'Aucun projet';
        grid.innerHTML = '<div class="col-12"><div class="tk-card text-center text-muted-tk py-4">Aucun projet disponible.</div></div>';
        return;
      }

      if (projectId) setActiveProjectId(projectId);
      const { project: activeSummary } = await resolveActiveProject(projects);

      if (projects.length > 1) {
        projSelect.classList.remove('d-none');
        projSelect.innerHTML = projects.map(p =>
          `<option value="${p.id}" ${Number(p.id) === Number(activeSummary.id) ? 'selected' : ''}>${esc(p.name)}</option>`
        ).join('');
      } else {
        projSelect.classList.add('d-none');
      }

      project = await apiFetch(`/projects/${activeSummary.id}`);
      cols = (project.columns || []).sort((a, b) => a.position - b.position);
      canManage = Auth.canManageProject(user, project);

      document.getElementById('colProjName').textContent = project.name;
      document.getElementById('colProjRole').textContent = Auth.roleLabel(user);
      document.getElementById('backToBoardBtn').href = `board.html?project=${project.id}`;
      addColBtn.classList.toggle('d-none', !canManage);
      window.TasklyLayout?.setCrumbs(['Projets', project.name, 'Gestion des colonnes']);

      render();
      if (!canManage) {
        flash('Seul le chef créateur du projet ou un administrateur peut modifier les colonnes.');
      }
    } catch (err) {
      flash(err.message || 'Impossible de charger les colonnes.');
    }
  }

  projSelect.addEventListener('change', e => {
    const id = Number(e.target.value);
    history.replaceState(null, '', `columns.html?project=${id}`);
    loadProject(id);
  });

  grid.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b || !canManage) return;
    const i = +b.dataset.i;
    const act = b.dataset.act;
    const col = cols[i];

    if (act === 'rename') {
      editing = i;
      clearFormError(colForm);
      colName.value = col.name;
      document.getElementById('colModalTitle').textContent = 'Renommer la colonne';
      colForm.classList.remove('was-validated');
      modal.show();
    }

    if ((act === 'left' && i > 0) || (act === 'right' && i < cols.length - 1)) {
      const targetIdx = act === 'left' ? i - 1 : i + 1;
      const other = cols[targetIdx];
      try {
        await Promise.all([
          apiFetch(`/columns/${col.id}`, { method: 'PUT', body: { position: targetIdx } }),
          apiFetch(`/columns/${other.id}`, { method: 'PUT', body: { position: i } })
        ]);
        [cols[i], cols[targetIdx]] = [cols[targetIdx], cols[i]];
        cols[i].position = i;
        cols[targetIdx].position = targetIdx;
        render();
        flash('Ordre mis à jour.');
      } catch (err) {
        flash(err.message);
      }
    }

    if (act === 'del') {
      if ((col.tasks || []).length > 0) return flash('Videz d’abord la colonne avant de la supprimer.');
      if (cols.length <= 2) return flash('Un tableau doit garder au moins 2 colonnes.');
      if (!confirm(`Supprimer la colonne « ${col.name} » ?`)) return;
      try {
        await apiFetch(`/columns/${col.id}`, { method: 'DELETE' });
        cols.splice(i, 1);
        render();
        flash('Colonne supprimée.');
      } catch (err) {
        flash(err.message);
      }
    }
  });

  addColBtn.addEventListener('click', () => {
    editing = null;
    clearFormError(colForm);
    colForm.reset();
    colForm.classList.remove('was-validated');
    document.getElementById('colModalTitle').textContent = 'Ajouter une colonne';
    modal.show();
  });

  colName.addEventListener('input', () => {
    const v = colName.value.trim().toLowerCase();
    const dup = cols.some((c, i) => i !== editing && c.name.toLowerCase() === v);
    colName.setCustomValidity(dup ? 'dup' : '');
    document.getElementById('colErr').textContent = dup ? 'Ce nom existe déjà.' : 'Donnez un nom à la colonne.';
  });

  colForm.addEventListener('submit', async e => {
    e.preventDefault();
    clearFormError(colForm);
    colName.dispatchEvent(new Event('input'));
    colForm.classList.add('was-validated');
    if (!colForm.checkValidity() || !colName.value.trim()) return;

    const label = colName.value.trim();
    const btn = colForm.querySelector('button[type="submit"], button.btn-tk');
    btn.disabled = true;

    try {
      if (editing === null) {
        const created = await apiFetch(`/projects/${project.id}/columns`, {
          method: 'POST',
          body: { name: label }
        });
        created.tasks = [];
        cols.push(created);
        flash('Colonne ajoutée.');
      } else {
        const updated = await apiFetch(`/columns/${cols[editing].id}`, {
          method: 'PUT',
          body: { name: label }
        });
        cols[editing].name = updated.name;
        flash('Colonne renommée.');
      }
      render();
      modal.hide();
    } catch (err) {
      showFormError(colForm, err.message);
    } finally {
      btn.disabled = false;
    }
  });

  await loadProject(getActiveProjectId());
})();
