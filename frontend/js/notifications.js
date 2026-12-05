/* =====================================================================
   notifications.js — Page 08 : Notifications (notifications.html)
   ---------------------------------------------------------------------
   Rôle : afficher la liste groupée par jour (Aujourd'hui / Hier), filtrer
          (Toutes / Non lues), marquer comme lue (clic ou bouton global).
   Données : localStorage 'taskly.notifs.v1' (lu aussi par layout.js pour
             le badge de la barre latérale).
   Dépend de : utils.js (esc, lsGet, lsSet).
   ===================================================================== */

const NOTIF_KEY = 'taskly.notifs.v1';

/* Notifications d'exemple (maquette). Champs :
   id      : identifiant unique
   day     : 'today' | 'yesterday'  (sert au regroupement)
   icon    : classe Bootstrap Icons
   unread  : true = pastille verte visible */
const DEFAULT_NOTIFS = [
  { id: 1, day: 'today',     icon: 'bi-person-check',     title: 'Une tâche vous a été assignée',     text: 'Amine Benali vous a assigné « Finaliser les maquettes » dans devWeb.', when: 'Il y a 12 min', unread: true },
  { id: 2, day: 'today',     icon: 'bi-chat-left-text',   title: 'Nouveau commentaire sur une tâche', text: 'Sara Mansouri a commenté « Authentification ».',                       when: 'Il y a 1 h',    unread: true },
  { id: 3, day: 'yesterday', icon: 'bi-arrow-left-right', title: 'Une tâche a changé de colonne',     text: '« Préparer le dépôt Git » est passée dans En cours.',                  when: 'Hier · 18:28',  unread: true },
  { id: 4, day: 'yesterday', icon: 'bi-folder-plus',      title: 'Vous avez été ajouté à un projet',  text: 'Vous faites maintenant partie de l’équipe devWeb.',                    when: 'Hier · 09:14',  unread: false }
];

let notifs = lsGet(NOTIF_KEY, null) || structuredClone(DEFAULT_NOTIFS);
let filter = 'all';                                  // 'all' ou 'unread'
const list = document.getElementById('notifList');

/** Met à jour le compteur « Non lues (n) » et le badge de la barre latérale. */
function syncBadge() {
  const n = notifs.filter(x => x.unread).length;
  document.getElementById('unreadCount').textContent = n ? `(${n})` : '';
  const badge = document.querySelector('.side-badge'); // créé par layout.js
  if (badge) { if (n) badge.textContent = n; else badge.remove(); }
}

/** Reconstruit toute la liste selon le filtre actif. */
function render() {
  const shown = notifs.filter(n => filter === 'all' || n.unread);
  const groups = [['today', 'AUJOURD’HUI'], ['yesterday', 'HIER']];
  let html = '';
  groups.forEach(([key, label]) => {
    const items = shown.filter(n => n.day === key);
    if (!items.length) return;                       // pas de groupe vide
    html += `<div class="eyebrow muted mb-2 ${html ? 'mt-4' : ''}" style="font-size:.62rem">${label} · ${items.length} NOTIFICATION${items.length > 1 ? 'S' : ''}</div>` +
      items.map(n => `<div class="tk-card d-flex align-items-center gap-3 mb-2" data-id="${n.id}" role="button" tabindex="0" style="padding:14px 18px;height:auto;cursor:pointer">
        <span class="d-inline-flex align-items-center justify-content-center rounded-2" style="width:34px;height:34px;background:var(--tk-col);color:var(--tk-green)"><i class="bi ${n.icon}"></i></span>
        <div class="flex-grow-1"><div class="fw-semibold small">${esc(n.title)}</div><div class="text-muted-tk" style="font-size:.7rem">${esc(n.text)}</div></div>
        <span class="text-muted-tk" style="font-size:.65rem;white-space:nowrap">${esc(n.when)}</span>
        ${n.unread ? '<span class="rounded-circle" style="width:8px;height:8px;background:var(--tk-green)" title="Non lue"></span>' : '<span style="width:8px"></span>'}
      </div>`).join('');
  });
  list.innerHTML = html || '<div class="text-center text-muted-tk small py-5">Aucune notification à afficher.</div>';
  syncBadge();
}

/** Marque UNE notification comme lue (clic ou touche Entrée/Espace sur la carte). */
const markRead = el => {
  const n = notifs.find(x => x.id === +el.dataset.id);
  if (!n) return;
  n.unread = false;
  lsSet(NOTIF_KEY, notifs);
  render();
};

// Délégation d'événements : un seul écouteur pour toutes les cartes (même celles recréées par render()).
list.addEventListener('click', e => { const c = e.target.closest('[data-id]'); if (c) markRead(c); });
list.addEventListener('keydown', e => {              // accessibilité clavier
  if (e.key === 'Enter' || e.key === ' ') { const c = e.target.closest('[data-id]'); if (c) { e.preventDefault(); markRead(c); } }
});

// Bouton « Tout marquer comme lu »
document.getElementById('markAll').addEventListener('click', () => {
  notifs.forEach(n => n.unread = false);
  lsSet(NOTIF_KEY, notifs);
  render();
});

// Onglets « Toutes » / « Non lues »
document.querySelectorAll('#notifTabs a').forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  filter = a.dataset.filter;
  document.querySelectorAll('#notifTabs a').forEach(x => x.classList.toggle('active', x === a));
  render();
}));

// TODO backend : charger via GET /api/notifications et marquer lu via PATCH /api/notifications/:id
//                (ou WebSocket / SSE pour les notifications en temps réel).
render();
