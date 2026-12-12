/* =====================================================================
   api.js — Client API Laravel + gestion de session Sanctum (Taskly)
   ===================================================================== */
(function (global) {
  const DEFAULT_API =
    location.protocol.startsWith('http') && location.port === '8000'
      ? `${location.origin}/api`
      : 'http://127.0.0.1:8000/api';

  const API_BASE = (localStorage.getItem('taskly.api_url') || DEFAULT_API).replace(/\/+$/, '');

  const TOKEN_KEY = 'taskly.token';
  const USER_KEY = 'taskly.user';
  const PROJECT_KEY = 'taskly.project_id';

  const Auth = {
    getToken() {
      return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || null;
    },
    getUser() {
      const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
      if (!raw) return null;
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    },
    setSession(token, user, remember = true) {
      this.clearSession();
      const store = remember ? localStorage : sessionStorage;
      if (token) store.setItem(TOKEN_KEY, token);
      if (user) store.setItem(USER_KEY, JSON.stringify(user));
    },
    setUser(user) {
      const store = localStorage.getItem(TOKEN_KEY) ? localStorage : sessionStorage;
      if (user) store.setItem(USER_KEY, JSON.stringify(user));
    },
    clearSession() {
      [localStorage, sessionStorage].forEach(s => {
        s.removeItem(TOKEN_KEY);
        s.removeItem(USER_KEY);
      });
      localStorage.removeItem(PROJECT_KEY);
    },
    isAuthenticated() {
      return Boolean(this.getToken());
    },
    requireAuth() {
      if (!this.getToken()) {
        location.replace('login.html');
        return false;
      }
      return true;
    },
    async refreshUser() {
      const user = await apiFetch('/profile');
      this.setUser(user);
      return user;
    },
    async logout() {
      try {
        if (this.getToken()) {
          await apiFetch('/logout', { method: 'POST', skipAuthRedirect: true });
        }
      } catch {
        // Ignorer les erreurs si le token est déjà expiré/révoqué
      } finally {
        this.clearSession();
        location.replace('login.html');
      }
    },
    roleName(user) {
      if (!user) return 'membre';
      return typeof user.role === 'string' ? user.role : (user.role?.name || 'membre');
    },
    roleLabel(role) {
      const r = typeof role === 'string' ? role : (role?.name || 'membre');
      return {
        admin: 'Administrateur',
        chef: 'Chef de projet',
        membre: 'Membre de l’équipe'
      }[r] || 'Membre de l’équipe';
    },
    shortName(name) {
      const parts = String(name || 'Utilisateur').trim().split(/\s+/);
      if (parts.length <= 1) return parts[0];
      return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
    },
    firstName(name) {
      return String(name || 'Utilisateur').trim().split(/\s+/)[0];
    },
    canManageProject(user, project) {
      if (!user || !project) return false;
      const role = this.roleName(user);
      if (role === 'admin') return true;
      return role === 'chef' && Number(project.created_by) === Number(user.id);
    }
  };

  async function apiFetch(endpoint, options = {}) {
    const { skipAuthRedirect = false, headers = {}, body, ...rest } = options;
    const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

    const reqHeaders = {
      Accept: 'application/json',
      ...headers
    };

    const token = Auth.getToken();
    if (token) {
      reqHeaders.Authorization = `Bearer ${token}`;
    }

    let payload = body;
    if (body && typeof body === 'object' && !(body instanceof FormData)) {
      reqHeaders['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }

    let res;
    try {
      res = await fetch(url, {
        ...rest,
        headers: reqHeaders,
        body: payload
      });
    } catch {
      const err = new Error(`Impossible de joindre le serveur API (${API_BASE}). Vérifiez que le backend Laravel est démarré.`);
      err.status = 0;
      throw err;
    }

    let data = null;
    const text = await res.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { message: text };
      }
    }

    if (res.status === 401 && !skipAuthRedirect) {
      Auth.clearSession();
      if (!/login\.html$|register\.html$/i.test(location.pathname)) {
        location.replace('login.html?expired=1');
      }
    }

    if (!res.ok) {
      let msg = data?.message || `Erreur HTTP ${res.status}`;
      if (res.status === 429) {
        msg = 'Trop de tentatives. Veuillez patienter une minute avant de réessayer.';
      } else if (res.status === 422 && data?.errors) {
        const firstField = Object.values(data.errors)[0];
        if (Array.isArray(firstField) && firstField[0]) {
          msg = firstField[0];
        }
      }
      const err = new Error(msg);
      err.status = res.status;
      err.errors = data?.errors || null;
      err.data = data;
      throw err;
    }

    return data;
  }

  const TasklyFmt = {
    prioLabel(p) {
      const v = String(p || 'moyenne').toLowerCase();
      return { haute: 'Haute', moyenne: 'Moyenne', basse: 'Basse' }[v] || 'Moyenne';
    },
    prioApi(p) {
      const v = String(p || 'Moyenne').toLowerCase();
      return ['haute', 'moyenne', 'basse'].includes(v) ? v : 'moyenne';
    },
    colStyleKey(name) {
      const n = String(name || '').toLowerCase();
      if (n.includes('termin') || n.includes('fait') || n.includes('done')) return 'done';
      if (n.includes('cours') || n.includes('doing')) return 'doing';
      if (n.includes('valid') || n.includes('revu') || n.includes('review')) return 'review';
      return 'todo';
    },
    colDotColor(name) {
      const k = this.colStyleKey(name);
      return { todo: '#87958a', doing: '#2f7158', review: '#b5863c', done: '#2f7158' }[k] || '#87958a';
    },
    isDoneCol(name) {
      return this.colStyleKey(name) === 'done';
    },
    shortDate(iso) {
      if (!iso) return '';
      const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
    },
    longDate(iso) {
      if (!iso) return '';
      const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
    },
    dateRange(start, end) {
      if (!start && !end) return 'Dates non définies';
      if (start && end) return `${this.shortDate(start)} – ${this.longDate(end)}`;
      return start ? `Début : ${this.longDate(start)}` : `Fin : ${this.longDate(end)}`;
    },
    dayGroup(iso) {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return 'older';
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const diffDays = Math.round((today - target) / 86400000);
      if (diffDays <= 0) return 'today';
      if (diffDays === 1) return 'yesterday';
      return 'older';
    },
    relTime(iso) {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
      if (diffMin < 1) return 'À l’instant';
      if (diffMin < 60) return `Il y a ${diffMin} min`;
      const hm = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const grp = this.dayGroup(iso);
      if (grp === 'today') return `Aujourd’hui, ${hm}`;
      if (grp === 'yesterday') return `Hier · ${hm}`;
      return `${this.shortDate(iso)} · ${hm}`;
    }
  };

  function getActiveProjectId() {
    const q = new URLSearchParams(location.search).get('project');
    if (q && /^\d+$/.test(q)) {
      localStorage.setItem(PROJECT_KEY, q);
      return Number(q);
    }
    const saved = localStorage.getItem(PROJECT_KEY);
    return saved && /^\d+$/.test(saved) ? Number(saved) : null;
  }

  function setActiveProjectId(id) {
    if (id) localStorage.setItem(PROJECT_KEY, String(id));
  }

  async function resolveActiveProject(projectsList) {
    const projects = projectsList || await apiFetch('/projects');
    if (!Array.isArray(projects) || !projects.length) return { projects: [], project: null };
    const wanted = getActiveProjectId();
    const match = projects.find(p => Number(p.id) === Number(wanted)) || projects[0];
    setActiveProjectId(match.id);
    return { projects, project: match };
  }

  function showFormError(container, msg) {
    if (!container) return;
    let box = container.querySelector('.tk-api-error');
    if (!box) {
      box = document.createElement('div');
      box.className = 'alert alert-danger py-2 px-3 small mb-3 tk-api-error';
      box.setAttribute('role', 'alert');
      const btn = container.querySelector('button[type="submit"], button.btn-tk');
      if (btn && btn.parentElement === container) {
        container.insertBefore(box, btn);
      } else {
        container.prepend(box);
      }
    }
    box.textContent = msg;
    box.classList.remove('d-none');
  }

  function clearFormError(container) {
    const box = container?.querySelector('.tk-api-error');
    if (box) box.classList.add('d-none');
  }

  global.API_BASE = API_BASE;
  global.Auth = Auth;
  global.apiFetch = apiFetch;
  global.TasklyFmt = TasklyFmt;
  global.getActiveProjectId = getActiveProjectId;
  global.setActiveProjectId = setActiveProjectId;
  global.resolveActiveProject = resolveActiveProject;
  global.showFormError = showFormError;
  global.clearFormError = clearFormError;
})(window);
