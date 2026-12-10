/* ==========================================================================
   Stack Four — Core Engine, AI, Tactile Motion, Warm Audio & PeerJS Online
   No dependencies or build step; static vanilla JavaScript.
   ========================================================================== */

(() => {
  'use strict';

  /* ==================== CONSTANTS & CONFIGURATION ==================== */
  const STORAGE_KEY = 'stackFour_v2_state';
  const PEER_PREFIX = 'stackfour-v2-';
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const VARIANTS = {
    classic: { key: 'classic', name: 'Classic', cols: 7, rows: 6, connect: 4 },
    grand:   { key: 'grand',   name: 'Grand',   cols: 9, rows: 7, connect: 5 },
    quick:   { key: 'quick',   name: 'Quick',   cols: 5, rows: 5, connect: 4 }
  };

  const DIFFICULTIES = {
    easy:   { key: 'easy',   label: 'Easy AI',   depth: 2, randomChance: 0.42 },
    medium: { key: 'medium', label: 'Medium AI', depth: 3, randomChance: 0.14 },
    hard:   { key: 'hard',   label: 'Hard AI',   depth: 5, randomChance: 0.0 },
    expert: { key: 'expert', label: 'Expert AI', depth: 7, randomChance: 0.0, timeBudgetMs: 220 }
  };

  const THEMES = ['classic', 'ocean', 'ember', 'mono', 'neon'];

  const ACHIEVEMENTS = [
    { id: 'first_win',    icon: '★', title: 'First Stack',    desc: 'Win your very first round.' },
    { id: 'quick_win',    icon: '⚡', title: 'Quick Thinker',  desc: 'Win a round in 7 moves or fewer.' },
    { id: 'grand_master', icon: '♛', title: 'Grand Master',   desc: 'Win a round on the 9×7 Grand board.' },
    { id: 'speed_runner', icon: '◆', title: 'Pocket Champ',   desc: 'Win a round on the 5×5 Quick board.' },
    { id: 'five_alive',   icon: '✦', title: 'Five Alive',     desc: 'Connect 5 or more discs in one win.' },
    { id: 'double_line',  icon: '❖', title: 'Double Trouble', desc: 'Complete two winning lines on one drop.' },
    { id: 'giant_slayer', icon: '▲', title: 'Giant Slayer',   desc: 'Defeat the Expert computer.' },
    { id: 'hot_streak',   icon: '🔥', title: 'Hot Streak',    desc: 'Win 3 rounds in a row.' },
    { id: 'clean_sweep',  icon: '◎', title: 'Clean Sweep',    desc: 'Win without using Undo or Hint.' },
    { id: 'night_owl',    icon: '☾', title: 'Midnight Table', desc: 'Play a round in Midnight Neon.' }
  ];

  // SVG board coordinate geometry (shared between SVG frontplate & disc layer)
  const CELL_UNIT = 100;
  const PAD_UNIT = 24;
  const HOLE_RADIUS = 39;
  const DISC_UNIT = 84;

  /* ==================== PERSISTED DATA ==================== */
  const defaultPersisted = () => ({
    settings: {
      theme: 'classic',
      colorblind: false,
      sound: true,
      reducedMotion: false
    },
    stats: {
      played: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      streak: 0,
      bestStreak: 0,
      totalPoints: 0,
      fastestWin: null,
      expertWins: 0
    },
    achievements: {}
  });

  function loadPersisted() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultPersisted();
      const parsed = JSON.parse(raw);
      const base = defaultPersisted();
      return {
        settings: { ...base.settings, ...(parsed.settings || {}) },
        stats: { ...base.stats, ...(parsed.stats || {}) },
        achievements: { ...(parsed.achievements || {}) }
      };
    } catch {
      return defaultPersisted();
    }
  }

  const persisted = loadPersisted();

  function savePersisted() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  /* ==================== WARM WEB AUDIO SYNTH ==================== */
  class TabletopAudio {
    constructor() {
      this.ctx = null;
      this.noiseBuffer = null;
    }

    isEnabled() {
      return Boolean(persisted.settings.sound);
    }

    ensureContext() {
      if (!this.isEnabled()) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    createNoiseBuffer(ctx) {
      const length = Math.floor(ctx.sampleRate * 0.12);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.025));
      }
      return buffer;
    }

    // Soft filtered wooden hover tap
    playHover() {
      const ctx = this.ensureContext();
      if (!ctx || !this.noiseBuffer) return;
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1150, now);
      filter.Q.setValueAtTime(3.2, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.024);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.03);
    }

    // Tactile UI click
    playTap() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.038);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.045);
    }

    // Warm plastic/wood chip clack (scaled by drop row & velocity)
    playClack(row = 3, strength = 1) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const pitchBase = Math.max(150, 260 - row * 14);

      // Body resonance
      const osc = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitchBase * 1.45, now);
      osc.frequency.exponentialRampToValueAtTime(pitchBase * 0.72, now + 0.068);

      bodyGain.gain.setValueAtTime(0.18 * strength, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(980, now);

      osc.connect(lpf);
      lpf.connect(bodyGain);
      bodyGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);

      // Crisp filtered plastic click transient
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bpf = ctx.createBiquadFilter();
        bpf.type = 'bandpass';
        bpf.frequency.setValueAtTime(1680 - row * 55, now);
        bpf.Q.setValueAtTime(2.0, now);

        const clickGain = ctx.createGain();
        clickGain.gain.setValueAtTime(0.16 * strength, now);
        clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

        src.connect(bpf);
        bpf.connect(clickGain);
        clickGain.connect(ctx.destination);
        src.start(now);
        src.stop(now + 0.038);
      }
    }

    // Undo wooden reverse pop
    playUndo() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(390, now + 0.065);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    }

    // Warm marimba win arpeggio
    playWin() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const notes = [392.0, 493.88, 587.33, 783.99]; // G4, B4, D5, G5
      notes.forEach((freq, idx) => {
        const t = ctx.currentTime + idx * 0.085;
        const osc = ctx.createOscillator();
        const over = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        over.type = 'triangle';
        over.frequency.setValueAtTime(freq * 2, t);

        const overGain = ctx.createGain();
        overGain.gain.setValueAtTime(0.12, t);
        overGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2200, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.14, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);

        osc.connect(filter);
        over.connect(overGain);
        overGain.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(t);
        over.start(t);
        osc.stop(t + 0.45);
        over.stop(t + 0.45);
      });
    }

    // Mellow two-tone draw cadence
    playDraw() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      [349.23, 329.63].forEach((freq, idx) => {
        const t = ctx.currentTime + idx * 0.14;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.32);
      });
    }
  }

  const audio = new TabletopAudio();

  /* ==================== GAME STATE ==================== */
  const state = {
    screen: 'title', // 'title' | 'game'
    mode: 'cpu',     // 'cpu' | 'local' | 'online'
    difficulty: 'medium',
    variant: 'classic',

    rows: 6,
    cols: 7,
    connect: 4,
    board: [],        // 2D array [r][c] => 0 | 1 | 2
    history: [],      // [{ r, c, player }]
    currentPlayer: 1, // 1 | 2
    startingPlayer: 1,
    status: 'idle',   // 'idle' | 'playing' | 'won' | 'draw'
    winner: null,     // null | 1 | 2
    winCells: [],     // [{ r, c }]
    winLines: [],     // [[{r,c}, ...]]
    lastAwardedPoints: 0,

    scores: { 1: 0, 2: 0 },
    round: 1,
    usedAssistThisRound: false,

    isAnimatingDrop: false,
    isAiThinking: false,
    aiTimer: null,
    resultTimer: null,

    hoveredCol: 3,
    hintCol: null,

    // Online state (PeerJS)
    online: {
      peer: null,
      conn: null,
      roomCode: null,
      role: null,     // 'host' (player 1) | 'guest' (player 2)
      localPlayer: 1,
      status: 'idle'  // 'idle' | 'loading' | 'connected' | 'error'
    }
  };

  // Draft selections for New Game sheet
  const sheetDraft = {
    mode: 'cpu',
    difficulty: 'medium',
    variant: 'classic'
  };

  /* ==================== DOM REFERENCES ==================== */
  const $ = (id) => document.getElementById(id);

  const dom = {
    html: document.documentElement,
    toastRegion: $('toast-region'),
    confettiLayer: $('confetti-layer'),

    screenTitle: $('screen-title'),
    screenGame: $('screen-game'),

    // Title controls
    titleModeGroup: $('title-mode-group'),
    titleDifficultyGroup: $('title-difficulty-group'),
    titleDifficultyPills: $('title-difficulty-pills'),
    titleVariantGroup: $('title-variant-group'),
    btnStartPlay: $('btn-start-play'),

    // Game HUD
    btnHome: $('btn-home'),
    matchMetaText: $('match-meta-text'),
    btnSoundToggle: $('btn-sound-toggle'),
    scoreHud: document.querySelector('.score-hud'),
    badgeP1: $('badge-p1'),
    badgeP2: $('badge-p2'),
    nameP1: $('name-p1'),
    nameP2: $('name-p2'),
    scoreP1: $('score-p1'),
    scoreP2: $('score-p2'),
    tugTrack: $('tug-track'),
    tugFillP1: $('tug-fill-p1'),
    tugFillP2: $('tug-fill-p2'),
    tugKnob: $('tug-knob'),
    roundCounter: $('round-counter'),
    turnBanner: $('turn-banner'),
    turnBannerText: $('turn-banner-text'),

    // Board
    boardStage: $('board-stage'),
    boardAssembly: $('board-assembly'),
    previewRail: $('preview-rail'),
    previewMover: $('preview-disc-mover'),
    previewDisc: $('preview-disc'),
    boardShakeWrap: $('board-shake-wrap'),
    boardFrame: $('board-frame'),
    boardDiscsLayer: $('board-discs-layer'),
    boardFrontplate: $('board-frontplate'),
    boardColumnsLayer: $('board-columns-layer'),
    boardWinLayer: $('board-win-layer'),

    // Dock
    btnUndo: $('btn-undo'),
    btnHint: $('btn-hint'),
    btnNewGame: $('btn-new-game'),

    // Desktop Sidebar
    sidebarRoomBadge: $('sidebar-room-badge'),
    sidebarRoomCode: $('sidebar-room-code'),
    sideStatWins: $('side-stat-wins'),
    sideStatStreak: $('side-stat-streak'),
    sideStatPoints: $('side-stat-points'),

    // Sheets
    sheetBackdrop: $('sheet-backdrop'),
    sheetMenu: $('sheet-menu'),
    sheetNewGame: $('sheet-new-game'),
    sheetResult: $('sheet-result'),
    sheetStats: $('sheet-stats'),
    sheetAchievements: $('sheet-achievements'),
    sheetSettings: $('sheet-settings'),
    sheetHelp: $('sheet-help'),
    sheetOnline: $('sheet-online'),

    // New game sheet
    sheetModeGroup: $('sheet-mode-group'),
    sheetDifficultyGroup: $('sheet-difficulty-group'),
    sheetDifficultyPills: $('sheet-difficulty-pills'),
    sheetVariantGroup: $('sheet-variant-group'),
    btnSheetResetScores: $('btn-sheet-reset-scores'),
    btnSheetStart: $('btn-sheet-start'),

    // Result sheet
    resultEmblem: $('result-emblem'),
    resultTitle: $('result-title'),
    resultSubtitle: $('result-subtitle'),
    resultPoints: $('result-points'),
    resultMatchScore: $('result-match-score'),
    btnResultPeek: $('btn-result-peek'),
    btnResultRematch: $('btn-result-rematch'),

    // Stats & Achievements
    statPlayed: $('stat-played'),
    statWinrate: $('stat-winrate'),
    statStreak: $('stat-streak'),
    statBestStreak: $('stat-best-streak'),
    statPoints: $('stat-points'),
    statFastest: $('stat-fastest'),
    statWdl: $('stat-wdl'),
    statExpertWins: $('stat-expert-wins'),
    btnResetStats: $('btn-reset-stats'),
    achievementsProgress: $('achievements-progress'),
    achievementsList: $('achievements-list'),

    // Settings
    toggleColorblind: $('toggle-colorblind'),
    toggleSound: $('toggle-sound'),
    toggleReducedMotion: $('toggle-reduced-motion'),

    // Online
    onlineStateIdle: $('online-state-idle'),
    onlineStateLoading: $('online-state-loading'),
    onlineStateConnected: $('online-state-connected'),
    onlineStateError: $('online-state-error'),
    btnOnlineHost: $('btn-online-host'),
    formOnlineJoin: $('form-online-join'),
    inputRoomCode: $('input-room-code'),
    onlineLoadingTitle: $('online-loading-title'),
    onlineLoadingCopy: $('online-loading-copy'),
    onlineCodeShowcase: $('online-code-showcase'),
    onlineHostedCode: $('online-hosted-code'),
    btnCopyCode: $('btn-copy-code'),
    btnOnlineCancel: $('btn-online-cancel'),
    onlineConnectedCode: $('online-connected-code'),
    onlineConnectedRole: $('online-connected-role'),
    btnOnlineLeave: $('btn-online-leave'),
    onlineErrorTitle: $('online-error-title'),
    onlineErrorCopy: $('online-error-copy'),
    btnOnlineRetry: $('btn-online-retry'),

    // Menu buttons
    menuQuickRematch: $('menu-quick-rematch'),
    menuGoTitle: $('menu-go-title')
  };

  /* ==================== HELPERS ==================== */
  function isReducedMotion() {
    return (
      persisted.settings.reducedMotion ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function showToast(message, duration = 2400) {
    // Keep toast region clean by replacing older toasts beyond 1 visible
    while (dom.toastRegion.children.length >= 1) {
      dom.toastRegion.firstElementChild.remove();
    }
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    dom.toastRegion.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-shown'));
    setTimeout(() => {
      el.classList.remove('is-shown');
      setTimeout(() => el.remove(), 260);
    }, duration);
  }

  function playerLabel(p) {
    if (state.mode === 'cpu') {
      return p === 1 ? 'You' : 'Computer';
    }
    if (state.mode === 'online') {
      return p === state.online.localPlayer ? 'You' : 'Opponent';
    }
    return p === 1 ? 'Player 1' : 'Player 2';
  }

  function playerShortName(p) {
    if (state.mode === 'cpu') return p === 1 ? 'You' : 'Bot';
    if (state.mode === 'online') return p === state.online.localPlayer ? 'You' : 'Rival';
    return p === 1 ? 'P1' : 'P2';
  }

  function canHumanActNow() {
    if (state.screen !== 'game') return false;
    if (state.status !== 'playing') return false;
    if (state.isAnimatingDrop || state.isAiThinking) return false;
    if (state.mode === 'cpu' && state.currentPlayer === 2) return false;
    if (state.mode === 'online') {
      if (state.online.status !== 'connected') return false;
      if (state.currentPlayer !== state.online.localPlayer) return false;
    }
    return true;
  }

  /* ==================== THEME & SETTINGS SYNC ==================== */
  function applySettings() {
    const { theme, colorblind, sound, reducedMotion } = persisted.settings;
    const safeTheme = THEMES.includes(theme) ? theme : 'classic';
    dom.html.setAttribute('data-theme', safeTheme);
    dom.html.setAttribute('data-colorblind', String(Boolean(colorblind)));
    dom.html.setAttribute('data-reduced-motion', String(Boolean(reducedMotion)));

    // Sync theme pickers everywhere (title, settings sheet, desktop sidebar)
    document.querySelectorAll('[data-theme-picker]').forEach((group) => {
      group.querySelectorAll('[data-theme-value]').forEach((btn) => {
        const selected = btn.dataset.themeValue === safeTheme;
        btn.classList.toggle('is-selected', selected);
        btn.setAttribute('aria-checked', String(selected));
      });
    });

    dom.toggleColorblind.checked = Boolean(colorblind);
    dom.toggleSound.checked = Boolean(sound);
    dom.toggleReducedMotion.checked = Boolean(reducedMotion);
    dom.btnSoundToggle.setAttribute('aria-pressed', String(Boolean(sound)));

    // Update meta theme-color for mobile browsers
    const metaColors = {
      classic: '#1d1815',
      ocean: '#0f1d24',
      ember: '#1d1411',
      mono: '#19191b',
      neon: '#0c0e22'
    };
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', metaColors[safeTheme] || '#1d1815');
  }

  function setTheme(themeName) {
    if (!THEMES.includes(themeName)) return;
    persisted.settings.theme = themeName;
    savePersisted();
    applySettings();
    audio.playTap();
    if (themeName === 'neon' && state.screen === 'game') {
      unlockAchievement('night_owl');
    }
  }

  /* ==================== BOTTOM SHEET MANAGER ==================== */
  let activeSheet = null;
  let lastFocusBeforeSheet = null;

  function openSheet(sheetId) {
    const target = $(sheetId);
    if (!target) return;

    if (activeSheet && activeSheet !== target) {
      activeSheet.classList.remove('is-open');
      activeSheet.hidden = true;
    }

    if (!activeSheet) {
      lastFocusBeforeSheet = document.activeElement;
    }

    if (sheetId === 'sheet-stats') renderStats();
    if (sheetId === 'sheet-achievements') renderAchievements();
    if (sheetId === 'sheet-new-game') syncNewGameSheetDraft();
    if (sheetId === 'sheet-online') renderOnlineSheet();

    dom.sheetBackdrop.hidden = false;
    target.hidden = false;
    activeSheet = target;

    requestAnimationFrame(() => {
      dom.sheetBackdrop.classList.add('is-open');
      target.classList.add('is-open');
    });
  }

  function closeSheet() {
    if (!activeSheet) return;
    const closing = activeSheet;
    activeSheet = null;

    dom.sheetBackdrop.classList.remove('is-open');
    closing.classList.remove('is-open');

    const delay = isReducedMotion() ? 130 : 280;
    setTimeout(() => {
      if (!activeSheet) {
        dom.sheetBackdrop.hidden = true;
      }
      if (closing !== activeSheet) {
        closing.hidden = true;
      }
    }, delay);

    if (lastFocusBeforeSheet && typeof lastFocusBeforeSheet.focus === 'function') {
      lastFocusBeforeSheet.focus();
      lastFocusBeforeSheet = null;
    }
  }

  /* ==================== BOARD GEOMETRY & SVG FRONTPLATE ==================== */
  function boardSvgDimensions() {
    return {
      w: state.cols * CELL_UNIT + PAD_UNIT * 2,
      h: state.rows * CELL_UNIT + PAD_UNIT * 2
    };
  }

  function cellCenterSvg(r, c) {
    return {
      cx: PAD_UNIT + c * CELL_UNIT + CELL_UNIT / 2,
      cy: PAD_UNIT + r * CELL_UNIT + CELL_UNIT / 2
    };
  }

  function buildBoardFrontplateSvg() {
    const { w, h } = boardSvgDimensions();
    const maskId = 'bf-holes-mask';
    const circlesMask = [];
    const holeBevels = [];

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const { cx, cy } = cellCenterSvg(r, c);
        circlesMask.push(`<circle cx="${cx}" cy="${cy}" r="${HOLE_RADIUS}" fill="#000"/>`);

        // Realistic molded hole walls: upper shadow crescent + lower catchlight rim
        const R = HOLE_RADIUS + 1.2;
        const xL = cx - R;
        const xR = cx + R;
        holeBevels.push(
          `<path d="M ${xL} ${cy} A ${R} ${R} 0 0 1 ${xR} ${cy}" fill="none" stroke="var(--board-hole-shadow)" stroke-width="5.2" stroke-linecap="round"/>`,
          `<path d="M ${xL} ${cy} A ${R} ${R} 0 0 0 ${xR} ${cy}" fill="none" stroke="var(--board-hole-catchlight)" stroke-width="2.6" stroke-linecap="round"/>`,
          `<circle cx="${cx}" cy="${cy}" r="${HOLE_RADIUS + 0.6}" fill="none" stroke="rgba(0,0,0,0.34)" stroke-width="1.8"/>`
        );
      }
    }

    dom.boardFrontplate.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="bf-plastic" x1="12%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stop-color="var(--board-top)"/>
            <stop offset="52%" stop-color="var(--board-mid)"/>
            <stop offset="100%" stop-color="var(--board-bot)"/>
          </linearGradient>
          <linearGradient id="bf-sheen" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="bf-bevel" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="var(--board-edge-light)"/>
            <stop offset="45%" stop-color="rgba(255,255,255,0.06)"/>
            <stop offset="100%" stop-color="var(--board-edge-dark)"/>
          </linearGradient>
          <mask id="${maskId}">
            <rect width="${w}" height="${h}" rx="34" fill="#fff"/>
            ${circlesMask.join('')}
          </mask>
        </defs>

        <!-- Molded glossy front plate with true cut-out circular holes -->
        <rect width="${w}" height="${h}" rx="34" fill="url(#bf-plastic)" mask="url(#${maskId})"/>

        <!-- Top specular sheen along upper frame lip -->
        <rect x="16" y="6" width="${w - 32}" height="28" rx="14" fill="url(#bf-sheen)" mask="url(#${maskId})"/>

        <!-- Outer bevelled rim -->
        <rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="30" fill="none" stroke="url(#bf-bevel)" stroke-width="7"/>

        <!-- Per-hole recessed shadows & catchlights -->
        <g>${holeBevels.join('')}</g>
      </svg>
    `;
  }

  function buildColumnHitboxes() {
    dom.boardColumnsLayer.innerHTML = '';
    const { w } = boardSvgDimensions();
    const padPct = (PAD_UNIT / w) * 100;
    dom.boardColumnsLayer.style.paddingLeft = `${padPct}%`;
    dom.boardColumnsLayer.style.paddingRight = `${padPct}%`;
    dom.boardColumnsLayer.style.gridTemplateColumns = `repeat(${state.cols}, 1fr)`;

    for (let c = 0; c < state.cols; c++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'col-hitbox';
      btn.dataset.col = String(c);
      btn.setAttribute('aria-label', `Drop disc in column ${c + 1}`);
      btn.innerHTML = `<span class="col-beam" aria-hidden="true"></span><span class="col-hint-marker" aria-hidden="true"></span>`;

      btn.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') {
          setHoveredColumn(c, true);
        }
      });

      btn.addEventListener('click', () => {
        setHoveredColumn(c, false);
        handleHumanColumnSelect(c);
      });

      dom.boardColumnsLayer.appendChild(btn);
    }
  }

  /* ==================== RESPONSIVE BOARD SIZING ==================== */
  function fitBoardToStage() {
    if (state.screen !== 'game') return;
    const stageRect = dom.boardStage.getBoundingClientRect();
    if (!stageRect.width || !stageRect.height) return;

    const { w, h } = boardSvgDimensions();
    const aspect = w / h;

    // Reserve height for preview rail (~0.96 * cellPx + 6px) + feet/shadow (22px)
    const availW = Math.max(240, stageRect.width - 8);
    const availH = Math.max(220, stageRect.height - 8);

    // Since cellPx = boardW * (CELL_UNIT / w), totalAssemblyH = boardW / aspect + boardW * (0.98 * CELL_UNIT / w) + 28
    const heightFactor = (1 / aspect) + (0.98 * CELL_UNIT) / w;
    const maxWFromH = (availH - 28) / heightFactor;
    const maxDesktopCap = state.cols === 9 ? 620 : state.cols === 5 ? 460 : 540;

    const boardW = Math.floor(Math.max(240, Math.min(availW, maxWFromH, maxDesktopCap)));
    const boardH = Math.floor(boardW / aspect);
    const cellPx = boardW * (CELL_UNIT / w);

    dom.boardAssembly.style.setProperty('--board-px-w', `${boardW}px`);
    dom.boardAssembly.style.setProperty('--board-px-h', `${boardH}px`);
    dom.boardAssembly.style.setProperty('--cell-px', `${cellPx.toFixed(2)}px`);

    // Keep preview disc snapped accurately after resize
    previewAnim.snapToColumn(state.hoveredCol);
    // Keep tug knob aligned after resize
    updateScoreHud();
  }

  const stageResizeObserver = new ResizeObserver(() => fitBoardToStage());

  /* ==================== POINTER-TRACKED PREVIEW DISC ==================== */
  const previewAnim = {
    currentX: 0,
    targetX: 0,
    rafId: null,
    isPointerOver: false,

    colToPxX(col) {
      const { w } = boardSvgDimensions();
      const boardW = dom.boardFrame.clientWidth || 320;
      const cx = PAD_UNIT + col * CELL_UNIT + CELL_UNIT / 2;
      return (cx / w) * boardW;
    },

    snapToColumn(col) {
      const clamped = Math.max(0, Math.min(state.cols - 1, col));
      const x = this.colToPxX(clamped);
      this.currentX = x;
      this.targetX = x;
      dom.previewMover.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
    },

    setTargetX(px) {
      const minX = this.colToPxX(0);
      const maxX = this.colToPxX(state.cols - 1);
      this.targetX = Math.max(minX, Math.min(maxX, px));
      this.startLoop();
    },

    startLoop() {
      if (this.rafId) return;
      const tick = () => {
        const diff = this.targetX - this.currentX;
        if (Math.abs(diff) < 0.4 || isReducedMotion()) {
          this.currentX = this.targetX;
          dom.previewMover.style.transform = `translate3d(${this.currentX.toFixed(1)}px, 0, 0)`;
          this.rafId = null;
          return;
        }
        this.currentX += diff * 0.28;
        dom.previewMover.style.transform = `translate3d(${this.currentX.toFixed(1)}px, 0, 0)`;
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }
  };

  function updatePreviewDiscAppearance() {
    const visible = canHumanActNow();
    dom.previewMover.classList.toggle('is-visible', visible);
    dom.previewDisc.classList.toggle('disc-p1', state.currentPlayer === 1);
    dom.previewDisc.classList.toggle('disc-p2', state.currentPlayer === 2);
  }

  function setHoveredColumn(col, playSound = false) {
    const clamped = Math.max(0, Math.min(state.cols - 1, col));
    const changed = clamped !== state.hoveredCol;
    state.hoveredCol = clamped;

    dom.boardColumnsLayer.querySelectorAll('.col-hitbox').forEach((btn, idx) => {
      btn.classList.toggle('is-hovered', idx === clamped && canHumanActNow());
      btn.classList.toggle('is-full', getDropRow(state.board, idx) === -1);
    });

    if (!previewAnim.isPointerOver) {
      previewAnim.setTargetX(previewAnim.colToPxX(clamped));
    }

    if (changed && playSound && canHumanActNow()) {
      audio.playHover();
    }
  }

  function clearHint() {
    state.hintCol = null;
    dom.boardColumnsLayer.querySelectorAll('.col-hitbox').forEach((btn) => {
      btn.classList.remove('is-hint');
    });
  }

  /* ==================== BOARD LOGIC & WIN DETECTION ==================== */
  function createEmptyBoard(rows, cols) {
    return Array.from({ length: rows }, () => Array(cols).fill(0));
  }

  function getDropRow(board, col) {
    if (col < 0 || col >= board[0].length) return -1;
    for (let r = board.length - 1; r >= 0; r--) {
      if (board[r][col] === 0) return r;
    }
    return -1;
  }

  function isBoardFull(board) {
    for (let c = 0; c < board[0].length; c++) {
      if (board[0][c] === 0) return false;
    }
    return true;
  }

  function findWinningResult(board, player, connect) {
    const rows = board.length;
    const cols = board[0].length;
    const dirs = [
      [0, 1],  // horizontal
      [1, 0],  // vertical
      [1, 1],  // diag down-right
      [1, -1]  // diag down-left
    ];

    const winLines = [];
    const seenLineKeys = new Set();
    const cellMap = new Map();

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (board[r][c] !== player) continue;
        for (const [dr, dc] of dirs) {
          // Only start scanning from the beginning of a maximal contiguous run
          const prevR = r - dr;
          const prevC = c - dc;
          if (
            prevR >= 0 && prevR < rows &&
            prevC >= 0 && prevC < cols &&
            board[prevR][prevC] === player
          ) {
            continue;
          }

          const line = [];
          let nr = r;
          let nc = c;
          while (nr >= 0 && nr < rows && nc >= 0 && nc < cols && board[nr][nc] === player) {
            line.push({ r: nr, c: nc });
            nr += dr;
            nc += dc;
          }

          if (line.length >= connect) {
            const key = `${line[0].r},${line[0].c}-${line[line.length - 1].r},${line[line.length - 1].c}`;
            if (!seenLineKeys.has(key)) {
              seenLineKeys.add(key);
              winLines.push(line);
              for (const cell of line) {
                cellMap.set(`${cell.r},${cell.c}`, cell);
              }
            }
          }
        }
      }
    }

    if (winLines.length === 0) return null;
    return {
      winLines,
      winCells: Array.from(cellMap.values())
    };
  }

  /* ==================== AI OPPONENT (NEGAMAX + ALPHA-BETA) ==================== */
  function cloneBoard(board) {
    return board.map((row) => row.slice());
  }

  function getValidColumnsOrdered(board) {
    const cols = board[0].length;
    const center = Math.floor(cols / 2);
    const valid = [];
    for (let c = 0; c < cols; c++) {
      if (board[0][c] === 0) valid.push(c);
    }
    valid.sort((a, b) => Math.abs(a - center) - Math.abs(b - center));
    return valid;
  }

  function hasImmediateWin(board, player, connect) {
    const rows = board.length;
    const cols = board[0].length;
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (board[r][c] !== player) continue;
        for (const [dr, dc] of dirs) {
          let count = 1;
          let nr = r + dr;
          let nc = c + dc;
          while (nr >= 0 && nr < rows && nc >= 0 && nc < cols && board[nr][nc] === player) {
            count++;
            if (count >= connect) return true;
            nr += dr;
            nc += dc;
          }
        }
      }
    }
    return false;
  }

  function scoreWindow(meCount, oppCount, emptyCount, connect) {
    if (meCount > 0 && oppCount > 0) return 0;
    if (meCount === connect) return 100000;
    if (oppCount === connect) return -100000;
    if (meCount === connect - 1 && emptyCount === 1) return 65;
    if (meCount === connect - 2 && emptyCount === 2) return 12;
    if (connect >= 5 && meCount === 2 && emptyCount === 3) return 4;
    if (oppCount === connect - 1 && emptyCount === 1) return -80;
    if (oppCount === connect - 2 && emptyCount === 2) return -14;
    return 0;
  }

  function evaluateBoard(board, aiPlayer, connect) {
    const oppPlayer = aiPlayer === 1 ? 2 : 1;
    const rows = board.length;
    const cols = board[0].length;
    let score = 0;

    // Center column preference
    const centerCol = Math.floor(cols / 2);
    for (let r = 0; r < rows; r++) {
      if (board[r][centerCol] === aiPlayer) score += 6;
      else if (board[r][centerCol] === oppPlayer) score -= 5;
      if (centerCol - 1 >= 0) {
        if (board[r][centerCol - 1] === aiPlayer) score += 2;
      }
      if (centerCol + 1 < cols) {
        if (board[r][centerCol + 1] === aiPlayer) score += 2;
      }
    }

    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        for (const [dr, dc] of dirs) {
          const endR = r + dr * (connect - 1);
          const endC = c + dc * (connect - 1);
          if (endR < 0 || endR >= rows || endC < 0 || endC >= cols) continue;

          let meCount = 0;
          let oppCount = 0;
          let emptyCount = 0;
          for (let k = 0; k < connect; k++) {
            const val = board[r + dr * k][c + dc * k];
            if (val === aiPlayer) meCount++;
            else if (val === oppPlayer) oppCount++;
            else emptyCount++;
          }
          score += scoreWindow(meCount, oppCount, emptyCount, connect);
        }
      }
    }

    return score;
  }

  function computeBestMove(board, player, connect, difficultyKey) {
    const validCols = getValidColumnsOrdered(board);
    if (validCols.length === 0) return -1;
    if (validCols.length === 1) return validCols[0];

    const opp = player === 1 ? 2 : 1;
    const cfg = DIFFICULTIES[difficultyKey] || DIFFICULTIES.medium;
    const work = cloneBoard(board);

    // 1. Immediate winning move?
    for (const c of validCols) {
      const r = getDropRow(work, c);
      work[r][c] = player;
      const wins = hasImmediateWin(work, player, connect);
      work[r][c] = 0;
      if (wins) {
        if (difficultyKey === 'easy' && Math.random() < 0.3) continue;
        return c;
      }
    }

    // 2. Immediate opponent win to block?
    for (const c of validCols) {
      const r = getDropRow(work, c);
      work[r][c] = opp;
      const oppWins = hasImmediateWin(work, opp, connect);
      work[r][c] = 0;
      if (oppWins) {
        if (difficultyKey === 'easy' && Math.random() < 0.45) continue;
        return c;
      }
    }

    // Playful randomness on Easy / occasional variance on Medium
    if (cfg.randomChance > 0 && Math.random() < cfg.randomChance) {
      return validCols[Math.floor(Math.random() * validCols.length)];
    }

    // Cap depth slightly on 9x7 Grand so frames remain silky smooth
    const maxDepth =
      board[0].length >= 9
        ? Math.min(cfg.depth, difficultyKey === 'expert' ? 5 : 4)
        : cfg.depth;

    const deadline = performance.now() + (cfg.timeBudgetMs || 160);
    let timedOut = false;

    function negamax(depth, alpha, beta, turnPlayer) {
      if (performance.now() > deadline) {
        timedOut = true;
        return 0;
      }

      const moves = getValidColumnsOrdered(work);
      if (moves.length === 0) return 0;

      if (depth === 0) {
        return evaluateBoard(work, turnPlayer, connect);
      }

      let bestVal = -Infinity;
      const nextPlayer = turnPlayer === 1 ? 2 : 1;

      for (const c of moves) {
        const r = getDropRow(work, c);
        work[r][c] = turnPlayer;

        let val;
        if (hasImmediateWin(work, turnPlayer, connect)) {
          val = 100000 + depth * 100;
        } else {
          val = -negamax(depth - 1, -beta, -alpha, nextPlayer);
        }

        work[r][c] = 0;
        if (timedOut) return 0;

        if (val > bestVal) bestVal = val;
        if (val > alpha) alpha = val;
        if (alpha >= beta) break;
      }

      return bestVal;
    }

    // Iterative deepening for smooth time-budgeted Expert play
    let bestCol = validCols[0];
    const startDepth = difficultyKey === 'expert' ? 3 : maxDepth;

    for (let d = startDepth; d <= maxDepth; d++) {
      timedOut = false;
      let iterBestCol = validCols[0];
      let iterBestScore = -Infinity;
      let alpha = -Infinity;
      const beta = Infinity;

      for (const c of validCols) {
        const r = getDropRow(work, c);
        work[r][c] = player;
        const val = -negamax(d - 1, -beta, -alpha, opp);
        work[r][c] = 0;

        if (timedOut) break;
        if (val > iterBestScore) {
          iterBestScore = val;
          iterBestCol = c;
        }
        if (val > alpha) alpha = val;
      }

      if (!timedOut) {
        bestCol = iterBestCol;
        if (iterBestScore >= 90000) break;
      } else {
        break;
      }
    }

    return bestCol;
  }

  /* ==================== DISC DOM & DROP PHYSICS ==================== */
  function createDiscElement(r, c, player) {
    const { w, h } = boardSvgDimensions();
    const { cx, cy } = cellCenterSvg(r, c);
    const half = DISC_UNIT / 2;

    const disc = document.createElement('div');
    disc.className = `disc disc-p${player}`;
    disc.dataset.row = String(r);
    disc.dataset.col = String(c);
    disc.style.left = `${((cx - half) / w) * 100}%`;
    disc.style.top = `${((cy - half) / h) * 100}%`;
    disc.style.width = `${(DISC_UNIT / w) * 100}%`;
    disc.style.height = `${(DISC_UNIT / h) * 100}%`;

    disc.innerHTML = `
      <div class="disc-body">
        <span class="disc-milling"></span>
        <span class="disc-inner"></span>
        <span class="disc-gloss"></span>
        <svg class="disc-mark disc-mark-ring" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="21" fill="none" stroke="currentColor" stroke-width="9.5"/>
        </svg>
        <svg class="disc-mark disc-mark-diamond" viewBox="0 0 100 100" aria-hidden="true">
          <path d="M50 24 L76 50 L50 76 L24 50 Z" fill="none" stroke="currentColor" stroke-width="9.5" stroke-linejoin="round"/>
        </svg>
      </div>
    `;
    return disc;
  }

  function animateBoardImpact() {
    if (isReducedMotion()) return;
    dom.boardShakeWrap.animate(
      [
        { transform: 'translate3d(0, 0, 0)' },
        { transform: 'translate3d(0, 2.8px, 0)' },
        { transform: 'translate3d(0, -0.8px, 0)' },
        { transform: 'translate3d(0, 0, 0)' }
      ],
      { duration: 190, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
  }

  function animateDiscDrop(discEl, row) {
    return new Promise((resolve) => {
      if (isReducedMotion()) {
        const anim = discEl.animate(
          [{ opacity: 0 }, { opacity: 1 }],
          { duration: 150, easing: 'ease-out', fill: 'forwards' }
        );
        audio.playClack(row, 0.7);
        anim.onfinish = () => {
          anim.cancel();
          resolve();
        };
        return;
      }

      // Distance from preview rail above the board down to the target cell
      const startYPct = -((row + 1.48) * (CELL_UNIT / DISC_UNIT) * 100);
      const duration = Math.round(285 + row * 45);
      const bounceHeight = Math.min(26, 12 + row * 2.2);

      const anim = discEl.animate(
        [
          { transform: `translate3d(0, ${startYPct}%, 0) scale(1, 1)`, offset: 0, easing: 'cubic-bezier(0.55, 0.04, 0.92, 0.48)' },
          { transform: 'translate3d(0, 2.5%, 0) scale(1.06, 0.93)', offset: 0.58, easing: 'cubic-bezier(0.22, 0.68, 0.36, 1)' },
          { transform: `translate3d(0, -${bounceHeight}%, 0) scale(0.98, 1.02)`, offset: 0.75, easing: 'cubic-bezier(0.52, 0.05, 0.85, 0.55)' },
          { transform: 'translate3d(0, 1.2%, 0) scale(1.025, 0.975)', offset: 0.88, easing: 'ease-out' },
          { transform: 'translate3d(0, -3.5%, 0) scale(1, 1)', offset: 0.94, easing: 'ease-in' },
          { transform: 'translate3d(0, 0, 0) scale(1, 1)', offset: 1 }
        ],
        { duration, fill: 'none' }
      );

      // Schedule impact clack + board micro-shake right as the disc hits bottom
      const impactMs = Math.round(duration * 0.57);
      const secondBounceMs = Math.round(duration * 0.87);

      setTimeout(() => {
        audio.playClack(row, 1.0);
        animateBoardImpact();
      }, impactMs);

      setTimeout(() => {
        audio.playClack(row, 0.36);
      }, secondBounceMs);

      anim.onfinish = () => resolve();
    });
  }

  /* ==================== WIN SEQUENCE & CONFETTI ==================== */
  function renderWinLines(winLines) {
    dom.boardWinLayer.innerHTML = '';
    const { w, h } = boardSvgDimensions();
    const boardW = dom.boardFrame.clientWidth;
    const boardH = dom.boardFrame.clientHeight;
    if (!boardW || !boardH) return;

    winLines.forEach((line, lineIdx) => {
      const start = cellCenterSvg(line[0].r, line[0].c);
      const end = cellCenterSvg(line[line.length - 1].r, line[line.length - 1].c);

      const x1 = (start.cx / w) * boardW;
      const y1 = (start.cy / h) * boardH;
      const x2 = (end.cx / w) * boardW;
      const y2 = (end.cy / h) * boardH;

      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy);
      const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

      const bar = document.createElement('div');
      bar.className = 'win-line-bar';
      bar.style.left = `${x1}px`;
      bar.style.top = `${y1 - 4}px`;
      bar.style.width = `${dist}px`;
      dom.boardWinLayer.appendChild(bar);

      if (isReducedMotion()) {
        bar.style.transform = `rotate(${angleDeg}deg) scaleX(1)`;
        bar.style.opacity = '0.92';
      } else {
        bar.animate(
          [
            { transform: `rotate(${angleDeg}deg) scaleX(0)`, opacity: 0 },
            { transform: `rotate(${angleDeg}deg) scaleX(1)`, opacity: 0.96 }
          ],
          {
            duration: 360,
            delay: 160 + lineIdx * 90,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards'
          }
        );
      }
    });
  }

  function launchConfetti() {
    if (isReducedMotion()) return;
    dom.confettiLayer.innerHTML = '';
    const styles = getComputedStyle(dom.html);
    const palette = [
      styles.getPropertyValue('--p1-base').trim() || '#e63946',
      styles.getPropertyValue('--p2-base').trim() || '#f5b82e',
      styles.getPropertyValue('--accent-primary').trim() || '#ffd166',
      '#ffffff'
    ];

    const count = 42;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    for (let i = 0; i < count; i++) {
      const piece = document.createElement('span');
      piece.className = 'confetti-piece';
      piece.style.backgroundColor = palette[i % palette.length];
      piece.style.left = `${vw * 0.5 + (Math.random() - 0.5) * 120}px`;
      piece.style.top = `${vh * 0.36}px`;
      dom.confettiLayer.appendChild(piece);

      const driftX = (Math.random() - 0.5) * Math.min(vw * 0.95, 460);
      const peakY = -(90 + Math.random() * 160);
      const fallY = vh * 0.68 + Math.random() * 140;
      const rot = (Math.random() - 0.5) * 720;
      const dur = 1150 + Math.random() * 650;

      const anim = piece.animate(
        [
          { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(0.7)', opacity: 1, offset: 0 },
          { transform: `translate3d(${driftX * 0.45}px, ${peakY}px, 0) rotate(${rot * 0.4}deg) scale(1)`, opacity: 1, offset: 0.28 },
          { transform: `translate3d(${driftX}px, ${fallY}px, 0) rotate(${rot}deg) scale(0.9)`, opacity: 0, offset: 1 }
        ],
        {
          duration: dur,
          delay: Math.random() * 180,
          easing: 'cubic-bezier(0.2, 0.72, 0.32, 1)',
          fill: 'forwards'
        }
      );
      anim.onfinish = () => piece.remove();
    }
  }

  function animateWinningSequence(winResult) {
    const winSet = new Set(winResult.winCells.map((cell) => `${cell.r},${cell.c}`));
    const discs = Array.from(dom.boardDiscsLayer.querySelectorAll('.disc'));

    discs.forEach((disc) => {
      const key = `${disc.dataset.row},${disc.dataset.col}`;
      if (!winSet.has(key)) {
        disc.classList.add('is-dimmed');
      }
    });

    // Lift & glow each winning disc sequentially along the winning line(s)
    const orderedCells = [];
    const pushed = new Set();
    winResult.winLines.forEach((line) => {
      line.forEach((cell) => {
        const key = `${cell.r},${cell.c}`;
        if (!pushed.has(key)) {
          pushed.add(key);
          orderedCells.push(cell);
        }
      });
    });

    orderedCells.forEach((cell, idx) => {
      const disc = dom.boardDiscsLayer.querySelector(
        `.disc[data-row="${cell.r}"][data-col="${cell.c}"]`
      );
      if (!disc) return;
      const delay = isReducedMotion() ? 0 : idx * 75;
      setTimeout(() => {
        disc.classList.add('is-winner');
        if (!isReducedMotion()) {
          disc.animate(
            [
              { transform: 'scale(1)' },
              { transform: 'scale(1.14)' },
              { transform: 'scale(1.06)' }
            ],
            { duration: 360, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', fill: 'forwards' }
          );
        }
      }, delay);
    });

    renderWinLines(winResult.winLines);
    launchConfetti();
    audio.playWin();
  }

  /* ==================== HUD, TUG-OF-WAR & TURN BANNER ==================== */
  function updateTurnBanner(message, toneClass) {
    const banner = dom.turnBanner;
    const apply = () => {
      banner.classList.remove('is-p1', 'is-p2', 'is-draw');
      banner.classList.add(toneClass);
      dom.turnBannerText.textContent = message;
    };

    if (isReducedMotion()) {
      apply();
      return;
    }

    banner.classList.add('is-swapping');
    setTimeout(() => {
      apply();
      banner.classList.remove('is-swapping');
    }, 115);
  }

  function updateScoreHud() {
    dom.nameP1.textContent = playerShortName(1);
    dom.nameP2.textContent = playerShortName(2);
    dom.scoreP1.textContent = String(state.scores[1]);
    dom.scoreP2.textContent = String(state.scores[2]);
    dom.roundCounter.textContent = `Round ${state.round}`;

    const isHumanP2 = state.mode !== 'cpu';
    dom.scoreHud.classList.toggle('is-human-p2', isHumanP2);

    const p1Active = state.status === 'playing' && state.currentPlayer === 1;
    const p2Active = state.status === 'playing' && state.currentPlayer === 2;
    dom.badgeP1.classList.toggle('is-active', p1Active);
    dom.badgeP2.classList.toggle('is-active', p2Active);

    // Tug-of-war ratio: smoothly shifts knob toward whoever leads
    const s1 = state.scores[1];
    const s2 = state.scores[2];
    const total = s1 + s2;
    let ratio = 0.5; // 0 = full P2, 0.5 = tie, 1 = full P1
    if (total > 0) {
      // Clamp between 0.14 and 0.86 so knob stays gracefully inside the track
      const raw = s1 / total;
      ratio = 0.14 + raw * 0.72;
    }

    dom.tugFillP1.style.transform = `scaleX(${ratio.toFixed(3)})`;
    dom.tugFillP2.style.transform = `scaleX(${(1 - ratio).toFixed(3)})`;

    const trackW = dom.tugTrack.clientWidth || 120;
    const usableHalf = Math.max(0, trackW / 2 - 11);
    const offsetPx = (ratio - 0.5) * 2 * usableHalf;
    dom.tugKnob.style.transform = `translate3d(${offsetPx.toFixed(1)}px, 0, 0)`;

    // Update meta pill
    const variantObj = VARIANTS[state.variant];
    if (state.mode === 'cpu') {
      dom.matchMetaText.textContent = `${variantObj.name} · ${DIFFICULTIES[state.difficulty].label}`;
    } else if (state.mode === 'local') {
      dom.matchMetaText.textContent = `${variantObj.name} · Pass & Play`;
    } else {
      const code = state.online.roomCode || '-----';
      dom.matchMetaText.textContent = `${variantObj.name} · Room ${code}`;
    }

    // Sidebar room badge & live stats
    const showRoom = state.mode === 'online' && Boolean(state.online.roomCode);
    dom.sidebarRoomBadge.hidden = !showRoom;
    if (showRoom) dom.sidebarRoomCode.textContent = state.online.roomCode;
    renderSidebarStats();
  }

  function updateDockButtons() {
    const canUndo =
      state.status === 'playing' &&
      !state.isAnimatingDrop &&
      !state.isAiThinking &&
      state.mode !== 'online' &&
      state.history.length > 0 &&
      !(state.mode === 'cpu' && state.history.length === 1 && state.history[0].player === 2);

    const canHint = canHumanActNow();

    dom.btnUndo.disabled = !canUndo;
    dom.btnHint.disabled = !canHint;
  }

  function refreshTurnCopy() {
    if (state.status !== 'playing') return;
    if (state.mode === 'cpu') {
      if (state.currentPlayer === 1) {
        updateTurnBanner('Your turn — pick a column', 'is-p1');
      } else {
        updateTurnBanner('Computer is thinking…', 'is-p2');
      }
    } else if (state.mode === 'online') {
      if (state.currentPlayer === state.online.localPlayer) {
        updateTurnBanner('Your move — drop a disc', `is-p${state.currentPlayer}`);
      } else {
        updateTurnBanner('Waiting for opponent…', `is-p${state.currentPlayer}`);
      }
    } else {
      const msg = state.currentPlayer === 1 ? "Player 1's turn" : "Player 2's turn";
      updateTurnBanner(msg, `is-p${state.currentPlayer}`);
    }
  }

  /* ==================== CORE MATCH FLOW ==================== */
  function switchScreen(name) {
    state.screen = name;
    dom.screenTitle.hidden = name !== 'title';
    dom.screenGame.hidden = name !== 'game';
    if (name === 'game') {
      requestAnimationFrame(() => {
        fitBoardToStage();
        previewAnim.snapToColumn(Math.floor(state.cols / 2));
      });
    }
  }

  function startMatch({ mode = state.mode, difficulty = state.difficulty, variant = state.variant, resetScores = false } = {}) {
    clearPendingTimers();
    state.mode = mode;
    state.difficulty = difficulty;
    state.variant = variant;

    const v = VARIANTS[variant] || VARIANTS.classic;
    state.rows = v.rows;
    state.cols = v.cols;
    state.connect = v.connect;

    if (resetScores) {
      state.scores = { 1: 0, 2: 0 };
      state.round = 1;
      state.startingPlayer = 1;
    }

    initRound();
    switchScreen('game');

    if (persisted.settings.theme === 'neon') {
      unlockAchievement('night_owl');
    }
  }

  function initRound() {
    clearPendingTimers();
    state.board = createEmptyBoard(state.rows, state.cols);
    state.history = [];
    state.status = 'playing';
    state.winner = null;
    state.winCells = [];
    state.winLines = [];
    state.lastAwardedPoints = 0;
    state.usedAssistThisRound = false;
    state.isAnimatingDrop = false;
    state.isAiThinking = false;
    state.currentPlayer = state.startingPlayer;
    state.hoveredCol = Math.floor(state.cols / 2);

    dom.boardDiscsLayer.innerHTML = '';
    dom.boardWinLayer.innerHTML = '';
    dom.confettiLayer.innerHTML = '';

    buildBoardFrontplateSvg();
    buildColumnHitboxes();
    fitBoardToStage();
    updateScoreHud();
    refreshTurnCopy();
    updatePreviewDiscAppearance();
    setHoveredColumn(state.hoveredCol, false);
    updateDockButtons();

    if (state.mode === 'cpu' && state.currentPlayer === 2) {
      scheduleAiMove();
    }
  }

  function clearPendingTimers() {
    if (state.aiTimer) {
      clearTimeout(state.aiTimer);
      state.aiTimer = null;
    }
    if (state.resultTimer) {
      clearTimeout(state.resultTimer);
      state.resultTimer = null;
    }
  }

  async function executeMove(col, { fromRemote = false } = {}) {
    if (state.status !== 'playing' || state.isAnimatingDrop) return false;
    const row = getDropRow(state.board, col);
    if (row === -1) {
      showToast('That column is full — try another!');
      return false;
    }

    clearHint();
    state.isAnimatingDrop = true;
    const player = state.currentPlayer;
    state.board[row][col] = player;
    state.history.push({ r: row, c: col, player });

    // Send move over PeerJS if local online player
    if (state.mode === 'online' && !fromRemote && state.online.conn && state.online.conn.open) {
      state.online.conn.send({ type: 'move', col });
    }

    updatePreviewDiscAppearance();
    updateDockButtons();

    const discEl = createDiscElement(row, col, player);
    dom.boardDiscsLayer.appendChild(discEl);
    await animateDiscDrop(discEl, row);

    state.isAnimatingDrop = false;

    // Update full-column state on hitbox
    const colBtn = dom.boardColumnsLayer.querySelector(`.col-hitbox[data-col="${col}"]`);
    if (colBtn && getDropRow(state.board, col) === -1) {
      colBtn.classList.add('is-full');
    }

    // Check Win
    const winResult = findWinningResult(state.board, player, state.connect);
    if (winResult) {
      handleRoundWin(player, winResult);
      return true;
    }

    // Check Draw
    if (isBoardFull(state.board)) {
      handleRoundDraw();
      return true;
    }

    // Next Turn
    state.currentPlayer = player === 1 ? 2 : 1;
    updateScoreHud();
    refreshTurnCopy();
    updatePreviewDiscAppearance();
    setHoveredColumn(state.hoveredCol, false);
    updateDockButtons();

    if (state.mode === 'cpu' && state.currentPlayer === 2) {
      scheduleAiMove();
    }
    return true;
  }

  function handleHumanColumnSelect(col) {
    if (!canHumanActNow()) return;
    executeMove(col);
  }

  function scheduleAiMove() {
    if (state.status !== 'playing' || state.mode !== 'cpu' || state.currentPlayer !== 2) return;
    state.isAiThinking = true;
    updatePreviewDiscAppearance();
    updateDockButtons();

    const thinkDelay = isReducedMotion() ? 200 : 340;
    state.aiTimer = setTimeout(() => {
      state.aiTimer = null;
      if (state.status !== 'playing' || state.currentPlayer !== 2) {
        state.isAiThinking = false;
        return;
      }
      const chosenCol = computeBestMove(state.board, 2, state.connect, state.difficulty);
      state.isAiThinking = false;
      if (chosenCol !== -1) {
        executeMove(chosenCol);
      }
    }, thinkDelay);
  }

  function handleRoundWin(winner, winResult) {
    state.status = 'won';
    state.winner = winner;
    state.winCells = winResult.winCells;
    state.winLines = winResult.winLines;

    // Points = number of connected discs in the winning line(s)
    const points = winResult.winCells.length;
    state.lastAwardedPoints = points;
    state.scores[winner] += points;

    updateScoreHud();
    updatePreviewDiscAppearance();
    setHoveredColumn(state.hoveredCol, false);
    updateDockButtons();

    const bannerMsg =
      state.mode === 'cpu'
        ? winner === 1 ? `You connected ${points}!` : `Computer connected ${points}!`
        : `${playerLabel(winner)} connected ${points}!`;
    updateTurnBanner(bannerMsg, `is-p${winner}`);

    animateWinningSequence(winResult);
    recordRoundStats({ outcome: 'win', winner, points, winResult });

    // Brief ~300ms slow-motion savor beat after sequential lift & line draw
    const resultDelay = isReducedMotion() ? 320 : 760;
    state.resultTimer = setTimeout(() => {
      state.resultTimer = null;
      showResultSheet({ outcome: 'win', winner, points });
    }, resultDelay);
  }

  function handleRoundDraw() {
    state.status = 'draw';
    state.winner = null;
    state.lastAwardedPoints = 2;
    state.scores[1] += 2;
    state.scores[2] += 2;

    updateScoreHud();
    updatePreviewDiscAppearance();
    setHoveredColumn(state.hoveredCol, false);
    updateDockButtons();
    updateTurnBanner("It's a tie — +2 points each!", 'is-draw');
    audio.playDraw();

    recordRoundStats({ outcome: 'draw', winner: null, points: 2, winResult: null });

    state.resultTimer = setTimeout(() => {
      state.resultTimer = null;
      showResultSheet({ outcome: 'draw', winner: null, points: 2 });
    }, isReducedMotion() ? 260 : 520);
  }

  function showResultSheet({ outcome, winner, points }) {
    if (outcome === 'draw') {
      dom.resultEmblem.style.background = 'linear-gradient(135deg, var(--p1-base) 50%, var(--p2-base) 50%)';
      dom.resultEmblem.innerHTML = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"><path d="M5 12h14"/></svg>`;
      dom.resultTitle.textContent = 'Table Tied!';
      dom.resultSubtitle.textContent = 'Every slot filled — 2 points each for a gritty battle.';
      dom.resultPoints.textContent = '+2 each';
    } else {
      const isPlayerVictory =
        (state.mode === 'cpu' && winner === 1) ||
        (state.mode === 'online' && winner === state.online.localPlayer) ||
        state.mode === 'local';

      dom.resultEmblem.style.background =
        winner === 1
          ? 'radial-gradient(circle at 32% 28%, var(--p1-light), var(--p1-base) 55%, var(--p1-dark))'
          : 'radial-gradient(circle at 32% 28%, var(--p2-light), var(--p2-base) 55%, var(--p2-dark))';
      dom.resultEmblem.innerHTML = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="${winner === 1 ? 'var(--p1-ink)' : 'var(--p2-ink)'}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/><path d="M8 22h8M12 15v7"/></svg>`;

      if (state.mode === 'cpu') {
        dom.resultTitle.textContent = winner === 1 ? 'You Won!' : 'Computer Wins';
      } else if (state.mode === 'online') {
        dom.resultTitle.textContent = isPlayerVictory ? 'You Won!' : 'Opponent Wins';
      } else {
        dom.resultTitle.textContent = `${playerLabel(winner)} Wins!`;
      }

      const moveCount = Math.ceil(state.history.length / 2);
      const lineNote = state.winLines.length > 1 ? ` across ${state.winLines.length} lines` : '';
      dom.resultSubtitle.textContent = `${points} discs connected${lineNote} in ${moveCount} moves.`;
      dom.resultPoints.textContent = isPlayerVictory ? `+${points}` : '0';
    }

    dom.resultMatchScore.textContent = `${state.scores[1]} – ${state.scores[2]}`;
    openSheet('sheet-result');
  }

  function startNextRound({ fromRemote = false } = {}) {
    closeSheet();
    state.round += 1;
    // Alternate who opens each round for fairness
    state.startingPlayer = state.startingPlayer === 1 ? 2 : 1;

    if (state.mode === 'online' && !fromRemote && state.online.conn && state.online.conn.open) {
      state.online.conn.send({ type: 'rematch', startingPlayer: state.startingPlayer, round: state.round });
    }

    initRound();
  }

  /* ==================== UNDO & HINT ==================== */
  function performUndo() {
    if (state.mode === 'online') {
      showToast('Undo is disabled during online matches.');
      return;
    }
    if (state.status !== 'playing' || state.isAnimatingDrop || state.isAiThinking) return;
    if (state.history.length === 0) return;

    const pops = state.mode === 'cpu' && state.currentPlayer === 1 && state.history.length >= 2 ? 2 : 1;
    if (state.mode === 'cpu' && state.history.length === 1 && state.history[0].player === 2) return;

    clearHint();
    state.usedAssistThisRound = true;

    for (let i = 0; i < pops; i++) {
      const last = state.history.pop();
      if (!last) break;
      state.board[last.r][last.c] = 0;
      const disc = dom.boardDiscsLayer.querySelector(
        `.disc[data-row="${last.r}"][data-col="${last.c}"]`
      );
      if (disc) disc.remove();
      state.currentPlayer = last.player;
    }

    audio.playUndo();
    updateScoreHud();
    refreshTurnCopy();
    updatePreviewDiscAppearance();
    setHoveredColumn(state.hoveredCol, false);
    updateDockButtons();
    showToast(pops === 2 ? 'Rewound last turn.' : 'Undid last move.');
  }

  function performHint() {
    if (!canHumanActNow()) return;
    state.usedAssistThisRound = true;
    const bestCol = computeBestMove(state.board, state.currentPlayer, state.connect, 'hard');
    if (bestCol === -1) return;

    clearHint();
    state.hintCol = bestCol;
    const btn = dom.boardColumnsLayer.querySelector(`.col-hitbox[data-col="${bestCol}"]`);
    if (btn) btn.classList.add('is-hint');

    setHoveredColumn(bestCol, false);
    previewAnim.setTargetX(previewAnim.colToPxX(bestCol));
    audio.playTap();
    showToast(`Try column ${bestCol + 1}!`);
  }

  /* ==================== STATS & ACHIEVEMENTS ==================== */
  function unlockAchievement(id) {
    if (persisted.achievements[id]) return;
    const ach = ACHIEVEMENTS.find((a) => a.id === id);
    if (!ach) return;
    persisted.achievements[id] = Date.now();
    savePersisted();
    showToast(`Achievement unlocked: ${ach.title}!`, 3200);
  }

  function recordRoundStats({ outcome, winner, points, winResult }) {
    const s = persisted.stats;
    s.played += 1;

    const humanPerspectivePlayer =
      state.mode === 'online' ? state.online.localPlayer : 1;

    if (outcome === 'draw') {
      s.draws += 1;
      s.streak = 0;
      s.totalPoints += 2;
    } else if (state.mode === 'local' || winner === humanPerspectivePlayer) {
      s.wins += 1;
      s.streak += 1;
      if (s.streak > s.bestStreak) s.bestStreak = s.streak;
      s.totalPoints += points;

      const movesByWinner = state.history.filter((m) => m.player === winner).length;
      if (s.fastestWin === null || movesByWinner < s.fastestWin) {
        s.fastestWin = movesByWinner;
      }

      if (state.mode === 'cpu' && state.difficulty === 'expert') {
        s.expertWins += 1;
        unlockAchievement('giant_slayer');
      }

      // Check achievements
      unlockAchievement('first_win');
      if (movesByWinner <= 7) unlockAchievement('quick_win');
      if (state.variant === 'grand') unlockAchievement('grand_master');
      if (state.variant === 'quick') unlockAchievement('speed_runner');
      if (points >= 5) unlockAchievement('five_alive');
      if (winResult && winResult.winLines.length >= 2) unlockAchievement('double_line');
      if (s.streak >= 3) unlockAchievement('hot_streak');
      if (!state.usedAssistThisRound) unlockAchievement('clean_sweep');
    } else {
      s.losses += 1;
      s.streak = 0;
    }

    if (persisted.settings.theme === 'neon') {
      unlockAchievement('night_owl');
    }

    savePersisted();
    renderSidebarStats();
  }

  function renderSidebarStats() {
    const s = persisted.stats;
    dom.sideStatWins.textContent = String(s.wins);
    dom.sideStatStreak.textContent = String(s.streak);
    dom.sideStatPoints.textContent = String(s.totalPoints);
  }

  function renderStats() {
    const s = persisted.stats;
    const winrate = s.played > 0 ? Math.round((s.wins / s.played) * 100) : 0;
    dom.statPlayed.textContent = String(s.played);
    dom.statWinrate.textContent = `${winrate}%`;
    dom.statStreak.textContent = String(s.streak);
    dom.statBestStreak.textContent = String(s.bestStreak);
    dom.statPoints.textContent = String(s.totalPoints);
    dom.statFastest.textContent = s.fastestWin !== null ? `${s.fastestWin} moves` : '—';
    dom.statWdl.textContent = `${s.wins} / ${s.draws} / ${s.losses}`;
    dom.statExpertWins.textContent = String(s.expertWins);
  }

  function renderAchievements() {
    const unlockedCount = ACHIEVEMENTS.filter((a) => persisted.achievements[a.id]).length;
    dom.achievementsProgress.textContent = `${unlockedCount} of ${ACHIEVEMENTS.length} unlocked`;

    dom.achievementsList.innerHTML = ACHIEVEMENTS.map((ach) => {
      const unlocked = Boolean(persisted.achievements[ach.id]);
      return `
        <li class="ach-item ${unlocked ? 'is-unlocked' : ''}">
          <div class="ach-icon" aria-hidden="true">${ach.icon}</div>
          <div class="ach-copy">
            <strong>${ach.title}</strong>
            <span>${ach.desc}</span>
          </div>
        </li>
      `;
    }).join('');
  }

  /* ==================== ONLINE MULTIPLAYER (PEERJS 5-CHAR CODE) ==================== */
  function generateRoomCode() {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    return code;
  }

  function renderOnlineSheet() {
    const st = state.online.status;
    dom.onlineStateIdle.hidden = st !== 'idle';
    dom.onlineStateLoading.hidden = st !== 'loading';
    dom.onlineStateConnected.hidden = st !== 'connected';
    dom.onlineStateError.hidden = st !== 'error';

    if (st === 'connected') {
      dom.onlineConnectedCode.textContent = state.online.roomCode || '-----';
      dom.onlineConnectedRole.textContent =
        state.online.localPlayer === 1
          ? 'You hosted this table and play first (Player 1).'
          : 'Joined friend’s table as Player 2.';
    }
  }

  function setOnlineError(title, copy) {
    cleanupPeer();
    state.online.status = 'error';
    dom.onlineErrorTitle.textContent = title;
    dom.onlineErrorCopy.textContent = copy;
    renderOnlineSheet();
  }

  function cleanupPeer() {
    if (state.online.conn) {
      try { state.online.conn.close(); } catch {}
      state.online.conn = null;
    }
    if (state.online.peer) {
      try { state.online.peer.destroy(); } catch {}
      state.online.peer = null;
    }
    state.online.roomCode = null;
    state.online.role = null;
  }

  function bindPeerConnection(conn) {
    state.online.conn = conn;

    conn.on('open', () => {
      state.online.status = 'connected';
      renderOnlineSheet();

      if (state.online.role === 'host') {
        conn.send({
          type: 'init',
          variant: state.variant
        });
        showToast('Friend joined your table!');
        closeSheet();
        startMatch({ mode: 'online', variant: state.variant, resetScores: true });
      }
    });

    conn.on('data', (payload) => {
      if (!payload || typeof payload !== 'object') return;
      if (payload.type === 'init' && state.online.role === 'guest') {
        const syncedVariant = VARIANTS[payload.variant] ? payload.variant : 'classic';
        showToast('Connected! Game on.');
        closeSheet();
        startMatch({ mode: 'online', variant: syncedVariant, resetScores: true });
      } else if (payload.type === 'move' && typeof payload.col === 'number') {
        executeMove(payload.col, { fromRemote: true });
      } else if (payload.type === 'rematch') {
        if (typeof payload.startingPlayer === 'number') {
          state.startingPlayer = payload.startingPlayer;
        }
        if (typeof payload.round === 'number') {
          state.round = payload.round;
        }
        closeSheet();
        initRound();
        showToast('Opponent started a rematch!');
      }
    });

    conn.on('close', () => {
      if (state.online.status === 'connected') {
        showToast('Opponent disconnected from the table.', 3200);
        setOnlineError('Opponent left', 'The peer-to-peer connection closed.');
        openSheet('sheet-online');
      }
    });

    conn.on('error', () => {
      setOnlineError('Connection lost', 'Could not reach the other player.');
    });
  }

  function hostOnlineTable() {
    if (typeof window.Peer === 'undefined') {
      setOnlineError('Online service unavailable', 'PeerJS could not load. Check your internet connection and try again.');
      return;
    }

    cleanupPeer();
    const code = generateRoomCode();
    state.online.roomCode = code;
    state.online.role = 'host';
    state.online.localPlayer = 1;
    state.online.status = 'loading';

    dom.onlineLoadingTitle.textContent = 'Opening your table…';
    dom.onlineLoadingCopy.textContent = 'Generating your 5-character room code.';
    dom.onlineCodeShowcase.hidden = true;
    renderOnlineSheet();

    const peer = new window.Peer(`${PEER_PREFIX}${code}`);
    state.online.peer = peer;

    peer.on('open', () => {
      dom.onlineLoadingTitle.textContent = 'Waiting for a friend…';
      dom.onlineLoadingCopy.textContent = 'Share this 5-character code. Your match starts as soon as they join.';
      dom.onlineHostedCode.textContent = code;
      dom.onlineCodeShowcase.hidden = false;
    });

    peer.on('connection', (conn) => {
      if (state.online.conn && state.online.conn.open) {
        conn.close();
        return;
      }
      bindPeerConnection(conn);
    });

    peer.on('error', (err) => {
      const msg =
        err && err.type === 'unavailable-id'
          ? 'That code was briefly taken. Tap Try Again for a fresh code.'
          : 'Could not reach the matchmaking server. Check your connection.';
      setOnlineError('Could not open table', msg);
    });
  }

  function joinOnlineTable(rawCode) {
    const code = (rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 5) {
      showToast('Enter a 5-character table code.');
      dom.inputRoomCode.focus();
      return;
    }
    if (typeof window.Peer === 'undefined') {
      setOnlineError('Online service unavailable', 'PeerJS could not load. Check your internet connection and try again.');
      return;
    }

    cleanupPeer();
    state.online.roomCode = code;
    state.online.role = 'guest';
    state.online.localPlayer = 2;
    state.online.status = 'loading';

    dom.onlineLoadingTitle.textContent = `Joining ${code}…`;
    dom.onlineLoadingCopy.textContent = 'Knocking on your friend’s tabletop.';
    dom.onlineCodeShowcase.hidden = true;
    renderOnlineSheet();

    const peer = new window.Peer();
    state.online.peer = peer;

    let connectTimeout = setTimeout(() => {
      if (state.online.status === 'loading') {
        setOnlineError('Table not found', `No open table matched ${code}. Double-check the code with your friend.`);
      }
    }, 10000);

    peer.on('open', () => {
      const conn = peer.connect(`${PEER_PREFIX}${code}`, { reliable: true });
      conn.on('open', () => clearTimeout(connectTimeout));
      bindPeerConnection(conn);
    });

    peer.on('error', () => {
      clearTimeout(connectTimeout);
      setOnlineError('Could not join table', `Unable to connect to ${code}. Make sure the host still has the room open.`);
    });
  }

  /* ==================== UI SETUP & EVENT WIRING ==================== */
  function syncTitleSetupUi() {
    dom.titleModeGroup.querySelectorAll('[data-mode]').forEach((btn) => {
      const sel = btn.dataset.mode === state.mode;
      btn.classList.toggle('is-selected', sel);
      btn.setAttribute('aria-checked', String(sel));
    });
    dom.titleDifficultyGroup.hidden = state.mode !== 'cpu';

    dom.titleDifficultyPills.querySelectorAll('[data-difficulty]').forEach((btn) => {
      const sel = btn.dataset.difficulty === state.difficulty;
      btn.classList.toggle('is-selected', sel);
      btn.setAttribute('aria-checked', String(sel));
    });

    dom.titleVariantGroup.querySelectorAll('[data-variant]').forEach((btn) => {
      const sel = btn.dataset.variant === state.variant;
      btn.classList.toggle('is-selected', sel);
      btn.setAttribute('aria-checked', String(sel));
    });

    dom.btnStartPlay.querySelector('span').textContent =
      state.mode === 'online' ? 'Open Online Lobby' : 'Play Now';
  }

  function syncNewGameSheetDraft() {
    sheetDraft.mode = state.mode;
    sheetDraft.difficulty = state.difficulty;
    sheetDraft.variant = state.variant;
    renderNewGameSheetDraft();
  }

  function renderNewGameSheetDraft() {
    dom.sheetModeGroup.querySelectorAll('[data-mode]').forEach((btn) => {
      const sel = btn.dataset.mode === sheetDraft.mode;
      btn.classList.toggle('is-selected', sel);
      btn.setAttribute('aria-checked', String(sel));
    });
    dom.sheetDifficultyGroup.hidden = sheetDraft.mode !== 'cpu';

    dom.sheetDifficultyPills.querySelectorAll('[data-difficulty]').forEach((btn) => {
      const sel = btn.dataset.difficulty === sheetDraft.difficulty;
      btn.classList.toggle('is-selected', sel);
      btn.setAttribute('aria-checked', String(sel));
    });

    dom.sheetVariantGroup.querySelectorAll('[data-variant]').forEach((btn) => {
      const sel = btn.dataset.variant === sheetDraft.variant;
      btn.classList.toggle('is-selected', sel);
      btn.setAttribute('aria-checked', String(sel));
    });
  }

  function bindEvents() {
    // Generic sheet openers & closers
    document.addEventListener('click', (e) => {
      const openTrigger = e.target.closest('[data-open-sheet]');
      if (openTrigger) {
        audio.playTap();
        openSheet(openTrigger.dataset.openSheet);
        return;
      }
      if (e.target.closest('[data-close-sheet]')) {
        audio.playTap();
        closeSheet();
      }
    });

    dom.sheetBackdrop.addEventListener('click', () => {
      audio.playTap();
      closeSheet();
    });

    // Theme pickers across title, sidebar, settings
    document.querySelectorAll('[data-theme-picker]').forEach((picker) => {
      picker.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-theme-value]');
        if (!chip) return;
        setTheme(chip.dataset.themeValue);
      });
    });

    // Title setup controls
    dom.titleModeGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      audio.playTap();
      state.mode = btn.dataset.mode;
      syncTitleSetupUi();
    });

    dom.titleDifficultyPills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-difficulty]');
      if (!btn) return;
      audio.playTap();
      state.difficulty = btn.dataset.difficulty;
      syncTitleSetupUi();
    });

    dom.titleVariantGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-variant]');
      if (!btn) return;
      audio.playTap();
      state.variant = btn.dataset.variant;
      syncTitleSetupUi();
    });

    dom.btnStartPlay.addEventListener('click', () => {
      audio.playTap();
      if (state.mode === 'online') {
        openSheet('sheet-online');
      } else {
        startMatch({
          mode: state.mode,
          difficulty: state.difficulty,
          variant: state.variant,
          resetScores: true
        });
      }
    });

    // Game topbar & dock
    dom.btnHome.addEventListener('click', () => {
      audio.playTap();
      clearPendingTimers();
      syncTitleSetupUi();
      switchScreen('title');
    });

    dom.btnSoundToggle.addEventListener('click', () => {
      persisted.settings.sound = !persisted.settings.sound;
      savePersisted();
      applySettings();
      if (persisted.settings.sound) audio.playTap();
      showToast(persisted.settings.sound ? 'Sound on' : 'Sound muted');
    });

    dom.btnUndo.addEventListener('click', performUndo);
    dom.btnHint.addEventListener('click', performHint);

    // Smooth pointer tracking across the board frame
    dom.boardFrame.addEventListener('pointermove', (e) => {
      if (!canHumanActNow()) return;
      const rect = dom.boardFrame.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      previewAnim.isPointerOver = true;
      previewAnim.setTargetX(relX);

      // Compute nearest column from pointer X
      const { w } = boardSvgDimensions();
      const svgX = (relX / rect.width) * w;
      const col = Math.floor((svgX - PAD_UNIT) / CELL_UNIT);
      if (col >= 0 && col < state.cols && col !== state.hoveredCol) {
        setHoveredColumn(col, e.pointerType === 'mouse');
      }
    });

    dom.boardFrame.addEventListener('pointerleave', () => {
      previewAnim.isPointerOver = false;
      previewAnim.setTargetX(previewAnim.colToPxX(state.hoveredCol));
    });

    // Menu sheet actions
    dom.menuQuickRematch.addEventListener('click', () => {
      audio.playTap();
      closeSheet();
      initRound();
      showToast('Fresh board ready!');
    });

    dom.menuGoTitle.addEventListener('click', () => {
      audio.playTap();
      closeSheet();
      clearPendingTimers();
      syncTitleSetupUi();
      switchScreen('title');
    });

    // New game sheet
    dom.sheetModeGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      audio.playTap();
      sheetDraft.mode = btn.dataset.mode;
      renderNewGameSheetDraft();
    });

    dom.sheetDifficultyPills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-difficulty]');
      if (!btn) return;
      audio.playTap();
      sheetDraft.difficulty = btn.dataset.difficulty;
      renderNewGameSheetDraft();
    });

    dom.sheetVariantGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-variant]');
      if (!btn) return;
      audio.playTap();
      sheetDraft.variant = btn.dataset.variant;
      renderNewGameSheetDraft();
    });

    dom.btnSheetResetScores.addEventListener('click', () => {
      audio.playTap();
      state.scores = { 1: 0, 2: 0 };
      state.round = 1;
      updateScoreHud();
      showToast('Match scores cleared.');
    });

    dom.btnSheetStart.addEventListener('click', () => {
      audio.playTap();
      closeSheet();
      if (sheetDraft.mode === 'online') {
        state.variant = sheetDraft.variant;
        openSheet('sheet-online');
      } else {
        const changedSetup =
          sheetDraft.mode !== state.mode ||
          sheetDraft.variant !== state.variant ||
          sheetDraft.difficulty !== state.difficulty;
        startMatch({
          mode: sheetDraft.mode,
          difficulty: sheetDraft.difficulty,
          variant: sheetDraft.variant,
          resetScores: changedSetup
        });
      }
    });

    // Result sheet
    dom.btnResultPeek.addEventListener('click', () => {
      audio.playTap();
      closeSheet();
    });

    dom.btnResultRematch.addEventListener('click', () => {
      audio.playTap();
      startNextRound();
    });

    // Settings toggles
    dom.toggleColorblind.addEventListener('change', () => {
      persisted.settings.colorblind = dom.toggleColorblind.checked;
      savePersisted();
      applySettings();
      audio.playTap();
    });

    dom.toggleSound.addEventListener('change', () => {
      persisted.settings.sound = dom.toggleSound.checked;
      savePersisted();
      applySettings();
      if (persisted.settings.sound) audio.playTap();
    });

    dom.toggleReducedMotion.addEventListener('change', () => {
      persisted.settings.reducedMotion = dom.toggleReducedMotion.checked;
      savePersisted();
      applySettings();
      audio.playTap();
    });

    // Stats reset
    dom.btnResetStats.addEventListener('click', () => {
      audio.playTap();
      const fresh = defaultPersisted();
      persisted.stats = fresh.stats;
      persisted.achievements = {};
      savePersisted();
      renderStats();
      renderSidebarStats();
      showToast('Statistics and achievements reset.');
    });

    // Online sheet handlers
    dom.btnOnlineHost.addEventListener('click', () => {
      audio.playTap();
      hostOnlineTable();
    });

    dom.formOnlineJoin.addEventListener('submit', (e) => {
      e.preventDefault();
      audio.playTap();
      joinOnlineTable(dom.inputRoomCode.value);
    });

    dom.inputRoomCode.addEventListener('input', () => {
      dom.inputRoomCode.value = dom.inputRoomCode.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    });

    dom.btnCopyCode.addEventListener('click', async () => {
      const code = state.online.roomCode;
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
        showToast(`Copied ${code}!`);
      } catch {
        showToast(`Code: ${code}`);
      }
    });

    dom.btnOnlineCancel.addEventListener('click', () => {
      audio.playTap();
      cleanupPeer();
      state.online.status = 'idle';
      renderOnlineSheet();
    });

    dom.btnOnlineLeave.addEventListener('click', () => {
      audio.playTap();
      cleanupPeer();
      state.online.status = 'idle';
      renderOnlineSheet();
      showToast('Left online table.');
    });

    dom.btnOnlineRetry.addEventListener('click', () => {
      audio.playTap();
      state.online.status = 'idle';
      renderOnlineSheet();
    });

    // Keyboard controls: 1-9, Arrows, Enter/Space, U, H, N, Escape
    document.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
        if (e.key === 'Escape' && activeSheet) closeSheet();
        return;
      }

      if (e.key === 'Escape' && activeSheet) {
        e.preventDefault();
        closeSheet();
        return;
      }

      if (activeSheet) return;
      if (state.screen !== 'game') return;

      const key = e.key;
      if (key >= '1' && key <= '9') {
        const col = Number(key) - 1;
        if (col < state.cols) {
          e.preventDefault();
          previewAnim.isPointerOver = false;
          setHoveredColumn(col, false);
          handleHumanColumnSelect(col);
        }
        return;
      }

      if (key === 'ArrowLeft') {
        e.preventDefault();
        previewAnim.isPointerOver = false;
        setHoveredColumn((state.hoveredCol - 1 + state.cols) % state.cols, true);
        return;
      }

      if (key === 'ArrowRight') {
        e.preventDefault();
        previewAnim.isPointerOver = false;
        setHoveredColumn((state.hoveredCol + 1) % state.cols, true);
        return;
      }

      if (key === 'Enter' || key === ' ') {
        if (document.activeElement && document.activeElement.tagName === 'BUTTON' && !document.activeElement.classList.contains('col-hitbox')) {
          return;
        }
        e.preventDefault();
        handleHumanColumnSelect(state.hoveredCol);
        return;
      }

      const lower = key.toLowerCase();
      if (lower === 'u') {
        e.preventDefault();
        performUndo();
      } else if (lower === 'h') {
        e.preventDefault();
        performHint();
      } else if (lower === 'n') {
        e.preventDefault();
        if (state.status === 'won' || state.status === 'draw') {
          startNextRound();
        } else {
          initRound();
          showToast('Fresh board ready!');
        }
      }
    });
  }

  /* ==================== TEXT RENDER HOOK (MUST NOT BREAK) ==================== */
  window.render_game_to_text = function renderGameToText() {
    const v = VARIANTS[state.variant] || VARIANTS.classic;
    const header = [
      `Stack Four | Screen: ${state.screen} | Mode: ${state.mode}${state.mode === 'cpu' ? ` (${state.difficulty})` : ''}`,
      `Variant: ${v.name} (${state.cols}x${state.rows}, connect ${state.connect}) | Theme: ${persisted.settings.theme} | ColorBlind: ${persisted.settings.colorblind}`,
      `Status: ${state.status} | Round: ${state.round} | Turn: P${state.currentPlayer} | Scores: P1=${state.scores[1]} P2=${state.scores[2]}`
    ];

    if (state.winner) {
      header.push(`Winner: P${state.winner} (+${state.lastAwardedPoints} pts) | WinCells: ${state.winCells.map((c) => `(${c.r},${c.c})`).join(' ')}`);
    }

    if (state.board.length > 0) {
      const colLabels = Array.from({ length: state.cols }, (_, i) => String(i + 1)).join(' ');
      const gridLines = state.board.map((row) =>
        row.map((cell) => (cell === 0 ? '.' : String(cell))).join(' ')
      );
      header.push(`Cols: ${colLabels}`);
      header.push(...gridLines);
    }

    return header.join('\n');
  };

  /* ==================== BOOT ==================== */
  function init() {
    applySettings();
    syncTitleSetupUi();
    renderSidebarStats();
    bindEvents();
    stageResizeObserver.observe(dom.boardStage);
    window.addEventListener('resize', fitBoardToStage, { passive: true });
  }

  init();
})();
