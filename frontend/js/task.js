const id = new URLSearchParams(location.search).get('id') || 'WEB-04';
const task = Store.find(id) || Store.find('WEB-04');
const hhmm = () => new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

// Remplissage depuis le stockage partagé avec le tableau
document.title = `${task.id} – Taskly`;
document.querySelector('.crumbs').lastChild.textContent = task.id;
document.getElementById('tId').textContent = task.id;
document.getElementById('tTitle').textContent = task.title;
document.getElementById('pWho').textContent = task.who;
document.getElementById('pDue').textContent = task.due ? task.due.replace('nov.', 'novembre 2026').replace('déc.', 'décembre 2026') : 'Terminée';

const selStatus = document.getElementById('selStatus'), selPrio = document.getElementById('selPrio');
COLUMNS.forEach(c => selStatus.add(new Option(c.label, c.key)));
selStatus.value = task.status; selPrio.value = task.prio;
const paint = () => { selStatus.className = 'form-select st-' + selStatus.value; selPrio.className = 'form-select prio-' + selPrio.value; };
paint();

function log(msg) {
  document.getElementById('activity').insertAdjacentHTML('afterbegin', `<small>Aujourd’hui, ${hhmm()}</small><p>${msg}</p>`);
}
selStatus.addEventListener('change', () => { Store.update(task.id, { status: selStatus.value }); paint(); log(`Statut changé : ${STATUS_LABEL[selStatus.value]}.`); });
selPrio.addEventListener('change', () => { Store.update(task.id, { prio: selPrio.value }); paint(); log(`Priorité changée : ${selPrio.value}.`); });

// Critères de validation : compteur « x sur y »
const boxes = [...document.querySelectorAll('.check-row input')];
const crit = () => document.getElementById('critCount').textContent = `${boxes.filter(b => b.checked).length} sur ${boxes.length}`;
boxes.forEach(b => b.addEventListener('change', crit));

// Publier un commentaire
document.getElementById('commentForm').addEventListener('submit', e => {
  e.preventDefault();
  const ta = document.getElementById('commentText');
  const text = ta.value.trim(); if (!text) return;
  const safe = text.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  document.getElementById('comments').insertAdjacentHTML('beforeend',
    `<div class="comment mb-4"><div class="d-flex justify-content-between"><span class="who">Amine Benali</span><span class="when">Aujourd’hui, ${hhmm()}</span></div><p>${safe}</p></div>`);
  const n = document.querySelectorAll('#comments .comment').length;
  document.getElementById('cCount').textContent = n;
  Store.update(task.id, { comments: n });
  log('Amine a ajouté un commentaire.');
  ta.value = '';
});

document.getElementById('editBtn').addEventListener('click', () => document.getElementById('selStatus').focus());
