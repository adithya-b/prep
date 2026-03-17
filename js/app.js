/* ===== APP CORE — ROUTING, GROUPED HOME, GUIDED LEARNING ===== */
const App = (() => {
  const TOPICS_STORAGE_KEY = 'topics_data';
  const STREAK_KEY = 'streak_data';
  let topics = [];
  let currentTopic = null;
  let currentMode = null;

  // Pattern group definitions (order matters)
  const PATTERN_GROUPS = [
    { id: 'grid-dfs-bfs',             icon: 'grid',  label: 'Grid DFS & BFS' },
    { id: 'graph-dfs-bfs',            icon: 'graph', label: 'Graph DFS & BFS' },
    { id: 'topological-sort',         icon: 'topo',  label: 'Topological Sort' },
    { id: 'union-find',               icon: 'uf',    label: 'Union Find' },
    { id: 'shortest-path',            icon: 'sp',    label: 'Shortest Path' },
    { id: 'bipartite-graph-coloring', icon: 'bip',   label: 'Bipartite / Coloring' },
    { id: 'minimum-spanning-tree',    icon: 'mst',   label: 'Min Spanning Tree' }
  ];

  const GROUP_ICONS = {
    grid: '\u25A6', graph: '\u2B21', topo: '\u2193', uf: '\u222A',
    sp: '\u279C', bip: '\u25D0', mst: '\u2042'
  };

  // ===== DATA =====
  async function loadTopics() {
    // 1. Try fetching from server/cache (Service Worker handles offline)
    try {
      const res = await fetch('content/topics.json');
      if (res.ok) {
        topics = await res.json();
        // Also save to localStorage as a backup
        try { localStorage.setItem(TOPICS_STORAGE_KEY, JSON.stringify(topics)); } catch {}
        return;
      }
    } catch (e) {
      console.warn('Fetch failed, trying localStorage:', e);
    }

    // 2. Fallback to localStorage (in case SW cache is also gone)
    const stored = localStorage.getItem(TOPICS_STORAGE_KEY);
    if (stored) {
      try { topics = JSON.parse(stored); return; } catch {}
    }

    // 3. Last resort — embedded topics (for standalone builds)
    if (typeof EMBEDDED_TOPICS !== 'undefined') {
      topics = EMBEDDED_TOPICS;
      return;
    }

    console.error('Could not load topics from any source');
    topics = [];
  }

  function getTopics() { return topics; }
  function getTopicById(id) { return topics.find(t => t.id === id); }

  // ===== STREAK =====
  function getStreak() {
    try {
      const raw = localStorage.getItem(STREAK_KEY);
      if (!raw) return { count: 0, lastDate: null };
      return JSON.parse(raw);
    } catch { return { count: 0, lastDate: null }; }
  }

  function updateStreak() {
    const streak = getStreak();
    const today = new Date().toISOString().slice(0, 10);
    if (streak.lastDate === today) return streak;

    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (streak.lastDate === yesterday) {
      streak.count++;
    } else if (streak.lastDate !== today) {
      streak.count = 1;
    }
    streak.lastDate = today;
    localStorage.setItem(STREAK_KEY, JSON.stringify(streak));
    return streak;
  }

  // ===== ROUTING =====
  function getRoute() { return window.location.hash || '#/'; }
  function navigate(hash) { window.location.hash = hash; }

  async function router() {
    const route = getRoute();
    const app = document.getElementById('app');

    if (route === '#/author') {
      renderAuthorPage(app);
    } else if (route.startsWith('#/topic/')) {
      const topicId = route.replace('#/topic/', '');
      const topic = getTopicById(topicId);
      if (topic) {
        currentTopic = topic;
        currentMode = null;
        renderTopicPage(app, topic);
      } else {
        renderHome(app);
      }
    } else {
      currentTopic = null;
      currentMode = null;
      renderHome(app);
    }
  }

  // ===== HELPERS =====
  function esc(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function getGroupTopics(groupId) {
    const overview = topics.find(t => t.id === groupId);
    const problems = topics.filter(t => t.id !== groupId && (t.prereqs || []).includes(groupId));
    return { overview, problems };
  }

  function getGroupProgress(groupId) {
    const { overview, problems } = getGroupTopics(groupId);
    const all = overview ? [overview, ...problems] : problems;
    if (all.length === 0) return 0;
    let totalModes = 0, completedModes = 0;
    all.forEach(t => {
      const visited = Logger.getVisitedModes(t.id);
      totalModes += 6;
      completedModes += visited.size;
    });
    return totalModes > 0 ? Math.round((completedModes / totalModes) * 100) : 0;
  }

  function getOverallStats() {
    let totalTopics = topics.length;
    let completedTopics = 0;
    let totalModes = 0;
    let completedModes = 0;

    topics.forEach(t => {
      const v = Logger.getVisitedModes(t.id);
      totalModes += 6;
      completedModes += v.size;
      if (v.size >= 6) completedTopics++;
    });

    return {
      totalTopics,
      completedTopics,
      totalModes,
      completedModes,
      percent: totalModes > 0 ? Math.round((completedModes / totalModes) * 100) : 0
    };
  }

  // ===== SVG PROGRESS RING =====
  function progressRingSvg(pct, size, stroke, colorVar) {
    const r = (size - stroke) / 2;
    const circ = 2 * Math.PI * r;
    const offset = circ - (pct / 100) * circ;
    return `<svg width="${size}" height="${size}" class="progress-ring">
      <circle class="progress-ring-bg" cx="${size/2}" cy="${size/2}" r="${r}"
        fill="none" stroke-width="${stroke}" />
      <circle class="progress-ring-fill" cx="${size/2}" cy="${size/2}" r="${r}"
        fill="none" stroke="${colorVar}" stroke-width="${stroke}"
        stroke-dasharray="${circ}" stroke-dashoffset="${offset}"
        stroke-linecap="round" />
      <text x="${size/2}" y="${size/2}" text-anchor="middle" dy="0.35em"
        font-size="${size * 0.28}px" font-weight="700" fill="${colorVar}">${pct}%</text>
    </svg>`;
  }

  // ===== HOME PAGE =====
  function renderHome(app) {
    const streak = updateStreak();
    const stats = getOverallStats();

    // Build groups
    let groupsHtml = '';
    const collapsedGroups = JSON.parse(localStorage.getItem('collapsed_groups') || '{}');

    PATTERN_GROUPS.forEach(pg => {
      const { overview, problems } = getGroupTopics(pg.id);
      if (!overview && problems.length === 0) return;

      const groupPct = getGroupProgress(pg.id);
      const isCollapsed = collapsedGroups[pg.id] === true;
      const allTopics = overview ? [overview, ...problems] : problems;
      const pColor = groupPct === 100 ? 'var(--success)' : 'var(--primary)';

      let cardsHtml = '';
      allTopics.forEach((t, idx) => {
        const visited = Logger.getVisitedModes(t.id);
        const isOverview = t.id === pg.id;
        const pct = Logger.getCompletionPercent(t.id);
        const checkClass = pct >= 100 ? 'done' : visited.size > 0 ? 'partial' : '';
        const checkContent = pct >= 100 ? '\u2713' : visited.size > 0 ? `${visited.size}` : '';

        const diffDots = Array.from({length: 5}, (_, i) =>
          `<div class="diff-dot ${i < t.difficulty ? 'on' : ''}"></div>`
        ).join('');

        cardsHtml += `
          <div class="topic-card ${isOverview ? 'overview' : ''}" data-topic-id="${esc(t.id)}">
            <div class="topic-card-check ${checkClass}">${checkContent}</div>
            <div class="topic-card-info">
              <div class="topic-card-title">${esc(t.title)}</div>
              <div class="topic-card-meta">
                <div class="topic-difficulty">${diffDots}</div>
                <span class="topic-card-tags">${(t.tags || []).slice(0, 3).join(' \u00b7 ')}</span>
              </div>
            </div>
            <span class="topic-card-arrow">\u203A</span>
          </div>`;
      });

      groupsHtml += `
        <div class="pattern-group ${isCollapsed ? 'collapsed' : ''}" data-group="${pg.id}">
          <div class="pattern-group-header">
            <div class="pattern-group-icon ${pg.icon}">${GROUP_ICONS[pg.icon]}</div>
            <div class="pattern-group-info">
              <div class="pattern-group-name">${esc(pg.label)}</div>
              <div class="pattern-group-count">${allTopics.length} topic${allTopics.length !== 1 ? 's' : ''}</div>
            </div>
            ${progressRingSvg(groupPct, 36, 3, pColor)}
            <span class="pattern-group-chevron">\u203A</span>
          </div>
          <div class="pattern-group-body" style="${isCollapsed ? '' : `max-height: ${allTopics.length * 75 + 10}px`}">
            ${cardsHtml}
          </div>
        </div>`;
    });

    app.innerHTML = `
      <div class="app-header">
        <h1><span class="logo-accent">{</span>Prep<span class="logo-accent">}</span></h1>
        <div class="header-links">
          <a href="#/author" class="header-link">+ Add</a>
        </div>
      </div>

      ${streak.count > 0 ? `
        <div class="streak-bar">
          <span class="streak-fire">\uD83D\uDD25</span>
          <span class="streak-text">${streak.count} day streak</span>
          <span class="streak-days">Keep going!</span>
        </div>
      ` : ''}

      <div class="dashboard">
        <div class="dash-stat">
          <div class="dash-num primary">${stats.percent}%</div>
          <div class="dash-label">Overall</div>
        </div>
        <div class="dash-stat">
          <div class="dash-num success">${stats.completedTopics}</div>
          <div class="dash-label">Mastered</div>
        </div>
        <div class="dash-stat">
          <div class="dash-num accent">${stats.totalTopics}</div>
          <div class="dash-label">Total</div>
        </div>
      </div>

      <div id="groups-container">${groupsHtml}</div>
    `;

    // Bind group collapse/expand
    app.querySelectorAll('.pattern-group-header').forEach(header => {
      header.addEventListener('click', (e) => {
        const group = header.closest('.pattern-group');
        const gid = group.dataset.group;
        const body = group.querySelector('.pattern-group-body');

        group.classList.toggle('collapsed');
        const collapsed = JSON.parse(localStorage.getItem('collapsed_groups') || '{}');
        collapsed[gid] = group.classList.contains('collapsed');
        localStorage.setItem('collapsed_groups', JSON.stringify(collapsed));

        if (!group.classList.contains('collapsed')) {
          const cards = body.querySelectorAll('.topic-card');
          body.style.maxHeight = (cards.length * 75 + 10) + 'px';
        }
      });
    });

    // Bind topic cards
    app.querySelectorAll('.topic-card').forEach(card => {
      card.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = card.dataset.topicId;
        Logger.topicOpened(id);
        navigate('#/topic/' + id);
      });
    });

    showExportButton();
  }

  // ===== TOPIC PAGE (Guided Learning Path) =====
  function renderTopicPage(app, topic) {
    const visitedModes = Logger.getVisitedModes(topic.id);

    // Find recommended next mode (first unvisited in order)
    const recommended = Modes.modeKeys.find(k => !visitedModes.has(k)) || null;

    const modeSubLabels = {
      pattern: 'Recognize the pattern',
      approach: 'Plan before coding',
      solution: 'Study the Java code',
      trace: 'Step through execution',
      flashcards: 'Test your recall',
      interview: 'Practice explaining'
    };

    const modeListHtml = Modes.modeKeys.map((key, i) => {
      const info = Modes.modeLabels[key];
      const visited = visitedModes.has(key);
      const isActive = currentMode === key;
      const isRec = !currentMode && key === recommended;

      return `
        <button class="mode-btn ${isActive ? 'active' : ''} ${visited ? 'completed' : ''}"
                data-mode="${key}">
          <div class="mode-step"><span>${i + 1}</span></div>
          <span class="mode-icon">${info.icon}</span>
          <span class="mode-label">
            ${info.label}
            <span class="mode-sublabel">${modeSubLabels[key]}</span>
          </span>
          <span class="mode-arrow">${isRec ? '\u2190' : '\u203A'}</span>
        </button>`;
    }).join('');

    app.innerHTML = `
      <button class="back-btn" id="back-home">\u2190 All Topics</button>
      <div class="why-learn-banner">
        <div class="label">Why learn this?</div>
        <p>${esc(topic.why_learn)}</p>
      </div>
      <h2 style="font-size: 1.1rem; font-weight: 700; margin-bottom: 6px; color: var(--text-bright);">${esc(topic.title)}</h2>
      <p style="font-size: 0.82rem; color: var(--text-muted); margin-bottom: 16px; line-height: 1.55;">${esc(topic.core_idea).substring(0, 150)}${topic.core_idea.length > 150 ? '...' : ''}</p>
      <div class="learning-path">
        <div class="learning-path-label">Learning Path</div>
        <div class="mode-buttons">${modeListHtml}</div>
      </div>
      <div id="mode-content"></div>
    `;

    // Back button
    document.getElementById('back-home').addEventListener('click', () => {
      if (currentMode) Logger.modeSkipped(topic.id, currentMode);
      navigate('#/');
    });

    // Mode buttons
    app.querySelectorAll('.mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.mode;

        if (currentMode && currentMode !== mode) {
          Logger.modeSkipped(topic.id, currentMode);
        }

        currentMode = mode;
        Logger.modeSelected(topic.id, mode);

        // Update button states
        app.querySelectorAll('.mode-btn').forEach(b => {
          b.classList.remove('active');
          if (Logger.getVisitedModes(topic.id).has(b.dataset.mode)) {
            b.classList.add('completed');
          }
        });
        btn.classList.add('active');
        btn.classList.add('completed');

        // Render mode content
        const contentEl = document.getElementById('mode-content');
        Modes.renderMode(mode, topic, contentEl);

        // Scroll to content
        contentEl.scrollIntoView({ behavior: 'smooth', block: 'start' });

        // Check topic completion
        const visited = Logger.getVisitedModes(topic.id);
        if (visited.size >= 6) {
          const log = Logger.getLog();
          if (!log.some(e => e.topic_id === topic.id && e.event === 'topic_completed')) {
            Logger.topicCompleted(topic.id);
          }
        }
      });
    });

    // Auto-open recommended mode if nothing selected
    if (recommended && !currentMode) {
      const recBtn = app.querySelector(`.mode-btn[data-mode="${recommended}"]`);
      if (recBtn) {
        setTimeout(() => recBtn.click(), 150);
      }
    }

    showExportButton();
  }

  // ===== EXPORT BUTTON =====
  function showExportButton() {
    let existing = document.getElementById('export-log-float');
    if (existing) existing.remove();

    const btn = document.createElement('button');
    btn.id = 'export-log-float';
    btn.className = 'export-log-btn';
    btn.textContent = '\u2913 Log';
    btn.addEventListener('click', () => Logger.exportLog());
    document.body.appendChild(btn);
  }

  // ===== AUTHOR PAGE =====
  function renderAuthorPage(app) {
    const existing = document.getElementById('export-log-float');
    if (existing) existing.remove();
    Author.render(app);
  }

  // ===== INIT =====
  async function init() {
    await loadTopics();
    Logger.sessionStart();
    window.addEventListener('hashchange', router);
    window.addEventListener('beforeunload', () => Logger.sessionEnd());
    router();
  }

  return { init, getTopics, getTopicById, navigate, loadTopics, esc };
})();

// Boot
document.addEventListener('DOMContentLoaded', () => App.init());
