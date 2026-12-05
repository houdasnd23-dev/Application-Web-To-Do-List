/* =====================================================================
   columns.js — Page 09 : Gestion des colonnes (columns.html)
   ---------------------------------------------------------------------
   Rôle : le Chef de projet renomme, déplace, ajoute, supprime ou
          réinitialise les colonnes du tableau Kanban.
   Règles métier :
     - une colonne contenant des tâches ne peut pas être supprimée ;
     - un tableau garde au moins 2 colonnes ;
     - deux colonnes ne peuvent pas porter le même nom.
   Données : localStorage 'taskly.columns.v1'
   Dépend de : data.js (COLUMNS, Store), utils.js (esc, lsGet, lsSet, flash),
               Bootstrap (modale + menu déroulant).
   LIMITE ACTUELLE : board.js lit encore la liste fixe COLUMNS de data.js.
   Pour que le tableau reflète ces changements, il faudra lui faire lire
   'taskly.columns.v1' (ou l'API) à la place de COLUMNS.
   ===================================================================== */

const COLS_KEY = 'taskly.columns.v1';
// Colonnes : celles enregistrées, sinon les 4 colonnes par défaut de data.js
let cols = lsGet(COLS_KEY, null) || COLUMNS.map(c => ({ key: c.key, label: c.label }));
const tasks = Store.tasks();                         // sert à compter les tâches par colonne

const grid = document.getElementById('colGrid');
const modalEl = document.getElementById('colModal');
const modal = new bootstrap.Modal(modalEl);          // fenêtre « Ajouter / Renommer »
const colForm = document.getElementById('colForm');
const colName = document.getElementById('colName');
let editing = null;                                  // index de la colonne en cours de renommage ; null = on ajoute

const persist = () => lsSet(COLS_KEY, cols);         // sauvegarde après chaque modification

/** Affiche toutes les colonnes (avec leur menu ··· et leurs 2 premières tâches). */
function render() {
  document.getElementById('colCount').textContent = `${cols.length} colonne${cols.length > 1 ? 's' : ''}`;
  grid.innerHTML = cols.map((c, i) => {
    const list = tasks.filter(t => t.status === c.key);   // tâches de cette colonne
    return `<div class="col-12 col-md-6 col-xl-3"><div class="kb-col">
      <div class="kb-head"><span class="kb-dot" style="--dot:#2f7158"></span>${esc(c.label)}
        <div class="dropdown ms-auto"><button class="kb-more btn p-0 border-0" data-bs-toggle="dropdown" aria-label="Actions de la colonne ${esc(c.label)}">···</button>
          <ul class="dropdown-menu dropdown-menu-end" style="font-size:.78rem">
            <li><button class="dropdown-item" data-act="rename" data-i="${i}">Renommer</button></li>
            <li><button class="dropdown-item ${i === 0 ? 'disabled' : ''}" data-act="left" data-i="${i}">Déplacer à gauche</button></li>
            <li><button class="dropdown-item ${i === cols.length - 1 ? 'disabled' : ''}" data-act="right" data-i="${i}">Déplacer à droite</button></li>
            <li><hr class="dropdown-divider"></li>
            <li><button class="dropdown-item text-danger" data-act="del" data-i="${i}">Supprimer</button></li>
          </ul></div></div>
      <div class="text-muted-tk mb-2" style="font-size:.65rem">${list.length} tâche${list.length > 1 ? 's' : ''}</div>
      <div class="kb-body">${list.slice(0, 2).map(t => `<div class="kb-card"><div class="kb-title">${esc(t.title)}</div><span class="kb-id">${esc(t.id)}</span></div>`).join('')}</div>
      <a class="kb-add" href="board.html">+&nbsp; Ajouter une tâche</a>
    </div></div>`;
  }).join('');
}

/* ---------- Actions du menu ··· (délégation d'événements sur la grille) ---------- */
grid.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const i = +b.dataset.i;                            // index de la colonne concernée
  const act = b.dataset.act;

  if (act === 'rename') {                            // ouvre la modale pré-remplie
    editing = i; colName.value = cols[i].label;
    document.getElementById('colModalTitle').textContent = 'Renommer la colonne';
    colForm.classList.remove('was-validated'); modal.show();
  }
  if (act === 'left'  && i > 0)               { [cols[i - 1], cols[i]] = [cols[i], cols[i - 1]]; persist(); render(); } // échange avec la voisine
  if (act === 'right' && i < cols.length - 1) { [cols[i + 1], cols[i]] = [cols[i], cols[i + 1]]; persist(); render(); }
  if (act === 'del') {
    if (tasks.some(t => t.status === cols[i].key)) return flash('Videz d’abord la colonne avant de la supprimer.');
    if (cols.length <= 2) return flash('Un tableau doit garder au moins 2 colonnes.');
    if (!confirm(`Supprimer la colonne « ${cols[i].label} » ?`)) return;   // action sensible : confirmation
    cols.splice(i, 1); persist(); render();
  }
});

/* ---------- Boutons de la barre d'outils ---------- */
document.getElementById('addCol').addEventListener('click', () => {
  editing = null; colForm.reset(); colForm.classList.remove('was-validated');
  document.getElementById('colModalTitle').textContent = 'Ajouter une colonne';
  modal.show();
});
document.getElementById('resetCols').addEventListener('click', () => {
  if (!confirm('Rétablir les colonnes par défaut ?')) return;
  cols = COLUMNS.map(c => ({ key: c.key, label: c.label })); persist(); render();
});

/* ---------- Validation du nom (unique, insensible à la casse) ---------- */
colName.addEventListener('input', () => {
  const v = colName.value.trim().toLowerCase();
  const dup = cols.some((c, i) => i !== editing && c.label.toLowerCase() === v); // ignore la colonne qu'on renomme
  colName.setCustomValidity(dup ? 'dup' : '');
  document.getElementById('colErr').textContent = dup ? 'Ce nom existe déjà.' : 'Donnez un nom à la colonne.';
});

/* ---------- Enregistrement (ajout ou renommage) ---------- */
colForm.addEventListener('submit', e => {
  e.preventDefault();
  colName.dispatchEvent(new Event('input'));         // force la vérification du doublon
  colForm.classList.add('was-validated');
  if (!colForm.checkValidity() || !colName.value.trim()) return;

  const label = colName.value.trim();
  if (editing === null) cols.push({ key: 'col-' + Date.now(), label }); // clé unique générée pour une nouvelle colonne
  else cols[editing].label = label;
  // TODO backend : POST /api/projects/:id/columns (ajout) ou PATCH .../columns/:colId (renommer / réordonner)
  persist(); render(); modal.hide();
});

render();
