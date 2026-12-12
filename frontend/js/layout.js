/* =====================================================================
   layout.js — Shell commun (barre latérale + barre du haut + garde auth)
   ===================================================================== */
(function () {
  if (!window.Auth || !Auth.requireAuth()) return;

  const b = document.body;
  const page = b.dataset.page;
  const crumbs = (b.dataset.crumbs || '').split('|').filter(Boolean);

  const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  let user = Auth.getUser();
  const getDisplay = u => {
    const full = u?.name || 'Utilisateur';
    const rName = Auth.roleName(u);
    return {
      full,
      short: Auth.shortName(full),
      roleName: rName,
      roleLabel: Auth.roleLabel(rName)
    };
  };

  let disp = getDisplay(user);
  const isMineMode = page === 'board' && new URLSearchParams(location.search).get('mine') === '1';
  const activeKey = isMineMode ? 'tasks' : page;

  const links = [
    { key: 'dashboard', href: 'dashboard.html',     icon: 'bi-grid',                 label: 'Vue d’ensemble' },
    { key: 'board',     href: 'board.html',         icon: 'bi-layout-three-columns', label: 'Mes projets' },
    { key: 'tasks',     href: 'board.html?mine=1',  icon: 'bi-check2-square',        label: 'Mes tâches' },
    { key: 'notifs',    href: 'notifications.html', icon: 'bi-bell',                 label: 'Notifications', badge: true }
  ];

  if (disp.roleName === 'admin' || disp.roleName === 'chef') {
    links.push({ key: 'project-new', href: 'project-new.html', icon: 'bi-folder-plus', label: 'Nouveau projet' });
  }
  if (disp.roleName === 'admin') {
    links.push({ key: 'admin', href: 'admin.html', icon: 'bi-people', label: 'Utilisateurs' });
    links.push({ key: 'admin-projects', href: 'admin-projects.html', icon: 'bi-kanban', label: 'Tous les projets' });
  }
  links.push({ key: 'profile', href: 'profile.html', icon: 'bi-person', label: 'Mon profil' });

  const nav = links.map(l => `<a class="side-link${l.key === activeKey ? ' active' : ''}" href="${l.href}">
      <i class="bi ${l.icon}"></i>${l.label}${l.badge ? '<span class="side-badge d-none" id="sideNotifBadge">0</span>' : ''}</a>`).join('');

  const sidebar = `
    <aside class="sidebar" id="sidebar">
      <a href="index.html" class="brand text-decoration-none">Taskly</a>
      <div class="brand-tag">LE TRAVAIL, EN MOUVEMENT.</div>
      <div class="team-box"><strong id="sideWorkspaceName">Espace Taskly</strong><small id="sideWorkspaceSub">${escHtml(disp.roleLabel)}</small></div>
      <div class="side-label">ESPACE DE TRAVAIL</div>
      ${nav}
      <div class="side-sep"></div>
      <div class="side-label">MES PROJETS</div>
      <div id="sideProjectsList">
        <a class="side-link py-0" style="height:32px" href="board.html"><i class="bi bi-layout-three-columns" style="color:var(--tk-lime)"></i><span class="text-white text-truncate">Chargement…</span></a>
      </div>
      <div class="side-tip"><strong>Un cap commun.</strong><p>Centralisez les tâches,<br>avancez ensemble.</p><a href="dashboard.html">Tableau de bord ↗</a></div>
      <div class="side-user d-flex align-items-center justify-content-between gap-2">
        <div class="min-w-0">
          <strong id="sideUserFull" class="text-truncate">${escHtml(disp.full)}</strong>
          <small id="sideUserRole">${escHtml(disp.roleLabel)}</small>
        </div>
        <button type="button" id="logoutBtn" class="btn btn-sm p-1 border-0" title="Se déconnecter" aria-label="Se déconnecter" style="color:var(--tk-side-text)">
          <i class="bi bi-box-arrow-right fs-6"></i>
        </button>
      </div>
    </aside>
    <div class="sidebar-backdrop" id="backdrop"></div>`;

  const crumbHTML = crumbs.map((c, i) => (i ? '<span class="sep">/</span>' : '') +
    (i < crumbs.length - 1 ? `<a href="board.html">${escHtml(c)}</a>` : `<span>${escHtml(c)}</span>`)).join('');

  const topbar = `
    <header class="topbar">
      <button class="btn btn-light d-lg-none" id="menuBtn" aria-label="Ouvrir le menu"><i class="bi bi-list"></i></button>
      <div class="crumbs" id="topCrumbs">${crumbHTML}</div>
      <label class="top-search"><i class="bi bi-search"></i>
        <input type="search" placeholder="Rechercher une tâche… (Entrée)" id="globalSearch"><kbd>⌘ K</kbd></label>
      <div class="top-actions">
        <a href="notifications.html" class="bell" id="topBell" title="Notifications"><i class="bi bi-bell"></i></a>
        <a href="profile.html" class="top-user text-reset" id="topUserShort">${escHtml(disp.short)}</a>
      </div>
    </header>`;

  const main = document.querySelector('main');
  main.classList.add('app-main');
  const content = document.createElement('div');
  content.className = 'page';
  while (main.firstChild) content.appendChild(main.firstChild);
  main.insertAdjacentHTML('afterbegin', topbar);
  main.appendChild(content);
  b.insertAdjacentHTML('afterbegin', sidebar);

  const sb = document.getElementById('sidebar');
  const bd = document.getElementById('backdrop');
  const toggle = open => { sb.classList.toggle('open', open); bd.classList.toggle('show', open); };
  document.getElementById('menuBtn').addEventListener('click', () => toggle(true));
  bd.addEventListener('click', () => toggle(false));
  document.getElementById('logoutBtn').addEventListener('click', () => Auth.logout());

  // Raccourci ⌘K / Ctrl+K → focus recherche
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      document.getElementById('globalSearch')?.focus();
    }
  });

  // Recherche globale : Entrée → cherche dans les tâches de l'utilisateur et le projet actif
  document.getElementById('globalSearch')?.addEventListener('keydown', async e => {
    if (e.key !== 'Enter') return;
    const q = e.target.value.trim().toLowerCase();
    if (!q) return;
    try {
      const candidates = [];
      const activeId = getActiveProjectId();
      if (activeId) {
        try {
          const proj = await apiFetch(`/projects/${activeId}`);
          (proj.columns || []).forEach(col => (col.tasks || []).forEach(t => candidates.push(t)));
        } catch {}
      }
      try {
        const mine = await apiFetch('/my-tasks');
        if (Array.isArray(mine)) candidates.push(...mine);
      } catch {}

      const found = candidates.find(t =>
        String(t.id) === q ||
        `web-${t.id}`.toLowerCase() === q ||
        String(t.title || '').toLowerCase().includes(q)
      );
      if (found) {
        location.href = `task.html?id=${found.id}`;
      } else if (typeof flash === 'function') {
        flash('Aucune tâche correspondante trouvée.');
      }
    } catch {}
  });

  function setUserDisplay(u) {
    if (!u) return;
    const d = getDisplay(u);
    const fullEl = document.getElementById('sideUserFull');
    const roleEl = document.getElementById('sideUserRole');
    const shortEl = document.getElementById('topUserShort');
    const wsSub = document.getElementById('sideWorkspaceSub');
    if (fullEl) fullEl.textContent = d.full;
    if (roleEl) roleEl.textContent = d.roleLabel;
    if (shortEl) shortEl.textContent = d.short;
    if (wsSub) wsSub.textContent = d.roleLabel;
  }

  function updateBellDot(count) {
    const badge = document.getElementById('sideNotifBadge');
    if (badge) {
      badge.textContent = count;
      badge.classList.toggle('d-none', !count);
    }
    const bell = document.getElementById('topBell');
    if (bell) {
      bell.style.setProperty('--bell-dot', count > 0 ? 'block' : 'none');
      if (count <= 0) bell.classList.add('no-unread');
      else bell.classList.remove('no-unread');
    }
  }

  async function refreshUnreadBadge() {
    try {
      const res = await apiFetch('/notifications/unread-count');
      updateBellDot(Number(res?.count || 0));
    } catch {}
  }

  function setCrumbs(parts) {
    const el = document.getElementById('topCrumbs');
    if (!el) return;
    el.innerHTML = parts.map((c, i) => (i ? '<span class="sep">/</span>' : '') +
      (i < parts.length - 1 ? `<a href="board.html">${escHtml(c)}</a>` : `<span>${escHtml(c)}</span>`)).join('');
  }

  function renderSidebarProjects(projects) {
    const listEl = document.getElementById('sideProjectsList');
    const wsNameEl = document.getElementById('sideWorkspaceName');
    if (!listEl) return;
    if (!Array.isArray(projects) || !projects.length) {
      listEl.innerHTML = `<span class="side-link py-0 text-muted-tk" style="height:32px;font-size:.75rem">Aucun projet</span>`;
      if (wsNameEl) wsNameEl.textContent = 'Espace Taskly';
      return;
    }
    const activeId = getActiveProjectId() || projects[0].id;
    const activeProj = projects.find(p => Number(p.id) === Number(activeId)) || projects[0];
    if (wsNameEl && activeProj) wsNameEl.textContent = `Espace ${activeProj.name}`;

    listEl.innerHTML = projects.slice(0, 3).map(p => {
      const isCurrent = Number(p.id) === Number(activeProj.id);
      return `<a class="side-link py-0" style="height:32px" href="board.html?project=${p.id}">
        <i class="bi bi-layout-three-columns" style="color:${isCurrent ? 'var(--tk-lime)' : 'var(--tk-side-text)'}"></i>
        <span class="${isCurrent ? 'text-white fw-medium' : ''} text-truncate">${escHtml(p.name)}</span>
      </a>`;
    }).join('');
  }

  async function hydrate() {
    const [profRes, unreadRes, projRes] = await Promise.allSettled([
      Auth.refreshUser(),
      apiFetch('/notifications/unread-count'),
      apiFetch('/projects')
    ]);

    if (profRes.status === 'fulfilled') setUserDisplay(profRes.value);
    if (unreadRes.status === 'fulfilled') updateBellDot(Number(unreadRes.value?.count || 0));
    if (projRes.status === 'fulfilled') renderSidebarProjects(projRes.value);
  }

  hydrate();

  window.TasklyLayout = {
    refreshUnreadBadge,
    setUserDisplay,
    setCrumbs,
    renderSidebarProjects
  };
})();
