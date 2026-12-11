/* =====================================================================
   project-new.js — Page 10 : Créer un projet connecté à l'API Laravel
   ===================================================================== */
(async function () {
  if (!Auth.requireAuth()) return;

  const user = Auth.getUser();
  const role = Auth.roleName(user);
  const form = document.getElementById('projForm');
  const prName = document.getElementById('prName');
  const prStart = document.getElementById('prStart');
  const prEnd = document.getElementById('prEnd');
  const memberIn = document.getElementById('prMember');
  const chipsEl = document.getElementById('chips');
  const colChipsEl = document.getElementById('colChips');
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (role !== 'admin' && role !== 'chef') {
    showFormError(form, 'Seuls les administrateurs et chefs de projet peuvent créer un projet.');
    form.querySelector('button[type="submit"], button.btn-tk')?.setAttribute('disabled', 'disabled');
  }

  let members = []; // emails des membres à ajouter (le créateur est ajouté automatiquement par le serveur)
  const colsAvail = COLUMNS.map(c => ({ ...c, on: true }));

  // Suggestions d'e-mails depuis l'API (/users si admin, sinon membres des projets existants)
  async function loadMemberSuggestions() {
    const suggestions = new Map();
    try {
      if (role === 'admin') {
        const res = await apiFetch('/users');
        (res.data || []).forEach(u => {
          if (u.email && u.email !== user?.email) suggestions.set(u.email, u.name);
        });
      } else {
        const projs = await apiFetch('/projects');
        const details = await Promise.all((projs || []).slice(0, 5).map(p => apiFetch(`/projects/${p.id}`).catch(() => null)));
        details.forEach(p => {
          (p?.members || []).forEach(m => {
            if (m.email && m.email !== user?.email) suggestions.set(m.email, m.name);
          });
        });
      }
    } catch {}
    document.getElementById('memberList').innerHTML = [...suggestions.entries()]
      .map(([email, name]) => `<option value="${esc(email)}" label="${esc(name)}">`).join('');
  }

  function renderChips() {
    chipsEl.innerHTML = members.map((m, i) =>
      `<span class="pill st-doing px-2 py-2">${esc(m)} <button type="button" class="btn p-0 border-0 ms-1" data-rm="${i}" aria-label="Retirer ${esc(m)}" style="font-size:.7rem;line-height:1">×</button></span>`
    ).join('') || '<span class="text-muted-tk small">Aucun membre supplémentaire ajouté (vous êtes inclus automatiquement).</span>';
  }

  function addMember() {
    const v = memberIn.value.trim().toLowerCase();
    const err = document.getElementById('memberErr');
    err.textContent = '';
    if (!v) return;
    if (!emailRe.test(v)) {
      err.textContent = 'Saisissez une adresse e-mail valide d’un utilisateur inscrit.';
      return;
    }
    if (user?.email && v === user.email.toLowerCase()) {
      err.textContent = 'Vous êtes déjà le créateur du projet.';
      return;
    }
    if (members.includes(v)) {
      err.textContent = 'Ce membre est déjà dans la liste.';
      return;
    }
    members.push(v);
    memberIn.value = '';
    renderChips();
  }

  document.getElementById('addMember').addEventListener('click', addMember);
  memberIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addMember(); } });
  chipsEl.addEventListener('click', e => {
    const b = e.target.closest('[data-rm]');
    if (b) { members.splice(+b.dataset.rm, 1); renderChips(); }
  });

  function renderCols() {
    colChipsEl.innerHTML = colsAvail.map((c, i) =>
      `<button type="button" class="pill st-${c.key} border-0 px-3 py-2" data-col="${i}" aria-pressed="${c.on}" style="opacity:${c.on ? 1 : .4}">${esc(c.label)}</button>`
    ).join('');
    const on = colsAvail.filter(c => c.on).slice(0, 2);
    document.getElementById('pvCols').innerHTML = on.map((c, i) =>
      `<div class="col-6"><div class="small fw-medium mb-1">${esc(c.label)}</div><div class="bg-white rounded-2 p-2" style="font-size:.65rem">${i ? 'Première étape' : 'Nouvelle tâche'}</div></div>`
    ).join('');
  }

  colChipsEl.addEventListener('click', e => {
    const b = e.target.closest('[data-col]');
    if (!b) return;
    const c = colsAvail[+b.dataset.col];
    if (c.on && colsAvail.filter(x => x.on).length <= 2) return flash('Gardez au moins 2 colonnes.');
    c.on = !c.on;
    renderCols();
  });

  prName.addEventListener('input', () => {
    document.getElementById('pvTitle').textContent = prName.value.trim() || 'Votre projet, votre espace.';
  });

  function checkDates() {
    const bad = prStart.value && prEnd.value && prEnd.value < prStart.value;
    prEnd.setCustomValidity(bad ? 'bad' : '');
    document.getElementById('prEndMsg').textContent = bad ? 'La date de fin doit suivre la date de début.' : 'Choisissez une date de fin.';
  }
  [prStart, prEnd].forEach(el => el.addEventListener('input', checkDates));

  form.addEventListener('submit', async e => {
    e.preventDefault();
    clearFormError(form);
    checkDates();
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;

    const btn = form.querySelector('button[type="submit"], button.btn-tk');
    btn.disabled = true;

    try {
      // 1. Créer le projet (le backend crée À faire, En cours, Terminé par défaut)
      const created = await apiFetch('/projects', {
        method: 'POST',
        body: {
          name: prName.value.trim(),
          description: document.getElementById('prDesc').value.trim() || null,
          start_date: prStart.value || null,
          end_date: prEnd.value || null
        }
      });

      // 2. Ajouter les membres sélectionnés
      const memberErrors = [];
      for (const email of members) {
        try {
          await apiFetch(`/projects/${created.id}/members`, {
            method: 'POST',
            body: { email }
          });
        } catch (mErr) {
          memberErrors.push(`${email} (${mErr.message})`);
        }
      }

      // 3. Synchroniser les colonnes souhaitées (ajouter « À valider » ou retirer une colonne désactivée)
      const wantedLabels = colsAvail.filter(c => c.on).map(c => c.label);
      const createdCols = created.columns || [];
      for (const col of createdCols) {
        if (!wantedLabels.includes(col.name)) {
          await apiFetch(`/columns/${col.id}`, { method: 'DELETE' }).catch(() => {});
        }
      }
      for (const label of wantedLabels) {
        if (!createdCols.some(c => c.name === label)) {
          await apiFetch(`/projects/${created.id}/columns`, {
            method: 'POST',
            body: { name: label }
          }).catch(() => {});
        }
      }

      setActiveProjectId(created.id);
      if (memberErrors.length) {
        flash(`Projet créé. Membres non ajoutés : ${memberErrors.join(', ')}`);
      } else {
        flash('Projet créé.');
      }
      setTimeout(() => { location.href = `board.html?project=${created.id}`; }, 700);
    } catch (err) {
      showFormError(form, err.message);
    } finally {
      btn.disabled = false;
    }
  });

  renderChips();
  renderCols();
  loadMemberSuggestions();
})();
