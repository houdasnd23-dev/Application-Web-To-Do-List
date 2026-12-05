/* Données + stockage local partagés par toutes les pages */
const COLUMNS = [
  { key: 'todo',   label: 'À faire',   dot: '#87958a' },
  { key: 'doing',  label: 'En cours',  dot: '#2f7158' },
  { key: 'review', label: 'À valider', dot: '#b5863c' },
  { key: 'done',   label: 'Terminé',   dot: '#2f7158' }
];
const STATUS_LABEL = { todo: 'À faire', doing: 'En cours', review: 'À valider', done: 'Terminé' };
const MEMBERS = ['Amine Benali', 'Sara Mansouri', 'Lina Haddad', 'Yassine El Amrani'];

const DEFAULT_TASKS = [
  { id: 'WEB-09', title: 'Mettre en place l’authentification', prio: 'Haute',   who: 'Amine Benali',      due: '03 déc.', comments: 2, status: 'todo' },
  { id: 'WEB-10', title: 'Intégrer les interfaces au backend', prio: 'Moyenne', who: 'Lina Haddad',       due: '07 déc.', comments: 2, status: 'todo' },
  { id: 'WEB-11', title: 'Tester et corriger l’application',   prio: 'Haute',   who: 'Yassine El Amrani', due: '10 déc.', comments: 2, status: 'todo' },
  { id: 'WEB-04', title: 'Réaliser les maquettes',             prio: 'Haute',   who: 'Sara Mansouri',     due: '27 nov.', comments: 2, status: 'doing' },
  { id: 'WEB-05', title: 'Développer le backend CRUD',         prio: 'Haute',   who: 'Amine Benali',      due: '30 nov.', comments: 2, status: 'doing' },
  { id: 'WEB-06', title: 'Construire le frontend',             prio: 'Moyenne', who: 'Lina Haddad',       due: '02 déc.', comments: 2, status: 'doing' },
  { id: 'WEB-07', title: 'Valider la structure des données',   prio: 'Moyenne', who: 'Yassine El Amrani', due: '27 nov.', comments: 2, status: 'review' },
  { id: 'WEB-08', title: 'Relire le plan de tests',            prio: 'Basse',   who: 'Sara Mansouri',     due: '30 nov.', comments: 2, status: 'review' },
  { id: 'WEB-01', title: 'Concevoir l’application',            prio: 'Haute',   who: 'Amine Benali',      due: '', comments: 0, status: 'done' },
  { id: 'WEB-02', title: 'Initialiser la base de données',     prio: 'Haute',   who: 'Yassine El Amrani', due: '', comments: 0, status: 'done' },
  { id: 'WEB-03', title: 'Configurer le projet',               prio: 'Moyenne', who: 'Lina Haddad',       due: '', comments: 0, status: 'done' },
  { id: 'WEB-12', title: 'Préparer le dépôt Git',              prio: 'Basse',   who: 'Sara Mansouri',     due: '', comments: 0, status: 'done' }
];

const Store = {
  KEY: 'taskly.tasks.v1',
  tasks() {
    try { return JSON.parse(localStorage.getItem(this.KEY)) || structuredClone(DEFAULT_TASKS); }
    catch { return structuredClone(DEFAULT_TASKS); }
  },
  save(list) { try { localStorage.setItem(this.KEY, JSON.stringify(list)); } catch {} },
  find(id) { return this.tasks().find(t => t.id === id); },
  update(id, patch) { const l = this.tasks(); const t = l.find(x => x.id === id); if (t) Object.assign(t, patch); this.save(l); },
  add(task) {
    const l = this.tasks();
    const n = Math.max(...l.map(t => parseInt(t.id.split('-')[1], 10))) + 1;
    task.id = 'WEB-' + String(n).padStart(2, '0');
    l.push(task); this.save(l); return task;
  },
  reset() { try { localStorage.removeItem(this.KEY); } catch {} }
};

/* Rendu d’une carte du tableau (utilisé par l’accueil et le tableau du projet) */
function cardHTML(t, { link = true } = {}) {
  const tag = link ? 'a' : 'div';
  const href = link ? ` href="task.html?id=${t.id}"` : '';
  const foot = t.status === 'done'
    ? `<span class="kb-done-flag"><i class="bi bi-check2"></i>&nbsp; Terminée</span>`
    : `<span>${t.due || '—'}</span><span>${t.comments} commentaire${t.comments > 1 ? 's' : ''}</span>`;
  return `<${tag} class="kb-card${t.id === 'WEB-04' ? ' highlight' : ''}"${href} draggable="${link}" data-id="${t.id}">
    <div class="d-flex justify-content-between align-items-start">
      <span class="kb-id">${t.id}</span><span class="pill prio-${t.prio}">${t.prio}</span>
    </div>
    <div class="kb-title">${t.title}</div>
    <div class="kb-foot mb-1"><span>${t.who}</span></div>
    <div class="kb-foot">${foot}</div>
  </${tag}>`;
}

function columnHTML(col, tasks, { link = true } = {}) {
  const list = tasks.filter(t => t.status === col.key);
  return `<div class="col-12 col-md-6 col-xl-3">
    <div class="kb-col" data-col="${col.key}">
      <div class="kb-head"><span class="kb-dot" style="--dot:${col.dot}"></span>${col.label}
        <span class="kb-count">${list.length}</span><span class="kb-more">···</span></div>
      <div class="kb-body">${list.map(t => cardHTML(t, { link })).join('')}</div>
      ${link ? `<button class="kb-add" data-add="${col.key}" type="button">+&nbsp; Ajouter une tâche</button>` : ''}
    </div></div>`;
}
