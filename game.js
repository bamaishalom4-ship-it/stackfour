/* ==========================================================================
   Stack Four — Core Engine, AI, Win Rings, 5-Step Tug-of-War,
   Retro Stats/Achievements/High-Score Sheets, Warm Audio & PeerJS Online
   ========================================================================== */

(() => {
  'use strict';

  /* ==================== CONSTANTS & CONFIGURATION ==================== */
  const STORAGE_KEY = 'stackfour.v2';
  const LEGACY_STORAGE_KEY = 'stackFour_v2_state';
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

  const BUCKETS = [
    { key: 'easy',   label: 'EASY' },
    { key: 'medium', label: 'MEDIUM' },
    { key: 'hard',   label: 'HARD' },
    { key: 'expert', label: 'EXPERT' },
    { key: 'local',  label: '2 PLAYERS' },
    { key: 'online', label: 'ONLINE' }
  ];

  const THEMES = ['classic', 'ocean', 'ember', 'mono', 'neon'];

  const OUTCOME_QUOTES = {
    win: [
      'Brilliant. You read the board perfectly.',
      'Clean finish. The table is yours!',
      'Sharp drop. Nobody saw that coming.',
      'Masterful play. Care for another?'
    ],
    loss: [
      'Never give up. Play again!',
      'So close. One move changed everything.',
      'Tough break. Ready for revenge?',
      'You almost had it. Run it back!'
    ],
    draw: [
      'Nobody blinked. Go again?',
      'Dead even. Settle it next round!',
      'Not a single inch given. Rematch?'
    ]
  };

  // SVG board coordinate geometry (shared between SVG frontplate, disc layer & win overlay)
  const CELL_UNIT = 100;
  const PAD_UNIT = 24;
  const HOLE_RADIUS = 39;
  const DISC_UNIT = 84;

  /* ==================== 33 ACHIEVEMENTS CATALOG ==================== */
  const ACHIEVEMENTS = [
    { id: 'first_blood',    title: 'First blood',               desc: 'Win your first match against the computer',                  badge: '1',   tone: 'red' },
    { id: 'play_10',        title: '10 and counting',           desc: 'Play 10 matches',                                            badge: '10',  tone: 'blue',   target: 10,   progress: (a) => a.totalGames },
    { id: 'play_100',       title: 'Graining experience',       desc: 'Play 100 matches',                                           badge: '100', tone: 'blue',   target: 100,  progress: (a) => a.totalGames },
    { id: 'play_500',       title: 'Expert',                    desc: 'Play 500 matches',                                           badge: '500', tone: 'purple', target: 500,  progress: (a) => a.totalGames },
    { id: 'play_1000',      title: "I'm a fan",                 desc: 'Play 1000 matches',                                          badge: '1K',  tone: 'purple', target: 1000, progress: (a) => a.totalGames },
    { id: 'play_5000',      title: 'Inseparable',               desc: 'Play 5000 matches',                                          badge: '5K',  tone: 'gold',   target: 5000, progress: (a) => a.totalGames },
    { id: 'win_25',         title: 'Quarter century',           desc: 'Win 25 matches',                                             badge: '25',  tone: 'green',  target: 25,   progress: (a) => a.totalWins },
    { id: 'win_100',        title: 'Centurion',                 desc: 'Win 100 matches',                                            badge: '100', tone: 'gold',   target: 100,  progress: (a) => a.totalWins },
    { id: 'time_1h',        title: 'Time flies',                desc: 'Play for one hour in total',                                 badge: '1H',  tone: 'teal',   target: 60,   unit: 'min', progress: (a) => Math.floor(a.totalTimeMs / 60000) },
    { id: 'points_1000',    title: 'Point collector',           desc: 'Score 1000 points in total',                                 badge: '1K',  tone: 'gold',   target: 1000, progress: (a) => a.totalPoints },
    { id: 'speedy_30s',     title: 'Speedy Gonzales',           desc: 'Win a match in under 30 seconds',                            badge: '30"', tone: 'teal' },
    { id: 'fast_10s',       title: 'Fast as lightning',         desc: 'Win a match in under 10 seconds',                            badge: '10"', tone: 'gold' },
    { id: 'moves_8',        title: 'Lightning moves',           desc: 'Win in 8 of your own moves or fewer',                        badge: '8',   tone: 'green' },
    { id: 'play_2p',        title: 'Human versus human',        desc: 'Play a 2-player match',                                      badge: '2P',  tone: 'blue' },
    { id: 'play_online',    title: 'The world is your oyster',  desc: 'Play an online match',                                       badge: 'NET', tone: 'teal' },
    { id: 'the_magician',   title: 'The magician',              desc: 'Reach 100% of the tug-of-war gauge',                         badge: '★',   tone: 'purple' },
    { id: 'connect_5',      title: 'Fantastic five',            desc: 'Win connecting 5 discs',                                     badge: '5',   tone: 'green' },
    { id: 'connect_6',      title: 'Six little chips',          desc: 'Win connecting 6',                                           badge: '6',   tone: 'teal' },
    { id: 'connect_7',      title: 'Seventh heaven',            desc: 'Win connecting 7',                                           badge: '7',   tone: 'purple' },
    { id: 'connect_8',      title: 'Bragadocious',              desc: 'Win connecting 8',                                           badge: '8',   tone: 'gold' },
    { id: 'double_trouble', title: 'Double trouble',            desc: 'Complete two lines with one disc',                           badge: '×2',  tone: 'red' },
    { id: 'streak_med_5',   title: 'Best fingertips',           desc: 'Win 5 in a row on Medium',                                   badge: '5',   tone: 'green',  target: 5,    progress: (a) => a.bestRun.medium },
    { id: 'streak_hard_5',  title: 'The winner takes it all',   desc: 'Win 5 in a row on Hard',                                     badge: '5',   tone: 'red',    target: 5,    progress: (a) => a.bestRun.hard },
    { id: 'streak_easy_10', title: 'High ten',                  desc: 'Win 10 in a row on Easy',                                    badge: '10',  tone: 'blue',   target: 10,   progress: (a) => a.bestRun.easy },
    { id: 'streak_med_10',  title: 'Tell us your tricks',       desc: 'Win 10 in a row on Medium',                                  badge: '10',  tone: 'purple', target: 10,   progress: (a) => a.bestRun.medium },
    { id: 'streak_hard_10', title: 'The smasher',               desc: 'Win 10 in a row on Hard',                                    badge: '10',  tone: 'gold',   target: 10,   progress: (a) => a.bestRun.hard },
    { id: 'brain_trust',    title: 'Brain trust',               desc: 'Beat Hard or Expert',                                        badge: 'IQ',  tone: 'purple' },
    { id: 'grandmaster',    title: 'Grandmaster',               desc: 'Beat Expert without a hint',                                 badge: '♛',   tone: 'gold' },
    { id: 'no_help',        title: 'No help needed',            desc: 'Win without undo or hint',                                   badge: '✓',   tone: 'green' },
    { id: 'bounce_back',    title: 'Bounce back',               desc: 'Win right after a loss',                                     badge: '↺',   tone: 'blue' },
    { id: 'comeback',       title: 'Comeback',                  desc: 'Win after the computer had three in a row with an open slot', badge: '↑',  tone: 'red' },
    { id: 'draws_10',       title: 'Tied up',                   desc: 'Draw 10 matches',                                            badge: '10',  tone: 'teal',   target: 10,   progress: (a) => a.totalTied },
    { id: 'go_big',         title: 'Go big',                    desc: 'Win on the Grand board',                                     badge: '9×7', tone: 'gold' }
  ];

  /* ==================== VERSIONED PERSISTENCE (stackfour.v2) ==================== */
  function emptyBucket() {
    return {
      points: 0,
      games: 0,
      won: 0,
      tied: 0,
      lost: 0,
      currentRun: 0,
      bestRun: 0,
      totalTimeMs: 0,
      fastestWinMs: null,
      lastGame: null // { points, run, timeMs, isNewBestTime }
    };
  }

  function defaultPersisted() {
    const statsByBucket = {};
    BUCKETS.forEach((b) => { statsByBucket[b.key] = emptyBucket(); });
    return {
      version: 2,
      settings: {
        theme: 'classic',
        colorblind: false,
        sound: true,
        reducedMotion: false
      },
      statsByBucket,
      highScores: [], // [{ points, bucket, date }]
      achievements: {
        unlocked: {},
        seenCount: 0
      },
      lastOutcome: null
    };
  }

  function loadPersisted() {
    const base = defaultPersisted();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        // Carry over settings from earlier key if present
        const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (legacyRaw) {
          const legacy = JSON.parse(legacyRaw);
          if (legacy && legacy.settings) {
            base.settings = { ...base.settings, ...legacy.settings };
          }
        }
        return base;
      }

      const parsed = JSON.parse(raw);
      base.settings = { ...base.settings, ...(parsed.settings || {}) };
      BUCKETS.forEach((b) => {
        if (parsed.statsByBucket && parsed.statsByBucket[b.key]) {
          base.statsByBucket[b.key] = { ...emptyBucket(), ...parsed.statsByBucket[b.key] };
        }
      });
      if (Array.isArray(parsed.highScores)) {
        base.highScores = parsed.highScores.slice(0, 10);
      }
      if (parsed.achievements) {
        base.achievements = {
          unlocked: { ...(parsed.achievements.unlocked || {}) },
          seenCount: Number(parsed.achievements.seenCount || 0)
        };
      }
      if (parsed.lastOutcome) {
        base.lastOutcome = parsed.lastOutcome;
      }
      return base;
    } catch {
      return base;
    }
  }

  const persisted = loadPersisted();

  function savePersisted() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
    } catch {
      // Ignore storage quota or blocked storage gracefully
    }
  }

  function computeAggregateStats() {
    let totalGames = 0;
    let totalWins = 0;
    let totalTied = 0;
    let totalPoints = 0;
    let totalTimeMs = 0;
    let maxStreak = 0;
    const bestRun = {};

    BUCKETS.forEach((b) => {
      const s = persisted.statsByBucket[b.key];
      totalGames += s.games;
      totalWins += s.won;
      totalTied += s.tied;
      totalPoints += s.points;
      totalTimeMs += s.totalTimeMs;
      if (s.currentRun > maxStreak) maxStreak = s.currentRun;
      bestRun[b.key] = s.bestRun;
    });

    return {
      totalGames,
      totalWins,
      totalTied,
      totalPoints,
      totalTimeMs,
      maxStreak,
      bestRun
    };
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

    playClack(row = 3, strength = 1) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const pitchBase = Math.max(150, 260 - row * 14);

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

    playWin() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const notes = [392.0, 493.88, 587.33, 783.99];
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

  /* ==================== SESSION GAME STATE ==================== */
  const state = {
    screen: 'title', // 'title' | 'game'
    mode: 'cpu',     // 'cpu' | 'local' | 'online'
    difficulty: 'medium',
    variant: 'classic',

    rows: 6,
    cols: 7,
    connect: 4,
    board: [],
    history: [],
    currentPlayer: 1,
    startingPlayer: 1,
    status: 'idle', // 'idle' | 'playing' | 'won' | 'draw'
    winner: null,
    winCells: [],
    winLines: [],
    lastAwardedPoints: 0,

    scores: { 1: 0, 2: 0 },
    round: 1,

    // 5-step tug-of-war: -5 (P1 max) .. 0 (centre) .. +5 (P2 max). Session-only!
    tugStep: 0,

    // Per-round telemetry for stats & achievements
    roundStartTime: null,
    lastRoundTimeMs: 0,
    usedUndoThisRound: false,
    usedHintThisRound: false,
    cpuHadThreatThisRound: false,
    justSetBestTime: false,
    statsBucketIndex: 1, // default MEDIUM

    isAnimatingDrop: false,
    isAiThinking: false,
    aiTimer: null,
    resultTimer: null,

    hoveredCol: 3,
    hintCol: null,

    online: {
      peer: null,
      conn: null,
      roomCode: null,
      role: null,
      localPlayer: 1,
      status: 'idle'
    }
  };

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

    // Title
    titleModeGroup: $('title-mode-group'),
    titleDifficultyGroup: $('title-difficulty-group'),
    titleDifficultyPills: $('title-difficulty-pills'),
    titleVariantGroup: $('title-variant-group'),
    btnStartPlay: $('btn-start-play'),

    // Game HUD & Tug-of-War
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
    tugWrapper: $('tug-wrapper'),
    tugTrack: $('tug-track'),
    tugFillP1: $('tug-fill-p1'),
    tugFillP2: $('tug-fill-p2'),
    tugDots: $('tug-dots'),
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
    sheetHighscore: $('sheet-highscore'),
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

    // Retro Game Over sheet
    resultBanner: $('result-banner'),
    resultBannerTitle: $('result-banner-title'),
    resultQuote: $('result-quote'),
    resultDetail: $('result-detail'),
    btnResultRematch: $('btn-result-rematch'),
    resultRowBest: $('result-row-best'),
    resultRowPoints: $('result-row-points'),
    resultRowAch: $('result-row-ach'),
    dotStats: $('dot-stats'),
    dotAchievements: $('dot-achievements'),

    // Retro Statistics sheet
    btnStatsPrev: $('btn-stats-prev'),
    btnStatsNext: $('btn-stats-next'),
    statsBucketLabel: $('stats-bucket-label'),
    statLastPoints: $('stat-last-points'),
    statLastRun: $('stat-last-run'),
    statLastTime: $('stat-last-time'),
    statTotalPoints: $('stat-total-points'),
    statGamesPlayed: $('stat-games-played'),
    statGamesWon: $('stat-games-won'),
    statGamesTied: $('stat-games-tied'),
    statWinPct: $('stat-win-pct'),
    statBestRun: $('stat-best-run'),
    statAvgTime: $('stat-avg-time'),
    statMinWinTime: $('stat-min-win-time'),
    badgeNewBest: $('badge-new-best'),
    statTimePlayed: $('stat-time-played'),
    btnResetStats: $('btn-reset-stats'),

    // Retro Achievements & High-Score sheets
    achievementsProgress: $('achievements-progress'),
    achievementsList: $('achievements-list'),
    highscoreEmpty: $('highscore-empty'),
    highscoreList: $('highscore-list'),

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
    menuInstallApp: $('menu-install-app'),
    menuGoTitle: $('menu-go-title'),

    // PWA Install Banner
    pwaInstallBanner: $('pwa-install-banner'),
    pwaBannerSub: $('pwa-banner-sub'),
    btnPwaInstall: $('btn-pwa-install'),
    btnPwaDismiss: $('btn-pwa-dismiss')
  };

  /* ==================== HELPERS & TIME FORMATTING ==================== */
  function isReducedMotion() {
    return (
      persisted.settings.reducedMotion ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function currentBucketKey() {
    if (state.mode === 'cpu') return state.difficulty;
    if (state.mode === 'online') return 'online';
    return 'local';
  }

  function bucketLabel(key) {
    const found = BUCKETS.find((b) => b.key === key);
    return found ? found.label : key.toUpperCase();
  }

  // Format: 48", 3' 07", 7h 11' 55"
  function formatDuration(ms) {
    if (ms === null || ms === undefined || Number.isNaN(ms)) return '—';
    const totalSec = Math.max(0, Math.round(ms / 1000));
    if (totalSec < 60) {
      return `${totalSec}"`;
    }
    const hours = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const secStr = String(secs).padStart(2, '0');
    if (hours === 0) {
      return `${mins}' ${secStr}"`;
    }
    const minStr = String(mins).padStart(2, '0');
    return `${hours}h ${minStr}' ${secStr}"`;
  }

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  /* ==================== TOAST & SEQUENTIAL ACHIEVEMENT QUEUE ==================== */
  const toastQueue = [];
  let isDrainingQueue = false;
  let activeToastTimer = null;

  function displaySingleToast(message, duration = 2200) {
    if (activeToastTimer) {
      clearTimeout(activeToastTimer);
      activeToastTimer = null;
    }
    while (dom.toastRegion.children.length > 0) {
      dom.toastRegion.firstElementChild.remove();
    }
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    dom.toastRegion.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-shown'));
    activeToastTimer = setTimeout(() => {
      el.classList.remove('is-shown');
      setTimeout(() => el.remove(), 240);
      activeToastTimer = null;
    }, duration);
  }

  function showToast(message, duration = 2200) {
    if (isDrainingQueue) {
      toastQueue.push({ message, duration });
      return;
    }
    displaySingleToast(message, duration);
  }

  function enqueueSequentialToast(message) {
    toastQueue.push({ message, duration: 1220 });
    if (!isDrainingQueue) {
      drainToastQueue();
    }
  }

  function drainToastQueue() {
    if (toastQueue.length === 0) {
      isDrainingQueue = false;
      return;
    }
    isDrainingQueue = true;
    const next = toastQueue.shift();
    displaySingleToast(next.message, next.duration);
    setTimeout(() => {
      drainToastQueue();
    }, 1400);
  }

  function playerLabel(p) {
    if (state.mode === 'cpu') return p === 1 ? 'You' : 'Computer';
    if (state.mode === 'online') return p === state.online.localPlayer ? 'You' : 'Opponent';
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

    if (sheetId === 'sheet-stats') {
      const idx = BUCKETS.findIndex((b) => b.key === currentBucketKey());
      state.statsBucketIndex = idx >= 0 ? idx : 1;
      renderStats();
      state.justSetBestTime = false;
      updateNotificationDots();
    }
    if (sheetId === 'sheet-achievements') {
      markAchievementsSeen();
      renderAchievements();
      updateNotificationDots();
    }
    if (sheetId === 'sheet-highscore') renderHighScores();
    if (sheetId === 'sheet-new-game') syncNewGameSheetDraft();
    if (sheetId === 'sheet-online') renderOnlineSheet();

    dom.sheetBackdrop.hidden = false;
    target.hidden = false;
    activeSheet = target;

    const scrollArea = target.querySelector('.retro-scroll-body, .sheet-body');
    if (scrollArea) scrollArea.scrollTop = 0;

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
        <rect width="${w}" height="${h}" rx="34" fill="url(#bf-plastic)" mask="url(#${maskId})"/>
        <rect x="16" y="6" width="${w - 32}" height="28" rx="14" fill="url(#bf-sheen)" mask="url(#${maskId})"/>
        <rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="30" fill="none" stroke="url(#bf-bevel)" stroke-width="7"/>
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

    const availW = Math.max(240, stageRect.width - 8);
    const availH = Math.max(210, stageRect.height - 8);

    const heightFactor = (1 / aspect) + (0.98 * CELL_UNIT) / w;
    const maxWFromH = (availH - 28) / heightFactor;
    const maxDesktopCap = state.cols === 9 ? 620 : state.cols === 5 ? 460 : 540;

    const boardW = Math.floor(Math.max(240, Math.min(availW, maxWFromH, maxDesktopCap)));
    const boardH = Math.floor(boardW / aspect);
    const cellPx = boardW * (CELL_UNIT / w);

    dom.boardAssembly.style.setProperty('--board-px-w', `${boardW}px`);
    dom.boardAssembly.style.setProperty('--board-px-h', `${boardH}px`);
    dom.boardAssembly.style.setProperty('--cell-px', `${cellPx.toFixed(2)}px`);

    previewAnim.snapToColumn(state.hoveredCol);
    updateTugOfWar();

    // Recompute SVG win rings & connecting line coordinates on resize/scale change
    if (state.status === 'won' && state.winLines.length > 0) {
      renderWinOverlay({ winLines: state.winLines, winCells: state.winCells }, { instant: true });
    }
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

  /* ==================== BOARD LOGIC, WIN & THREAT DETECTION ==================== */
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

  // Used for Comeback achievement (#31): computer had 3 in a row with an open slot
  function hasThreeInRowWithOpenSlot(board, player) {
    const rows = board.length;
    const cols = board[0].length;
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        for (const [dr, dc] of dirs) {
          const endR = r + dr * 3;
          const endC = c + dc * 3;
          if (endR < 0 || endR >= rows || endC < 0 || endC >= cols) continue;

          let mine = 0;
          let empty = 0;
          for (let k = 0; k < 4; k++) {
            const val = board[r + dr * k][c + dc * k];
            if (val === player) mine++;
            else if (val === 0) empty++;
          }
          if (mine === 3 && empty === 1) return true;
        }
      }
    }
    return false;
  }

  function findWinningResult(board, player, connect) {
    const rows = board.length;
    const cols = board[0].length;
    const dirs = [
      [0, 1],
      [1, 0],
      [1, 1],
      [1, -1]
    ];

    const winLines = [];
    const seenLineKeys = new Set();
    const cellMap = new Map();

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (board[r][c] !== player) continue;
        for (const [dr, dc] of dirs) {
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

    const centerCol = Math.floor(cols / 2);
    for (let r = 0; r < rows; r++) {
      if (board[r][centerCol] === aiPlayer) score += 6;
      else if (board[r][centerCol] === oppPlayer) score -= 5;
      if (centerCol - 1 >= 0 && board[r][centerCol - 1] === aiPlayer) score += 2;
      if (centerCol + 1 < cols && board[r][centerCol + 1] === aiPlayer) score += 2;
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

    if (cfg.randomChance > 0 && Math.random() < cfg.randomChance) {
      return validCols[Math.floor(Math.random() * validCols.length)];
    }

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
      if (depth === 0) return evaluateBoard(work, turnPlayer, connect);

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

  /* ==================== 1. ANIMATED SVG WIN CAPSULE OUTLINE ==================== */
  function renderWinOverlay(winResult, { instant = false } = {}) {
    dom.boardWinLayer.innerHTML = '';
    const boardW = dom.boardFrame.clientWidth;
    const boardH = dom.boardFrame.clientHeight;
    if (!boardW || !boardH || !winResult || !winResult.winLines.length) return;

    const { w, h } = boardSvgDimensions();
    const cellPx = boardW * (CELL_UNIT / w);
    const radius = +(cellPx * 0.45).toFixed(2);
    const noAnim = instant || isReducedMotion();

    const capsuleParts = [];

    winResult.winLines.forEach((line, lineIdx) => {
      const first = cellCenterSvg(line[0].r, line[0].c);
      const last = cellCenterSvg(line[line.length - 1].r, line[line.length - 1].c);

      const x1 = (first.cx / w) * boardW;
      const y1 = (first.cy / h) * boardH;
      const x2 = (last.cx / w) * boardW;
      const y2 = (last.cy / h) * boardH;

      const dist = Math.hypot(x2 - x1, y2 - y1);
      const angleDeg = +((Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI).toFixed(2);
      const rectW = +(dist + radius * 2).toFixed(2);
      const rectH = +(radius * 2).toFixed(2);
      const perimeter = +(2 * dist + 2 * Math.PI * radius).toFixed(2);

      const delay = noAnim ? 0 : lineIdx * 180;
      const offset = noAnim ? 0 : perimeter;
      const xform = `translate(${x1.toFixed(2)} ${y1.toFixed(2)}) rotate(${angleDeg})`;

      capsuleParts.push(
        `<rect class="win-capsule-outline" x="${(-radius).toFixed(2)}" y="${(-radius).toFixed(2)}" width="${rectW}" height="${rectH}" rx="${radius}" ry="${radius}" transform="${xform}" stroke-dasharray="${perimeter}" stroke-dashoffset="${offset}" style="animation-delay:${delay}ms"/>`,
        `<rect class="win-capsule-stroke" x="${(-radius).toFixed(2)}" y="${(-radius).toFixed(2)}" width="${rectW}" height="${rectH}" rx="${radius}" ry="${radius}" transform="${xform}" stroke-dasharray="${perimeter}" stroke-dashoffset="${offset}" style="animation-delay:${delay}ms"/>`
      );
    });

    dom.boardWinLayer.innerHTML = `
      <svg class="win-overlay-svg${noAnim ? ' is-instant' : ''}" viewBox="0 0 ${boardW} ${boardH}" width="${boardW}" height="${boardH}" aria-hidden="true">
        <g class="win-capsules-group">${capsuleParts.join('')}</g>
      </svg>
    `;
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

    const count = 40;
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
      if (winSet.has(key)) {
        disc.classList.add('is-winner');
      } else {
        disc.classList.add('is-dimmed');
      }
    });

    renderWinOverlay(winResult, { instant: false });
    launchConfetti();
    audio.playWin();
  }

  /* ==================== 2. 5-STEP TUG-OF-WAR & HUD ==================== */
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

  function updateTugOfWar() {
    const step = Math.max(-5, Math.min(5, state.tugStep));
    state.tugStep = step;

    // 11 positions: -5 (0%) .. 0 (50%) .. +5 (100%)
    const frac = (step + 5) / 10;
    dom.tugFillP1.style.transform = `scaleX(${frac.toFixed(3)})`;
    dom.tugFillP2.style.transform = `scaleX(${(1 - frac).toFixed(3)})`;

    const trackW = dom.tugTrack.clientWidth || 160;
    const offsetPx = (step / 5) * (trackW / 2);
    dom.tugKnob.style.transform = `translate3d(${offsetPx.toFixed(1)}px, 0, 0)`;

    dom.tugKnob.classList.toggle('is-center', step === 0);
    dom.tugKnob.classList.toggle('is-p1', step < 0);
    dom.tugKnob.classList.toggle('is-p2', step > 0);

    // Hide the inner dot on the knob's current position
    dom.tugDots.querySelectorAll('.tug-dot').forEach((dot) => {
      const dotStep = Number(dot.dataset.step);
      dot.classList.toggle('is-hidden', dotStep === step);
    });

    // Accessible position label
    let ariaText = 'Tug of war, centre';
    if (step < 0) {
      ariaText = `Tug of war, step ${Math.abs(step)} of 5 toward ${playerLabel(1)}`;
    } else if (step > 0) {
      ariaText = `Tug of war, step ${step} of 5 toward ${playerLabel(2)}`;
    }
    dom.tugWrapper.setAttribute('aria-label', ariaText);
  }

  function updateScoreHud() {
    dom.nameP1.textContent = playerShortName(1);
    dom.nameP2.textContent = playerShortName(2);
    dom.scoreP1.textContent = `${state.scores[1]} pts`;
    dom.scoreP2.textContent = `${state.scores[2]} pts`;
    dom.roundCounter.textContent = `Round ${state.round}`;

    const isHumanP2 = state.mode !== 'cpu';
    dom.scoreHud.classList.toggle('is-human-p2', isHumanP2);

    const p1Active = state.status === 'playing' && state.currentPlayer === 1;
    const p2Active = state.status === 'playing' && state.currentPlayer === 2;
    dom.badgeP1.classList.toggle('is-active', p1Active);
    dom.badgeP2.classList.toggle('is-active', p2Active);

    updateTugOfWar();

    const variantObj = VARIANTS[state.variant];
    if (state.mode === 'cpu') {
      dom.matchMetaText.textContent = `${variantObj.name} · ${DIFFICULTIES[state.difficulty].label}`;
    } else if (state.mode === 'local') {
      dom.matchMetaText.textContent = `${variantObj.name} · Pass & Play`;
    } else {
      const code = state.online.roomCode || '-----';
      dom.matchMetaText.textContent = `${variantObj.name} · Room ${code}`;
    }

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

    dom.btnUndo.disabled = !canUndo;
    dom.btnHint.disabled = !canHumanActNow();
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

  function startMatch({
    mode = state.mode,
    difficulty = state.difficulty,
    variant = state.variant,
    resetScores = false,
    resetTug = false
  } = {}) {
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
    if (resetScores || resetTug) {
      state.tugStep = 0;
    }

    initRound();
    switchScreen('game');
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

    state.roundStartTime = null;
    state.lastRoundTimeMs = 0;
    state.usedUndoThisRound = false;
    state.usedHintThisRound = false;
    state.cpuHadThreatThisRound = false;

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
    if (state.roundStartTime === null) {
      state.roundStartTime = Date.now();
    }

    state.isAnimatingDrop = true;
    const player = state.currentPlayer;
    state.board[row][col] = player;
    state.history.push({ r: row, c: col, player });

    if (state.mode === 'online' && !fromRemote && state.online.conn && state.online.conn.open) {
      state.online.conn.send({ type: 'move', col });
    }

    updatePreviewDiscAppearance();
    updateDockButtons();

    const discEl = createDiscElement(row, col, player);
    dom.boardDiscsLayer.appendChild(discEl);
    await animateDiscDrop(discEl, row);

    state.isAnimatingDrop = false;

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

    // Track CPU 3-in-a-row threat with an open slot for Comeback achievement (#31)
    if (state.mode === 'cpu' && player === 2 && !state.cpuHadThreatThisRound) {
      if (hasThreeInRowWithOpenSlot(state.board, 2)) {
        state.cpuHadThreatThisRound = true;
      }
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

  function isHumanVictory(winner) {
    if (state.mode === 'cpu') return winner === 1;
    if (state.mode === 'online') return winner === state.online.localPlayer;
    return true; // 2-player local mode: celebratory win state
  }

  function handleRoundWin(winner, winResult) {
    state.status = 'won';
    state.winner = winner;
    state.winCells = winResult.winCells;
    state.winLines = winResult.winLines;
    state.lastRoundTimeMs = state.roundStartTime ? Math.max(500, Date.now() - state.roundStartTime) : 0;

    // Points equal to discs connected in the winning line(s)
    const points = winResult.winCells.length;
    state.lastAwardedPoints = points;
    state.scores[winner] += points;

    // 5-step tug-of-war: move exactly 1 step toward the winner, clamped [-5, +5]
    const prevStep = state.tugStep;
    if (winner === 1) {
      state.tugStep = Math.max(-5, state.tugStep - 1);
    } else {
      state.tugStep = Math.min(5, state.tugStep + 1);
    }
    const reachedFullGauge = Math.abs(state.tugStep) === 5 && Math.abs(prevStep) < 5;

    const playerWon = isHumanVictory(winner);

    updateScoreHud();
    updatePreviewDiscAppearance();
    setHoveredColumn(state.hoveredCol, false);
    updateDockButtons();

    // Top turn banner: "Well played" on win, "So close…" on loss
    updateTurnBanner(playerWon ? 'Well played' : 'So close…', `is-p${winner}`);

    animateWinningSequence(winResult);

    recordRoundOutcome({
      outcome: playerWon ? 'win' : 'loss',
      winner,
      points: playerWon ? points : 0,
      connectedDiscs: points,
      winResult,
      durationMs: state.lastRoundTimeMs,
      reachedFullGauge
    });

    // Show Game Over sheet ~1.7s after win so SVG rings & line finish drawing
    const resultDelay = isReducedMotion() ? 420 : 1700;
    state.resultTimer = setTimeout(() => {
      state.resultTimer = null;
      showResultSheet({
        outcome: playerWon ? 'win' : 'loss',
        winner,
        points: playerWon ? points : 0,
        durationMs: state.lastRoundTimeMs
      });
    }, resultDelay);
  }

  function handleRoundDraw() {
    state.status = 'draw';
    state.winner = null;
    state.lastAwardedPoints = 2;
    state.lastRoundTimeMs = state.roundStartTime ? Math.max(500, Date.now() - state.roundStartTime) : 0;
    state.scores[1] += 2;
    state.scores[2] += 2;

    // Tug-of-war does NOT move on a draw
    updateScoreHud();
    updatePreviewDiscAppearance();
    setHoveredColumn(state.hoveredCol, false);
    updateDockButtons();
    updateTurnBanner("It's a draw — +2 pts each", 'is-draw');
    audio.playDraw();

    recordRoundOutcome({
      outcome: 'draw',
      winner: null,
      points: 2,
      connectedDiscs: 0,
      winResult: null,
      durationMs: state.lastRoundTimeMs,
      reachedFullGauge: false
    });

    // Show Game Over sheet ~0.8s after draw
    const resultDelay = isReducedMotion() ? 300 : 800;
    state.resultTimer = setTimeout(() => {
      state.resultTimer = null;
      showResultSheet({
        outcome: 'draw',
        winner: null,
        points: 2,
        durationMs: state.lastRoundTimeMs
      });
    }, resultDelay);
  }

  /* ==================== 3. RETRO GAME OVER SHEET ==================== */
  function updateNotificationDots() {
    const unlockedCount = Object.keys(persisted.achievements.unlocked).length;
    const hasUnseenAch = unlockedCount > persisted.achievements.seenCount;
    dom.dotStats.hidden = !state.justSetBestTime;
    dom.dotAchievements.hidden = !hasUnseenAch;
  }

  function showResultSheet({ outcome, winner, points, durationMs }) {
    dom.resultBanner.classList.remove('is-win', 'is-lose', 'is-draw');

    if (outcome === 'draw') {
      dom.resultBanner.classList.add('is-draw');
      dom.resultBannerTitle.textContent = "IT'S A DRAW";
      dom.resultQuote.textContent = pickRandom(OUTCOME_QUOTES.draw);
    } else if (state.mode === 'local') {
      dom.resultBanner.classList.add('is-win');
      dom.resultBannerTitle.textContent = winner === 1 ? 'PLAYER 1 WINS!' : 'PLAYER 2 WINS!';
      dom.resultQuote.textContent = pickRandom(OUTCOME_QUOTES.win);
    } else if (outcome === 'win') {
      dom.resultBanner.classList.add('is-win');
      dom.resultBannerTitle.textContent = 'YOU WIN!';
      dom.resultQuote.textContent = pickRandom(OUTCOME_QUOTES.win);
    } else {
      dom.resultBanner.classList.add('is-lose');
      dom.resultBannerTitle.textContent = 'YOU LOSE!';
      dom.resultQuote.textContent = pickRandom(OUTCOME_QUOTES.loss);
    }

    // Re-trigger subtle banner pop-in animation
    dom.resultBannerTitle.style.animation = 'none';
    void dom.resultBannerTitle.offsetWidth;
    dom.resultBannerTitle.style.animation = '';

    const moveCount = Math.ceil(state.history.length / 2);
    const ptsLabel = outcome === 'draw' ? '+2 pts each' : points > 0 ? `+${points} pts` : '0 pts';
    dom.resultDetail.textContent = `${ptsLabel} · ${moveCount} moves · ${formatDuration(durationMs)}`;

    dom.btnResultRematch.textContent = state.mode === 'online' ? 'Ask for rematch' : 'Play again';

    // Populate 3 dark-grey post-game rows
    const agg = computeAggregateStats();
    const bestScore = persisted.highScores.length > 0 ? persisted.highScores[0].points : 0;
    const unlockedCount = Object.keys(persisted.achievements.unlocked).length;

    dom.resultRowBest.textContent = `Best : ${bestScore}`;
    dom.resultRowPoints.textContent = `Points : ${agg.totalPoints}`;
    dom.resultRowAch.textContent = `Unlocked : ${unlockedCount}/${ACHIEVEMENTS.length}`;

    updateNotificationDots();
    openSheet('sheet-result');
  }

  function startNextRound({ fromRemote = false } = {}) {
    closeSheet();
    state.round += 1;
    state.startingPlayer = state.startingPlayer === 1 ? 2 : 1;

    if (state.mode === 'online' && !fromRemote && state.online.conn && state.online.conn.open) {
      state.online.conn.send({
        type: 'rematch',
        startingPlayer: state.startingPlayer,
        round: state.round
      });
      showToast('Rematch started!');
    }

    // Rematch KEEPS state.tugStep!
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
    state.usedUndoThisRound = true;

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
    state.usedHintThisRound = true;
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

  /* ==================== 4 & 5. STATS, HIGH-SCORES & 33 ACHIEVEMENTS ==================== */
  function unlockAchievement(id, newlyUnlockedList) {
    if (persisted.achievements.unlocked[id]) return false;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return false;
    persisted.achievements.unlocked[id] = Date.now();
    newlyUnlockedList.push(def);
    return true;
  }

  function markAchievementsSeen() {
    persisted.achievements.seenCount = Object.keys(persisted.achievements.unlocked).length;
    savePersisted();
  }

  function recordRoundOutcome({ outcome, winner, points, connectedDiscs, winResult, durationMs, reachedFullGauge }) {
    const bucketKey = currentBucketKey();
    const bucket = persisted.statsByBucket[bucketKey];
    const prevOutcome = persisted.lastOutcome;

    // Clear previous isNewBestTime flag across buckets until tested below
    BUCKETS.forEach((b) => {
      if (persisted.statsByBucket[b.key].lastGame) {
        persisted.statsByBucket[b.key].lastGame.isNewBestTime = false;
      }
    });
    state.justSetBestTime = false;

    bucket.games += 1;
    bucket.totalTimeMs += durationMs;

    let isNewBestTime = false;

    if (outcome === 'win') {
      bucket.won += 1;
      bucket.points += points;
      bucket.currentRun += 1;
      if (bucket.currentRun > bucket.bestRun) {
        bucket.bestRun = bucket.currentRun;
      }
      if (bucket.fastestWinMs === null || durationMs < bucket.fastestWinMs) {
        bucket.fastestWinMs = durationMs;
        isNewBestTime = true;
        state.justSetBestTime = true;
      }

      // Record top 10 single-game high scores
      if (points > 0) {
        persisted.highScores.push({
          points,
          bucket: bucketKey,
          date: Date.now()
        });
        persisted.highScores.sort((a, b) => (b.points - a.points) || (b.date - a.date));
        persisted.highScores = persisted.highScores.slice(0, 10);
      }
    } else if (outcome === 'draw') {
      bucket.tied += 1;
      bucket.points += 2;
      bucket.currentRun = 0;
    } else {
      bucket.lost += 1;
      bucket.currentRun = 0;
    }

    bucket.lastGame = {
      points: outcome === 'draw' ? 2 : points,
      run: bucket.currentRun,
      timeMs: durationMs,
      isNewBestTime
    };

    persisted.lastOutcome = outcome;

    // Evaluate all 33 achievements
    const agg = computeAggregateStats();
    const newlyUnlocked = [];
    const ownMoves = winner ? state.history.filter((m) => m.player === winner).length : 0;

    // Mode participation
    if (state.mode === 'local') unlockAchievement('play_2p', newlyUnlocked);
    if (state.mode === 'online') unlockAchievement('play_online', newlyUnlocked);

    // Cumulative counters
    if (agg.totalGames >= 10) unlockAchievement('play_10', newlyUnlocked);
    if (agg.totalGames >= 100) unlockAchievement('play_100', newlyUnlocked);
    if (agg.totalGames >= 500) unlockAchievement('play_500', newlyUnlocked);
    if (agg.totalGames >= 1000) unlockAchievement('play_1000', newlyUnlocked);
    if (agg.totalGames >= 5000) unlockAchievement('play_5000', newlyUnlocked);
    if (agg.totalWins >= 25) unlockAchievement('win_25', newlyUnlocked);
    if (agg.totalWins >= 100) unlockAchievement('win_100', newlyUnlocked);
    if (agg.totalTimeMs >= 3600000) unlockAchievement('time_1h', newlyUnlocked);
    if (agg.totalPoints >= 1000) unlockAchievement('points_1000', newlyUnlocked);
    if (agg.totalTied >= 10) unlockAchievement('draws_10', newlyUnlocked);

    // 100% tug-of-war gauge (either end!)
    if (Math.abs(state.tugStep) === 5) {
      const unlockedMagician = unlockAchievement('the_magician', newlyUnlocked);
      if (!unlockedMagician && reachedFullGauge) {
        enqueueSequentialToast('100% of the tug-of-war gauge!');
      }
    }

    // Difficulty streaks
    if (agg.bestRun.easy >= 10) unlockAchievement('streak_easy_10', newlyUnlocked);
    if (agg.bestRun.medium >= 5) unlockAchievement('streak_med_5', newlyUnlocked);
    if (agg.bestRun.medium >= 10) unlockAchievement('streak_med_10', newlyUnlocked);
    if (agg.bestRun.hard >= 5) unlockAchievement('streak_hard_5', newlyUnlocked);
    if (agg.bestRun.hard >= 10) unlockAchievement('streak_hard_10', newlyUnlocked);

    // Win-specific achievements
    if (outcome === 'win') {
      if (state.mode === 'cpu') {
        unlockAchievement('first_blood', newlyUnlocked);
        if (state.difficulty === 'hard' || state.difficulty === 'expert') {
          unlockAchievement('brain_trust', newlyUnlocked);
        }
        if (state.difficulty === 'expert' && !state.usedHintThisRound) {
          unlockAchievement('grandmaster', newlyUnlocked);
        }
        if (state.cpuHadThreatThisRound) {
          unlockAchievement('comeback', newlyUnlocked);
        }
      }

      if (durationMs > 0 && durationMs < 30000) unlockAchievement('speedy_30s', newlyUnlocked);
      if (durationMs > 0 && durationMs < 10000) unlockAchievement('fast_10s', newlyUnlocked);
      if (ownMoves > 0 && ownMoves <= 8) unlockAchievement('moves_8', newlyUnlocked);

      if (connectedDiscs >= 5) unlockAchievement('connect_5', newlyUnlocked);
      if (connectedDiscs >= 6) unlockAchievement('connect_6', newlyUnlocked);
      if (connectedDiscs >= 7) unlockAchievement('connect_7', newlyUnlocked);
      if (connectedDiscs >= 8) unlockAchievement('connect_8', newlyUnlocked);
      if (winResult && winResult.winLines.length >= 2) unlockAchievement('double_trouble', newlyUnlocked);

      if (!state.usedUndoThisRound && !state.usedHintThisRound) {
        unlockAchievement('no_help', newlyUnlocked);
      }
      if (prevOutcome === 'loss') {
        unlockAchievement('bounce_back', newlyUnlocked);
      }
      if (state.variant === 'grand') {
        unlockAchievement('go_big', newlyUnlocked);
      }
    }

    savePersisted();
    renderSidebarStats();

    // Queue achievement toasts sequentially (~1.4s apart)
    newlyUnlocked.forEach((ach) => {
      enqueueSequentialToast(`Achievement unlocked: ${ach.title}`);
    });
  }

  function renderSidebarStats() {
    const agg = computeAggregateStats();
    dom.sideStatWins.textContent = String(agg.totalWins);
    dom.sideStatStreak.textContent = String(agg.maxStreak);
    dom.sideStatPoints.textContent = String(agg.totalPoints);
  }

  function renderStats() {
    const bucketDef = BUCKETS[state.statsBucketIndex] || BUCKETS[1];
    const s = persisted.statsByBucket[bucketDef.key];

    dom.statsBucketLabel.textContent = bucketDef.label;

    // LAST GAME card
    if (s.lastGame) {
      dom.statLastPoints.textContent = String(s.lastGame.points);
      dom.statLastRun.textContent = String(s.lastGame.run);
      dom.statLastTime.textContent = formatDuration(s.lastGame.timeMs);
    } else {
      dom.statLastPoints.textContent = '—';
      dom.statLastRun.textContent = '—';
      dom.statLastTime.textContent = '—';
    }

    // YOUR STATS card
    const winPct = s.games > 0 ? Math.round((s.won / s.games) * 100) : 0;
    const avgMs = s.games > 0 ? s.totalTimeMs / s.games : null;

    dom.statTotalPoints.textContent = String(s.points);
    dom.statGamesPlayed.textContent = String(s.games);
    dom.statGamesWon.textContent = String(s.won);
    dom.statGamesTied.textContent = String(s.tied);
    dom.statWinPct.textContent = `${winPct}%`;
    dom.statBestRun.textContent = String(s.bestRun);
    dom.statAvgTime.textContent = avgMs !== null ? formatDuration(avgMs) : '—';
    dom.statMinWinTime.textContent = s.fastestWinMs !== null ? formatDuration(s.fastestWinMs) : '—';
    dom.statTimePlayed.textContent = formatDuration(s.totalTimeMs);

    const showNewBest = Boolean(s.lastGame && s.lastGame.isNewBestTime && s.fastestWinMs !== null);
    dom.badgeNewBest.hidden = !showNewBest;
    if (showNewBest) {
      dom.badgeNewBest.style.animation = 'none';
      void dom.badgeNewBest.offsetWidth;
      dom.badgeNewBest.style.animation = '';
    }
  }

  function renderAchievements() {
    const agg = computeAggregateStats();
    const unlockedMap = persisted.achievements.unlocked;
    const unlockedCount = ACHIEVEMENTS.filter((a) => unlockedMap[a.id]).length;
    dom.achievementsProgress.textContent = `${unlockedCount} of ${ACHIEVEMENTS.length} unlocked`;

    const lockSvg = `<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M17 10h-1V7a4 4 0 0 0-8 0v3H7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2Zm-7-3a2 2 0 0 1 4 0v3h-4V7Z"/></svg>`;

    dom.achievementsList.innerHTML = ACHIEVEMENTS.map((ach) => {
      const unlocked = Boolean(unlockedMap[ach.id]);
      let progressHtml = '';

      if (!unlocked && typeof ach.target === 'number' && typeof ach.progress === 'function') {
        const current = Math.min(ach.target, Math.max(0, ach.progress(agg)));
        const pct = Math.round((current / ach.target) * 100);
        const suffix = ach.unit ? ` ${ach.unit}` : '';
        progressHtml = `
          <div class="retro-ach-progress">
            <div class="retro-ach-bar" aria-hidden="true">
              <div class="retro-ach-fill" style="width:${pct}%"></div>
            </div>
            <span class="retro-ach-count tabular">${current} / ${ach.target}${suffix}</span>
          </div>
        `;
      }

      const medalClass = unlocked ? `retro-medal tone-${ach.tone}` : 'retro-medal';
      const medalContent = unlocked ? ach.badge : lockSvg;

      return `
        <li class="retro-ach-row ${unlocked ? 'is-unlocked' : ''}">
          <div class="${medalClass}" aria-hidden="true">${medalContent}</div>
          <div class="retro-ach-body">
            <strong class="retro-ach-name">${ach.title}</strong>
            <span class="retro-ach-desc">${ach.desc}</span>
            ${progressHtml}
          </div>
        </li>
      `;
    }).join('');
  }

  function renderHighScores() {
    const scores = persisted.highScores;
    if (!scores || scores.length === 0) {
      dom.highscoreEmpty.hidden = false;
      dom.highscoreList.innerHTML = '';
      return;
    }

    dom.highscoreEmpty.hidden = true;
    dom.highscoreList.innerHTML = scores.slice(0, 10).map((entry, idx) => {
      const rank = idx + 1;
      const rankClass = rank <= 3 ? `retro-hs-rank rank-${rank}` : 'retro-hs-rank';
      return `
        <li class="retro-hs-row">
          <span class="${rankClass} tabular">${rank}</span>
          <span class="retro-hs-mode">${bucketLabel(entry.bucket)}</span>
          <strong class="retro-hs-points tabular">${entry.points} pts</strong>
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
        conn.send({ type: 'init', variant: state.variant });
        showToast('Friend joined your table!');
        closeSheet();
        startMatch({ mode: 'online', variant: state.variant, resetScores: true, resetTug: true });
      }
    });

    conn.on('data', (payload) => {
      if (!payload || typeof payload !== 'object') return;
      if (payload.type === 'init' && state.online.role === 'guest') {
        const syncedVariant = VARIANTS[payload.variant] ? payload.variant : 'classic';
        showToast('Connected! Game on.');
        closeSheet();
        startMatch({ mode: 'online', variant: syncedVariant, resetScores: true, resetTug: true });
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
        showToast('Opponent accepted rematch!');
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

    document.querySelectorAll('[data-theme-picker]').forEach((picker) => {
      picker.addEventListener('click', (e) => {
        const chip = e.target.closest('[data-theme-value]');
        if (!chip) return;
        setTheme(chip.dataset.themeValue);
      });
    });

    // Title setup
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
          resetScores: true,
          resetTug: true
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
      state.tugStep = 0;
      updateScoreHud();
      showToast('Match scores & tug bar reset.');
    });

    dom.btnSheetStart.addEventListener('click', () => {
      audio.playTap();
      closeSheet();
      if (sheetDraft.mode === 'online') {
        state.variant = sheetDraft.variant;
        openSheet('sheet-online');
      } else {
        // Starting a new match from the menu resets the tug-of-war bar to centre
        startMatch({
          mode: sheetDraft.mode,
          difficulty: sheetDraft.difficulty,
          variant: sheetDraft.variant,
          resetScores: true,
          resetTug: true
        });
      }
    });

    // Game Over Play Again / Ask for rematch
    dom.btnResultRematch.addEventListener('click', () => {
      audio.playTap();
      startNextRound();
    });

    // Statistics bucket selector arrows
    dom.btnStatsPrev.addEventListener('click', () => {
      audio.playTap();
      state.statsBucketIndex = (state.statsBucketIndex - 1 + BUCKETS.length) % BUCKETS.length;
      renderStats();
    });

    dom.btnStatsNext.addEventListener('click', () => {
      audio.playTap();
      state.statsBucketIndex = (state.statsBucketIndex + 1) % BUCKETS.length;
      renderStats();
    });

    // Reset all saved stats/achievements/high-scores
    dom.btnResetStats.addEventListener('click', () => {
      audio.playTap();
      const fresh = defaultPersisted();
      persisted.statsByBucket = fresh.statsByBucket;
      persisted.highScores = [];
      persisted.achievements = fresh.achievements;
      persisted.lastOutcome = null;
      state.justSetBestTime = false;
      savePersisted();
      renderStats();
      renderSidebarStats();
      updateNotificationDots();
      showToast('All saved stats, scores & achievements reset.');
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

    // Online handlers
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
      `Status: ${state.status} | Round: ${state.round} | Turn: P${state.currentPlayer} | Scores: P1=${state.scores[1]} P2=${state.scores[2]} | TugStep: ${state.tugStep}`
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

  /* ==================== PWA SERVICE WORKER & INSTALL UX ==================== */
  let deferredInstallPrompt = null;
  let pwaBannerDismissed = false;

  function isStandaloneDisplay() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  function isIosSafari() {
    const ua = window.navigator.userAgent || '';
    const isIos = /iPad|iPhone|iPod/.test(ua);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    return isIos && isSafari;
  }

  function updatePwaInstallUi() {
    const standalone = isStandaloneDisplay();
    const canNative = !standalone && deferredInstallPrompt !== null;
    const canIos = !standalone && !canNative && isIosSafari();

    if (dom.menuInstallApp) {
      dom.menuInstallApp.hidden = !canNative;
    }

    if (!dom.pwaInstallBanner) return;

    if (pwaBannerDismissed || standalone || (!canNative && !canIos)) {
      dom.pwaInstallBanner.hidden = true;
      return;
    }

    dom.pwaInstallBanner.hidden = false;
    if (canNative) {
      dom.pwaBannerSub.textContent = 'Play full-screen & offline from your home screen.';
      dom.btnPwaInstall.hidden = false;
    } else {
      dom.pwaBannerSub.textContent = 'Tap Share → "Add to Home Screen" for full-screen offline play.';
      dom.btnPwaInstall.hidden = true;
    }
  }

  async function triggerPwaInstall() {
    if (!deferredInstallPrompt) return;
    try {
      await deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice && choice.outcome === 'accepted') {
        deferredInstallPrompt = null;
        updatePwaInstallUi();
      }
    } catch {
      // Ignore prompt cancellation errors
    }
  }

  function registerPwa() {
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      deferredInstallPrompt = event;
      updatePwaInstallUi();
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      pwaBannerDismissed = true;
      updatePwaInstallUi();
      showToast('Stack Four installed!');
    });

    if (dom.btnPwaInstall) {
      dom.btnPwaInstall.addEventListener('click', () => {
        audio.playTap();
        triggerPwaInstall();
      });
    }

    if (dom.btnPwaDismiss) {
      dom.btnPwaDismiss.addEventListener('click', () => {
        audio.playTap();
        pwaBannerDismissed = true;
        updatePwaInstallUi();
      });
    }

    if (dom.menuInstallApp) {
      dom.menuInstallApp.addEventListener('click', () => {
        audio.playTap();
        closeSheet();
        triggerPwaInstall();
      });
    }

    updatePwaInstallUi();

    if ('serviceWorker' in navigator) {
      const doRegister = () => {
        navigator.serviceWorker
          .register('./sw.js', { scope: './' })
          .catch(() => {
            // Ignore registration failures on non-HTTPS non-localhost origins
          });
      };

      if (document.readyState === 'complete' || document.readyState === 'interactive') {
        doRegister();
      } else {
        window.addEventListener('load', doRegister, { once: true });
      }
    }
  }

  /* ==================== BOOT ==================== */
  function init() {
    applySettings();
    syncTitleSetupUi();
    renderSidebarStats();
    bindEvents();
    registerPwa();
    stageResizeObserver.observe(dom.boardStage);
    window.addEventListener('resize', fitBoardToStage, { passive: true });
  }

  init();
})();
