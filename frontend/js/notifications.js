/* =====================================================================
   notifications.js — Page 08 : Notifications connectée à l'API Laravel
   ===================================================================== */
(async function () {
  if (!Auth.requireAuth()) return;

  const list = document.getElementById('notifList');
  let notifs = [];
  let filter = 'all'; // 'all' | 'unread'
  let currentPage = 1;
  let lastPage = 1;

  const TYPE_META = {
    project_added:       { icon: 'bi-folder-plus',     title: 'Vous avez été ajouté à un projet' },
    task_created:        { icon: 'bi-plus-square',     title: 'Nouvelle tâche créée' },
    task_assigned:       { icon: 'bi-person-check',    title: 'Une tâche vous a été assignée' },
    task_status_changed: { icon: 'bi-arrow-left-right',title: 'Une tâche a changé de colonne' },
    comment_added:       { icon: 'bi-chat-left-text',  title: 'Nouveau commentaire sur une tâche' }
  };

  function syncBadge() {
    const unread = notifs.filter(x => !x.read_at).length;
    document.getElementById('unreadCount').textContent = unread ? `(${unread})` : '';
    window.TasklyLayout?.refreshUnreadBadge();
  }

  function render() {
    const shown = notifs.filter(n => filter === 'all' || !n.read_at);
    const groups = [
      ['today', 'AUJOURD’HUI'],
      ['yesterday', 'HIER'],
      ['older', 'PLUS ANCIENNES']
    ];

    let html = '';
    groups.forEach(([key, label]) => {
      const items = shown.filter(n => TasklyFmt.dayGroup(n.created_at) === key);
      if (!items.length) return;
      html += `<div class="eyebrow muted mb-2 ${html ? 'mt-4' : ''}" style="font-size:.62rem">${label} · ${items.length} NOTIFICATION${items.length > 1 ? 'S' : ''}</div>` +
        items.map(n => {
          const meta = TYPE_META[n.type] || { icon: 'bi-bell', title: 'Notification' };
          const unread = !n.read_at;
          const targetHref = n.data?.task_id
            ? `task.html?id=${n.data.task_id}`
            : (n.data?.project_id ? `board.html?project=${n.data.project_id}` : '');
          return `<div class="tk-card d-flex align-items-center gap-3 mb-2" data-id="${n.id}" role="button" tabindex="0" style="padding:14px 18px;height:auto;cursor:pointer">
            <span class="d-inline-flex align-items-center justify-content-center rounded-2" style="width:34px;height:34px;background:var(--tk-col);color:var(--tk-green)"><i class="bi ${meta.icon}"></i></span>
            <div class="flex-grow-1">
              <div class="fw-semibold small">${esc(meta.title)}</div>
              <div class="text-muted-tk" style="font-size:.7rem">${esc(n.message)}</div>
            </div>
            ${targetHref ? `<a href="${targetHref}" class="btn btn-tk-light btn-sm py-1 px-2" style="font-size:.68rem" onclick="event.stopPropagation()">Voir ↗</a>` : ''}
            <span class="text-muted-tk" style="font-size:.65rem;white-space:nowrap">${esc(TasklyFmt.relTime(n.created_at))}</span>
            ${unread ? '<span class="rounded-circle" style="width:8px;height:8px;background:var(--tk-green)" title="Non lue"></span>' : '<span style="width:8px"></span>'}
          </div>`;
        }).join('');
    });

    if (currentPage < lastPage) {
      html += `<div class="text-center mt-3"><button type="button" class="btn btn-tk-light btn-sm px-4" id="loadMoreNotifs">Charger plus</button></div>`;
    }

    list.innerHTML = html || '<div class="text-center text-muted-tk small py-5">Aucune notification à afficher.</div>';
    syncBadge();
  }

  async function fetchNotifications(page = 1, append = false) {
    try {
      const qs = new URLSearchParams({ page: String(page) });
      if (filter === 'unread') qs.set('unread', '1');
      const res = await apiFetch(`/notifications?${qs.toString()}`);
      const rows = Array.isArray(res?.data) ? res.data : [];
      notifs = append ? [...notifs, ...rows] : rows;
      currentPage = res.current_page || 1;
      lastPage = res.last_page || 1;
      render();
    } catch (err) {
      list.innerHTML = `<div class="text-center text-danger small py-4">${esc(err.message)}</div>`;
    }
  }

  async function markRead(el) {
    const id = Number(el.dataset.id);
    const n = notifs.find(x => Number(x.id) === id);
    if (!n || n.read_at) return;
    try {
      const updated = await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
      n.read_at = updated.read_at || new Date().toISOString();
      render();
    } catch (err) {
      flash(err.message);
    }
  }

  list.addEventListener('click', e => {
    if (e.target.closest('#loadMoreNotifs')) {
      fetchNotifications(currentPage + 1, true);
      return;
    }
    const c = e.target.closest('[data-id]');
    if (c) markRead(c);
  });

  list.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      const c = e.target.closest('[data-id]');
      if (c) { e.preventDefault(); markRead(c); }
    }
  });

  document.getElementById('markAll').addEventListener('click', async () => {
    try {
      await apiFetch('/notifications/read-all', { method: 'PATCH' });
      const nowIso = new Date().toISOString();
      notifs.forEach(n => { if (!n.read_at) n.read_at = nowIso; });
      render();
      flash('Toutes les notifications sont lues.');
    } catch (err) {
      flash(err.message);
    }
  });

  document.querySelectorAll('#notifTabs a').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    filter = a.dataset.filter;
    document.querySelectorAll('#notifTabs a').forEach(x => x.classList.toggle('active', x === a));
    fetchNotifications(1, false);
  }));

  await fetchNotifications(1, false);
})();
