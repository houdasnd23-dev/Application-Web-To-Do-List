let tasks = Store.tasks();
const boardEl = document.getElementById('board');
const fPrio = document.getElementById('fPrio'), fWho = document.getElementById('fWho');

// Remplissage des listes (filtre + formulaire)
MEMBERS.forEach(m => { fWho.add(new Option(m, m)); document.getElementById('tWho').add(new Option(m, m)); });
COLUMNS.forEach(c => document.getElementById('tCol').add(new Option(c.label, c.key)));

function render() {
  const visible = tasks.filter(t => (!fPrio.value || t.prio === fPrio.value) && (!fWho.value || t.who === fWho.value));
  boardEl.innerHTML = COLUMNS.map(c => columnHTML(c, visible)).join('');
  document.getElementById('taskCount').textContent = `${visible.length} tâche${visible.length > 1 ? 's' : ''}`;
  bindDnD();
}

/* ---------- Glisser-déposer (HTML5) ---------- */
let dragId = null;
function bindDnD() {
  boardEl.querySelectorAll('.kb-card').forEach(card => {
    card.addEventListener('dragstart', e => { dragId = card.dataset.id; card.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
    card.addEventListener('dragend', () => { card.classList.remove('dragging'); boardEl.querySelectorAll('.drag-over').forEach(c => c.classList.remove('drag-over')); });
  });
  boardEl.querySelectorAll('.kb-col').forEach(col => {
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('drag-over'); });
    col.addEventListener('dragleave', e => { if (!col.contains(e.relatedTarget)) col.classList.remove('drag-over'); });
    col.addEventListener('drop', e => {
      e.preventDefault(); col.classList.remove('drag-over');
      const t = tasks.find(x => x.id === dragId);
      if (!t || t.status === col.dataset.col) return;
      t.status = col.dataset.col;
      if (t.status === 'done') { t.due = ''; }
      Store.save(tasks); stamp(); render();
    });
  });
  boardEl.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => openModal(b.dataset.add)));
}

function stamp() {
  document.getElementById('lastUpdate').textContent = 'aujourd’hui à ' + new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

/* ---------- Nouvelle tâche ---------- */
const modalEl = document.getElementById('taskModal');
const modal = new bootstrap.Modal(modalEl);
const form = document.getElementById('taskForm');
function openModal(col) { form.reset(); form.classList.remove('was-validated'); document.getElementById('tCol').value = col; modal.show(); }
document.getElementById('newTaskBtn').addEventListener('click', () => openModal('todo'));

form.addEventListener('submit', e => {
  e.preventDefault(); form.classList.add('was-validated');
  if (!form.checkValidity()) return;
  const due = document.getElementById('tDue').value;
  const t = Store.add({
    title: document.getElementById('tTitle').value.trim(), prio: document.getElementById('tPrio').value,
    who: document.getElementById('tWho').value, status: document.getElementById('tCol').value, comments: 0,
    due: due ? new Date(due).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }) : ''
  });
  tasks = Store.tasks(); modal.hide(); stamp(); render();
});

[fPrio, fWho].forEach(s => s.addEventListener('change', render));
render();
