/* =====================================================================
   utils.js — Outils partagés par les pages 06 à 11 (inscription, profil,
   notifications, colonnes, nouveau projet, administration des projets)
   ---------------------------------------------------------------------
   À charger AVANT le script propre à la page.
   Contenu :
     - esc()      : échappe le HTML (protection contre les injections XSS)
     - lsGet/Set  : lecture/écriture JSON dans localStorage (sans planter)
     - flash()    : petit message de confirmation en bas à droite
     - PROJECTS_KEY / DEFAULT_PROJECTS / getProjects() : liste des projets
   NB : tout est stocké en localStorage pour la maquette. Quand le backend
   sera prêt, remplacer ces appels par des fetch('/api/...').
   ===================================================================== */

/**
 * Échappe les caractères spéciaux HTML.
 * À utiliser sur TOUTE donnée saisie par un utilisateur avant de
 * l'insérer dans innerHTML (sinon : faille XSS).
 */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Lit une valeur JSON dans localStorage ; renvoie `d` (défaut) si absente ou illisible. */
const lsGet = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };

/** Écrit une valeur JSON dans localStorage (ignore l'erreur si le stockage est plein ou bloqué). */
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

/**
 * Affiche un message temporaire (2,6 s) en bas à droite de l'écran.
 * @param {string} msg  Texte à afficher (inséré avec textContent : sans risque XSS)
 */
function flash(msg) {
  const d = document.createElement('div');
  d.setAttribute('role', 'status'); // lu par les lecteurs d'écran
  d.style.cssText = 'position:fixed;right:24px;bottom:24px;z-index:2000;padding:12px 18px;font-size:.8rem;background:#173d36;color:#fff;border-radius:10px;box-shadow:0 12px 28px -12px rgba(0,0,0,.4)';
  d.textContent = msg;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 2600);
}

/* ---------- Projets (utilisés par project-new.js et admin-projects.js) ---------- */

/** Clé localStorage de la liste des projets. */
const PROJECTS_KEY = 'taskly.projects.v1';

/** Projets affichés tant qu'aucun projet n'a été créé/modifié (données de la maquette Figma). */
const DEFAULT_PROJECTS = [
  { name: 'devWeb',             code: 'PRJ-007', lead: 'Amine Benali',      team: 'Développement',       members: 4, status: 'En cours',  pct: 33 },
  { name: 'Portail RH',         code: 'PRJ-003', lead: 'Sara Mansouri',     team: 'Ressources humaines', members: 6, status: 'En cours',  pct: 56 },
  { name: 'Application mobile', code: 'PRJ-001', lead: 'Yassine El Amrani', team: 'Mobile',              members: 5, status: 'À valider', pct: 92 },
  { name: 'Refonte intranet',   code: 'PRJ-006', lead: 'Lina Haddad',       team: 'Infrastructure',      members: 6, status: 'En pause',  pct: 21 }
];

/** Renvoie la liste des projets (copie des valeurs par défaut si rien n'est stocké). */
const getProjects = () => { const p = lsGet(PROJECTS_KEY, null); return Array.isArray(p) ? p : structuredClone(DEFAULT_PROJECTS); };
