/* [MODIF. pages 06-11] Ajouts : lien « Notifications » (notifications.html) avec badge = nombre de non lues,
   lien « Mon profil » (profile.html), cloche de la barre du haut cliquable. Le reste est inchangé.

   Injecte la barre latérale + la barre du haut sur les pages 02 à 05.
   Chaque page déclare : <body data-page="dashboard|board|admin" data-crumbs="Projets|devWeb" data-user="Amine B.|Chef de projet|Amine Benali"> */
(function () {
  const b = document.body;
  const page = b.dataset.page;
  const crumbs = (b.dataset.crumbs || '').split('|').filter(Boolean);
  const [short, role, full] = (b.dataset.user || 'Amine B.|Chef de projet|Amine Benali').split('|');

  // Nombre de notifications non lues (partagé avec notifications.html)
  let unread = 3;
  try { const n = JSON.parse(localStorage.getItem('taskly.notifs.v1')); if (Array.isArray(n)) unread = n.filter(x => x.unread).length; } catch {}

  const links = [
    { key: 'dashboard', href: 'dashboard.html', icon: 'bi-grid',                 label: 'Vue d’ensemble' },
    { key: 'board',     href: 'board.html',     icon: 'bi-layout-three-columns', label: 'Mes projets' },
    { key: 'tasks',     href: 'board.html',     icon: 'bi-check2-square',        label: 'Mes tâches' },
    { key: 'notifs',    href: 'notifications.html', icon: 'bi-bell',            label: 'Notifications', badge: unread },
    { key: 'admin',     href: 'admin.html',     icon: 'bi-people',               label: 'Administration' },
    { key: 'profile',   href: 'profile.html',   icon: 'bi-person',               label: 'Mon profil' }
  ];

  const nav = links.map(l => `<a class="side-link${l.key === page ? ' active' : ''}" href="${l.href}">
      <i class="bi ${l.icon}"></i>${l.label}${l.badge ? `<span class="side-badge">${l.badge}</span>` : ''}</a>`).join('');

  const sidebar = `
    <aside class="sidebar" id="sidebar">
      <a href="index.html" class="brand text-decoration-none">Taskly</a>
      <div class="brand-tag">LE TRAVAIL, EN MOUVEMENT.</div>
      <div class="team-box"><strong>Espace devWeb</strong><small>Équipe de développement</small></div>
      <div class="side-label">ESPACE DE TRAVAIL</div>
      ${nav}
      <div class="side-sep"></div>
      <div class="side-label">PROJET FAVORI</div>
      <a class="side-link py-0" style="height:32px" href="board.html"><i class="bi bi-layout-three-columns" style="color:var(--tk-lime)"></i><span class="text-white">devWeb</span></a>
      <div class="side-tip"><strong>Un cap commun.</strong><p>Centralisez les tâches,<br>avancez ensemble.</p><a href="#">Voir le guide ↗</a></div>
      <a class="side-link" href="#"><i class="bi bi-question-circle"></i>Aide et ressources</a>
      <div class="side-user"><strong>${full}</strong><small>${role}</small></div>
    </aside>
    <div class="sidebar-backdrop" id="backdrop"></div>`;

  const crumbHTML = crumbs.map((c, i) => (i ? '<span class="sep">/</span>' : '') +
    (i < crumbs.length - 1 ? `<a href="#">${c}</a>` : c)).join('');

  const topbar = `
    <header class="topbar">
      <button class="btn btn-light d-lg-none" id="menuBtn" aria-label="Ouvrir le menu"><i class="bi bi-list"></i></button>
      <div class="crumbs">${crumbHTML}</div>
      <label class="top-search"><i class="bi bi-search"></i>
        <input type="search" placeholder="Rechercher un projet, une tâche…" id="globalSearch"><kbd>⌘ K</kbd></label>
      <div class="top-actions"><a href="notifications.html" class="bell"><i class="bi bi-bell"></i></a><span class="top-user">${short}</span></div>
    </header>`;

  const main = document.querySelector('main');
  main.classList.add('app-main');
  const content = document.createElement('div');
  content.className = 'page';
  while (main.firstChild) content.appendChild(main.firstChild);
  main.insertAdjacentHTML('afterbegin', topbar);
  main.appendChild(content);
  b.insertAdjacentHTML('afterbegin', sidebar);

  const sb = document.getElementById('sidebar'), bd = document.getElementById('backdrop');
  const toggle = open => { sb.classList.toggle('open', open); bd.classList.toggle('show', open); };
  document.getElementById('menuBtn').addEventListener('click', () => toggle(true));
  bd.addEventListener('click', () => toggle(false));

  // Raccourci ⌘K / Ctrl+K → focus recherche
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); document.getElementById('globalSearch')?.focus(); }
  });
  // Recherche globale : Entrée → ouvre la tâche correspondante
  document.getElementById('globalSearch')?.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const q = e.target.value.trim().toLowerCase();
    const t = Store.tasks().find(t => t.id.toLowerCase() === q || t.title.toLowerCase().includes(q));
    if (t) location.href = 'task.html?id=' + t.id;
  });
})();
