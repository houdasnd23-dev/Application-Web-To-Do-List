/* Accueil Taskly : Scène 3D et Kanban interactif en 3D */
(function () {
  // 1. Initialisation 3D Three.js + effets tilt magnétiques
  window.Taskly3D?.initHero3D();
  window.Taskly3D?.bindTilt3D('.tilt-3d');

  // Parallaxe douce des cartes flottantes du hero
  const floatCards = [...document.querySelectorAll('.float-card[data-parallax]')];
  if (floatCards.length && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.addEventListener('pointermove', e => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      floatCards.forEach(card => {
        const d = parseFloat(card.dataset.parallax || '12');
        card.style.transform = `translate3d(${(nx * d).toFixed(1)}px, ${(ny * d).toFixed(1)}px, 0)`;
      });
    }, { passive: true });
  }

  // 2. Animation d'apparition au scroll
  const observer = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        en.target.classList.add('is-visible');
        observer.unobserve(en.target);
      }
    });
  }, { threshold: 0.05, rootMargin: '120px 0px' });
  document.querySelectorAll('.reveal-up').forEach(el => observer.observe(el));

  // 3. État du tableau de démo interactif (cloné depuis DEFAULT_TASKS)
  let demoTasks = structuredClone(DEFAULT_TASKS);
  let demoTab = 'board';
  let demoPrioFilter = '';
  let is3DMode = true;
  let dragTaskId = null;

  const demoWin = document.getElementById('demoWin');
  const demoBoard = document.getElementById('demoBoard');
  const demoMainHeading = document.getElementById('demoMainHeading');
  const demoProgressBadge = document.getElementById('demoProgressBadge');

  // Inclinaison 3D de la fenêtre produit au survol
  demoWin.addEventListener('pointermove', e => {
    if (!is3DMode) return;
    const r = demoWin.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    demoWin.style.setProperty('--win-rx', `${(4 - py * 6).toFixed(2)}deg`);
    demoWin.style.setProperty('--win-ry', `${(px * 6).toFixed(2)}deg`);
  });
  demoWin.addEventListener('pointerleave', () => {
    demoWin.style.setProperty('--win-rx', is3DMode ? '4deg' : '0deg');
    demoWin.style.setProperty('--win-ry', '0deg');
  });

  const toggle3DBtn = document.getElementById('toggleDemo3D');
  toggle3DBtn.addEventListener('click', () => {
    is3DMode = !is3DMode;
    toggle3DBtn.classList.toggle('active', is3DMode);
    demoWin.classList.toggle('flat-3d', !is3DMode);
    demoWin.classList.toggle('depth-on', is3DMode);
    demoWin.style.setProperty('--win-rx', is3DMode ? '4deg' : '0deg');
    demoWin.style.setProperty('--win-ry', '0deg');
  });

  document.getElementById('resetDemoBtn').addEventListener('click', () => {
    demoTasks = structuredClone(DEFAULT_TASKS);
    demoPrioFilter = '';
    document.querySelectorAll('#demoPrioFilters .filter-chip').forEach(c => c.classList.toggle('active', c.dataset.prio === ''));
    renderDemo();
  });

  function updateProgressDisplays() {
    const total = demoTasks.length || 1;
    const done = demoTasks.filter(t => t.status === 'done').length;
    const pct = Math.round((done / total) * 100);
    demoProgressBadge.textContent = `${pct} % terminé`;
    document.getElementById('heroLivePct').textContent = `${pct} %`;
    document.getElementById('featProgressCount').textContent = `${done} / ${total}`;
    document.getElementById('featProgressBar').style.width = `${pct}%`;
  }

  function renderDemo() {
    updateProgressDisplays();
    const filtersWrap = document.getElementById('demoPrioFilters');
    filtersWrap.classList.toggle('d-none', demoTab !== 'board');

    if (demoTab === 'overview') {
      demoMainHeading.textContent = 'Synthèse de l’espace devWeb.';
      const counts = {
        todo: demoTasks.filter(t => t.status === 'todo').length,
        doing: demoTasks.filter(t => t.status === 'doing').length,
        review: demoTasks.filter(t => t.status === 'review').length,
        done: demoTasks.filter(t => t.status === 'done').length
      };
      demoBoard.innerHTML = `
        <div class="col-3"><div class="stat"><div class="label">À faire</div><div class="value">${counts.todo}</div><div class="hint">Planifiées</div></div></div>
        <div class="col-3"><div class="stat"><div class="label">En cours</div><div class="value">${counts.doing}</div><div class="hint">Équipe active</div></div></div>
        <div class="col-3"><div class="stat"><div class="label">À valider</div><div class="value">${counts.review}</div><div class="hint warn">Revue attendue</div></div></div>
        <div class="col-3"><div class="stat lime"><div class="label">Terminées</div><div class="value">${counts.done}</div><div class="hint">${Math.round(counts.done / (demoTasks.length || 1) * 100)} % complété</div></div></div>
        <div class="col-12 mt-2"><div class="tk-card" style="padding:14px">
          <div class="d-flex justify-content-between align-items-center mb-2"><strong>Actions rapides</strong><span class="text-muted-tk" style="font-size:.64rem">Basculer vers le tableau pour glisser les cartes</span></div>
          <div class="d-flex gap-2 flex-wrap">
            ${demoTasks.slice(0, 4).map(t => `<span class="pill st-${t.status}">${t.id} · ${t.title}</span>`).join('')}
          </div>
        </div></div>`;
      return;
    }

    if (demoTab === 'mine') {
      demoMainHeading.textContent = 'Tâches assignées à Amine Benali';
      const mine = demoTasks.filter(t => t.who === 'Amine Benali');
      demoBoard.innerHTML = mine.map(t => `<div class="col-6"><div class="kb-card card-pop-3d" data-inspect="${t.id}" style="cursor:pointer">
          <div class="d-flex justify-content-between"><span class="kb-id">${t.id}</span><span class="pill prio-${t.prio}">${t.prio}</span></div>
          <div class="kb-title my-2">${t.title}</div>
          <div class="kb-foot"><span class="pill st-${t.status}">${STATUS_LABEL[t.status]}</span><span>${t.due || 'Terminée'}</span></div>
        </div></div>`).join('');
      bindInspectCards();
      return;
    }

    if (demoTab === 'activity') {
      demoMainHeading.textContent = 'Activité récente de l’équipe';
      demoBoard.innerHTML = `
        <div class="col-12">
          <div class="tk-card" style="padding:18px">
            <div class="activity">
              <small>Aujourd’hui, 10:42</small>
              <p><strong>Sara Mansouri</strong> a ajouté un commentaire sur <strong>WEB-04</strong> (Réaliser les maquettes).</p>
              <small>Aujourd’hui, 09:15</small>
              <p><strong>Amine Benali</strong> a déplacé <strong>WEB-05</strong> vers En cours.</p>
              <small>Hier, 17:20</small>
              <p><strong>Yassine El Amrani</strong> a soumis <strong>WEB-07</strong> en colonne À valider.</p>
              <small>Hier, 14:05</small>
              <p class="mb-0"><strong>Lina Haddad</strong> a finalisé <strong>WEB-03</strong> (Configurer le projet).</p>
            </div>
            <div class="mt-3 pt-3 border-top d-flex gap-2" style="border-color:var(--tk-line)!important">
              <a href="board.html" class="btn btn-tk btn-sm" style="font-size:.7rem">Ouvrir le tableau complet ↗</a>
              <a href="dashboard.html" class="btn btn-tk-light btn-sm" style="font-size:.7rem">Voir la vue d’ensemble ↗</a>
            </div>
          </div>
        </div>`;
      return;
    }

    // Onglet principal : Tableau Kanban 3D interactif
    demoMainHeading.textContent = 'Chaque tâche trouve sa place.';
    const visible = demoTasks.filter(t => !demoPrioFilter || t.prio === demoPrioFilter);
    demoBoard.innerHTML = COLUMNS.map(c => columnHTML(c, visible, { link: false })).join('')
      .replaceAll('col-12 col-md-6 col-xl-3', 'col-3');

    demoBoard.querySelectorAll('.kb-card').forEach((card, i) => {
      card.setAttribute('draggable', 'true');
      card.style.cursor = 'grab';
      card.classList.add('card-pop-3d');
      card.style.animationDelay = `${Math.min(i * 30, 240)}ms`;
      card.addEventListener('dragstart', e => {
        dragTaskId = card.dataset.id;
        card.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', dragTaskId);
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        demoBoard.querySelectorAll('.drag-over').forEach(col => col.classList.remove('drag-over'));
      });
      card.addEventListener('click', () => openInspectModal(card.dataset.id));
    });

    demoBoard.querySelectorAll('.kb-col').forEach(col => {
      col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('drag-over'); });
      col.addEventListener('dragleave', e => { if (!col.contains(e.relatedTarget)) col.classList.remove('drag-over'); });
      col.addEventListener('drop', e => {
        e.preventDefault();
        col.classList.remove('drag-over');
        const t = demoTasks.find(x => x.id === dragTaskId);
        if (!t || t.status === col.dataset.col) return;
        t.status = col.dataset.col;
        if (t.status === 'done') t.due = '';
        renderDemo();
      });
    });
  }

  function bindInspectCards() {
    demoBoard.querySelectorAll('[data-inspect]').forEach(el => {
      el.addEventListener('click', () => openInspectModal(el.dataset.inspect));
    });
  }

  // Modale d'inspection rapide dans la démo
  const dcStatus = document.getElementById('dcStatus');
  COLUMNS.forEach(c => dcStatus.add(new Option(c.label, c.key)));
  let inspectedId = null;

  function openInspectModal(id) {
    const t = demoTasks.find(x => x.id === id);
    if (!t) return;
    inspectedId = id;
    document.getElementById('dcId').textContent = t.id;
    document.getElementById('dcTitle').textContent = t.title;
    dcStatus.value = t.status;
    document.getElementById('dcPrio').value = t.prio;
    document.getElementById('dcMeta').textContent = `Responsable : ${t.who} · Échéance : ${t.due || 'Terminée'}`;
    document.getElementById('dcOpenFull').href = `task.html?id=${encodeURIComponent(t.id)}`;
    bootstrap.Modal.getOrCreateInstance(document.getElementById('demoCardModal')).show();
  }

  document.getElementById('dcSaveBtn').addEventListener('click', () => {
    const t = demoTasks.find(x => x.id === inspectedId);
    if (t) {
      t.status = dcStatus.value;
      t.prio = document.getElementById('dcPrio').value;
      if (t.status === 'done') t.due = '';
      renderDemo();
    }
    bootstrap.Modal.getInstance(document.getElementById('demoCardModal'))?.hide();
  });

  // Navigation des onglets de la démo
  document.querySelectorAll('[data-demo-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      demoTab = btn.dataset.demoTab;
      document.querySelectorAll('[data-demo-tab]').forEach(b => b.classList.toggle('on', b === btn));
      renderDemo();
    });
  });

  // Filtres priorité dans la démo
  document.querySelectorAll('#demoPrioFilters .filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      demoPrioFilter = chip.dataset.prio;
      document.querySelectorAll('#demoPrioFilters .filter-chip').forEach(c => c.classList.toggle('active', c === chip));
      renderDemo();
    });
  });

  // 4. Micro-interactions des cartes fonctionnalités
  const prios = ['Haute', 'Moyenne', 'Basse'];
  let prioIdx = 0;
  document.getElementById('samplePrioBtn')?.addEventListener('click', e => {
    prioIdx = (prioIdx + 1) % prios.length;
    const p = prios[prioIdx];
    const btn = e.currentTarget;
    btn.className = `pill prio-${p} border-0`;
    btn.textContent = (p === 'Haute' ? '↑ ' : '') + p;
  });

  document.getElementById('sampleReplyBtn')?.addEventListener('click', e => {
    const btn = e.currentTarget;
    const validated = btn.dataset.done === '1';
    btn.dataset.done = validated ? '0' : '1';
    btn.textContent = validated ? '@Amine · Valider la revue →' : '✓ Revue validée par Amine';
  });

  // 5. Explorateur 3D des étapes ("Comment ça marche")
  const STEP_DATA = [
    {
      tag: 'ÉTAPE 01 · STRUCTURATION',
      badge: 'Espace prêt',
      title: 'Espace devWeb créé',
      desc: 'Définissez votre objectif, structurez vos colonnes et lancez vos premières tâches en quelques secondes.',
      chips: ['4 colonnes actives', 'Priorités claires']
    },
    {
      tag: 'ÉTAPE 02 · COLLABORATION',
      badge: '4 membres',
      title: 'Équipe alignée & rôles clairs',
      desc: 'Attribuez chaque carte à Amine, Sara, Lina ou Yassine et suivez les mentions et commentaires au même endroit.',
      chips: ['Notifications temps réel', 'Rôles administrés']
    },
    {
      tag: 'ÉTAPE 03 · LIVRAISON 3D',
      badge: 'Drag & Drop',
      title: 'Progression fluide jusqu’à Terminé',
      desc: 'Déplacez les cartes entre colonnes, suivez l’avancement global et gardez une longueur d’avance.',
      chips: ['Vue 3D spatiale', 'Suivi en direct']
    }
  ];

  const previewCard = document.getElementById('step3dPreview');
  document.querySelectorAll('.step-btn').forEach(btn => {
    const activate = () => {
      const idx = parseInt(btn.dataset.step, 10);
      const data = STEP_DATA[idx];
      document.querySelectorAll('.step-btn').forEach(b => b.classList.toggle('active', b === btn));
      previewCard.style.transform = 'rotateY(-14deg) rotateX(8deg) scale(0.97)';
      setTimeout(() => {
        document.getElementById('s3dTag').textContent = data.tag;
        document.getElementById('s3dBadge').textContent = data.badge;
        document.getElementById('s3dTitle').textContent = data.title;
        document.getElementById('s3dDesc').textContent = data.desc;
        document.getElementById('s3dChips').innerHTML = data.chips.map(c => `<span class="pill st-doing">${c}</span>`).join('');
        previewCard.style.transform = '';
      }, 140);
    };
    btn.addEventListener('click', activate);
    btn.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); } });
  });

  // 6. Sélection interactive des rôles
  document.querySelectorAll('[data-role-card]').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('[data-role-card]').forEach(c => {
        c.classList.toggle('active', c === card);
        c.querySelector('.role-bar')?.classList.toggle('on', c === card);
      });
    });
  });

  // 7. Accordéon FAQ interactive
  document.querySelectorAll('#faqAccordion .faq-q').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const isOpen = item.classList.contains('open');
      document.querySelectorAll('#faqAccordion .faq-item').forEach(other => {
        other.classList.remove('open');
        other.querySelector('.faq-q')?.setAttribute('aria-expanded', 'false');
      });
      if (!isOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  renderDemo();
})();
