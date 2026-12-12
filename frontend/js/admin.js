/* =====================================================================
   admin.js — Administration des utilisateurs connectée à l'API Laravel
   ===================================================================== */
(async function () {
  if (!Auth.requireAuth()) return;

  const currentUser = Auth.getUser();
  if (Auth.roleName(currentUser) !== 'admin') {
    flash('Accès réservé aux administrateurs.');
    setTimeout(() => location.replace('dashboard.html'), 700);
    return;
  }

  const ROLE_ID_BY_LABEL = {
    'Administrateur': 1,
    'Chef de projet': 2,
    'Membre de l’équipe': 3
  };

  const ROLE_CLASS = {
    admin: 'role-admin',
    chef: 'role-chef',
    membre: 'role-membre'
  };

  let users = [];
  const rows = document.getElementById('userRows');
  const search = document.getElementById('userSearch');
  const roleFilter = document.getElementById('roleFilter');
  const roleModal = new bootstrap.Modal('#roleModal');
  const inviteModal = new bootstrap.Modal('#inviteModal');
  const inviteForm = document.getElementById('inviteForm');
  let editingId = null;

  function render() {
    const q = search.value.trim().toLowerCase();
    const list = users.filter(u => {
      const label = Auth.roleLabel(u.role);
      const okRole = !roleFilter.value || label === roleFilter.value;
      const okText = !q || `${u.name} ${u.email}`.toLowerCase().includes(q);
      return okRole && okText;
    });

    rows.innerHTML = list.map(u => {
      const rName = Auth.roleName(u);
      const rLabel = Auth.roleLabel(rName);
      const isSelf = Number(u.id) === Number(currentUser?.id);
      return `<tr>
        <td>
          <div class="fw-semibold">${esc(u.name)} ${isSelf ? '<span class="badge bg-light text-dark ms-1">Vous</span>' : ''}</div>
          <div class="text-muted-tk" style="font-size:.65rem">${esc(u.email)}</div>
        </td>
        <td><span class="pill ${ROLE_CLASS[rName] || 'role-membre'} px-3 py-2" style="min-width:150px;text-align:left">${esc(rLabel)}</span></td>
        <td><span class="pill st-active px-3 py-2">•&nbsp; Actif</span></td>
        <td class="text-muted-tk">${esc(TasklyFmt.relTime(u.updated_at || u.created_at) || '—')}</td>
        <td>
          ${isSelf
            ? '<span class="text-muted-tk small">Compte actif</span>'
            : `<a href="#" class="fw-medium me-3" data-edit="${u.id}">Modifier</a>
               <a href="#" class="fw-medium text-danger" data-del="${u.id}">Supprimer</a>`
          }
        </td>
      </tr>`;
    }).join('');

    document.getElementById('noUser').classList.toggle('d-none', list.length > 0);
    document.getElementById('memberCount').textContent = `${users.length} utilisateur${users.length > 1 ? 's' : ''}`;
    document.getElementById('kUsers').textContent = users.length;
  }

  async function loadAll() {
    try {
      const [dash, firstPage] = await Promise.all([
        apiFetch('/dashboard'),
        apiFetch('/users?page=1')
      ]);

      let all = Array.isArray(firstPage?.data) ? [...firstPage.data] : [];
      const totalPages = firstPage?.last_page || 1;
      if (totalPages > 1) {
        const rest = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, idx) => apiFetch(`/users?page=${idx + 2}`))
        );
        rest.forEach(p => { if (Array.isArray(p?.data)) all.push(...p.data); });
      }
      users = all;

      if (dash) {
        document.getElementById('kUsers').textContent = dash.users_total ?? users.length;
        const byRole = dash.users_by_role || {};
        document.getElementById('kUsersSub').textContent =
          `${byRole.admin || 0} admin · ${byRole.chef || 0} chef(s) · ${byRole.membre || 0} membre(s)`;
        document.getElementById('kProjectsCount').textContent = dash.projects_total ?? 0;
        document.getElementById('kTasks').textContent = `${dash.tasks_total ?? 0} tâches suivies`;
        document.getElementById('kRate').textContent = dash.tasks_total ?? 0;
        document.getElementById('kRateSub').textContent = `Réparties sur ${dash.projects_total ?? 0} projet(s)`;
      }

      render();
    } catch (err) {
      flash(err.message || 'Impossible de charger les utilisateurs.');
    }
  }

  [search, roleFilter].forEach(el => el.addEventListener('input', render));

  // Modifier le rôle ou supprimer un utilisateur
  rows.addEventListener('click', async e => {
    const editLink = e.target.closest('[data-edit]');
    if (editLink) {
      e.preventDefault();
      editingId = Number(editLink.dataset.edit);
      const u = users.find(x => Number(x.id) === editingId);
      if (!u) return;
      document.getElementById('roleWho').textContent = `${u.name} (${u.email})`;
      document.getElementById('roleSelect').value = Auth.roleLabel(u.role);
      roleModal.show();
      return;
    }

    const delLink = e.target.closest('[data-del]');
    if (delLink) {
      e.preventDefault();
      const id = Number(delLink.dataset.del);
      const u = users.find(x => Number(x.id) === id);
      if (!u || !confirm(`Supprimer définitivement le compte de « ${u.name} » ?`)) return;
      try {
        await apiFetch(`/users/${id}`, { method: 'DELETE' });
        users = users.filter(x => Number(x.id) !== id);
        render();
        flash('Utilisateur supprimé.');
      } catch (err) {
        flash(err.message);
      }
    }
  });

  document.getElementById('roleSave').addEventListener('click', async () => {
    const label = document.getElementById('roleSelect').value;
    const roleId = ROLE_ID_BY_LABEL[label];
    if (!editingId || !roleId) return;

    const btn = document.getElementById('roleSave');
    btn.disabled = true;
    try {
      const updated = await apiFetch(`/users/${editingId}/role`, {
        method: 'PUT',
        body: { role_id: roleId }
      });
      const idx = users.findIndex(x => Number(x.id) === editingId);
      if (idx !== -1) users[idx] = updated;
      render();
      roleModal.hide();
      flash('Rôle mis à jour.');
    } catch (err) {
      flash(err.message);
    } finally {
      btn.disabled = false;
    }
  });

  // Créer un utilisateur (POST /api/register puis PUT /api/users/{id}/role si nécessaire)
  inviteForm.addEventListener('submit', async e => {
    e.preventDefault();
    clearFormError(inviteForm);
    inviteForm.classList.add('was-validated');
    if (!inviteForm.checkValidity()) return;

    const name = document.getElementById('iName').value.trim();
    const email = document.getElementById('iMail').value.trim();
    const password = document.getElementById('iPwd').value;
    const roleLabel = document.getElementById('iRole').value;
    const targetRoleId = ROLE_ID_BY_LABEL[roleLabel] || 3;

    const btn = inviteForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      const created = await apiFetch('/register', {
        method: 'POST',
        skipAuthRedirect: true,
        body: {
          name,
          email,
          password,
          password_confirmation: password
        }
      });

      let finalUser = created.user;
      if (targetRoleId !== 3 && finalUser?.id) {
        finalUser = await apiFetch(`/users/${finalUser.id}/role`, {
          method: 'PUT',
          body: { role_id: targetRoleId }
        });
      }

      users.push(finalUser);
      users.sort((a, b) => a.name.localeCompare(b.name));
      render();
      inviteModal.hide();
      inviteForm.reset();
      inviteForm.classList.remove('was-validated');
      flash(`Compte créé pour ${finalUser.name}.`);
    } catch (err) {
      showFormError(inviteForm, err.message);
    } finally {
      btn.disabled = false;
    }
  });

  await loadAll();
})();
