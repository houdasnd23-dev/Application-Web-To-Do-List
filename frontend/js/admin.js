const USERS_KEY = 'taskly.users.v1';
const DEFAULT_USERS = [
  { name: 'Amine Benali',      mail: 'amine.benali@devweb.fr',      role: 'Chef de projet',     last: 'Il y a 5 min' },
  { name: 'Sara Mansouri',     mail: 'sara.mansouri@devweb.fr',     role: 'Administrateur',     last: 'Il y a 12 min' },
  { name: 'Lina Haddad',       mail: 'lina.haddad@devweb.fr',       role: 'Membre de l’équipe', last: 'Il y a 30 min' },
  { name: 'Yassine El Amrani', mail: 'yassine.elamrani@devweb.fr',  role: 'Membre de l’équipe', last: 'Il y a 1 h' }
];
let users;
try { users = JSON.parse(localStorage.getItem(USERS_KEY)) || structuredClone(DEFAULT_USERS); } catch { users = structuredClone(DEFAULT_USERS); }
const persist = () => { try { localStorage.setItem(USERS_KEY, JSON.stringify(users)); } catch {} };
const roleClass = r => r === 'Chef de projet' ? 'role-chef' : r === 'Administrateur' ? 'role-admin' : 'role-membre';

// Stats issues du tableau
const tasks = Store.tasks(), done = tasks.filter(t => t.status === 'done').length;
document.getElementById('kTasks').textContent = `devWeb · ${tasks.length} tâches`;
document.getElementById('kRate').textContent = Math.round(done / tasks.length * 100) + ' %';
document.getElementById('kRateSub').textContent = `${done} tâches terminées sur ${tasks.length}`;

const rows = document.getElementById('userRows');
const search = document.getElementById('userSearch'), roleFilter = document.getElementById('roleFilter');

function render() {
  const q = search.value.trim().toLowerCase();
  const list = users.map((u, i) => ({ ...u, i })).filter(u =>
    (!roleFilter.value || u.role === roleFilter.value) && (!q || (u.name + u.mail).toLowerCase().includes(q)));
  rows.innerHTML = list.map(u => `<tr>
    <td><div class="fw-semibold">${u.name}</div><div class="text-muted-tk" style="font-size:.65rem">${u.mail}</div></td>
    <td><span class="pill ${roleClass(u.role)} px-3 py-2" style="min-width:150px;text-align:left">${u.role}</span></td>
    <td><span class="pill st-active px-3 py-2">•&nbsp; Actif</span></td>
    <td class="text-muted-tk">${u.last}</td>
    <td><a href="#" class="fw-medium" data-edit="${u.i}">Modifier</a></td></tr>`).join('');
  document.getElementById('noUser').classList.toggle('d-none', list.length > 0);
  document.getElementById('memberCount').textContent = `${users.length} membre${users.length > 1 ? 's' : ''}`;
  document.getElementById('kUsers').textContent = users.length;
}
[search, roleFilter].forEach(el => el.addEventListener('input', render));

// Modifier un rôle
const roleModal = new bootstrap.Modal('#roleModal');
let editing = null;
rows.addEventListener('click', e => {
  const a = e.target.closest('[data-edit]'); if (!a) return;
  e.preventDefault(); editing = +a.dataset.edit;
  document.getElementById('roleWho').textContent = users[editing].name;
  document.getElementById('roleSelect').value = users[editing].role;
  roleModal.show();
});
document.getElementById('roleSave').addEventListener('click', () => {
  users[editing].role = document.getElementById('roleSelect').value;
  persist(); render(); roleModal.hide();
});

// Inviter un utilisateur
const inviteModal = new bootstrap.Modal('#inviteModal');
const inviteForm = document.getElementById('inviteForm');
inviteForm.addEventListener('submit', e => {
  e.preventDefault(); inviteForm.classList.add('was-validated');
  if (!inviteForm.checkValidity()) return;
  users.push({ name: iName.value.trim(), mail: iMail.value.trim(), role: iRole.value, last: 'Invitation envoyée' });
  persist(); render(); inviteModal.hide(); inviteForm.reset(); inviteForm.classList.remove('was-validated');
});
render();
