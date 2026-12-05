const tasks = Store.tasks();
const count = s => tasks.filter(t => t.status === s).length;
const done = count('done'), total = tasks.length, pct = Math.round(done / total * 100);

// Date du jour (ex. JEUDI 26 NOVEMBRE 2026)
document.getElementById('today').textContent =
  new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase();

// Indicateurs calculés depuis le tableau
document.getElementById('kDone').textContent = `${done} / ${total}`;
document.getElementById('kPct').textContent = `${pct} % du projet réalisé`;
document.getElementById('kDoing').textContent = count('doing');
document.getElementById('kReview').textContent = count('review');
document.getElementById('pPct').textContent = pct + ' %';
document.getElementById('pBar').style.width = pct + '%';

// Tableau « Le travail à suivre » : tâches en cours puis à valider (4 premières)
const follow = tasks.filter(t => ['doing', 'review'].includes(t.status)).slice(0, 4);
document.getElementById('followRows').innerHTML = follow.map(t => `
  <tr style="cursor:pointer" onclick="location.href='task.html?id=${t.id}'">
    <td><span class="id me-4">${t.id}</span><span class="fw-medium">${t.title}</span></td>
    <td class="text-muted-tk">${t.who}</td>
    <td><span class="pill st-${t.status} px-3 py-2">${STATUS_LABEL[t.status]}</span></td>
    <td class="text-muted-tk">${t.due || '—'}</td>
  </tr>`).join('');

// Nouveau projet : maquette
document.getElementById('projectForm').addEventListener('submit', e => {
  e.preventDefault();
  bootstrap.Modal.getInstance(document.getElementById('projectModal')).hide();
});
