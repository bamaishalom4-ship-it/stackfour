/* ==========================================================================
   Stack Four — Core Engine, AI, Daily Puzzle, Replay & Review, Match Mode,
   Resume/Quick Start, Share PNG/Invite, Haptics, Tutorial & PeerJS Online
   ========================================================================== */

(() => {
  'use strict';

  /* ==================== PLATFORM WRAPPER (CRAZYGAMES SDK V3 NO-OP ON MAIN) ==================== */
  const platform = window.StackFourPlatform || {
    isCrazyGames: false,
    useLocalSdk: false,
    init: async () => false,
    loadingStart() {},
    loadingStop() {},
    gameplayStart() {},
    gameplayStop() {},
    happytime() {},
    requestMidgameAd: async () => ({ shown: false, reason: 'no-wrapper' }),
    onMuteChange: () => () => {},
    getMuteAudio: () => null,
    isAdActive: () => false
  };

  /* ==================== CONSTANTS & CONFIGURATION ==================== */
  const STORAGE_KEY = 'stackfour.v2';
  const LEGACY_STORAGE_KEY = 'stackFour_v2_state';
  const SESSION_TAB_KEY = 'stackfour.sessionTab';
  const TABS = ['online', 'help', 'play', 'settings', 'more'];
  const PEER_PREFIX = 'stackfour-v2-';
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const VARIANTS = {
    classic: { key: 'classic', name: 'Classic', cols: 7, rows: 6, connect: 4 },
    grand:   { key: 'grand',   name: 'Grand',   cols: 9, rows: 7, connect: 5 },
    quick:   { key: 'quick',   name: 'Quick',   cols: 5, rows: 5, connect: 4 }
  };

  const DIFFICULTIES = {
    easy:   { key: 'easy',   label: 'Easy AI',   short: 'Easy',   depth: 2, randomChance: 0.42 },
    medium: { key: 'medium', label: 'Medium AI', short: 'Medium', depth: 3, randomChance: 0.14 },
    hard:   { key: 'hard',   label: 'Hard AI',   short: 'Hard',   depth: 5, randomChance: 0.0 },
    expert: { key: 'expert', label: 'Expert AI', short: 'Expert', depth: 7, randomChance: 0.0, timeBudgetMs: 220 }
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

  // Special cell tokens
  const CELL_WILD = 3;
  const CELL_BLOCKER = 4;

  // 8-Stage Tabletop Tour Rivals (each with distinct avatar, theme, board twist & personality)
  const TOUR_STAGES = [
    {
      id: 1,
      name: 'Pip',
      title: 'The Rookie',
      difficulty: 'easy',
      variant: 'classic',
      powerMode: true,
      theme: 'classic',
      twist: 'Power Stack',
      blockers: [],
      accent: '#f5b82e',
      avatarSvg: `<svg viewBox="0 0 40 40" width="36" height="36"><circle cx="20" cy="20" r="19" fill="#f5b82e"/><circle cx="20" cy="21" r="11" fill="#2b1e0a"/><circle cx="16" cy="19.5" r="2.2" fill="#ffe694"/><circle cx="24" cy="19.5" r="2.2" fill="#ffe694"/><path d="M15.5 24.5q4.5 3.6 9 0" fill="none" stroke="#ffe694" stroke-width="2.2" stroke-linecap="round"/><path d="M11 14l9-6 9 6" fill="#d93b48"/></svg>`,
      banter: {
        start: 'Try your Bomb or Wild disc!',
        threat: 'Whoa—watch that line!',
        bomb: 'BOOM! What a blast!',
        win: 'Nice one! Ready for Mina?',
        loss: 'Haha, gotcha! Rematch?'
      }
    },
    {
      id: 2,
      name: 'Mina',
      title: 'Quick Draw',
      difficulty: 'easy',
      variant: 'quick',
      powerMode: true,
      theme: 'ocean',
      twist: 'Quick 5×5',
      blockers: [],
      accent: '#6be8d0',
      avatarSvg: `<svg viewBox="0 0 40 40" width="36" height="36"><circle cx="20" cy="20" r="19" fill="#2eb8c6"/><rect x="10" y="13" width="20" height="15" rx="7" fill="#0d2630"/><circle cx="15.5" cy="20" r="2.2" fill="#6be8d0"/><circle cx="24.5" cy="20" r="2.2" fill="#6be8d0"/><path d="M17 24h6" stroke="#6be8d0" stroke-width="2" stroke-linecap="round"/><path d="M13 11l3 3M27 11l-3 3" stroke="#d8fbff" stroke-width="2.4" stroke-linecap="round"/></svg>`,
      banter: {
        start: 'Fast 5×5 table—blink and miss it!',
        threat: 'Careful, tight board!',
        bomb: 'You cleared half the table!',
        win: 'Speedy drop! Respect.',
        loss: 'Too quick for you!'
      }
    },
    {
      id: 3,
      name: 'Bram',
      title: 'Stone Mason',
      difficulty: 'medium',
      variant: 'classic',
      powerMode: true,
      theme: 'ember',
      twist: 'Stone Blockers',
      blockers: [[5, 3], [4, 3]],
      accent: '#ff8a4c',
      avatarSvg: `<svg viewBox="0 0 40 40" width="36" height="36"><circle cx="20" cy="20" r="19" fill="#d96b27"/><polygon points="20,8 31,15 28,29 12,29 9,15" fill="#2e180c"/><rect x="14" y="18" width="4.5" height="2.6" rx="1.2" fill="#ffd28a"/><rect x="21.5" y="18" width="4.5" height="2.6" rx="1.2" fill="#ffd28a"/><path d="M15 24.5h10" stroke="#ffb366" stroke-width="2.2" stroke-linecap="round"/></svg>`,
      banter: {
        start: 'Stone pillars block the center—blast em!',
        threat: 'Solid defense, eh?',
        bomb: 'My stonework! Shattered!',
        win: 'You cracked my fortress!',
        loss: 'Built like a rock.'
      }
    },
    {
      id: 4,
      name: 'Zara',
      title: 'Blitz Tactician',
      difficulty: 'medium',
      variant: 'classic',
      powerMode: true,
      theme: 'neon',
      twist: 'Twin Stones',
      blockers: [[5, 1], [5, 5], [3, 3]],
      accent: '#ff4fd8',
      avatarSvg: `<svg viewBox="0 0 40 40" width="36" height="36"><circle cx="20" cy="20" r="19" fill="#d633b8"/><circle cx="20" cy="20" r="11.5" fill="#130f2b"/><path d="M12 18.5h16l-2 4H14l-2-4Z" fill="#38f3ff"/><path d="M16.5 25.5q3.5 2.4 7 0" fill="none" stroke="#ff9cf0" stroke-width="2" stroke-linecap="round"/></svg>`,
      banter: {
        start: 'Watch the floating stone in the middle!',
        threat: 'I see a double fork…',
        bomb: 'Clever detonation!',
        win: 'Tactical masterclass!',
        loss: 'Out-calculated!'
      }
    },
    {
      id: 5,
      name: 'Otto',
      title: 'The Purist',
      difficulty: 'hard',
      variant: 'classic',
      powerMode: false,
      theme: 'mono',
      twist: 'Pure Classic',
      blockers: [],
      accent: '#e2e6ee',
      avatarSvg: `<svg viewBox="0 0 40 40" width="36" height="36"><circle cx="20" cy="20" r="19" fill="#9ea6b5"/><circle cx="20" cy="21" r="11" fill="#1a1d24"/><circle cx="16" cy="19.5" r="3" fill="none" stroke="#eef2f8" stroke-width="1.9"/><circle cx="24" cy="19.5" r="3" fill="none" stroke="#eef2f8" stroke-width="1.9"/><line x1="19" y1="19.5" x2="21" y2="19.5" stroke="#eef2f8" stroke-width="1.8"/><path d="M16 25.5h8" stroke="#cfd6e3" stroke-width="2" stroke-linecap="round"/></svg>`,
      banter: {
        start: 'No powers here. Pure 4-in-a-row.',
        threat: 'A classic trap…',
        bomb: 'No bombs on my table.',
        win: 'Impressive pure strategy.',
        loss: 'Fundamentals always win.'
      }
    },
    {
      id: 6,
      name: 'Nyx',
      title: 'Chaos Alchemist',
      difficulty: 'hard',
      variant: 'classic',
      powerMode: true,
      theme: 'neon',
      twist: 'Cross Stones',
      blockers: [[4, 2], [4, 4], [2, 3]],
      accent: '#38f3ff',
      avatarSvg: `<svg viewBox="0 0 40 40" width="36" height="36"><circle cx="20" cy="20" r="19" fill="#3250e6"/><path d="M10 22a10 10 0 1 1 20 0v7H10v-7Z" fill="#0d1130"/><polygon points="15,19 18,17.5 18,21" fill="#38f3ff"/><polygon points="25,19 22,17.5 22,21" fill="#ff4fd8"/><path d="M16 25q4 2.8 8 0" fill="none" stroke="#a6c8ff" stroke-width="2" stroke-linecap="round"/></svg>`,
      banter: {
        start: 'Gravity bends around my stones!',
        threat: 'Feel the chaos building!',
        bomb: 'Beautiful chain reaction!',
        win: 'You tamed the chaos!',
        loss: 'The board belongs to Nyx!'
      }
    },
    {
      id: 7,
      name: 'Vex',
      title: 'Grandmaster',
      difficulty: 'hard',
      variant: 'grand',
      powerMode: true,
      theme: 'ocean',
      twist: 'Grand 9×7 · Connect 5',
      blockers: [[6, 4]],
      accent: '#ff6f61',
      avatarSvg: `<svg viewBox="0 0 40 40" width="36" height="36"><circle cx="20" cy="20" r="19" fill="#e85d56"/><circle cx="20" cy="21" r="11" fill="#18222e"/><path d="M13 13l3.5-4 3.5 3.5L23.5 9 27 13Z" fill="#ffd166"/><circle cx="16" cy="20" r="2" fill="#ffd166"/><circle cx="24" cy="20" r="2" fill="#ffd166"/><path d="M16 25.5h8" stroke="#ff9b93" stroke-width="2" stroke-linecap="round"/></svg>`,
      banter: {
        start: 'Grand 9×7—line up FIVE to beat me.',
        threat: 'Four down… one more!',
        bomb: 'Bold crater on the Grand board!',
        win: 'Worthy of the Grand table!',
        loss: 'Five in a row is an art.'
      }
    },
    {
      id: 8,
      name: 'Kubo',
      title: 'Tabletop Sovereign',
      difficulty: 'expert',
      variant: 'classic',
      powerMode: true,
      theme: 'classic',
      twist: 'Final Boss',
      blockers: [[5, 2], [5, 4], [3, 3]],
      accent: '#ffd166',
      avatarSvg: `<svg viewBox="0 0 40 40" width="36" height="36"><circle cx="20" cy="20" r="19" fill="#f5b82e"/><circle cx="20" cy="21.5" r="11" fill="#1c1410"/><path d="M11 15l3-6 6 4 6-4 3 6Z" fill="#ffd166"/><circle cx="16" cy="21" r="2.2" fill="#ff5e6c"/><circle cx="24" cy="21" r="2.2" fill="#ff5e6c"/><path d="M15.5 26q4.5 2.5 9 0" fill="none" stroke="#ffd166" stroke-width="2.2" stroke-linecap="round"/></svg>`,
      banter: {
        start: 'Welcome to the Sovereign table.',
        threat: 'One slip and it is over.',
        bomb: 'Impressive blast, challenger!',
        win: 'The crown is yours, Champion!',
        loss: 'The throne stands undefeated.'
      }
    }
  ];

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

  const TUTORIAL_STEPS = [
    {
      title: 'Choose a mode',
      copy: 'Face four computer levels, play 2-Player Pass & Play, solve today\'s Daily Puzzle, or invite a friend online with a 5-character code.',
      svg: `<svg viewBox="0 0 64 64" width="54" height="54" fill="none"><rect x="8" y="12" width="48" height="40" rx="10" stroke="var(--accent-primary)" stroke-width="3.5"/><circle cx="22" cy="32" r="7" fill="var(--p1-base)"/><circle cx="42" cy="32" r="7" fill="var(--p2-base)"/></svg>`
    },
    {
      title: 'Drop your discs',
      copy: 'Tap any column—or use Left/Right arrow keys and Enter—to drop a disc into the lowest open slot.',
      svg: `<svg viewBox="0 0 64 64" width="54" height="54" fill="none"><circle cx="32" cy="18" r="10" fill="var(--p1-base)"/><path d="M32 32v18m0 0-8-8m8 8 8-8" stroke="var(--accent-primary)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    },
    {
      title: 'Connect four to win',
      copy: 'Line up 4 in a row (or 5 on Grand) horizontally, vertically, or diagonally. Earn 1 point per connected disc!',
      svg: `<svg viewBox="0 0 64 64" width="54" height="54" fill="none"><circle cx="14" cy="48" r="6" fill="var(--p1-base)"/><circle cx="26" cy="36" r="6" fill="var(--p1-base)"/><circle cx="38" cy="24" r="6" fill="var(--p1-base)"/><circle cx="50" cy="12" r="6" fill="var(--p1-base)"/><path d="M10 52 54 8" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity="0.85"/></svg>`
    }
  ];

  // SVG board coordinate geometry
  const CELL_UNIT = 100;
  const PAD_UNIT = 24;
  const HOLE_RADIUS = 39;
  const DISC_UNIT = 84;

  /* ==================== 35 ACHIEVEMENTS CATALOG (33 original + 2 Daily) ==================== */
  const ACHIEVEMENTS = [
    { id: 'first_blood',     title: 'First blood',               desc: 'Win your first match against the computer',                  badge: '1',   tone: 'red' },
    { id: 'play_10',         title: '10 and counting',           desc: 'Play 10 matches',                                            badge: '10',  tone: 'blue',   target: 10,   progress: (a) => a.totalGames },
    { id: 'play_100',        title: 'Graining experience',       desc: 'Play 100 matches',                                           badge: '100', tone: 'blue',   target: 100,  progress: (a) => a.totalGames },
    { id: 'play_500',        title: 'Expert',                    desc: 'Play 500 matches',                                           badge: '500', tone: 'purple', target: 500,  progress: (a) => a.totalGames },
    { id: 'play_1000',       title: "I'm a fan",                 desc: 'Play 1000 matches',                                          badge: '1K',  tone: 'purple', target: 1000, progress: (a) => a.totalGames },
    { id: 'play_5000',       title: 'Inseparable',               desc: 'Play 5000 matches',                                          badge: '5K',  tone: 'gold',   target: 5000, progress: (a) => a.totalGames },
    { id: 'win_25',          title: 'Quarter century',           desc: 'Win 25 matches',                                             badge: '25',  tone: 'green',  target: 25,   progress: (a) => a.totalWins },
    { id: 'win_100',         title: 'Centurion',                 desc: 'Win 100 matches',                                            badge: '100', tone: 'gold',   target: 100,  progress: (a) => a.totalWins },
    { id: 'time_1h',         title: 'Time flies',                desc: 'Play for one hour in total',                                 badge: '1H',  tone: 'teal',   target: 60,   unit: 'min', progress: (a) => Math.floor(a.totalTimeMs / 60000) },
    { id: 'points_1000',     title: 'Point collector',           desc: 'Score 1000 points in total',                                 badge: '1K',  tone: 'gold',   target: 1000, progress: (a) => a.totalPoints },
    { id: 'speedy_30s',      title: 'Speedy Gonzales',           desc: 'Win a match in under 30 seconds',                            badge: '30"', tone: 'teal' },
    { id: 'fast_10s',        title: 'Fast as lightning',         desc: 'Win a match in under 10 seconds',                            badge: '10"', tone: 'gold' },
    { id: 'moves_8',         title: 'Lightning moves',           desc: 'Win in 8 of your own moves or fewer',                        badge: '8',   tone: 'green' },
    { id: 'play_2p',         title: 'Human versus human',        desc: 'Play a 2-player match',                                      badge: '2P',  tone: 'blue' },
    { id: 'play_online',     title: 'The world is your oyster',  desc: 'Play an online match',                                       badge: 'NET', tone: 'teal' },
    { id: 'the_magician',    title: 'The magician',              desc: 'Reach 100% of the tug-of-war gauge',                         badge: '★',   tone: 'purple' },
    { id: 'connect_5',       title: 'Fantastic five',            desc: 'Win connecting 5 discs',                                     badge: '5',   tone: 'green' },
    { id: 'connect_6',       title: 'Six little chips',          desc: 'Win connecting 6',                                           badge: '6',   tone: 'teal' },
    { id: 'connect_7',       title: 'Seventh heaven',            desc: 'Win connecting 7',                                           badge: '7',   tone: 'purple' },
    { id: 'connect_8',       title: 'Bragadocious',              desc: 'Win connecting 8',                                           badge: '8',   tone: 'gold' },
    { id: 'double_trouble',  title: 'Double trouble',            desc: 'Complete two lines with one disc',                           badge: '×2',  tone: 'red' },
    { id: 'streak_med_5',    title: 'Best fingertips',           desc: 'Win 5 in a row on Medium',                                   badge: '5',   tone: 'green',  target: 5,    progress: (a) => a.bestRun.medium },
    { id: 'streak_hard_5',   title: 'The winner takes it all',   desc: 'Win 5 in a row on Hard',                                     badge: '5',   tone: 'red',    target: 5,    progress: (a) => a.bestRun.hard },
    { id: 'streak_easy_10',  title: 'High ten',                  desc: 'Win 10 in a row on Easy',                                    badge: '10',  tone: 'blue',   target: 10,   progress: (a) => a.bestRun.easy },
    { id: 'streak_med_10',   title: 'Tell us your tricks',       desc: 'Win 10 in a row on Medium',                                  badge: '10',  tone: 'purple', target: 10,   progress: (a) => a.bestRun.medium },
    { id: 'streak_hard_10',  title: 'The smasher',               desc: 'Win 10 in a row on Hard',                                    badge: '10',  tone: 'gold',   target: 10,   progress: (a) => a.bestRun.hard },
    { id: 'brain_trust',     title: 'Brain trust',               desc: 'Beat Hard or Expert',                                        badge: 'IQ',  tone: 'purple' },
    { id: 'grandmaster',     title: 'Grandmaster',               desc: 'Beat Expert without a hint',                                 badge: '♛',   tone: 'gold' },
    { id: 'no_help',         title: 'No help needed',            desc: 'Win without undo or hint',                                   badge: '✓',   tone: 'green' },
    { id: 'bounce_back',     title: 'Bounce back',               desc: 'Win right after a loss',                                     badge: '↺',   tone: 'blue' },
    { id: 'comeback',        title: 'Comeback',                  desc: 'Win after the computer had three in a row with an open slot', badge: '↑',  tone: 'red' },
    { id: 'draws_10',        title: 'Tied up',                   desc: 'Draw 10 matches',                                            badge: '10',  tone: 'teal',   target: 10,   progress: (a) => a.totalTied },
    { id: 'go_big',          title: 'Go big',                    desc: 'Win on the Grand board',                                     badge: '9×7', tone: 'gold' },
    { id: 'puzzle_solver',   title: 'Puzzle solver',             desc: 'Solve your first daily puzzle',                              badge: '🧩',  tone: 'teal' },
    { id: 'puzzle_streak_7', title: 'Puzzle streak',             desc: 'Solve 7 daily puzzles in a row',                             badge: '7D',  tone: 'gold',   target: 7,    progress: (a) => a.dailyBestStreak },
    { id: 'power_blast',     title: 'Demolition expert',         desc: 'Clear 3 or more tiles with one Bomb disc',                   badge: '💥',  tone: 'red' },
    { id: 'tour_halfway',    title: 'Tour contender',            desc: 'Defeat 4 rivals in Tabletop Tour',                           badge: 'IV',  tone: 'teal',   target: 4,    progress: (a) => a.tourCleared },
    { id: 'tour_champion',   title: 'Tabletop sovereign',        desc: 'Defeat all 8 rivals in Tabletop Tour',                       badge: '👑',  tone: 'gold',   target: 8,    progress: (a) => a.tourCleared }
  ];

  /* ==================== VERSIONED PERSISTENCE (stackfour.v2, strictly backward-compatible) ==================== */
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
      lastGame: null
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
        highContrast: false,
        sound: true,
        music: true,
        vibration: true,
        reducedMotion: false
      },
      statsByBucket,
      highScores: [],
      achievements: {
        unlocked: {},
        seenCount: 0
      },
      tour: {
        unlockedStage: 1,
        stars: {}
      },
      lastOutcome: null,
      lastConfig: null,
      savedGame: null,
      daily: {
        solvedDates: {},
        streak: 0,
        bestStreak: 0,
        lastSolvedDate: null,
        visitedDate: null
      },
      recentRooms: [],
      tutorialSeen: false,
      onboardSeen: false,
      installDismissed: false
    };
  }

  function loadPersisted() {
    const base = defaultPersisted();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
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
      if (parsed.tour && typeof parsed.tour === 'object') {
        base.tour = {
          unlockedStage: Math.max(1, Math.min(TOUR_STAGES.length, Number(parsed.tour.unlockedStage || 1))),
          stars: { ...(parsed.tour.stars || {}) }
        };
      }
      if (parsed.lastOutcome) base.lastOutcome = parsed.lastOutcome;
      if (parsed.lastConfig && typeof parsed.lastConfig === 'object') {
        base.lastConfig = parsed.lastConfig;
      }
      if (parsed.savedGame && typeof parsed.savedGame === 'object') {
        base.savedGame = parsed.savedGame;
      }
      if (parsed.daily && typeof parsed.daily === 'object') {
        base.daily = {
          solvedDates: { ...(parsed.daily.solvedDates || {}) },
          streak: Number(parsed.daily.streak || 0),
          bestStreak: Number(parsed.daily.bestStreak || 0),
          lastSolvedDate: parsed.daily.lastSolvedDate || null,
          visitedDate: parsed.daily.visitedDate || null
        };
      }
      if (Array.isArray(parsed.recentRooms)) {
        base.recentRooms = parsed.recentRooms
          .filter((r) => r && typeof r.code === 'string' && r.code.length === 5)
          .slice(0, 5);
      }
      // If an older save already has played games, treat tutorial as seen so returning players aren't interrupted
      const hadPriorGames = BUCKETS.some((b) => base.statsByBucket[b.key].games > 0);
      base.tutorialSeen = Boolean(parsed.tutorialSeen || hadPriorGames);
      base.onboardSeen = Boolean(parsed.onboardSeen);
      base.installDismissed = Boolean(parsed.installDismissed);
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
      // Ignore storage quota or private-mode errors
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

    const tourCleared = Object.values(persisted.tour?.stars || {}).filter((n) => Number(n) > 0).length;
    return {
      totalGames,
      totalWins,
      totalTied,
      totalPoints,
      totalTimeMs,
      maxStreak,
      bestRun,
      tourCleared,
      dailyBestStreak: Math.max(persisted.daily.streak || 0, persisted.daily.bestStreak || 0)
    };
  }

  /* ==================== WARM WEB AUDIO SYNTH, AMBIENT MUSIC & HAPTICS ==================== */
  class TabletopAudio {
    constructor() {
      this.ctx = null;
      this.noiseBuffer = null;
      this.hasUserGesture = false;
      this.adMuted = false;
      this.platformMuted = false;
      this.musicTimer = null;
      this.musicStep = 0;
      this.musicMaster = null;
    }

    isEnabled() {
      return Boolean(persisted.settings.sound) && !this.adMuted && !this.platformMuted;
    }

    isMusicEnabled() {
      return Boolean(persisted.settings.music) && Boolean(persisted.settings.sound) && !this.adMuted && !this.platformMuted && !document.hidden;
    }

    unlockFromGesture() {
      this.hasUserGesture = true;
      if (this.ctx && this.ctx.state === 'suspended' && (this.isEnabled() || this.isMusicEnabled())) {
        this.ctx.resume().catch(() => {});
      }
      this.syncMusic();
    }

    setAdMuted(muted) {
      this.adMuted = Boolean(muted);
      if (this.adMuted) {
        this.stopMusic();
        if (this.ctx && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      } else {
        if ((this.isEnabled() || this.isMusicEnabled()) && this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        this.syncMusic();
      }
    }

    setPlatformMuted(muted) {
      this.platformMuted = Boolean(muted);
      if (this.platformMuted) {
        this.stopMusic();
        if (this.ctx && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      } else {
        if ((this.isEnabled() || this.isMusicEnabled()) && this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        this.syncMusic();
      }
    }

    ensureContext({ forMusic = false } = {}) {
      if (!this.hasUserGesture) return null;
      if (forMusic ? !this.isMusicEnabled() : !this.isEnabled()) return null;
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

    syncMusic() {
      if (!this.isMusicEnabled() || !this.hasUserGesture) {
        this.stopMusic();
        return;
      }
      if (this.musicTimer) return;
      const ctx = this.ensureContext({ forMusic: true });
      if (!ctx) return;

      if (!this.musicMaster) {
        this.musicMaster = ctx.createGain();
        this.musicMaster.gain.setValueAtTime(0.055, ctx.currentTime);
        this.musicMaster.connect(ctx.destination);
      }

      const chords = [
        [261.63, 329.63, 392.00, 493.88],
        [220.00, 261.63, 329.63, 392.00],
        [174.61, 220.00, 261.63, 329.63],
        [196.00, 246.94, 293.66, 392.00]
      ];
      const melody = [
        523.25, 0, 659.25, 587.33, 493.88, 0, 392.00, 0,
        440.00, 0, 523.25, 493.88, 392.00, 0, 329.63, 0
      ];

      const scheduleBeat = () => {
        if (!this.isMusicEnabled() || !this.ctx || this.ctx.state !== 'running') {
          this.stopMusic();
          return;
        }
        const now = this.ctx.currentTime;
        const step = this.musicStep % 16;
        const chordIdx = Math.floor(step / 4);

        if (step % 4 === 0) {
          const chord = chords[chordIdx];
          chord.forEach((freq) => {
            const osc = this.ctx.createOscillator();
            const lpf = this.ctx.createBiquadFilter();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now);
            lpf.type = 'lowpass';
            lpf.frequency.setValueAtTime(750, now);
            g.gain.setValueAtTime(0.0005, now);
            g.gain.linearRampToValueAtTime(0.14, now + 0.18);
            g.gain.exponentialRampToValueAtTime(0.0008, now + 1.95);
            osc.connect(lpf);
            lpf.connect(g);
            g.connect(this.musicMaster);
            osc.start(now);
            osc.stop(now + 2.0);
          });
        }

        const note = melody[step];
        if (note > 0) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(note, now);
          g.gain.setValueAtTime(0.0005, now);
          g.gain.linearRampToValueAtTime(0.24, now + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);
          osc.connect(g);
          g.connect(this.musicMaster);
          osc.start(now);
          osc.stop(now + 0.36);
        }

        this.musicStep = (this.musicStep + 1) % 16;
      };

      scheduleBeat();
      this.musicTimer = setInterval(scheduleBeat, 520);
    }

    stopMusic() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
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

    playBomb() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.34);
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(420, now);
      lpf.frequency.exponentialRampToValueAtTime(90, now + 0.34);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(lpf);
      lpf.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);

      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bpf = ctx.createBiquadFilter();
        bpf.type = 'lowpass';
        bpf.frequency.setValueAtTime(1400, now);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.24, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        src.connect(bpf);
        bpf.connect(ng);
        ng.connect(ctx.destination);
        src.start(now);
        src.stop(now + 0.26);
      }
    }

    playWild() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const t = ctx.currentTime + idx * 0.045;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    }

    playPop() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.08);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    playThreat() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(784, now + 0.07);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  }

  const audio = new TabletopAudio();

  function triggerHaptic(pattern) {
    if (!persisted.settings.vibration) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore vibrate restrictions
      }
    }
  }

  /* ==================== SESSION GAME STATE ==================== */
  const state = {
    screen: 'title',
    activeTab: 'play',
    returnTab: 'play',
    pendingInviteCode: null,
    mode: 'cpu',     // 'cpu' | 'local' | 'online' | 'daily' | 'tour'
    difficulty: 'medium',
    variant: 'classic',
    powerMode: true,
    tourStage: null, // 1..8 when in Tabletop Tour mode

    rows: 6,
    cols: 7,
    connect: 4,
    board: [],
    initialBoard: null,
    history: [],
    currentPlayer: 1,
    startingPlayer: 1,
    status: 'idle',  // 'idle' | 'playing' | 'won' | 'draw'
    winner: null,
    winCells: [],
    winLines: [],
    lastAwardedPoints: 0,

    // Power Stack charges & armed power
    activePower: null, // null | 'bomb' | 'wild' | 'pop'
    powers: {
      1: { bomb: 1, wild: 1, pop: 1 },
      2: { bomb: 1, wild: 1, pop: 1 }
    },
    maxBombClearedThisRound: 0,
    banterTimer: null,
    lastTourStarsEarned: 0,

    scores: { 1: 0, 2: 0 },
    round: 1,
    tugStep: 0,

    // Per-round telemetry
    roundStartTime: null,
    elapsedOffsetMs: 0,
    lastRoundTimeMs: 0,
    usedUndoThisRound: false,
    usedHintThisRound: false,
    cpuHadThreatThisRound: false,
    justSetBestTime: false,
    statsBucketIndex: 1,

    // Daily Puzzle session
    daily: {
      dateKey: null,
      targetMoves: 2,
      movesLeft: 2,
      initialBoard: null,
      failed: false
    },

    // Replay & Hint Review session
    replay: {
      active: false,
      step: 0,
      playTimer: null,
      missedMap: {}, // { [moveIndex]: { bestCol, playedCol } }
      reviewed: false,
      savedEndResult: null
    },

    isAnimatingDrop: false,
    isAiThinking: false,
    aiTimer: null,
    resultTimer: null,

    hoveredCol: 3,
    kbdSelectedCol: null,
    hintCol: null,

    tutorialStep: 0,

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
    variant: 'classic',
    powerMode: true
  };

  /* ==================== DOM REFERENCES ==================== */
  const $ = (id) => document.getElementById(id);

  const dom = {
    html: document.documentElement,
    toastRegion: $('toast-region'),
    confettiLayer: $('confetti-layer'),

    screenTitle: $('screen-title'),
    screenGame: $('screen-game'),
    trayDock: $('tray-dock'),
    dockBadgeOnline: $('dock-badge-online'),
    dockBadgeMore: $('dock-badge-more'),

    // Title & Tabs
    btnTitleSound: $('btn-title-sound'),
    btnResumeGame: $('btn-resume-game'),
    resumeGameLabel: $('resume-game-label'),
    btnQuickStart: $('btn-quick-start'),
    quickStartLabel: $('quick-start-label'),
    btnDailyPuzzle: $('btn-daily-puzzle'),
    dailyTileSub: $('daily-tile-sub'),
    dailyStatusPill: $('daily-status-pill'),
    dailyStreakText: $('daily-streak-text'),
    moreBadgeDaily: $('more-badge-daily'),
    moreBadgeAch: $('more-badge-ach'),
    moreAchCount: $('more-ach-count'),
    moreHsSub: $('more-hs-sub'),
    titleModeGroup: $('title-mode-group'),
    titleRulesetGroup: $('title-ruleset-group'),
    titleDifficultyGroup: $('title-difficulty-group'),
    titleDifficultyPills: $('title-difficulty-pills'),
    titleVariantGroup: $('title-variant-group'),
    titleTourSub: $('title-tour-sub'),
    titleTourStars: $('title-tour-stars'),
    btnTitleTourPlay: $('btn-title-tour-play'),
    btnTitleDaily: $('btn-title-daily'),
    btnStartPlay: $('btn-start-play'),
    btnHelpShowTutorial: $('btn-help-show-tutorial'),
    btnSettingsResetData: $('btn-settings-reset-data'),
    btnConfirmResetYes: $('btn-confirm-reset-yes'),

    // Tutorial
    tutorialOverlay: $('tutorial-overlay'),
    tutorialVisual: $('tutorial-visual'),
    tutorialTitle: $('tutorial-title'),
    tutorialCopy: $('tutorial-copy'),
    btnTutorialSkip: $('btn-tutorial-skip'),
    btnTutorialNext: $('btn-tutorial-next'),

    // Game HUD & Tug-of-War
    btnHome: $('btn-home'),
    matchMetaText: $('match-meta-text'),
    btnSoundToggle: $('btn-sound-toggle'),
    scoreHud: document.querySelector('.score-hud'),
    badgeP1: $('badge-p1'),
    badgeP2: $('badge-p2'),
    avatarCpuSvg: $('avatar-cpu-svg'),
    avatarRivalSlot: $('avatar-rival-slot'),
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
    turnBannerWrap: $('turn-banner-wrap'),
    turnBanner: $('turn-banner'),
    turnBannerText: $('turn-banner-text'),
    rivalBanter: $('rival-banter'),
    rivalBanterText: $('rival-banter-text'),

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
    boardFxLayer: $('board-fx-layer'),
    gameplayOnboard: $('gameplay-onboard'),
    btnOnboardSkip: $('btn-onboard-skip'),

    // Power Stack Tactical Tray
    powerTray: $('power-tray'),
    btnPowerBomb: $('btn-power-bomb'),
    btnPowerWild: $('btn-power-wild'),
    btnPowerPop: $('btn-power-pop'),
    powerCountBomb: $('power-count-bomb'),
    powerCountWild: $('power-count-wild'),
    powerCountPop: $('power-count-pop'),
    powerHintBar: $('power-hint-bar'),

    // Replay bar & Action dock
    replayBar: $('replay-bar'),
    replayMoveLabel: $('replay-move-label'),
    btnReplayMissed: $('btn-replay-missed'),
    btnReplayExit: $('btn-replay-exit'),
    btnReplayPrev: $('btn-replay-prev'),
    btnReplayPlay: $('btn-replay-play'),
    btnReplayNext: $('btn-replay-next'),
    btnReplayReview: $('btn-replay-review'),
    actionDock: $('action-dock'),
    btnUndo: $('btn-undo'),
    btnHint: $('btn-hint'),
    btnNewGame: $('btn-new-game'),
    btnNewLabel: $('btn-new-label'),

    // Desktop Sidebar
    sidebarRoomBadge: $('sidebar-room-badge'),
    sidebarRoomCode: $('sidebar-room-code'),
    sideStatWins: $('side-stat-wins'),
    sideStatStreak: $('side-stat-streak'),
    sideStatPoints: $('side-stat-points'),
    sidebarRestart: $('sidebar-restart'),
    sidebarDaily: $('sidebar-daily'),
    sidebarGoTitle: $('sidebar-go-title'),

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
    sheetConfirmReset: $('sheet-confirm-reset'),
    sheetTour: $('sheet-tour'),
    tourSheetProgress: $('tour-sheet-progress'),
    tourStageList: $('tour-stage-list'),

    // New game sheet
    sheetModeGroup: $('sheet-mode-group'),
    sheetRulesetGroup: $('sheet-ruleset-group'),
    sheetRulesetPills: $('sheet-ruleset-pills'),
    sheetDifficultyGroup: $('sheet-difficulty-group'),
    sheetDifficultyPills: $('sheet-difficulty-pills'),
    sheetVariantGroup: $('sheet-variant-group'),
    btnSheetResetScores: $('btn-sheet-reset-scores'),
    btnSheetStart: $('btn-sheet-start'),

    // Game Over sheet
    resultBanner: $('result-banner'),
    resultBannerTitle: $('result-banner-title'),
    resultTourStars: $('result-tour-stars'),
    resultQuote: $('result-quote'),
    resultDetail: $('result-detail'),
    btnResultNextRival: $('btn-result-next-rival'),
    btnResultRematch: $('btn-result-rematch'),
    resultSecondaryActions: $('result-secondary-actions'),
    btnResultReplay: $('btn-result-replay'),
    btnResultShare: $('btn-result-share'),
    resultInlineToast: $('result-inline-toast'),
    resultInlineToastText: $('result-inline-toast-text'),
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

    // Retro Achievements & High-Score
    achievementsProgress: $('achievements-progress'),
    achievementsList: $('achievements-list'),
    highscoreEmpty: $('highscore-empty'),
    highscoreList: $('highscore-list'),

    // Settings
    toggleColorblind: $('toggle-colorblind'),
    toggleHighContrast: $('toggle-high-contrast'),
    toggleSound: $('toggle-sound'),
    toggleVibration: $('toggle-vibration'),
    toggleReducedMotion: $('toggle-reduced-motion'),
    btnShowTutorial: $('btn-show-tutorial'),

    // Online Tab
    onlineStateIdle: $('online-state-idle'),
    onlineStateLoading: $('online-state-loading'),
    onlineStateConnected: $('online-state-connected'),
    onlineStateError: $('online-state-error'),
    onlineVariantPills: $('online-variant-pills'),
    btnOnlineHost: $('btn-online-host'),
    formOnlineJoin: $('form-online-join'),
    joinCodeBoxes: $('join-code-boxes'),
    inputRoomCode: $('input-room-code'),
    onlineLoadingTitle: $('online-loading-title'),
    onlineLoadingCopy: $('online-loading-copy'),
    onlineCodeShowcase: $('online-code-showcase'),
    onlineHostedCode: $('online-hosted-code'),
    btnCopyCode: $('btn-copy-code'),
    btnShareInvite: $('btn-share-invite'),
    btnOnlineCancel: $('btn-online-cancel'),
    onlineConnectedCode: $('online-connected-code'),
    onlineConnectedRole: $('online-connected-role'),
    btnOnlineLeave: $('btn-online-leave'),
    btnOnlineBackBoard: $('btn-online-back-board'),
    onlineErrorTitle: $('online-error-title'),
    onlineErrorCopy: $('online-error-copy'),
    btnOnlineRetry: $('btn-online-retry'),
    recentRoomsEmpty: $('recent-rooms-empty'),
    recentRoomsList: $('recent-rooms-list'),

    // Menu & PWA
    menuDailyPuzzle: $('menu-daily-puzzle'),
    menuQuickRematch: $('menu-quick-rematch'),
    menuInstallApp: $('menu-install-app'),
    menuGoTitle: $('menu-go-title')
  };

  /* ==================== HELPERS & DATE/TIME ==================== */
  function isReducedMotion() {
    return (
      persisted.settings.reducedMotion ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function localDateKey(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function yesterdayDateKey() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return localDateKey(d);
  }

  function currentTourStageObj() {
    if (state.mode !== 'tour' || !state.tourStage) return null;
    return TOUR_STAGES.find((s) => s.id === state.tourStage) || null;
  }

  function isVsBotMode() {
    return state.mode === 'cpu' || state.mode === 'daily' || state.mode === 'tour';
  }

  function currentBucketKey() {
    if (state.mode === 'cpu' || state.mode === 'tour') return state.difficulty;
    if (state.mode === 'online') return 'online';
    return 'local';
  }

  function bucketLabel(key) {
    const found = BUCKETS.find((b) => b.key === key);
    return found ? found.label : key.toUpperCase();
  }

  function formatDuration(ms) {
    if (ms === null || ms === undefined || Number.isNaN(ms)) return '—';
    const totalSec = Math.max(0, Math.round(ms / 1000));
    if (totalSec < 60) return `${totalSec}"`;
    const hours = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const secStr = String(secs).padStart(2, '0');
    if (hours === 0) return `${mins}' ${secStr}"`;
    return `${hours}h ${String(mins).padStart(2, '0')}' ${secStr}"`;
  }

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function playerLabel(p) {
    const rival = currentTourStageObj();
    if (rival) return p === 1 ? 'You' : rival.name;
    if (state.mode === 'cpu' || state.mode === 'daily') return p === 1 ? 'You' : 'Computer';
    if (state.mode === 'online') return p === state.online.localPlayer ? 'You' : 'Opponent';
    return p === 1 ? 'Player 1' : 'Player 2';
  }

  function playerShortName(p) {
    const rival = currentTourStageObj();
    if (rival) return p === 1 ? 'You' : rival.name;
    if (state.mode === 'cpu' || state.mode === 'daily') return p === 1 ? 'You' : 'Bot';
    if (state.mode === 'online') return p === state.online.localPlayer ? 'You' : 'Rival';
    return p === 1 ? 'P1' : 'P2';
  }

  function canHumanActNow() {
    if (state.screen !== 'game') return false;
    if (state.replay.active) return false;
    if (state.status !== 'playing') return false;
    if (state.isAnimatingDrop || state.isAiThinking) return false;
    if (isVsBotMode() && state.currentPlayer === 2) return false;
    if (state.mode === 'online') {
      if (state.online.status !== 'connected') return false;
      if (state.currentPlayer !== state.online.localPlayer) return false;
    }
    return true;
  }

  /* ==================== PART A #1: SHEET-SAFE TOAST QUEUE ==================== */
  const achToastQueue = [];
  let isDrainingAchQueue = false;
  let achQueueTimer = null;
  let activeFloatToastTimer = null;
  let holdAchToastsForResult = false;

  function clearFloatingToast() {
    if (activeFloatToastTimer) {
      clearTimeout(activeFloatToastTimer);
      activeFloatToastTimer = null;
    }
    while (dom.toastRegion.children.length > 0) {
      dom.toastRegion.firstElementChild.remove();
    }
  }

  function isResultSheetOpen() {
    return activeSheet === dom.sheetResult && !dom.sheetResult.hidden;
  }

  function displayFloatingToast(message, duration = 2200) {
    // Never float a toast over an open result sheet
    if (isResultSheetOpen()) {
      showInlineResultToast(message, duration);
      return;
    }
    clearFloatingToast();
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    dom.toastRegion.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-shown'));
    activeFloatToastTimer = setTimeout(() => {
      el.classList.remove('is-shown');
      setTimeout(() => el.remove(), 240);
      activeFloatToastTimer = null;
    }, duration);
  }

  function showInlineResultToast(message, duration = 1280) {
    dom.resultInlineToastText.textContent = message;
    dom.resultInlineToast.hidden = false;
    dom.resultInlineToast.style.animation = 'none';
    void dom.resultInlineToast.offsetWidth;
    dom.resultInlineToast.style.animation = '';
    if (achQueueTimer) clearTimeout(achQueueTimer);
    achQueueTimer = setTimeout(() => {
      if (achToastQueue.length === 0) {
        dom.resultInlineToast.hidden = true;
      }
    }, duration);
  }

  function showToast(message, duration = 2200) {
    if (isResultSheetOpen()) {
      showInlineResultToast(message, duration);
      return;
    }
    displayFloatingToast(message, duration);
  }

  function enqueueAchievementToast(message) {
    achToastQueue.push(message);
    if (!holdAchToastsForResult && !isDrainingAchQueue) {
      drainAchievementToasts();
    }
  }

  function drainAchievementToasts() {
    if (achToastQueue.length === 0) {
      isDrainingAchQueue = false;
      if (dom.resultInlineToast) dom.resultInlineToast.hidden = true;
      return;
    }
    isDrainingAchQueue = true;
    const msg = achToastQueue.shift();

    if (isResultSheetOpen()) {
      clearFloatingToast();
      showInlineResultToast(msg, 1280);
    } else if (!activeSheet) {
      displayFloatingToast(msg, 1260);
    } else {
      // Another sheet is open; keep quiet inside inline/toast until next slot
      dom.resultInlineToast.hidden = true;
    }

    if (achQueueTimer) clearTimeout(achQueueTimer);
    achQueueTimer = setTimeout(() => {
      drainAchievementToasts();
    }, 1400);
  }

  function releaseHeldAchievementToasts() {
    holdAchToastsForResult = false;
    if (achToastQueue.length > 0 && !isDrainingAchQueue) {
      drainAchievementToasts();
    }
  }

  /* ==================== THEME & SETTINGS SYNC ==================== */
  function applySettings() {
    const { theme, colorblind, highContrast, sound, vibration, reducedMotion } = persisted.settings;
    const safeTheme = THEMES.includes(theme) ? theme : 'classic';
    dom.html.setAttribute('data-theme', safeTheme);
    dom.html.setAttribute('data-colorblind', String(Boolean(colorblind)));
    dom.html.setAttribute('data-high-contrast', String(Boolean(highContrast)));
    dom.html.setAttribute('data-reduced-motion', String(Boolean(reducedMotion)));

    document.querySelectorAll('[data-theme-picker]').forEach((group) => {
      group.querySelectorAll('[data-theme-value]').forEach((btn) => {
        const selected = btn.dataset.themeValue === safeTheme;
        btn.classList.toggle('is-selected', selected);
        btn.setAttribute('aria-checked', String(selected));
      });
    });

    const effectiveSound = Boolean(sound) && !audio.platformMuted;
    document.querySelectorAll('[data-setting-toggle]').forEach((input) => {
      const key = input.dataset.settingToggle;
      if (key === 'sound') {
        input.checked = effectiveSound;
        input.disabled = Boolean(audio.platformMuted);
      } else if (key === 'music') {
        input.checked = Boolean(persisted.settings.music) && effectiveSound;
        input.disabled = Boolean(audio.platformMuted) || !Boolean(sound);
      } else if (key in persisted.settings) {
        input.checked = Boolean(persisted.settings[key]);
      }
    });
    dom.btnSoundToggle.setAttribute('aria-pressed', String(effectiveSound));
    dom.btnTitleSound.setAttribute('aria-pressed', String(effectiveSound));
    audio.syncMusic();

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

  function toggleSoundSetting() {
    if (audio.platformMuted) {
      applySettings();
      showToast('Muted by portal audio setting');
      return;
    }
    persisted.settings.sound = !persisted.settings.sound;
    savePersisted();
    applySettings();
    if (audio.isEnabled()) audio.playTap();
    showToast(audio.isEnabled() ? 'Sound on' : 'Sound muted');
  }

  function syncGameplayState() {
    const isPlayable =
      state.screen === 'game' &&
      state.status === 'playing' &&
      !state.replay.active &&
      !activeSheet &&
      dom.tutorialOverlay.hidden &&
      !platform.isAdActive();
    if (isPlayable) {
      platform.gameplayStart();
    } else {
      platform.gameplayStop();
    }
  }

  /* ==================== BOTTOM SHEET MANAGER ==================== */
  let activeSheet = null;
  let lastFocusBeforeSheet = null;

  function openSheet(sheetId, { fromMore = false } = {}) {
    if (sheetId === 'sheet-online') {
      closeSheet();
      if (platform.isCrazyGames) return;
      if (state.screen !== 'title') {
        clearPendingTimers();
        saveActiveGameSnapshot();
        switchScreen('title');
      }
      switchTab('online');
      return;
    }

    const target = $(sheetId);
    if (!target) return;

    if (activeSheet && activeSheet !== target) {
      activeSheet.classList.remove('is-open');
      activeSheet.hidden = true;
    }

    if (!activeSheet) {
      lastFocusBeforeSheet = document.activeElement;
    }

    const backBtn = target.querySelector('.retro-back-btn');
    if (backBtn) {
      backBtn.hidden = !fromMore;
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
      updateDockBadges();
    }
    if (sheetId === 'sheet-highscore') renderHighScores();
    if (sheetId === 'sheet-new-game') syncNewGameSheetDraft();
    if (sheetId === 'sheet-tour') renderTourSheet();

    if (sheetId === 'sheet-result') {
      clearFloatingToast();
      dom.turnBannerWrap.classList.add('is-hidden-for-sheet');
    }

    dom.sheetBackdrop.hidden = false;
    target.hidden = false;
    activeSheet = target;
    syncGameplayState();

    const scrollArea = target.querySelector('.retro-scroll-body, .retro-gameover-scroll, .sheet-body');
    if (scrollArea) scrollArea.scrollTop = 0;

    requestAnimationFrame(() => {
      dom.sheetBackdrop.classList.add('is-open');
      target.classList.add('is-open');
      if (sheetId === 'sheet-result') {
        releaseHeldAchievementToasts();
      }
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
    syncGameplayState();
  }

  /* ==================== BOARD GEOMETRY & SMOOTH RADIAL HOLES ==================== */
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
        // Smooth radial inner-shadow rim + subtle top shadow & bottom catchlight (zero vertical streaks)
        holeBevels.push(
          `<circle cx="${cx}" cy="${cy}" r="${HOLE_RADIUS}" fill="url(#bf-hole-depth)"/>`,
          `<path d="M ${xL} ${cy} A ${R} ${R} 0 0 1 ${xR} ${cy}" fill="none" stroke="var(--board-hole-shadow)" stroke-width="5" stroke-linecap="round"/>`,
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
          <radialGradient id="bf-hole-depth" cx="50%" cy="56%" r="55%">
            <stop offset="55%" stop-color="#000000" stop-opacity="0"/>
            <stop offset="100%" stop-color="#000000" stop-opacity="0.32"/>
          </radialGradient>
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

  function clearAllColumnHover() {
    dom.boardColumnsLayer.querySelectorAll('.col-hitbox').forEach((btn) => {
      btn.classList.remove('is-hovered');
    });
  }

  function clearKbdSelection() {
    state.kbdSelectedCol = null;
    dom.boardColumnsLayer.querySelectorAll('.col-hitbox').forEach((btn) => {
      btn.classList.remove('is-kbd-selected');
    });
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

      // Part A #6: Only show hover highlight for mouse pointers; clear cleanly on touch end
      btn.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') {
          clearKbdSelection();
          setHoveredColumn(c, true, 'mouse');
        }
      });

      btn.addEventListener('pointerup', (e) => {
        if (e.pointerType !== 'mouse') {
          clearAllColumnHover();
        }
      });

      btn.addEventListener('touchend', () => {
        clearAllColumnHover();
      }, { passive: true });

      btn.addEventListener('pointercancel', () => {
        clearAllColumnHover();
      });

      btn.addEventListener('click', (e) => {
        const isTouchClick = e.pointerType && e.pointerType !== 'mouse';
        if (isTouchClick) {
          clearAllColumnHover();
          state.hoveredCol = c;
          previewAnim.snapToColumn(c);
        } else {
          setHoveredColumn(c, false, 'mouse');
        }
        handleHumanColumnSelect(c);
      });

      dom.boardColumnsLayer.appendChild(btn);
    }
  }

  /* ==================== RESPONSIVE BOARD SIZING (320px–1440px + Landscape) ==================== */
  function fitBoardToStage() {
    if (state.screen !== 'game') return;
    const stageRect = dom.boardStage.getBoundingClientRect();
    if (!stageRect.width || !stageRect.height) return;

    const { w, h } = boardSvgDimensions();
    const aspect = w / h;

    const availW = Math.max(220, stageRect.width - 4);
    const availH = Math.max(180, stageRect.height - 6);

    // Reserve height for preview rail (~0.94 * cellPx) + feet/shadow (22px)
    const heightFactor = (1 / aspect) + (0.96 * CELL_UNIT) / w;
    const maxWFromH = (availH - 22) / heightFactor;

    // Part A #4: Up to ~640px wide on desktop (>= 1024px), height-limited to viewport
    const isDesktop = window.innerWidth >= 1024;
    const maxCap = isDesktop
      ? (state.cols === 5 ? 520 : 640)
      : (state.cols === 9 ? 580 : 520);

    const boardW = Math.floor(Math.max(210, Math.min(availW, maxWFromH, maxCap)));
    const boardH = Math.floor(boardW / aspect);
    const cellPx = boardW * (CELL_UNIT / w);

    dom.boardAssembly.style.setProperty('--board-px-w', `${boardW}px`);
    dom.boardAssembly.style.setProperty('--board-px-h', `${boardH}px`);
    dom.boardAssembly.style.setProperty('--cell-px', `${cellPx.toFixed(2)}px`);

    previewAnim.snapToColumn(state.hoveredCol);
    updateTugOfWar();

    if (state.status === 'won' && state.winLines.length > 0 && !state.replay.active) {
      renderWinOverlay({ winLines: state.winLines, winCells: state.winCells }, { instant: true });
    } else if (state.replay.active) {
      renderReplayWinIfFinal();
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
    const visible = canHumanActNow() && state.activePower !== 'pop';
    dom.previewMover.classList.toggle('is-visible', visible);
    dom.previewDisc.classList.toggle('disc-p1', state.currentPlayer === 1 && state.activePower !== 'wild' && state.activePower !== 'bomb');
    dom.previewDisc.classList.toggle('disc-p2', state.currentPlayer === 2 && state.activePower !== 'wild' && state.activePower !== 'bomb');
    dom.previewDisc.classList.toggle('disc-wild', state.activePower === 'wild');
    dom.previewDisc.classList.toggle('disc-bomb', state.activePower === 'bomb');
  }

  function setHoveredColumn(col, playSound = false, source = 'none') {
    const clamped = Math.max(0, Math.min(state.cols - 1, col));
    const changed = clamped !== state.hoveredCol;
    state.hoveredCol = clamped;

    dom.boardColumnsLayer.querySelectorAll('.col-hitbox').forEach((btn, idx) => {
      const showHover = source === 'mouse' && idx === clamped && canHumanActNow();
      btn.classList.toggle('is-hovered', showHover);
      btn.classList.toggle('is-kbd-selected', source === 'keyboard' && idx === clamped && canHumanActNow());
      if (state.activePower === 'pop') {
        const canPop = canPopOutColumn(state.board, idx, state.currentPlayer);
        btn.classList.toggle('is-full', !canPop);
        btn.classList.toggle('is-pop-target', canPop);
      } else {
        btn.classList.toggle('is-full', getDropRow(state.board, idx) === -1);
        btn.classList.remove('is-pop-target');
      }
    });

    if (source === 'keyboard') {
      state.kbdSelectedCol = clamped;
    }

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

  /* ==================== BOARD LOGIC, POWER STACK, WIN & THREAT DETECTION ==================== */
  function createEmptyBoard(rows, cols) {
    return Array.from({ length: rows }, () => Array(cols).fill(0));
  }

  function cloneBoard(board) {
    return board.map((row) => row.slice());
  }

  function cellMatchesPlayer(val, player) {
    return val === player || val === CELL_WILD;
  }

  // Top-down gravity drop (works with both normal discs and floating Stone Blockers)
  function getDropRow(board, col) {
    if (col < 0 || col >= board[0].length) return -1;
    if (board[0][col] !== 0) return -1;
    let r = 0;
    while (r + 1 < board.length && board[r + 1][col] === 0) {
      r++;
    }
    return r;
  }

  function canPopOutColumn(board, col, player) {
    if (!board.length || col < 0 || col >= board[0].length) return false;
    const bottomVal = board[board.length - 1][col];
    return bottomVal === player || bottomVal === CELL_WILD;
  }

  // Drops all movable discs (1, 2, 3) downward within each column while keeping Stone Blockers (4) fixed
  function applyGravityToBoard(board) {
    const rows = board.length;
    const cols = board[0].length;
    const next = cloneBoard(board);
    for (let c = 0; c < cols; c++) {
      let writeR = rows - 1;
      for (let r = rows - 1; r >= 0; r--) {
        const val = next[r][c];
        if (val === CELL_BLOCKER) {
          writeR = r - 1;
        } else if (val !== 0) {
          if (writeR !== r) {
            next[writeR][c] = val;
            next[r][c] = 0;
          }
          writeR--;
        }
      }
    }
    return next;
  }

  // Blasts 3x3 crater centered at (row, col) and returns { board, cleared }
  function simulateBombMove(board, row, col) {
    const next = cloneBoard(board);
    const rows = next.length;
    const cols = next[0].length;
    let cleared = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = row + dr;
        const nc = col + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          if (next[nr][nc] !== 0) {
            cleared++;
            next[nr][nc] = 0;
          }
        }
      }
    }
    return { board: applyGravityToBoard(next), cleared };
  }

  // Pops bottom disc in col and shifts column above down (stops at any Stone Blocker)
  function simulatePopOutMove(board, col) {
    const next = cloneBoard(board);
    next[next.length - 1][col] = 0;
    return applyGravityToBoard(next);
  }

  function isBoardFull(board) {
    for (let c = 0; c < board[0].length; c++) {
      if (board[0][c] === 0) return false;
    }
    return true;
  }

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
            if (cellMatchesPlayer(val, player)) mine++;
            else if (val === 0) empty++;
          }
          if (mine === 3 && empty === 1) return true;
        }
      }
    }
    return false;
  }

  // Returns immediate playable winning columns & threatening discs for live tension glow
  function findImmediateThreats(board, connect) {
    const threats = { 1: [], 2: [] };
    const cols = board[0].length;
    const work = cloneBoard(board);
    for (const p of [1, 2]) {
      for (let c = 0; c < cols; c++) {
        const r = getDropRow(work, c);
        if (r === -1) continue;
        work[r][c] = p;
        const win = findWinningResult(work, p, connect);
        work[r][c] = 0;
        if (win) {
          threats[p].push({ col: c, row: r, cells: win.winCells });
        }
      }
    }
    return threats;
  }

  function findWinningResult(board, player, connect) {
    const rows = board.length;
    const cols = board[0].length;
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    const winLines = [];
    const seenLineKeys = new Set();
    const cellMap = new Map();

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!cellMatchesPlayer(board[r][c], player)) continue;
        for (const [dr, dc] of dirs) {
          const prevR = r - dr;
          const prevC = c - dc;
          if (prevR >= 0 && prevR < rows && prevC >= 0 && prevC < cols && cellMatchesPlayer(board[prevR][prevC], player)) {
            continue;
          }
          const line = [];
          let nr = r;
          let nc = c;
          while (nr >= 0 && nr < rows && nc >= 0 && nc < cols && cellMatchesPlayer(board[nr][nc], player)) {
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
    return { winLines, winCells: Array.from(cellMap.values()) };
  }

  /* ==================== AI OPPONENT & EVALUATION ==================== */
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
        if (!cellMatchesPlayer(board[r][c], player)) continue;
        for (const [dr, dc] of dirs) {
          let count = 1;
          let nr = r + dr;
          let nc = c + dc;
          while (nr >= 0 && nr < rows && nc >= 0 && nc < cols && cellMatchesPlayer(board[nr][nc], player)) {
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
          let blocked = false;
          for (let k = 0; k < connect; k++) {
            const val = board[r + dr * k][c + dc * k];
            if (val === CELL_BLOCKER) {
              blocked = true;
              break;
            }
            if (val === aiPlayer) meCount++;
            else if (val === oppPlayer) oppCount++;
            else if (val === CELL_WILD) { meCount++; oppCount++; }
            else emptyCount++;
          }
          if (!blocked) {
            score += scoreWindow(meCount, oppCount, emptyCount, connect);
          }
        }
      }
    }
    return score;
  }

  function computeBestMoveWithScores(board, player, connect, difficultyKey) {
    const validCols = getValidColumnsOrdered(board);
    if (validCols.length === 0) return { bestCol: -1, scores: {} };

    const opp = player === 1 ? 2 : 1;
    const cfg = DIFFICULTIES[difficultyKey] || DIFFICULTIES.medium;
    const work = cloneBoard(board);
    const colScores = {};

    // Check immediate wins first
    for (const c of validCols) {
      const r = getDropRow(work, c);
      work[r][c] = player;
      const wins = hasImmediateWin(work, player, connect);
      work[r][c] = 0;
      if (wins) {
        colScores[c] = 100000;
        if (!(difficultyKey === 'easy' && Math.random() < 0.3)) {
          return { bestCol: c, scores: colScores };
        }
      }
    }

    // Check immediate opponent wins to block
    for (const c of validCols) {
      const r = getDropRow(work, c);
      work[r][c] = opp;
      const oppWins = hasImmediateWin(work, opp, connect);
      work[r][c] = 0;
      if (oppWins) {
        colScores[c] = 50000;
        if (!(difficultyKey === 'easy' && Math.random() < 0.45)) {
          return { bestCol: c, scores: colScores };
        }
      }
    }

    if (validCols.length === 1) {
      colScores[validCols[0]] = 0;
      return { bestCol: validCols[0], scores: colScores };
    }

    if (cfg.randomChance > 0 && Math.random() < cfg.randomChance) {
      const pick = validCols[Math.floor(Math.random() * validCols.length)];
      return { bestCol: pick, scores: colScores };
    }

    const maxDepth =
      board[0].length >= 9
        ? Math.min(cfg.depth, difficultyKey === 'expert' ? 5 : 4)
        : cfg.depth;

    const deadline = performance.now() + (cfg.timeBudgetMs || 150);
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
      const iterScores = {};

      for (const c of validCols) {
        const r = getDropRow(work, c);
        work[r][c] = player;
        const val = -negamax(d - 1, -beta, -alpha, opp);
        work[r][c] = 0;

        if (timedOut) break;
        iterScores[c] = val;
        if (val > iterBestScore) {
          iterBestScore = val;
          iterBestCol = c;
        }
        if (val > alpha) alpha = val;
      }

      if (!timedOut) {
        bestCol = iterBestCol;
        Object.assign(colScores, iterScores);
        if (iterBestScore >= 90000) break;
      } else {
        break;
      }
    }

    return { bestCol, scores: colScores };
  }

  function computeBestMove(board, player, connect, difficultyKey) {
    return computeBestMoveWithScores(board, player, connect, difficultyKey).bestCol;
  }

  // Power-aware AI decision: checks Pop-Out win, Bomb chain/defense, Wild fork, else standard minimax
  function computeBestPowerMove(board, player, connect, difficultyKey, powerBag) {
    const validCols = getValidColumnsOrdered(board);
    const opp = player === 1 ? 2 : 1;

    // 1. Standard immediate win always comes first (save powers!)
    const work = cloneBoard(board);
    for (const c of validCols) {
      const r = getDropRow(work, c);
      if (r === -1) continue;
      work[r][c] = player;
      const wins = hasImmediateWin(work, player, connect);
      work[r][c] = 0;
      if (wins && !(difficultyKey === 'easy' && Math.random() < 0.25)) {
        return { col: c, power: null };
      }
    }

    // 2. Pop-Out immediate win
    if (powerBag && powerBag.pop > 0) {
      for (let c = 0; c < board[0].length; c++) {
        if (!canPopOutColumn(board, c, player)) continue;
        const nextB = simulatePopOutMove(board, c);
        if (hasImmediateWin(nextB, player, connect) && !hasImmediateWin(nextB, opp, connect)) {
          return { col: c, power: 'pop' };
        }
      }
    }

    // 3. Bomb immediate chain-reaction win OR breaking an unblockable opponent fork (2+ threats)
    if (powerBag && powerBag.bomb > 0 && state.history.length >= 5) {
      const threats = findImmediateThreats(board, connect);
      for (const c of validCols) {
        const r = getDropRow(board, c);
        if (r === -1) continue;
        const { board: afterBomb } = simulateBombMove(board, r, c);
        if (hasImmediateWin(afterBomb, player, connect)) {
          return { col: c, power: 'bomb' };
        }
      }
      if (threats[opp].length >= 2) {
        let bestCol = -1;
        let bestThreatLeft = threats[opp].length;
        for (const c of validCols) {
          const r = getDropRow(board, c);
          if (r === -1) continue;
          const { board: afterBomb, cleared } = simulateBombMove(board, r, c);
          if (cleared < 2 || hasImmediateWin(afterBomb, opp, connect)) continue;
          const rem = findImmediateThreats(afterBomb, connect)[opp].length;
          if (rem < bestThreatLeft) {
            bestThreatLeft = rem;
            bestCol = c;
          }
        }
        if (bestCol !== -1) return { col: bestCol, power: 'bomb' };
      }
    }

    const baseCol = computeBestMove(board, player, connect, difficultyKey);

    // 4. Mid-game dramatic power spice for Medium/Hard/Expert rivals (never gives opp immediate win)
    if (powerBag && powerBag.bomb > 0 && state.history.length >= 8 && difficultyKey !== 'easy' && Math.random() < 0.14) {
      for (const c of validCols) {
        const r = getDropRow(board, c);
        if (r === -1) continue;
        const { board: afterBomb, cleared } = simulateBombMove(board, r, c);
        if (cleared >= 3 && !hasImmediateWin(afterBomb, opp, connect) && evaluateBoard(afterBomb, player, connect) > evaluateBoard(board, player, connect) + 30) {
          return { col: c, power: 'bomb' };
        }
      }
    }

    return { col: baseCol, power: null };
  }

  /* ==================== PART B #4: SEEDED DAILY PUZZLE GENERATOR & EXACT SOLVER ==================== */
  function hashDateSeed(dateStr) {
    let h = 2166136261;
    for (let i = 0; i < dateStr.length; i++) {
      h ^= dateStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Exact tactical solver: can Player 1 force a win in <= movesLeft P1 turns against perfect P2 defense?
  function canP1ForceWin(board, movesLeft) {
    const valid1 = getValidColumnsOrdered(board);
    if (valid1.length === 0) return false;

    for (const c1 of valid1) {
      const r1 = getDropRow(board, c1);
      board[r1][c1] = 1;
      if (hasImmediateWin(board, 1, 4)) {
        board[r1][c1] = 0;
        return true;
      }

      if (movesLeft > 1) {
        const valid2 = getValidColumnsOrdered(board);
        let allRepliesBeaten = valid2.length > 0;

        for (const c2 of valid2) {
          const r2 = getDropRow(board, c2);
          board[r2][c2] = 2;
          if (hasImmediateWin(board, 2, 4)) {
            board[r2][c2] = 0;
            allRepliesBeaten = false;
            break;
          }
          const p1StillWins = canP1ForceWin(board, movesLeft - 1);
          board[r2][c2] = 0;
          if (!p1StillWins) {
            allRepliesBeaten = false;
            break;
          }
        }

        if (allRepliesBeaten) {
          board[r1][c1] = 0;
          return true;
        }
      }
      board[r1][c1] = 0;
    }
    return false;
  }

  function findPerfectDefenseMove(board, p1MovesRemaining) {
    const valid2 = getValidColumnsOrdered(board);
    if (valid2.length === 0) return -1;

    // 1. If P2 can win immediately, take it!
    for (const c2 of valid2) {
      const r2 = getDropRow(board, c2);
      board[r2][c2] = 2;
      const wins = hasImmediateWin(board, 2, 4);
      board[r2][c2] = 0;
      if (wins) return c2;
    }

    // 2. If a reply stops P1 from winning in remaining moves, pick it!
    for (const c2 of valid2) {
      const r2 = getDropRow(board, c2);
      board[r2][c2] = 2;
      const p1Forced = canP1ForceWin(board, p1MovesRemaining);
      board[r2][c2] = 0;
      if (!p1Forced) return c2;
    }

    // 3. Otherwise block any immediate 1-move P1 win so the puzzle runs full depth!
    for (const c2 of valid2) {
      const r2 = getDropRow(board, c2);
      board[r2][c2] = 1;
      const blocksWin = hasImmediateWin(board, 1, 4);
      board[r2][c2] = 0;
      if (blocksWin) return c2;
    }

    return computeBestMove(board, 2, 4, 'hard');
  }

  function buildBoardFromColumnStacks(stacks) {
    const board = createEmptyBoard(6, 7);
    for (let c = 0; c < 7; c++) {
      const colItems = stacks[c] || [];
      for (let i = 0; i < colItems.length; i++) {
        board[5 - i][c] = colItems[i];
      }
    }
    return board;
  }

  function mirrorBoardHorizontally(board) {
    return board.map((row) => row.slice().reverse());
  }

  // Verified tactical puzzle generator seeded by local date YYYY-MM-DD
  function generateDailyPuzzle(dateKey) {
    const rng = mulberry32(hashDateSeed(`stackfour-daily-${dateKey}`));
    const targetMoves = rng() < 0.55 ? 2 : 3;

    // Seeded random mid-game exploration for exact win-in-2 or win-in-3
    for (let attempt = 0; attempt < 120; attempt++) {
      const board = createEmptyBoard(6, 7);
      const plies = 8 + Math.floor(rng() * 8); // 8 to 15 discs already placed
      let turn = 1;
      let aborted = false;

      for (let step = 0; step < plies; step++) {
        const valid = getValidColumnsOrdered(board);
        if (!valid.length) { aborted = true; break; }
        // Bias toward centre columns for tactical richness
        const pool = valid.slice(0, Math.min(valid.length, 5));
        const col = pool[Math.floor(rng() * pool.length)];
        const row = getDropRow(board, col);
        board[row][col] = turn;
        if (hasImmediateWin(board, turn, 4)) {
          board[row][col] = 0;
          aborted = true;
          break;
        }
        turn = turn === 1 ? 2 : 1;
      }

      if (aborted) continue;
      const work = cloneBoard(board);
      if (canP1ForceWin(work, 1)) continue; // Too trivial (win in 1)
      if (targetMoves === 2 && canP1ForceWin(work, 2)) {
        return { dateKey, targetMoves: 2, board };
      }
      if (targetMoves === 3 && !canP1ForceWin(work, 2) && canP1ForceWin(work, 3)) {
        return { dateKey, targetMoves: 3, board };
      }
    }

    // Guaranteed verified curated tactical templates (shifted & mirrored by date seed!)
    const curatedTemplates = [
      // Classic double-open-3 fork (win in 2: drop col 3 -> threats at col 1 & col 5!)
      { target: 2, stacks: [[2], [], [1], [1, 2], [], [2], []] },
      // Elevated fork on row 4 (win in 2)
      { target: 2, stacks: [[2], [2, 1], [2, 1], [1, 2], [2], [1], []] },
      // Diagonal + horizontal double threat (win in 2)
      { target: 2, stacks: [[], [2], [1, 2], [1, 1], [2, 2, 1], [2], []] },
      // Split-three fork setup (win in 2: drop col 2 -> threats at col 1 & col 4!)
      { target: 2, stacks: [[2], [], [2], [1], [1], [2], [1]] }
    ];

    const pick = curatedTemplates[Math.floor(rng() * curatedTemplates.length)];
    let board = buildBoardFromColumnStacks(pick.stacks);
    if (rng() < 0.5) board = mirrorBoardHorizontally(board);
    // Double-check exact targetMoves on chosen template
    const exactTarget = canP1ForceWin(cloneBoard(board), 2) ? 2 : 3;
    return { dateKey, targetMoves: exactTarget, board };
  }

  function renderDailyTile() {
    const today = localDateKey();
    const solvedToday = Boolean(persisted.daily.solvedDates[today]);
    const streak = persisted.daily.streak || 0;

    dom.dailyStatusPill.textContent = solvedToday ? 'Solved ✓' : 'Play';
    dom.dailyStatusPill.classList.toggle('is-solved', solvedToday);
    dom.dailyStreakText.textContent = `Streak: ${streak}`;
    dom.dailyTileSub.textContent = solvedToday
      ? 'Solved today — tap to replay'
      : '2–3 move forced win';
  }

  function startDailyPuzzle() {
    const today = localDateKey();
    const puzzle = generateDailyPuzzle(today);

    persisted.daily.visitedDate = today;
    savePersisted();
    updateDockBadges();
    state.returnTab = state.activeTab || 'more';

    clearPendingTimers();
    exitReplayModeSilent();

    state.mode = 'daily';
    state.variant = 'classic';
    state.rows = 6;
    state.cols = 7;
    state.connect = 4;
    state.scores = { 1: 0, 2: 0 };
    state.round = 1;
    state.tugStep = 0;
    state.startingPlayer = 1;

    state.daily.dateKey = today;
    state.daily.targetMoves = puzzle.targetMoves;
    state.daily.movesLeft = puzzle.targetMoves;
    state.daily.initialBoard = cloneBoard(puzzle.board);
    state.daily.failed = false;

    initRoundFromPresetBoard(puzzle.board);
    switchScreen('game');
  }

  function initRoundFromPresetBoard(presetBoard) {
    clearPendingTimers();
    state.board = cloneBoard(presetBoard);
    state.history = [];
    state.status = 'playing';
    state.winner = null;
    state.winCells = [];
    state.winLines = [];
    state.lastAwardedPoints = 0;
    state.roundStartTime = null;
    state.elapsedOffsetMs = 0;
    state.lastRoundTimeMs = 0;
    state.usedUndoThisRound = false;
    state.usedHintThisRound = false;
    state.cpuHadThreatThisRound = false;
    state.isAnimatingDrop = false;
    state.isAiThinking = false;
    state.currentPlayer = 1;
    state.hoveredCol = Math.floor(state.cols / 2);
    state.daily.movesLeft = state.daily.targetMoves;
    state.daily.failed = false;

    dom.turnBannerWrap.classList.remove('is-hidden-for-sheet');
    dom.boardDiscsLayer.innerHTML = '';
    dom.boardWinLayer.innerHTML = '';
    dom.confettiLayer.innerHTML = '';

    buildBoardFrontplateSvg();
    buildColumnHitboxes();

    // Render preset discs already on the board
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (state.board[r][c] !== 0) {
          dom.boardDiscsLayer.appendChild(createDiscElement(r, c, state.board[r][c]));
        }
      }
    }

    fitBoardToStage();
    updateScoreHud();
    refreshTurnCopy();
    updatePreviewDiscAppearance();
    setHoveredColumn(state.hoveredCol, false, 'none');
    updateDockButtons();
    syncGameplayState();
  }

  /* ==================== DISC DOM, SPECIAL TILES & JUICE FX ==================== */
  function createDiscElement(r, c, cellVal) {
    const { w, h } = boardSvgDimensions();
    const { cx, cy } = cellCenterSvg(r, c);
    const half = DISC_UNIT / 2;

    const disc = document.createElement('div');
    let cls = `disc disc-p${cellVal}`;
    if (cellVal === CELL_WILD) cls = 'disc disc-wild';
    else if (cellVal === CELL_BLOCKER) cls = 'disc disc-blocker';
    disc.className = cls;
    disc.dataset.row = String(r);
    disc.dataset.col = String(c);
    disc.style.left = `${((cx - half) / w) * 100}%`;
    disc.style.top = `${((cy - half) / h) * 100}%`;
    disc.style.width = `${(DISC_UNIT / w) * 100}%`;
    disc.style.height = `${(DISC_UNIT / h) * 100}%`;

    if (cellVal === CELL_BLOCKER) {
      disc.innerHTML = `
        <div class="disc-body disc-body-blocker">
          <svg class="blocker-rune" viewBox="0 0 100 100" aria-hidden="true">
            <polygon points="50,18 78,34 78,66 50,82 22,66 22,34" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/>
            <path d="M35 50h30M50 35v30" stroke="currentColor" stroke-width="5" stroke-linecap="round" opacity="0.6"/>
          </svg>
        </div>
      `;
    } else if (cellVal === CELL_WILD) {
      disc.innerHTML = `
        <div class="disc-body disc-body-wild">
          <span class="disc-milling"></span>
          <span class="disc-inner"></span>
          <span class="disc-gloss"></span>
          <svg class="wild-star" viewBox="0 0 100 100" aria-hidden="true">
            <path d="M50 18 59.5 39 82 41.5 65 56.5 70 79 50 67.5 30 79 35 56.5 18 41.5 40.5 39Z" fill="currentColor"/>
          </svg>
        </div>
      `;
    } else {
      disc.innerHTML = `
        <div class="disc-body">
          <span class="disc-milling"></span>
          <span class="disc-inner"></span>
          <span class="disc-gloss"></span>
          <svg class="disc-mark disc-mark-ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="22" fill="none" stroke="currentColor" stroke-width="10"/>
          </svg>
          <svg class="disc-mark disc-mark-dot" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="17" fill="currentColor"/>
          </svg>
        </div>
      `;
    }
    return disc;
  }

  function renderBoardFromMatrix(board) {
    dom.boardDiscsLayer.innerHTML = '';
    for (let r = 0; r < board.length; r++) {
      for (let c = 0; c < board[0].length; c++) {
        if (board[r][c] !== 0) {
          dom.boardDiscsLayer.appendChild(createDiscElement(r, c, board[r][c]));
        }
      }
    }
  }

  function cellCenterPercent(r, c) {
    const { w, h } = boardSvgDimensions();
    const { cx, cy } = cellCenterSvg(r, c);
    return { xPct: (cx / w) * 100, yPct: (cy / h) * 100 };
  }

  function spawnImpactRing(r, c, tone = 'p1') {
    if (isReducedMotion() || !dom.boardFxLayer) return;
    const { xPct, yPct } = cellCenterPercent(r, c);
    const ring = document.createElement('span');
    ring.className = `fx-impact-ring is-${tone}`;
    ring.style.left = `${xPct}%`;
    ring.style.top = `${yPct}%`;
    dom.boardFxLayer.appendChild(ring);
    setTimeout(() => ring.remove(), 460);
  }

  function spawnBombExplosion(r, c) {
    if (!dom.boardFxLayer) return;
    const { xPct, yPct } = cellCenterPercent(r, c);
    const blast = document.createElement('div');
    blast.className = 'fx-bomb-blast';
    blast.style.left = `${xPct}%`;
    blast.style.top = `${yPct}%`;
    dom.boardFxLayer.appendChild(blast);
    setTimeout(() => blast.remove(), 620);

    if (!isReducedMotion()) {
      dom.boardShakeWrap.animate(
        [
          { transform: 'translate3d(0, 0, 0)' },
          { transform: 'translate3d(-5px, 4px, 0)' },
          { transform: 'translate3d(5px, -3px, 0)' },
          { transform: 'translate3d(-3px, 3px, 0)' },
          { transform: 'translate3d(2px, -1px, 0)' },
          { transform: 'translate3d(0, 0, 0)' }
        ],
        { duration: 320, easing: 'ease-out' }
      );
    }
  }

  function spawnFloatingCallout(r, c, text, tone = 'gold') {
    if (!dom.boardFxLayer) return;
    const { xPct, yPct } = cellCenterPercent(r, c);
    const el = document.createElement('div');
    el.className = `fx-callout is-${tone}`;
    el.textContent = text;
    el.style.left = `${Math.max(18, Math.min(82, xPct))}%`;
    el.style.top = `${Math.max(14, Math.min(84, yPct))}%`;
    dom.boardFxLayer.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }

  function updateThreatVisuals({ playSound = false } = {}) {
    dom.boardDiscsLayer.querySelectorAll('.disc.is-threat-glow').forEach((d) => d.classList.remove('is-threat-glow'));
    dom.boardColumnsLayer.querySelectorAll('.col-hitbox.is-danger-col').forEach((b) => b.classList.remove('is-danger-col'));
    if (state.status !== 'playing' || state.replay.active) return;

    const threats = findImmediateThreats(state.board, state.connect);
    const nextThreatener = state.currentPlayer === 1 ? 2 : 1; // who might lose next or has match point
    const activeThreats = threats[state.currentPlayer];
    const dangerThreats = threats[nextThreatener];

    const highlighted = new Set();
    [...activeThreats, ...dangerThreats].forEach((t) => {
      t.cells.forEach((cell) => highlighted.add(`${cell.r},${cell.c}`));
      const colBtn = dom.boardColumnsLayer.querySelector(`.col-hitbox[data-col="${t.col}"]`);
      if (colBtn) colBtn.classList.add('is-danger-col');
    });

    if (highlighted.size > 0) {
      dom.boardDiscsLayer.querySelectorAll('.disc').forEach((disc) => {
        if (highlighted.has(`${disc.dataset.row},${disc.dataset.col}`)) {
          disc.classList.add('is-threat-glow');
        }
      });
      if (playSound && (activeThreats.length > 0 || dangerThreats.length > 0)) {
        audio.playThreat();
      }
    }
  }

  function showRivalBanter(line) {
    if (!dom.rivalBanter || !dom.rivalBanterText || !line) return;
    clearTimeout(state.banterTimer);
    dom.rivalBanterText.textContent = `“${line}”`;
    dom.rivalBanter.hidden = false;
    dom.rivalBanter.classList.remove('is-visible');
    void dom.rivalBanter.offsetWidth;
    dom.rivalBanter.classList.add('is-visible');
    state.banterTimer = setTimeout(() => {
      dom.rivalBanter.classList.remove('is-visible');
      setTimeout(() => { dom.rivalBanter.hidden = true; }, 220);
    }, 3400);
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
        triggerHaptic(14);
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
        triggerHaptic(14);
        animateBoardImpact();
      }, impactMs);

      setTimeout(() => {
        audio.playClack(row, 0.36);
      }, secondBounceMs);

      anim.onfinish = () => resolve();
    });
  }

  /* ==================== SLEEK ANIMATED SVG WIN CAPSULE OUTLINE ==================== */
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
    dom.boardDiscsLayer.querySelectorAll('.disc').forEach((disc) => {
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
    triggerHaptic([28, 45, 42, 45, 70]);
  }

  /* ==================== PART A #5: 5-STEP TUG-OF-WAR (1 STEP PER POINT SCORED) ==================== */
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

    // 11 evenly-spaced dots from 5% (-5) to 95% (+5), 9% per dot
    const frac = 0.5 + (step / 5) * 0.45;
    dom.tugFillP1.style.transform = `scaleX(${frac.toFixed(3)})`;
    dom.tugFillP2.style.transform = `scaleX(${(1 - frac).toFixed(3)})`;

    const trackW = dom.tugTrack.clientWidth || 160;
    const offsetPx = (step / 5) * (trackW * 0.45);
    dom.tugKnob.style.transform = `translate3d(${offsetPx.toFixed(1)}px, 0, 0)`;

    dom.tugKnob.classList.toggle('is-center', step === 0);
    dom.tugKnob.classList.toggle('is-p1', step < 0);
    dom.tugKnob.classList.toggle('is-p2', step > 0);

    dom.tugDots.querySelectorAll('.tug-dot').forEach((dot) => {
      const dotStep = Number(dot.dataset.step);
      dot.classList.toggle('is-hidden', dotStep === step);
    });

    let ariaText = 'Tug of war, centre';
    if (step < 0) {
      ariaText = `Tug of war, step ${Math.abs(step)} of 5 toward ${playerLabel(1)}`;
    } else if (step > 0) {
      ariaText = `Tug of war, step ${step} of 5 toward ${playerLabel(2)}`;
    }
    dom.tugWrapper.setAttribute('aria-label', ariaText);
  }

  function updateScoreHud() {
    const rival = currentTourStageObj();
    dom.nameP1.textContent = playerShortName(1);
    dom.nameP2.textContent = playerShortName(2);
    dom.scoreP1.textContent = `${state.scores[1]} pts`;
    dom.scoreP2.textContent = `${state.scores[2]} pts`;

    if (dom.avatarRivalSlot && dom.avatarCpuSvg) {
      if (rival) {
        dom.avatarRivalSlot.innerHTML = rival.avatarSvg;
        dom.avatarRivalSlot.hidden = false;
        dom.avatarCpuSvg.setAttribute('hidden', '');
      } else {
        dom.avatarRivalSlot.hidden = true;
        dom.avatarCpuSvg.removeAttribute('hidden');
      }
      dom.scoreHud.classList.toggle('has-rival-avatar', Boolean(rival));
    }

    if (state.mode === 'daily') {
      dom.roundCounter.textContent = `Win in ${state.daily.targetMoves}`;
    } else if (rival) {
      const earned = Number(persisted.tour?.stars?.[rival.id] || 0);
      dom.roundCounter.textContent = `Stage ${rival.id}/8${earned ? ` · ${'★'.repeat(earned)}` : ''}`;
    } else {
      dom.roundCounter.textContent = `Round ${state.round}`;
    }

    const isHumanP2 = state.mode === 'local' || state.mode === 'online';
    dom.scoreHud.classList.toggle('is-human-p2', isHumanP2);

    const p1Active = state.status === 'playing' && state.currentPlayer === 1;
    const p2Active = state.status === 'playing' && state.currentPlayer === 2;
    dom.badgeP1.classList.toggle('is-active', p1Active);
    dom.badgeP2.classList.toggle('is-active', p2Active);

    updateTugOfWar();

    const variantObj = VARIANTS[state.variant];
    if (state.mode === 'daily') {
      dom.matchMetaText.textContent = `Daily Puzzle · Win in ${state.daily.targetMoves}`;
    } else if (rival) {
      dom.matchMetaText.textContent = `Stage ${rival.id} · ${rival.name}`;
    } else if (state.mode === 'cpu') {
      const ruleTag = state.powerMode ? 'Power' : variantObj.name;
      dom.matchMetaText.textContent = `${ruleTag} · ${DIFFICULTIES[state.difficulty].label}`;
    } else if (state.mode === 'local') {
      const ruleTag = state.powerMode ? 'Power Stack' : variantObj.name;
      dom.matchMetaText.textContent = `${ruleTag} · 2 Players`;
    } else {
      const code = state.online.roomCode || '-----';
      dom.matchMetaText.textContent = `${variantObj.name} · Room ${code}`;
    }

    dom.btnNewLabel.textContent = state.mode === 'daily' ? 'Retry' : 'New';
    dom.btnNewGame.setAttribute('aria-label', state.mode === 'daily' ? 'Retry Puzzle' : 'New Game');

    const showRoom = state.mode === 'online' && Boolean(state.online.roomCode);
    dom.sidebarRoomBadge.hidden = !showRoom;
    if (showRoom) dom.sidebarRoomCode.textContent = state.online.roomCode;
    renderSidebarStats();
  }

  function updateDockButtons() {
    const canUndo =
      state.status === 'playing' &&
      !state.replay.active &&
      !state.isAnimatingDrop &&
      !state.isAiThinking &&
      state.mode !== 'online' &&
      state.history.length > 0 &&
      !(isVsBotMode() && state.history.length === 1 && state.history[0].player === 2);

    dom.btnUndo.disabled = !canUndo;
    dom.btnHint.disabled = !canHumanActNow();
    updatePowerTrayUi();
  }

  function refreshTurnCopy() {
    if (state.status !== 'playing') return;
    const rival = currentTourStageObj();
    if (state.mode === 'daily') {
      if (state.currentPlayer === 1) {
        const m = state.daily.movesLeft;
        updateTurnBanner(`Win in ${m} ${m === 1 ? 'move' : 'moves'} — your turn`, 'is-p1');
      } else {
        updateTurnBanner('Checking defense…', 'is-p2');
      }
      return;
    }
    if (rival) {
      if (state.currentPlayer === 1) {
        updateTurnBanner('Your turn', 'is-p1');
      } else {
        updateTurnBanner(`${rival.name} is thinking…`, 'is-p2');
      }
      return;
    }
    if (state.mode === 'cpu') {
      if (state.currentPlayer === 1) {
        updateTurnBanner('Your turn', 'is-p1');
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

  /* ==================== POWER STACK TRAY, RIVAL TOUR & ONBOARDING ==================== */
  function resetPowersForRound() {
    state.activePower = null;
    state.maxBombClearedThisRound = 0;
    const count = state.powerMode && state.mode !== 'daily' && state.mode !== 'online' ? 1 : 0;
    state.powers = {
      1: { bomb: count, wild: count, pop: count },
      2: { bomb: count, wild: count, pop: count }
    };
  }

  function updatePowerTrayUi() {
    if (!dom.powerTray) return;
    const show = state.powerMode && state.mode !== 'daily' && state.mode !== 'online' && !state.replay.active;
    dom.powerTray.hidden = !show;
    if (!show) return;

    const p = isVsBotMode() ? 1 : state.currentPlayer;
    const bag = state.powers[p] || { bomb: 0, wild: 0, pop: 0 };
    const canAct = canHumanActNow();

    const hasAnyPopCol = state.board.length > 0 && Array.from({ length: state.cols }, (_, c) => c).some((c) => canPopOutColumn(state.board, c, p));

    dom.powerCountBomb.textContent = String(bag.bomb);
    dom.powerCountWild.textContent = String(bag.wild);
    dom.powerCountPop.textContent = String(bag.pop);

    dom.btnPowerBomb.disabled = !canAct || bag.bomb <= 0;
    dom.btnPowerWild.disabled = !canAct || bag.wild <= 0;
    dom.btnPowerPop.disabled = !canAct || bag.pop <= 0 || !hasAnyPopCol;

    dom.btnPowerBomb.classList.toggle('is-armed', state.activePower === 'bomb');
    dom.btnPowerWild.classList.toggle('is-armed', state.activePower === 'wild');
    dom.btnPowerPop.classList.toggle('is-armed', state.activePower === 'pop');
    dom.btnPowerBomb.setAttribute('aria-pressed', String(state.activePower === 'bomb'));
    dom.btnPowerWild.setAttribute('aria-pressed', String(state.activePower === 'wild'));
    dom.btnPowerPop.setAttribute('aria-pressed', String(state.activePower === 'pop'));

    if (dom.powerHintBar) {
      const hints = {
        bomb: 'BOMB ARMED — Drop in any column to blast a 3×3 crater!',
        wild: 'WILD ARMED — Counts for both players. Forge a winning line!',
        pop: 'POP-OUT ARMED — Tap any glowing column to eject your bottom disc!'
      };
      if (state.activePower && hints[state.activePower]) {
        dom.powerHintBar.textContent = hints[state.activePower];
        dom.powerHintBar.hidden = false;
      } else {
        dom.powerHintBar.hidden = true;
      }
    }
  }

  function togglePowerArm(powerKey) {
    if (!canHumanActNow() || !state.powerMode) return;
    const p = isVsBotMode() ? 1 : state.currentPlayer;
    const bag = state.powers[p];
    if (!bag || bag[powerKey] <= 0) return;
    if (powerKey === 'pop') {
      const hasCol = Array.from({ length: state.cols }, (_, c) => c).some((c) => canPopOutColumn(state.board, c, p));
      if (!hasCol) {
        showToast('Place a disc on the bottom row first to use Pop-Out!');
        return;
      }
    }
    state.activePower = state.activePower === powerKey ? null : powerKey;
    audio.playTap();
    updatePreviewDiscAppearance();
    setHoveredColumn(state.hoveredCol, false, 'none');
    updatePowerTrayUi();
  }

  function totalTourStars() {
    const stars = persisted.tour?.stars || {};
    return TOUR_STAGES.reduce((sum, s) => sum + Math.min(3, Number(stars[s.id] || 0)), 0);
  }

  function renderTitleTourCard() {
    if (!dom.titleTourSub || !dom.titleTourStars) return;
    const unlocked = Math.max(1, Math.min(TOUR_STAGES.length, Number(persisted.tour?.unlockedStage || 1)));
    const stageObj = TOUR_STAGES.find((s) => s.id === unlocked) || TOUR_STAGES[0];
    const stars = totalTourStars();
    dom.titleTourStars.textContent = `${stars} / ${TOUR_STAGES.length * 3} ★`;
    dom.titleTourSub.textContent = `Stage ${stageObj.id} · ${stageObj.name} (${stageObj.twist})`;
  }

  function renderTourSheet() {
    if (!dom.tourStageList || !dom.tourSheetProgress) return;
    const unlocked = Math.max(1, Math.min(TOUR_STAGES.length, Number(persisted.tour?.unlockedStage || 1)));
    const starMap = persisted.tour?.stars || {};
    const total = totalTourStars();
    dom.tourSheetProgress.textContent = `${total} / ${TOUR_STAGES.length * 3} Stars · Stage ${unlocked} of ${TOUR_STAGES.length}`;

    dom.tourStageList.innerHTML = TOUR_STAGES.map((stage) => {
      const isLocked = stage.id > unlocked;
      const earned = Math.min(3, Number(starMap[stage.id] || 0));
      const isCurrent = stage.id === unlocked;
      const starsHtml = [1, 2, 3]
        .map((n) => `<span class="tour-star ${n <= earned ? 'is-earned' : ''}">★</span>`)
        .join('');
      return `
        <button type="button" class="tour-stage-card ${isLocked ? 'is-locked' : ''} ${isCurrent ? 'is-current' : ''}" data-tour-stage="${stage.id}" ${isLocked ? 'disabled' : ''}>
          <div class="tour-stage-avatar" aria-hidden="true">${stage.avatarSvg}</div>
          <div class="tour-stage-info">
            <div class="tour-stage-top">
              <strong class="tour-stage-name">Stage ${stage.id} · ${stage.name}</strong>
              <span class="tour-stage-twist">${stage.twist}</span>
            </div>
            <span class="tour-stage-title">${stage.title} · ${DIFFICULTIES[stage.difficulty].short} AI</span>
          </div>
          <div class="tour-stage-right">
            <div class="tour-stage-stars" aria-label="${earned} of 3 stars">${isLocked ? '🔒' : starsHtml}</div>
            ${isLocked ? '' : `<span class="tour-stage-play">${earned > 0 ? 'Replay' : 'Play'}</span>`}
          </div>
        </button>
      `;
    }).join('');
  }

  function startTourStage(stageId, { resetScores = true } = {}) {
    const stage = TOUR_STAGES.find((s) => s.id === Number(stageId)) || TOUR_STAGES[0];
    closeSheet();
    clearPendingTimers();
    exitReplayModeSilent();

    state.returnTab = state.activeTab || 'play';
    state.mode = 'tour';
    state.tourStage = stage.id;
    state.difficulty = stage.difficulty;
    state.variant = stage.variant;
    state.powerMode = Boolean(stage.powerMode);

    // Apply rival's signature table theme (temporary visual flair — also updates theme attribute)
    if (THEMES.includes(stage.theme)) {
      persisted.settings.theme = stage.theme;
      applySettings();
    }

    const v = VARIANTS[stage.variant] || VARIANTS.classic;
    state.rows = v.rows;
    state.cols = v.cols;
    state.connect = v.connect;

    if (resetScores) {
      state.scores = { 1: 0, 2: 0 };
      state.round = 1;
      state.startingPlayer = 1;
      state.tugStep = 0;
    }

    initRound();
    switchScreen('game');
    showRivalBanter(stage.banter.start);
  }

  function showGameplayOnboardIfNeeded() {
    if (!dom.gameplayOnboard) return;
    const shouldShow = !persisted.onboardSeen && state.screen === 'game' && state.status === 'playing' && state.history.length === 0 && !state.replay.active;
    dom.gameplayOnboard.hidden = !shouldShow;
  }

  function dismissGameplayOnboard() {
    if (!persisted.onboardSeen) {
      persisted.onboardSeen = true;
      savePersisted();
    }
    if (dom.gameplayOnboard) {
      dom.gameplayOnboard.hidden = true;
    }
  }

  /* ==================== PART B #2 & #3: QUICK START & RESUME GAME ==================== */
  function saveActiveGameSnapshot() {
    if (state.mode === 'online' || state.mode === 'daily' || state.status !== 'playing') {
      return;
    }
    const elapsedMs = state.elapsedOffsetMs + (state.roundStartTime ? Date.now() - state.roundStartTime : 0);
    persisted.savedGame = {
      mode: state.mode,
      difficulty: state.difficulty,
      variant: state.variant,
      powerMode: state.powerMode,
      tourStage: state.tourStage,
      rows: state.rows,
      cols: state.cols,
      connect: state.connect,
      board: cloneBoard(state.board),
      initialBoard: state.initialBoard ? cloneBoard(state.initialBoard) : null,
      powers: {
        1: { ...state.powers[1] },
        2: { ...state.powers[2] }
      },
      history: state.history.map((m) => ({
        r: m.r,
        c: m.c,
        player: m.player,
        power: m.power || null,
        boardBefore: m.boardBefore ? cloneBoard(m.boardBefore) : null,
        boardAfter: m.boardAfter ? cloneBoard(m.boardAfter) : null,
        powersBefore: m.powersBefore ? { 1: { ...m.powersBefore[1] }, 2: { ...m.powersBefore[2] } } : null
      })),
      currentPlayer: state.currentPlayer,
      startingPlayer: state.startingPlayer,
      scores: { ...state.scores },
      round: state.round,
      tugStep: state.tugStep,
      elapsedMs,
      usedUndoThisRound: state.usedUndoThisRound,
      usedHintThisRound: state.usedHintThisRound,
      cpuHadThreatThisRound: state.cpuHadThreatThisRound
    };
    savePersisted();
  }

  function clearSavedGameSnapshot() {
    if (persisted.savedGame !== null) {
      persisted.savedGame = null;
      savePersisted();
    }
  }

  function resumeSavedGame() {
    const sg = persisted.savedGame;
    if (!sg || !Array.isArray(sg.board) || !sg.board.length) return;

    clearPendingTimers();
    exitReplayModeSilent();

    state.mode = sg.mode === 'local' ? 'local' : sg.mode === 'tour' ? 'tour' : 'cpu';
    state.difficulty = DIFFICULTIES[sg.difficulty] ? sg.difficulty : 'medium';
    state.variant = VARIANTS[sg.variant] ? sg.variant : 'classic';
    state.powerMode = typeof sg.powerMode === 'boolean' ? sg.powerMode : false;
    state.tourStage = state.mode === 'tour' ? Number(sg.tourStage || 1) : null;

    const v = VARIANTS[state.variant];
    state.rows = v.rows;
    state.cols = v.cols;
    state.connect = v.connect;
    state.board = cloneBoard(sg.board);
    state.initialBoard = sg.initialBoard ? cloneBoard(sg.initialBoard) : null;
    state.powers = sg.powers
      ? { 1: { ...sg.powers[1] }, 2: { ...sg.powers[2] } }
      : { 1: { bomb: 0, wild: 0, pop: 0 }, 2: { bomb: 0, wild: 0, pop: 0 } };
    state.activePower = null;
    state.history = Array.isArray(sg.history) ? sg.history.map((m) => ({ ...m })) : [];
    state.currentPlayer = sg.currentPlayer === 2 ? 2 : 1;
    state.startingPlayer = sg.startingPlayer === 2 ? 2 : 1;
    state.scores = { 1: Number(sg.scores?.[1] || 0), 2: Number(sg.scores?.[2] || 0) };
    state.round = Number(sg.round || 1);
    state.tugStep = Math.max(-5, Math.min(5, Number(sg.tugStep || 0)));

    state.status = 'playing';
    state.winner = null;
    state.winCells = [];
    state.winLines = [];
    state.lastAwardedPoints = 0;
    state.roundStartTime = Date.now();
    state.elapsedOffsetMs = Number(sg.elapsedMs || 0);
    state.usedUndoThisRound = Boolean(sg.usedUndoThisRound);
    state.usedHintThisRound = Boolean(sg.usedHintThisRound);
    state.cpuHadThreatThisRound = Boolean(sg.cpuHadThreatThisRound);
    state.isAnimatingDrop = false;
    state.isAiThinking = false;
    state.hoveredCol = Math.floor(state.cols / 2);

    dom.turnBannerWrap.classList.remove('is-hidden-for-sheet');
    dom.boardDiscsLayer.innerHTML = '';
    dom.boardWinLayer.innerHTML = '';
    dom.confettiLayer.innerHTML = '';

    buildBoardFrontplateSvg();
    buildColumnHitboxes();

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (state.board[r][c] !== 0) {
          dom.boardDiscsLayer.appendChild(createDiscElement(r, c, state.board[r][c]));
        }
      }
    }

    switchScreen('game');
    fitBoardToStage();
    updateScoreHud();
    refreshTurnCopy();
    updatePreviewDiscAppearance();
    setHoveredColumn(state.hoveredCol, false, 'none');
    updateDockButtons();

    if (isVsBotMode() && state.currentPlayer === 2) {
      scheduleAiMove();
    }
    updateThreatVisuals({ playSound: false });
    syncGameplayState();
    showToast('Resumed your game!');
  }

  function renderTitleShortcuts() {
    // Play tab shows either Resume game OR Continue as (at most one shortcut so 390x800 fits cleanly without scroll)
    const sg = persisted.savedGame;
    const hasResume = Boolean(sg && Array.isArray(sg.board) && sg.history && sg.history.length > 0);
    if (hasResume) {
      const modeName = sg.mode === 'local' ? '2 Players' : `Vs Computer (${DIFFICULTIES[sg.difficulty]?.short || 'Medium'})`;
      const varName = VARIANTS[sg.variant]?.name || 'Classic';
      dom.resumeGameLabel.textContent = `Resume game · ${modeName}, ${varName}`;
      dom.btnResumeGame.hidden = false;
      dom.btnQuickStart.hidden = true;
    } else {
      dom.btnResumeGame.hidden = true;
      const lc = persisted.lastConfig;
      if (lc && lc.mode && lc.mode !== 'online' && lc.mode !== 'daily') {
        const modeTxt = lc.mode === 'local' ? '2 Players' : `Vs Computer, ${DIFFICULTIES[lc.difficulty]?.short || 'Medium'}`;
        const varTxt = VARIANTS[lc.variant]?.name || 'Classic';
        dom.quickStartLabel.textContent = `Continue as: ${modeTxt}, ${varTxt}`;
        dom.btnQuickStart.hidden = false;
      } else {
        dom.btnQuickStart.hidden = true;
      }
    }

    renderTitleTourCard();
    renderDailyTile();
    renderMoreTab();
    updateDockBadges();
    updatePwaInstallUi();
  }

  /* ==================== TAB ROUTER, FLOATING DOCK & BADGES ==================== */
  function updateDockVisibility() {
    if (!dom.trayDock) return;
    const shouldHide = state.screen !== 'title';
    dom.trayDock.classList.toggle('is-dock-hidden', shouldHide);
    dom.trayDock.setAttribute('aria-hidden', String(shouldHide));
  }

  function updateDockBadges() {
    const today = localDateKey();
    const solvedToday = Boolean(persisted.daily.solvedDates[today]);
    const dailyNeedsBadge = !solvedToday && persisted.daily.visitedDate !== today;

    const unlockedCount = Object.keys(persisted.achievements.unlocked).length;
    const hasUnseenAch = unlockedCount > persisted.achievements.seenCount;

    if (dom.moreBadgeDaily) dom.moreBadgeDaily.hidden = !dailyNeedsBadge;
    if (dom.moreBadgeAch) dom.moreBadgeAch.hidden = !hasUnseenAch;
    if (dom.dockBadgeMore) dom.dockBadgeMore.hidden = !(dailyNeedsBadge || hasUnseenAch);
    if (dom.dockBadgeOnline) dom.dockBadgeOnline.hidden = !state.pendingInviteCode;
  }

  function renderMoreTab() {
    const unlockedCount = Object.keys(persisted.achievements.unlocked).length;
    if (dom.moreAchCount) {
      dom.moreAchCount.textContent = `${unlockedCount}/${ACHIEVEMENTS.length}`;
    }
    if (dom.moreHsSub) {
      const best = persisted.highScores.length > 0 ? persisted.highScores[0].points : 0;
      dom.moreHsSub.textContent = best > 0 ? `Best single game: ${best} pts` : 'Your top 10 single-game scores';
    }
    renderDailyTile();
    updateDockBadges();
  }

  function parseTabFromHash() {
    const raw = (window.location.hash || '').replace(/^#/, '').toLowerCase();
    return TABS.includes(raw) ? raw : null;
  }

  function switchTab(tabName, { updateHash = true, animate = true } = {}) {
    let target = TABS.includes(tabName) ? tabName : 'play';
    if (platform.isCrazyGames && target === 'online') {
      target = 'play';
    }
    const prev = state.activeTab;
    state.activeTab = target;

    try {
      sessionStorage.setItem(SESSION_TAB_KEY, target);
    } catch {
      // Ignore storage errors
    }

    if (updateHash && window.location.hash !== `#${target}`) {
      window.location.hash = `#${target}`;
    }

    document.querySelectorAll('[data-tab-panel]').forEach((panel) => {
      const active = panel.dataset.tabPanel === target;
      panel.hidden = !active;
      panel.classList.toggle('is-active', active);
      panel.classList.remove('is-entering');
      if (active && animate && prev !== target && !isReducedMotion()) {
        void panel.offsetWidth;
        panel.classList.add('is-entering');
      }
    });

    dom.trayDock.querySelectorAll('[data-tab]').forEach((btn) => {
      const active = btn.dataset.tab === target;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    dom.screenTitle.scrollTop = 0;

    if (target === 'play') {
      syncTitleSetupUi();
      renderTitleShortcuts();
    } else if (target === 'online') {
      renderOnlineSheet();
      renderRecentRooms();
      if (state.pendingInviteCode) {
        setJoinCodeBoxes(state.pendingInviteCode);
        updateDockBadges();
      }
    } else if (target === 'settings') {
      applySettings();
      updatePwaInstallUi();
    } else if (target === 'more') {
      renderMoreTab();
      updatePwaInstallUi();
    }
  }

  /* ==================== CORE MATCH FLOW ==================== */
  function switchScreen(name) {
    state.screen = name;
    dom.screenTitle.hidden = name !== 'title';
    dom.screenGame.hidden = name !== 'game';
    updateDockVisibility();
    if (name === 'title') {
      exitReplayModeSilent();
      syncTitleSetupUi();
      renderTitleShortcuts();
      dom.screenTitle.scrollTop = 0;
    } else if (name === 'game') {
      updatePreviewDiscAppearance();
      updateDockButtons();
      showGameplayOnboardIfNeeded();
      requestAnimationFrame(() => {
        syncAppViewportHeight();
        previewAnim.snapToColumn(Math.floor(state.cols / 2));
      });
    }
    syncGameplayState();
  }

  function startMatch({
    mode = state.mode,
    difficulty = state.difficulty,
    variant = state.variant,
    powerMode = state.powerMode,
    resetScores = false,
    resetTug = false
  } = {}) {
    state.returnTab = state.activeTab || 'play';
    clearPendingTimers();
    exitReplayModeSilent();

    state.mode = mode === 'tour' ? 'cpu' : mode;
    state.tourStage = null;
    state.difficulty = difficulty;
    state.variant = variant;
    state.powerMode = mode === 'online' || mode === 'daily' ? false : Boolean(powerMode);

    const v = VARIANTS[variant] || VARIANTS.classic;
    state.rows = v.rows;
    state.cols = v.cols;
    state.connect = v.connect;

    if (state.mode !== 'online' && state.mode !== 'daily') {
      persisted.lastConfig = {
        mode: state.mode,
        difficulty: state.difficulty,
        variant: state.variant,
        powerMode: state.powerMode
      };
      clearSavedGameSnapshot();
      savePersisted();
    }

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
    exitReplayModeSilent();

    state.board = createEmptyBoard(state.rows, state.cols);
    const rival = currentTourStageObj();
    if (rival && Array.isArray(rival.blockers)) {
      rival.blockers.forEach(([br, bc]) => {
        if (br >= 0 && br < state.rows && bc >= 0 && bc < state.cols) {
          state.board[br][bc] = CELL_BLOCKER;
        }
      });
    }
    state.initialBoard = cloneBoard(state.board);
    state.history = [];
    state.status = 'playing';
    state.winner = null;
    state.winCells = [];
    state.winLines = [];
    state.lastAwardedPoints = 0;
    state.lastTourStarsEarned = 0;
    resetPowersForRound();

    state.roundStartTime = null;
    state.elapsedOffsetMs = 0;
    state.lastRoundTimeMs = 0;
    state.usedUndoThisRound = false;
    state.usedHintThisRound = false;
    state.cpuHadThreatThisRound = false;

    state.isAnimatingDrop = false;
    state.isAiThinking = false;
    state.currentPlayer = state.startingPlayer;
    state.hoveredCol = Math.floor(state.cols / 2);

    dom.turnBannerWrap.classList.remove('is-hidden-for-sheet');
    dom.boardDiscsLayer.innerHTML = '';
    dom.boardWinLayer.innerHTML = '';
    if (dom.boardFxLayer) dom.boardFxLayer.innerHTML = '';
    dom.confettiLayer.innerHTML = '';

    buildBoardFrontplateSvg();
    buildColumnHitboxes();
    renderBoardFromMatrix(state.board);
    fitBoardToStage();
    updateScoreHud();
    refreshTurnCopy();
    updatePreviewDiscAppearance();
    setHoveredColumn(state.hoveredCol, false, 'none');
    updateDockButtons();
    showGameplayOnboardIfNeeded();

    if (isVsBotMode() && state.currentPlayer === 2) {
      scheduleAiMove();
    }
    syncGameplayState();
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

  async function executeMove(col, { fromRemote = false, powerOverride = undefined } = {}) {
    if (state.status !== 'playing' || state.isAnimatingDrop || state.replay.active) return false;

    const player = state.currentPlayer;
    const chosenPower = powerOverride !== undefined ? powerOverride : state.activePower;
    const isPop = chosenPower === 'pop';
    const isBomb = chosenPower === 'bomb';
    const isWild = chosenPower === 'wild';

    if (isPop) {
      if (!canPopOutColumn(state.board, col, player)) {
        showToast('Pick a column with your disc on the bottom row!');
        return false;
      }
    } else {
      const checkRow = getDropRow(state.board, col);
      if (checkRow === -1) {
        showToast('That column is full — try another!');
        return false;
      }
    }

    dismissGameplayOnboard();
    clearHint();
    clearKbdSelection();
    if (state.roundStartTime === null) {
      state.roundStartTime = Date.now();
    }

    const boardBefore = cloneBoard(state.board);
    const powersBefore = {
      1: { ...state.powers[1] },
      2: { ...state.powers[2] }
    };

    state.isAnimatingDrop = true;
    state.activePower = null;
    if (chosenPower && state.powers[player] && state.powers[player][chosenPower] > 0) {
      state.powers[player][chosenPower] -= 1;
    }

    let landingRow = isPop ? state.rows - 1 : getDropRow(state.board, col);
    let chainReaction = false;

    updatePreviewDiscAppearance();
    updateDockButtons();

    if (isPop) {
      const bottomDisc = dom.boardDiscsLayer.querySelector(`.disc[data-row="${state.rows - 1}"][data-col="${col}"]`);
      audio.playPop();
      triggerHaptic(18);
      if (bottomDisc && !isReducedMotion()) {
        await bottomDisc.animate(
          [
            { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
            { transform: 'translate3d(0, 120%, 0) scale(0.75)', opacity: 0 }
          ],
          { duration: 220, easing: 'ease-in' }
        ).finished.catch(() => {});
      }
      state.board = simulatePopOutMove(state.board, col);
      renderBoardFromMatrix(state.board);
      spawnImpactRing(state.rows - 1, col, `p${player}`);
      spawnFloatingCallout(state.rows - 1, col, 'POP-OUT!', 'teal');
      chainReaction = true;
    } else if (isBomb) {
      const bombDisc = createDiscElement(landingRow, col, player);
      bombDisc.classList.add('disc-bomb');
      dom.boardDiscsLayer.appendChild(bombDisc);
      await animateDiscDrop(bombDisc, landingRow);
      bombDisc.remove();

      const { board: afterBomb, cleared } = simulateBombMove(state.board, landingRow, col);
      state.board = afterBomb;
      if (player === 1 && cleared > state.maxBombClearedThisRound) {
        state.maxBombClearedThisRound = cleared;
      }
      audio.playBomb();
      triggerHaptic([35, 30, 45]);
      spawnBombExplosion(landingRow, col);
      renderBoardFromMatrix(state.board);
      spawnFloatingCallout(landingRow, col, cleared >= 3 ? `MEGA BLAST! -${cleared}` : 'BOMB BLAST!', 'bomb');
      const rival = currentTourStageObj();
      if (rival && player === 1) showRivalBanter(rival.banter.bomb);
      chainReaction = true;
    } else {
      const placedVal = isWild ? CELL_WILD : player;
      state.board[landingRow][col] = placedVal;

      if (state.mode === 'daily' && player === 1) {
        state.daily.movesLeft = Math.max(0, state.daily.movesLeft - 1);
      }
      if (state.mode === 'online' && !fromRemote && state.online.conn && state.online.conn.open) {
        state.online.conn.send({ type: 'move', col });
      }

      const discEl = createDiscElement(landingRow, col, placedVal);
      dom.boardDiscsLayer.appendChild(discEl);
      await animateDiscDrop(discEl, landingRow);
      spawnImpactRing(landingRow, col, isWild ? 'wild' : `p${player}`);
      if (isWild) {
        audio.playWild();
        spawnFloatingCallout(landingRow, col, 'WILD DISC!', 'wild');
      }
    }

    state.history.push({
      r: landingRow,
      c: col,
      player,
      power: chosenPower || null,
      boardBefore,
      boardAfter: cloneBoard(state.board),
      powersBefore
    });

    state.isAnimatingDrop = false;

    dom.boardColumnsLayer.querySelectorAll('.col-hitbox').forEach((btn, idx) => {
      btn.classList.toggle('is-full', getDropRow(state.board, idx) === -1);
      btn.classList.remove('is-pop-target');
    });

    // Check Win (if Bomb/Wild/Pop-Out connects both simultaneously, active mover wins tie!)
    const other = player === 1 ? 2 : 1;
    const winSelf = findWinningResult(state.board, player, state.connect);
    const winOther = winSelf ? null : findWinningResult(state.board, other, state.connect);
    if (winSelf || winOther) {
      const winPlayer = winSelf ? player : other;
      const winRes = winSelf || winOther;
      if (chainReaction) {
        spawnFloatingCallout(Math.max(1, landingRow - 1), col, 'CHAIN WIN!', 'gold');
      } else if (winRes.winLines.length >= 2) {
        spawnFloatingCallout(landingRow, col, `DOUBLE LINE! +${winRes.winCells.length}`, 'gold');
      } else {
        spawnFloatingCallout(landingRow, col, `+${winRes.winCells.length} PTS!`, 'gold');
      }
      handleRoundWin(winPlayer, winRes);
      return true;
    }

    // Daily Puzzle out-of-moves failure check
    if (state.mode === 'daily' && player === 1 && state.daily.movesLeft <= 0) {
      handleDailyPuzzleOutOfMoves();
      return true;
    }

    // Track CPU 3-in-a-row threat with an open slot for Comeback achievement (#31)
    if ((state.mode === 'cpu' || state.mode === 'tour') && player === 2 && !state.cpuHadThreatThisRound) {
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
    state.currentPlayer = other;
    saveActiveGameSnapshot();
    updateScoreHud();
    refreshTurnCopy();
    updatePreviewDiscAppearance();
    updateDockButtons();
    updateThreatVisuals({ playSound: true });

    const rival = currentTourStageObj();
    if (rival && player === 1) {
      const th = findImmediateThreats(state.board, state.connect);
      if (th[1].length > 0 && Math.random() < 0.7) {
        showRivalBanter(rival.banter.threat);
      }
    }

    if (isVsBotMode() && state.currentPlayer === 2) {
      scheduleAiMove();
    }
    return true;
  }

  function handleHumanColumnSelect(col) {
    if (!canHumanActNow()) return;
    executeMove(col);
  }

  function scheduleAiMove() {
    if (state.status !== 'playing' || !isVsBotMode() || state.currentPlayer !== 2) return;
    state.isAiThinking = true;
    updatePreviewDiscAppearance();
    updateDockButtons();

    const thinkDelay = isReducedMotion() ? 180 : 340;
    state.aiTimer = setTimeout(() => {
      state.aiTimer = null;
      if (state.status !== 'playing' || state.currentPlayer !== 2) {
        state.isAiThinking = false;
        return;
      }
      let chosenCol = -1;
      let chosenPower = null;
      if (state.mode === 'daily') {
        chosenCol = findPerfectDefenseMove(cloneBoard(state.board), Math.max(1, state.daily.movesLeft));
      } else if (state.powerMode) {
        const res = computeBestPowerMove(state.board, 2, state.connect, state.difficulty, state.powers[2]);
        chosenCol = res.col;
        chosenPower = res.power;
      } else {
        chosenCol = computeBestMove(state.board, 2, state.connect, state.difficulty);
      }
      state.isAiThinking = false;
      if (chosenCol !== -1) {
        executeMove(chosenCol, { powerOverride: chosenPower });
      }
    }, thinkDelay);
  }

  function isHumanVictory(winner) {
    if (isVsBotMode()) return winner === 1;
    if (state.mode === 'online') return winner === state.online.localPlayer;
    return true;
  }

  function handleDailyPuzzleOutOfMoves() {
    state.status = 'won';
    state.winner = 2;
    state.daily.failed = true;
    syncGameplayState();
    state.lastRoundTimeMs = state.elapsedOffsetMs + (state.roundStartTime ? Math.max(500, Date.now() - state.roundStartTime) : 0);

    updateScoreHud();
    updatePreviewDiscAppearance();
    clearAllColumnHover();
    updateDockButtons();
    updateTurnBanner('Out of moves', 'is-p2');
    audio.playDraw();

    state.resultTimer = setTimeout(() => {
      state.resultTimer = null;
      showResultSheet({ outcome: 'loss', winner: 2, points: 0, durationMs: state.lastRoundTimeMs });
    }, isReducedMotion() ? 250 : 650);
  }

  function handleRoundWin(winner, winResult) {
    state.status = 'won';
    state.winner = winner;
    syncGameplayState();
    state.winCells = winResult.winCells;
    state.winLines = winResult.winLines;
    state.lastRoundTimeMs = state.elapsedOffsetMs + (state.roundStartTime ? Math.max(500, Date.now() - state.roundStartTime) : 0);
    clearSavedGameSnapshot();

    const points = winResult.winCells.length;
    state.lastAwardedPoints = points;
    state.scores[winner] += points;

    // Tug-of-war: move 1 dot toward winner, clamped at [-5, +5].
    // Staying clamped at the last dot (-5 or +5) ensures an immediate 1-dot shift when the other player wins.
    const prevStep = state.tugStep;
    state.tugStep = winner === 1
      ? Math.max(-5, prevStep - 1)
      : Math.min(5, prevStep + 1);
    const reachedFullGauge = Math.abs(state.tugStep) === 5 && Math.abs(prevStep) < 5;

    const playerWon = isHumanVictory(winner);
    const rival = currentTourStageObj();

    // Award Tour stars (1-3) & unlock next rival
    state.lastTourStarsEarned = 0;
    if (rival && playerWon) {
      const ownMoves = state.history.filter((m) => m.player === 1).length;
      let earnedStars = 1;
      if (!state.usedUndoThisRound && !state.usedHintThisRound) earnedStars = 2;
      if (earnedStars === 2 && ownMoves <= 10) earnedStars = 3;
      state.lastTourStarsEarned = earnedStars;

      const prevStars = Number(persisted.tour.stars[rival.id] || 0);
      if (earnedStars > prevStars) persisted.tour.stars[rival.id] = earnedStars;
      if (rival.id >= persisted.tour.unlockedStage && rival.id < TOUR_STAGES.length) {
        persisted.tour.unlockedStage = rival.id + 1;
      }
      savePersisted();
      renderTitleTourCard();
    }

    if (playerWon) {
      platform.happytime();
    }
    if (rival) {
      showRivalBanter(playerWon ? rival.banter.win : rival.banter.loss);
    }

    updateScoreHud();
    updatePreviewDiscAppearance();
    clearAllColumnHover();
    clearKbdSelection();
    updateDockButtons();
    updateThreatVisuals({ playSound: false });

    const shortPill =
      state.mode === 'daily'
        ? (winner === 1 ? 'Puzzle solved' : 'Try again')
        : rival
        ? (winner === 1 ? `${rival.name} defeated!` : `${rival.name} wins`)
        : state.mode === 'cpu'
        ? (winner === 1 ? 'You win' : 'Computer wins')
        : state.mode === 'online'
        ? (playerWon ? 'You win' : 'Opponent wins')
        : (winner === 1 ? 'Player 1 wins' : 'Player 2 wins');
    updateTurnBanner(shortPill, `is-p${winner}`);

    animateWinningSequence(winResult);

    // Hold achievement toasts so they play cleanly INSIDE the result sheet
    holdAchToastsForResult = true;

    if (state.mode === 'daily') {
      recordDailyOutcome(winner === 1);
    } else {
      recordRoundOutcome({
        outcome: playerWon ? 'win' : 'loss',
        winner,
        points: playerWon ? points : 0,
        connectedDiscs: points,
        winResult,
        durationMs: state.lastRoundTimeMs,
        reachedFullGauge
      });
    }

    const resultDelay = isReducedMotion() ? 420 : 1450;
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
    syncGameplayState();
    state.lastAwardedPoints = 2;
    state.lastRoundTimeMs = state.elapsedOffsetMs + (state.roundStartTime ? Math.max(500, Date.now() - state.roundStartTime) : 0);
    state.scores[1] += 2;
    state.scores[2] += 2;
    clearSavedGameSnapshot();

    updateScoreHud();
    updatePreviewDiscAppearance();
    clearAllColumnHover();
    clearKbdSelection();
    updateDockButtons();
    updateTurnBanner('Draw', 'is-draw');
    audio.playDraw();
    triggerHaptic(24);

    holdAchToastsForResult = true;
    if (state.mode !== 'daily') {
      recordRoundOutcome({
        outcome: 'draw',
        winner: null,
        points: 2,
        connectedDiscs: 0,
        winResult: null,
        durationMs: state.lastRoundTimeMs,
        reachedFullGauge: false
      });
    }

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

  function recordDailyOutcome(solved) {
    if (!solved) return;
    const today = state.daily.dateKey || localDateKey();
    const newlyUnlocked = [];

    if (!persisted.daily.solvedDates[today]) {
      persisted.daily.solvedDates[today] = true;
      const yest = yesterdayDateKey();
      if (persisted.daily.lastSolvedDate === yest) {
        persisted.daily.streak = (persisted.daily.streak || 0) + 1;
      } else if (persisted.daily.lastSolvedDate !== today) {
        persisted.daily.streak = 1;
      }
      persisted.daily.lastSolvedDate = today;
      if (persisted.daily.streak > (persisted.daily.bestStreak || 0)) {
        persisted.daily.bestStreak = persisted.daily.streak;
      }
    }

    unlockAchievement('puzzle_solver', newlyUnlocked);
    if (persisted.daily.streak >= 7) {
      unlockAchievement('puzzle_streak_7', newlyUnlocked);
    }

    savePersisted();
    renderDailyTile();
    newlyUnlocked.forEach((ach) => enqueueAchievementToast(`Achievement: ${ach.title}`));
  }

  /* ==================== RETRO GAME OVER SHEET ==================== */
  function updateNotificationDots() {
    const unlockedCount = Object.keys(persisted.achievements.unlocked).length;
    const hasUnseenAch = unlockedCount > persisted.achievements.seenCount;
    dom.dotStats.hidden = !state.justSetBestTime;
    dom.dotAchievements.hidden = !hasUnseenAch;
  }

  function showResultSheet({ outcome, winner, points, durationMs }) {
    state.replay.savedEndResult = { outcome, winner, points, durationMs };
    dom.resultBanner.classList.remove('is-win', 'is-lose', 'is-draw');
    dom.resultInlineToast.hidden = true;

    const rival = currentTourStageObj();
    const hasNextRival = Boolean(rival && outcome === 'win' && rival.id < TOUR_STAGES.length);
    if (dom.btnResultNextRival) {
      dom.btnResultNextRival.hidden = !hasNextRival;
      if (hasNextRival) {
        const nextStage = TOUR_STAGES.find((s) => s.id === rival.id + 1);
        dom.btnResultNextRival.textContent = nextStage ? `Next Rival: ${nextStage.name} →` : 'Next Rival →';
      }
    }
    if (dom.resultTourStars) {
      if (rival && outcome === 'win') {
        const earned = state.lastTourStarsEarned || 1;
        dom.resultTourStars.innerHTML = [1, 2, 3]
          .map((n) => `<span class="result-star ${n <= earned ? 'is-earned' : ''}">★</span>`)
          .join('');
        dom.resultTourStars.hidden = false;
      } else {
        dom.resultTourStars.hidden = true;
      }
    }

    if (state.mode === 'daily') {
      if (outcome === 'win') {
        dom.resultBanner.classList.add('is-win');
        dom.resultBannerTitle.textContent = 'PUZZLE SOLVED!';
        dom.resultQuote.textContent = `Daily streak: ${persisted.daily.streak} ${persisted.daily.streak === 1 ? 'day' : 'days'}!`;
      } else {
        dom.resultBanner.classList.add('is-lose');
        dom.resultBannerTitle.textContent = 'TRY AGAIN!';
        dom.resultQuote.textContent = state.daily.failed
          ? `You needed to win in ${state.daily.targetMoves} moves. Give it another shot!`
          : 'The defense broke through. Retry the daily board!';
      }
      dom.btnResultRematch.textContent = outcome === 'win' ? 'Replay puzzle' : 'Retry puzzle';
    } else if (rival) {
      if (outcome === 'win') {
        dom.resultBanner.classList.add('is-win');
        dom.resultBannerTitle.textContent = rival.id === TOUR_STAGES.length ? 'TOUR CHAMPION!' : `STAGE ${rival.id} CLEAR!`;
        dom.resultQuote.textContent = `${rival.name}: “${rival.banter.win}”`;
        dom.btnResultRematch.textContent = hasNextRival ? `Rematch ${rival.name}` : 'Play again';
      } else if (outcome === 'draw') {
        dom.resultBanner.classList.add('is-draw');
        dom.resultBannerTitle.textContent = "IT'S A DRAW";
        dom.resultQuote.textContent = pickRandom(OUTCOME_QUOTES.draw);
        dom.btnResultRematch.textContent = `Rematch ${rival.name}`;
      } else {
        dom.resultBanner.classList.add('is-lose');
        dom.resultBannerTitle.textContent = `${rival.name.toUpperCase()} WINS`;
        dom.resultQuote.textContent = `${rival.name}: “${rival.banter.loss}”`;
        dom.btnResultRematch.textContent = `Try Stage ${rival.id} again`;
      }
    } else if (outcome === 'draw') {
      dom.resultBanner.classList.add('is-draw');
      dom.resultBannerTitle.textContent = "IT'S A DRAW";
      dom.resultQuote.textContent = pickRandom(OUTCOME_QUOTES.draw);
      dom.btnResultRematch.textContent = state.mode === 'online' ? 'Ask for rematch' : 'Play again';
    } else if (state.mode === 'local') {
      dom.resultBanner.classList.add('is-win');
      dom.resultBannerTitle.textContent = winner === 1 ? 'PLAYER 1 WINS!' : 'PLAYER 2 WINS!';
      dom.resultQuote.textContent = pickRandom(OUTCOME_QUOTES.win);
      dom.btnResultRematch.textContent = 'Play again';
    } else if (outcome === 'win') {
      dom.resultBanner.classList.add('is-win');
      dom.resultBannerTitle.textContent = 'YOU WIN!';
      dom.resultQuote.textContent = pickRandom(OUTCOME_QUOTES.win);
      dom.btnResultRematch.textContent = state.mode === 'online' ? 'Ask for rematch' : 'Play again';
    } else {
      dom.resultBanner.classList.add('is-lose');
      dom.resultBannerTitle.textContent = 'YOU LOSE!';
      dom.resultQuote.textContent = pickRandom(OUTCOME_QUOTES.loss);
      dom.btnResultRematch.textContent = state.mode === 'online' ? 'Ask for rematch' : 'Play again';
    }

    dom.btnResultRematch.classList.toggle('is-secondary-cta', hasNextRival);

    dom.resultBannerTitle.style.animation = 'none';
    void dom.resultBannerTitle.offsetWidth;
    dom.resultBannerTitle.style.animation = '';

    const moveCount = Math.ceil(state.history.length / 2);
    const ptsLabel = state.mode === 'daily'
      ? `${moveCount} moves · ${formatDuration(durationMs)}`
      : `${outcome === 'draw' ? '+2 pts each' : points > 0 ? `+${points} pts` : '0 pts'} · ${moveCount} moves · ${formatDuration(durationMs)}`;
    dom.resultDetail.textContent = ptsLabel;

    dom.resultSecondaryActions.hidden = state.history.length === 0;

    const agg = computeAggregateStats();
    const bestScore = persisted.highScores.length > 0 ? persisted.highScores[0].points : 0;
    const unlockedCount = Object.keys(persisted.achievements.unlocked).length;

    dom.resultRowBest.textContent = `Best : ${bestScore}`;
    dom.resultRowPoints.textContent = `Points : ${agg.totalPoints}`;
    dom.resultRowAch.textContent = `Unlocked : ${unlockedCount}/${ACHIEVEMENTS.length}`;

    updateNotificationDots();
    openSheet('sheet-result');
  }

  async function startNextRound({ fromRemote = false } = {}) {
    closeSheet();

    // Natural break midgame ad on CrazyGames (never mid-move, never blocks on error)
    if ((platform.isCrazyGames || platform.useLocalSdk) && !fromRemote && state.mode !== 'online') {
      await platform.requestMidgameAd({
        onAdStarted: () => audio.setAdMuted(true),
        onAdFinished: () => audio.setAdMuted(false)
      });
    }

    if (state.mode === 'daily' && state.daily.initialBoard) {
      initRoundFromPresetBoard(state.daily.initialBoard);
      return;
    }

    state.round += 1;
    // Rematch alternates starter each game & keeps tug bar position
    state.startingPlayer = state.startingPlayer === 1 ? 2 : 1;

    if (state.mode === 'online' && !fromRemote && state.online.conn && state.online.conn.open) {
      state.online.conn.send({
        type: 'rematch',
        startingPlayer: state.startingPlayer,
        round: state.round
      });
      showToast('Rematch started!');
    }

    initRound();
  }

  /* ==================== PART B #5: REPLAY & HINT ENGINE REVIEW ==================== */
  function stopReplayPlayback() {
    if (state.replay.playTimer) {
      clearInterval(state.replay.playTimer);
      state.replay.playTimer = null;
    }
    dom.btnReplayPlay.textContent = 'Play';
  }

  function exitReplayModeSilent() {
    stopReplayPlayback();
    state.replay.active = false;
    state.replay.missedMap = {};
    state.replay.reviewed = false;
    dom.replayBar.hidden = true;
    dom.actionDock.hidden = false;
    dom.btnReplayMissed.hidden = true;
    clearHint();
  }

  function enterReplayMode() {
    if (!state.history.length) return;
    closeSheet();
    state.replay.active = true;
    syncGameplayState();
    state.replay.step = 0;
    state.replay.missedMap = {};
    state.replay.reviewed = false;

    dom.actionDock.hidden = true;
    dom.replayBar.hidden = false;
    dom.turnBannerWrap.classList.remove('is-hidden-for-sheet');
    updateTurnBanner('Replay mode', 'is-draw');
    renderReplayStep(0);
  }

  function exitReplayMode() {
    exitReplayModeSilent();
    // Restore final board state
    renderReplayStepBoard(state.history.length);
    if (state.status === 'won' && state.winLines.length) {
      renderWinOverlay({ winLines: state.winLines, winCells: state.winCells }, { instant: true });
      const winSet = new Set(state.winCells.map((c) => `${c.r},${c.c}`));
      dom.boardDiscsLayer.querySelectorAll('.disc').forEach((d) => {
        const k = `${d.dataset.row},${d.dataset.col}`;
        d.classList.toggle('is-winner', winSet.has(k));
        d.classList.toggle('is-dimmed', !winSet.has(k));
      });
    }
    if (state.replay.savedEndResult) {
      showResultSheet(state.replay.savedEndResult);
    }
  }

  function renderReplayStepBoard(stepCount) {
    dom.boardDiscsLayer.innerHTML = '';
    dom.boardWinLayer.innerHTML = '';
    clearHint();

    if (stepCount > 0 && state.history[stepCount - 1] && state.history[stepCount - 1].boardAfter) {
      renderBoardFromMatrix(state.history[stepCount - 1].boardAfter);
      return;
    }

    const base = state.mode === 'daily' && state.daily.initialBoard
      ? cloneBoard(state.daily.initialBoard)
      : state.initialBoard
      ? cloneBoard(state.initialBoard)
      : createEmptyBoard(state.rows, state.cols);

    renderBoardFromMatrix(base);

    for (let i = 0; i < stepCount && i < state.history.length; i++) {
      const m = state.history[i];
      dom.boardDiscsLayer.appendChild(createDiscElement(m.r, m.c, m.player));
    }
  }

  function renderReplayWinIfFinal() {
    if (state.replay.step === state.history.length && state.status === 'won' && state.winLines.length) {
      renderWinOverlay({ winLines: state.winLines, winCells: state.winCells }, { instant: true });
    }
  }

  function renderReplayStep(stepIndex) {
    const clamped = Math.max(0, Math.min(state.history.length, stepIndex));
    state.replay.step = clamped;
    renderReplayStepBoard(clamped);
    renderReplayWinIfFinal();

    dom.replayMoveLabel.textContent = `Move ${clamped} / ${state.history.length}`;
    dom.btnReplayPrev.disabled = clamped === 0;
    dom.btnReplayNext.disabled = clamped === state.history.length;

    const missedForCurrent = clamped > 0 ? state.replay.missedMap[clamped - 1] : null;
    if (missedForCurrent) {
      dom.btnReplayMissed.textContent = `Missed chance · Try col ${missedForCurrent.bestCol + 1}`;
      dom.btnReplayMissed.hidden = false;
    } else if (state.replay.reviewed && Object.keys(state.replay.missedMap).length > 0) {
      const count = Object.keys(state.replay.missedMap).length;
      dom.btnReplayMissed.textContent = `${count} missed ${count === 1 ? 'chance' : 'chances'} · Next`;
      dom.btnReplayMissed.hidden = false;
    } else {
      dom.btnReplayMissed.hidden = true;
    }
  }

  function runHintReview() {
    stopReplayPlayback();
    const missedMap = {};
    const sim = state.mode === 'daily' && state.daily.initialBoard
      ? cloneBoard(state.daily.initialBoard)
      : createEmptyBoard(state.rows, state.cols);

    for (let i = 0; i < state.history.length; i++) {
      const m = state.history[i];
      const { bestCol, scores } = computeBestMoveWithScores(sim, m.player, state.connect, 'medium');
      if (bestCol !== -1 && bestCol !== m.c) {
        const bestScore = scores[bestCol] ?? 0;
        const playedScore = scores[m.c] ?? evaluateBoard(sim, m.player, state.connect);
        if (bestScore - playedScore >= 70 || bestScore >= 50000) {
          missedMap[i] = { bestCol, playedCol: m.c };
        }
      }
      sim[m.r][m.c] = m.player;
    }

    state.replay.missedMap = missedMap;
    state.replay.reviewed = true;
    const keys = Object.keys(missedMap).map(Number);

    if (keys.length === 0) {
      showToast('Clean game — no major missed chances!');
      renderReplayStep(state.replay.step);
      return;
    }

    // Jump straight to first missed chance and highlight the better column!
    const firstIdx = keys[0];
    renderReplayStep(firstIdx + 1);
    highlightReplayBetterCol(missedMap[firstIdx].bestCol);
    showToast(`Found ${keys.length} missed ${keys.length === 1 ? 'chance' : 'chances'}.`);
  }

  function highlightReplayBetterCol(col) {
    clearHint();
    const btn = dom.boardColumnsLayer.querySelector(`.col-hitbox[data-col="${col}"]`);
    if (btn) btn.classList.add('is-hint');
  }

  /* ==================== PART B #9: SHARE PNG CARD & ONLINE INVITE ==================== */
  function createShareCardCanvas() {
    const W = 900;
    const H = 1120;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const css = getComputedStyle(dom.html);

    const bg1 = css.getPropertyValue('--bg-table').trim() || '#1d1815';
    const bg2 = css.getPropertyValue('--bg-table-deep').trim() || '#120f0d';
    const bTop = css.getPropertyValue('--board-top').trim() || '#2c67de';
    const bBot = css.getPropertyValue('--board-bot').trim() || '#123382';
    const cav = css.getPropertyValue('--board-cavity').trim() || '#0d1221';
    const p1c = css.getPropertyValue('--p1-base').trim() || '#e63946';
    const p2c = css.getPropertyValue('--p2-base').trim() || '#f5b82e';

    // Warm backdrop
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, bg1);
    grad.addColorStop(1, bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Header title
    ctx.fillStyle = '#faf6f0';
    ctx.font = '800 56px "Baloo 2", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Stack Four', W / 2, 92);

    ctx.fillStyle = '#f5c230';
    ctx.font = '700 44px "Passion One", Impact, sans-serif';
    ctx.fillText(dom.resultBannerTitle.textContent || 'GAME OVER', W / 2, 152);

    // Board frame
    const boardPad = 24;
    const maxBoardW = 740;
    const maxBoardH = 620;
    const cell = Math.min((maxBoardW - boardPad * 2) / state.cols, (maxBoardH - boardPad * 2) / state.rows);
    const bw = cell * state.cols + boardPad * 2;
    const bh = cell * state.rows + boardPad * 2;
    const bx = (W - bw) / 2;
    const by = 195;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(W / 2, by + bh + 12, bw * 0.44, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    const bGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    bGrad.addColorStop(0, bTop);
    bGrad.addColorStop(1, bBot);
    ctx.fillStyle = bGrad;
    roundRectPath(ctx, bx, by, bw, bh, 26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.stroke();

    const winSet = new Set(state.winCells.map((c) => `${c.r},${c.c}`));
    const holeR = cell * 0.39;

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cx = bx + boardPad + (c + 0.5) * cell;
        const cy = by + boardPad + (r + 0.5) * cell;
        const val = state.board[r][c];
        const isWin = winSet.has(`${r},${c}`);

        ctx.beginPath();
        ctx.arc(cx, cy, holeR, 0, Math.PI * 2);
        ctx.fillStyle = cav;
        ctx.fill();

        if (val !== 0) {
          ctx.save();
          if (state.status === 'won' && !isWin) ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.arc(cx, cy, holeR, 0, Math.PI * 2);
          ctx.fillStyle = val === 1 ? p1c : p2c;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(cx, cy, holeR * 0.64, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(0,0,0,0.24)';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // Draw sleek white win capsule(s)
    if (state.status === 'won' && state.winLines.length) {
      const capR = cell * 0.45;
      state.winLines.forEach((line) => {
        const x1 = bx + boardPad + (line[0].c + 0.5) * cell;
        const y1 = by + boardPad + (line[0].r + 0.5) * cell;
        const x2 = bx + boardPad + (line[line.length - 1].c + 0.5) * cell;
        const y2 = by + boardPad + (line[line.length - 1].r + 0.5) * cell;
        const dist = Math.hypot(x2 - x1, y2 - y1);
        const angle = Math.atan2(y2 - y1, x2 - x1);

        ctx.save();
        ctx.translate(x1, y1);
        ctx.rotate(angle);
        ctx.beginPath();
        roundRectPath(ctx, -capR, -capR, dist + capR * 2, capR * 2, capR);
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.shadowColor = 'rgba(255,255,255,0.9)';
        ctx.shadowBlur = 12;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.restore();
      });
    }
    ctx.restore();

    // Footer details + URL
    const detailY = by + bh + 76;
    ctx.fillStyle = '#faf6f0';
    ctx.font = '600 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(dom.resultDetail.textContent || '', W / 2, detailY);

    ctx.fillStyle = '#cfc5ba';
    ctx.font = '500 24px "Plus Jakarta Sans", system-ui, sans-serif';
    const urlText = platform.isCrazyGames
      ? 'Stack Four'
      : (window.location.origin && window.location.origin !== 'null')
        ? window.location.origin
        : 'stack-four.vercel.app';
    ctx.fillText(urlText, W / 2, detailY + 52);

    return canvas;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  async function shareResultCard() {
    try {
      const canvas = createShareCardCanvas();
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      if (!blob) {
        showToast('Could not generate share card.');
        return;
      }

      const file = new File([blob], 'stack-four-result.png', { type: 'image/png' });
      const shareData = {
        title: 'Stack Four',
        text: `${dom.resultBannerTitle.textContent} — ${dom.resultDetail.textContent}`,
        files: [file]
      };

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share(shareData);
        return;
      }

      // Download fallback
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'stack-four-result.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast('Saved result card PNG!');
    } catch {
      showToast('Share cancelled.');
    }
  }

  async function shareOnlineInviteLink() {
    const code = state.online.roomCode;
    if (!code) return;
    const base = `${window.location.origin}${window.location.pathname}`;
    const inviteUrl = `${base}?room=${encodeURIComponent(code)}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join my Stack Four table',
          text: `Play Stack Four with me! Room code: ${code}`,
          url: inviteUrl
        });
        return;
      } catch {
        // Fall back to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(inviteUrl);
      showToast('Invite link copied!');
    } catch {
      showToast(`Invite: ?room=${code}`);
    }
  }

  /* ==================== UNDO & HINT ==================== */
  function performUndo() {
    if (state.mode === 'online') {
      showToast('Undo is disabled during online matches.');
      return;
    }
    if (state.status !== 'playing' || state.isAnimatingDrop || state.isAiThinking || state.replay.active) return;
    if (state.history.length === 0) return;

    const isVsBot = isVsBotMode();
    const pops = isVsBot && state.currentPlayer === 1 && state.history.length >= 2 ? 2 : 1;
    if (isVsBot && state.history.length === 1 && state.history[0].player === 2) return;

    clearHint();
    state.activePower = null;
    state.usedUndoThisRound = true;

    let restoredViaSnapshot = false;
    for (let i = 0; i < pops; i++) {
      const last = state.history.pop();
      if (!last) break;
      if (last.boardBefore) {
        state.board = cloneBoard(last.boardBefore);
        restoredViaSnapshot = true;
      } else {
        state.board[last.r][last.c] = 0;
      }
      if (last.powersBefore) {
        state.powers = {
          1: { ...last.powersBefore[1] },
          2: { ...last.powersBefore[2] }
        };
      }
      if (state.mode === 'daily' && last.player === 1) {
        state.daily.movesLeft = Math.min(state.daily.targetMoves, state.daily.movesLeft + 1);
      }
      state.currentPlayer = last.player;
    }

    renderBoardFromMatrix(state.board);
    dom.boardColumnsLayer.querySelectorAll('.col-hitbox').forEach((btn, idx) => {
      btn.classList.toggle('is-full', getDropRow(state.board, idx) === -1);
      btn.classList.remove('is-pop-target');
    });
    updateThreatVisuals({ playSound: false });

    audio.playUndo();
    saveActiveGameSnapshot();
    updateScoreHud();
    refreshTurnCopy();
    updatePreviewDiscAppearance();
    updateDockButtons();
    showToast(pops === 2 ? 'Rewound last turn.' : 'Undid last move.');
  }

  function performHint() {
    if (!canHumanActNow()) return;
    state.usedHintThisRound = true;

    let bestCol = -1;
    if (state.mode === 'daily') {
      // Find the exact winning tactical move for Daily Puzzle!
      const valid = getValidColumnsOrdered(state.board);
      const work = cloneBoard(state.board);
      for (const c of valid) {
        const r = getDropRow(work, c);
        work[r][c] = 1;
        const ok = hasImmediateWin(work, 1, 4) || (state.daily.movesLeft > 1 && (() => {
          const v2 = getValidColumnsOrdered(work);
          return v2.length > 0 && v2.every((c2) => {
            const r2 = getDropRow(work, c2);
            work[r2][c2] = 2;
            const beat = !hasImmediateWin(work, 2, 4) && canP1ForceWin(work, state.daily.movesLeft - 1);
            work[r2][c2] = 0;
            return beat;
          });
        })());
        work[r][c] = 0;
        if (ok) { bestCol = c; break; }
      }
    }
    if (bestCol === -1) {
      bestCol = computeBestMove(state.board, state.currentPlayer, state.connect, 'hard');
    }
    if (bestCol === -1) return;

    clearHint();
    state.hintCol = bestCol;
    const btn = dom.boardColumnsLayer.querySelector(`.col-hitbox[data-col="${bestCol}"]`);
    if (btn) btn.classList.add('is-hint');

    state.hoveredCol = bestCol;
    previewAnim.setTargetX(previewAnim.colToPxX(bestCol));
    audio.playTap();
    showToast(`Try column ${bestCol + 1}!`);
  }

  /* ==================== STATS, HIGH-SCORES & 35 ACHIEVEMENTS ==================== */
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
      if (bucket.currentRun > bucket.bestRun) bucket.bestRun = bucket.currentRun;
      if (bucket.fastestWinMs === null || durationMs < bucket.fastestWinMs) {
        bucket.fastestWinMs = durationMs;
        isNewBestTime = true;
        state.justSetBestTime = true;
      }
      if (points > 0) {
        persisted.highScores.push({ points, bucket: bucketKey, date: Date.now() });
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

    const agg = computeAggregateStats();
    const newlyUnlocked = [];
    const ownMoves = winner ? state.history.filter((m) => m.player === winner).length : 0;

    if (state.mode === 'local') unlockAchievement('play_2p', newlyUnlocked);
    if (state.mode === 'online') unlockAchievement('play_online', newlyUnlocked);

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

    if (Math.abs(state.tugStep) === 5) {
      const unlockedMagician = unlockAchievement('the_magician', newlyUnlocked);
      if (!unlockedMagician && reachedFullGauge) {
        enqueueAchievementToast('100% of the tug-of-war gauge!');
      }
    }

    if (agg.bestRun.easy >= 10) unlockAchievement('streak_easy_10', newlyUnlocked);
    if (agg.bestRun.medium >= 5) unlockAchievement('streak_med_5', newlyUnlocked);
    if (agg.bestRun.medium >= 10) unlockAchievement('streak_med_10', newlyUnlocked);
    if (agg.bestRun.hard >= 5) unlockAchievement('streak_hard_5', newlyUnlocked);
    if (agg.bestRun.hard >= 10) unlockAchievement('streak_hard_10', newlyUnlocked);

    if (state.maxBombClearedThisRound >= 3) unlockAchievement('power_blast', newlyUnlocked);
    if (agg.tourCleared >= 4) unlockAchievement('tour_halfway', newlyUnlocked);
    if (agg.tourCleared >= TOUR_STAGES.length) unlockAchievement('tour_champion', newlyUnlocked);

    if (outcome === 'win') {
      if (state.mode === 'cpu' || state.mode === 'tour') {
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
      if (prevOutcome === 'loss') unlockAchievement('bounce_back', newlyUnlocked);
      if (state.variant === 'grand') unlockAchievement('go_big', newlyUnlocked);
    }

    savePersisted();
    renderSidebarStats();
    renderMoreTab();
    updateDockBadges();
    updatePwaInstallUi();

    newlyUnlocked.forEach((ach) => {
      enqueueAchievementToast(`Achievement: ${ach.title}`);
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

    if (s.lastGame) {
      dom.statLastPoints.textContent = String(s.lastGame.points);
      dom.statLastRun.textContent = String(s.lastGame.run);
      dom.statLastTime.textContent = formatDuration(s.lastGame.timeMs);
    } else {
      dom.statLastPoints.textContent = '—';
      dom.statLastRun.textContent = '—';
      dom.statLastTime.textContent = '—';
    }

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

  /* ==================== PART C #6: FIRST-RUN 3-STEP TUTORIAL ==================== */
  function renderTutorialStep() {
    const step = TUTORIAL_STEPS[state.tutorialStep] || TUTORIAL_STEPS[0];
    dom.tutorialVisual.innerHTML = step.svg;
    dom.tutorialTitle.textContent = step.title;
    dom.tutorialCopy.textContent = step.copy;
    dom.btnTutorialNext.textContent = state.tutorialStep === TUTORIAL_STEPS.length - 1 ? 'Start playing' : 'Next';

    dom.tutorialOverlay.querySelectorAll('.tut-dot').forEach((dot, idx) => {
      dot.classList.toggle('is-active', idx === state.tutorialStep);
    });
  }

  function openTutorial() {
    state.tutorialStep = 0;
    renderTutorialStep();
    dom.tutorialOverlay.hidden = false;
    syncGameplayState();
  }

  function closeTutorial() {
    dom.tutorialOverlay.hidden = true;
    persisted.tutorialSeen = true;
    savePersisted();
    syncGameplayState();
  }

  /* ==================== ONLINE MULTIPLAYER (5-BOX INPUT, RECENT ROOMS & PEERJS) ==================== */
  function generateRoomCode() {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    return code;
  }

  function getJoinCodeBoxes() {
    return dom.joinCodeBoxes ? Array.from(dom.joinCodeBoxes.querySelectorAll('.code-box')) : [];
  }

  function syncHiddenJoinCode() {
    const val = getJoinCodeBoxes().map((el) => (el.value || '').trim().toUpperCase()).join('');
    if (dom.inputRoomCode) dom.inputRoomCode.value = val;
    return val;
  }

  function setJoinCodeBoxes(rawCode) {
    const clean = (rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    const boxes = getJoinCodeBoxes();
    boxes.forEach((box, idx) => {
      box.value = clean[idx] || '';
    });
    if (dom.inputRoomCode) dom.inputRoomCode.value = clean;
  }

  function recordRecentRoom(code, role, variant) {
    const clean = (code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (clean.length !== 5) return;
    const filtered = (persisted.recentRooms || []).filter((r) => r.code !== clean);
    filtered.unshift({
      code: clean,
      role: role === 'host' ? 'host' : 'guest',
      variant: VARIANTS[variant] ? variant : 'classic',
      ts: Date.now()
    });
    persisted.recentRooms = filtered.slice(0, 5);
    savePersisted();
    renderRecentRooms();
  }

  function renderRecentRooms() {
    if (!dom.recentRoomsList || !dom.recentRoomsEmpty) return;
    const list = persisted.recentRooms || [];
    if (list.length === 0) {
      dom.recentRoomsEmpty.hidden = false;
      dom.recentRoomsList.innerHTML = '';
      return;
    }
    dom.recentRoomsEmpty.hidden = true;
    dom.recentRoomsList.innerHTML = list.map((item) => {
      const roleLabel = item.role === 'host' ? 'Hosted' : 'Joined';
      const varLabel = VARIANTS[item.variant]?.name || 'Classic';
      return `
        <li>
          <button type="button" class="recent-room-btn" data-rejoin-code="${item.code}" data-rejoin-role="${item.role}" data-rejoin-variant="${item.variant}">
            <span class="recent-room-left">
              <strong class="recent-room-code tabular">${item.code}</strong>
              <span class="recent-room-meta">${roleLabel} · ${varLabel}</span>
            </span>
            <svg class="more-chevron" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
          </button>
        </li>
      `;
    }).join('');
  }

  function syncOnlineVariantPills() {
    if (!dom.onlineVariantPills) return;
    dom.onlineVariantPills.querySelectorAll('[data-online-variant]').forEach((btn) => {
      const sel = btn.dataset.onlineVariant === state.variant;
      btn.classList.toggle('is-selected', sel);
      btn.setAttribute('aria-checked', String(sel));
    });
  }

  function renderOnlineSheet() {
    const st = state.online.status;
    dom.onlineStateIdle.hidden = st !== 'idle';
    dom.onlineStateLoading.hidden = st !== 'loading';
    dom.onlineStateConnected.hidden = st !== 'connected';
    dom.onlineStateError.hidden = st !== 'error';
    syncOnlineVariantPills();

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
        if (typeof payload.startingPlayer === 'number') state.startingPlayer = payload.startingPlayer;
        if (typeof payload.round === 'number') state.round = payload.round;
        closeSheet();
        initRound();
        showToast('Opponent accepted rematch!');
      }
    });

    conn.on('close', () => {
      if (state.online.status === 'connected') {
        showToast('Opponent disconnected from the table.', 3200);
        setOnlineError('Opponent left', 'The peer-to-peer connection closed.');
        switchScreen('title');
        switchTab('online');
      }
    });

    conn.on('error', () => {
      setOnlineError('Connection lost', 'Could not reach the other player.');
    });
  }

  function hostOnlineTable(preferredCode = null) {
    if (platform.isCrazyGames) return;
    if (typeof window.Peer === 'undefined') {
      setOnlineError('Online service unavailable', 'PeerJS could not load. Check your internet connection and try again.');
      return;
    }

    state.pendingInviteCode = null;
    updateDockBadges();
    cleanupPeer();
    const cleanPref = (preferredCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const code = cleanPref.length === 5 ? cleanPref : generateRoomCode();
    state.online.roomCode = code;
    state.online.role = 'host';
    state.online.localPlayer = 1;
    state.online.status = 'loading';
    recordRecentRoom(code, 'host', state.variant);

    dom.onlineLoadingTitle.textContent = 'Opening your table…';
    dom.onlineLoadingCopy.textContent = 'Generating your 5-character room code.';
    dom.onlineCodeShowcase.hidden = true;
    renderOnlineSheet();

    const peer = new window.Peer(`${PEER_PREFIX}${code}`);
    state.online.peer = peer;

    peer.on('open', () => {
      dom.onlineLoadingTitle.textContent = 'Waiting for a friend…';
      dom.onlineLoadingCopy.textContent = 'Share this 5-character code or invite link.';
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
    if (platform.isCrazyGames) return;
    const code = (rawCode || syncHiddenJoinCode() || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 5) {
      showToast('Enter a 5-character table code.');
      const firstEmpty = getJoinCodeBoxes().find((b) => !b.value) || getJoinCodeBoxes()[0];
      if (firstEmpty) firstEmpty.focus();
      return;
    }
    if (typeof window.Peer === 'undefined') {
      setOnlineError('Online service unavailable', 'PeerJS could not load. Check your internet connection and try again.');
      return;
    }

    state.pendingInviteCode = null;
    updateDockBadges();
    cleanupPeer();
    state.online.roomCode = code;
    state.online.role = 'guest';
    state.online.localPlayer = 2;
    state.online.status = 'loading';
    recordRecentRoom(code, 'guest', state.variant);

    dom.onlineLoadingTitle.textContent = `Joining ${code}…`;
    dom.onlineLoadingCopy.textContent = 'Knocking on your friend’s tabletop.';
    dom.onlineCodeShowcase.hidden = true;
    renderOnlineSheet();

    const peer = new window.Peer();
    state.online.peer = peer;

    const connectTimeout = setTimeout(() => {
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
    const titleMode = state.mode === 'local' ? 'local' : 'cpu';
    dom.titleModeGroup.querySelectorAll('[data-mode]').forEach((btn) => {
      const sel = btn.dataset.mode === titleMode;
      btn.classList.toggle('is-selected', sel);
      btn.setAttribute('aria-checked', String(sel));
    });
    dom.titleDifficultyGroup.hidden = titleMode !== 'cpu';

    if (dom.titleRulesetGroup) {
      const ruleVal = state.powerMode ? 'power' : 'classic';
      dom.titleRulesetGroup.querySelectorAll('[data-ruleset]').forEach((btn) => {
        const sel = btn.dataset.ruleset === ruleVal;
        btn.classList.toggle('is-selected', sel);
        btn.setAttribute('aria-checked', String(sel));
      });
    }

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

    dom.btnStartPlay.querySelector('span').textContent = 'Play Now';
    renderTitleTourCard();
  }

  function syncNewGameSheetDraft() {
    sheetDraft.mode = state.mode === 'daily' || state.mode === 'tour' ? 'cpu' : state.mode;
    sheetDraft.difficulty = state.difficulty;
    sheetDraft.variant = state.variant;
    sheetDraft.powerMode = state.powerMode;
    renderNewGameSheetDraft();
  }

  function renderNewGameSheetDraft() {
    dom.sheetModeGroup.querySelectorAll('[data-mode]').forEach((btn) => {
      const sel = btn.dataset.mode === sheetDraft.mode;
      btn.classList.toggle('is-selected', sel);
      btn.setAttribute('aria-checked', String(sel));
    });
    dom.sheetDifficultyGroup.hidden = sheetDraft.mode !== 'cpu';
    if (dom.sheetRulesetGroup) {
      dom.sheetRulesetGroup.hidden = sheetDraft.mode === 'online';
    }
    if (dom.sheetRulesetPills) {
      const ruleVal = sheetDraft.powerMode ? 'power' : 'classic';
      dom.sheetRulesetPills.querySelectorAll('[data-ruleset]').forEach((btn) => {
        const sel = btn.dataset.ruleset === ruleVal;
        btn.classList.toggle('is-selected', sel);
        btn.setAttribute('aria-checked', String(sel));
      });
    }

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
      const moreSheetBtn = e.target.closest('[data-more-sheet]');
      if (moreSheetBtn) {
        audio.playTap();
        openSheet(moreSheetBtn.dataset.moreSheet, { fromMore: true });
        return;
      }

      const openTrigger = e.target.closest('[data-open-sheet]');
      if (openTrigger) {
        // In Daily mode, the dock "New" button retries the daily puzzle directly!
        if (openTrigger === dom.btnNewGame && state.mode === 'daily' && state.daily.initialBoard) {
          audio.playTap();
          initRoundFromPresetBoard(state.daily.initialBoard);
          showToast('Daily puzzle reset!');
          return;
        }
        audio.playTap();
        openSheet(openTrigger.dataset.openSheet);
        return;
      }
      if (e.target.closest('[data-close-sheet]')) {
        audio.playTap();
        closeSheet();
      }
    });

    // Floating Bottom Dock: click, keyboard arrows, Enter/Space, and 500ms long-press tooltip
    let dockLongPressTimer = null;
    let dockSuppressNextClick = false;
    const dockButtons = Array.from(dom.trayDock.querySelectorAll('[data-tab]'));

    dockButtons.forEach((btn, idx) => {
      btn.addEventListener('pointerdown', (e) => {
        if (e.button && e.button !== 0) return;
        dockSuppressNextClick = false;
        clearTimeout(dockLongPressTimer);
        dockLongPressTimer = setTimeout(() => {
          btn.classList.add('is-tooltip-open');
          dockSuppressNextClick = true;
        }, 500);
      });

      const clearLongPress = () => {
        clearTimeout(dockLongPressTimer);
        dockLongPressTimer = null;
        if (btn.classList.contains('is-tooltip-open')) {
          setTimeout(() => btn.classList.remove('is-tooltip-open'), 700);
        }
      };

      btn.addEventListener('pointerup', clearLongPress);
      btn.addEventListener('pointercancel', clearLongPress);
      btn.addEventListener('pointerleave', clearLongPress);

      btn.addEventListener('click', (e) => {
        if (dockSuppressNextClick) {
          dockSuppressNextClick = false;
          e.preventDefault();
          return;
        }
        audio.playTap();
        if (state.screen !== 'title') {
          switchScreen('title');
        }
        switchTab(btn.dataset.tab);
      });

      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          dockButtons[(idx + 1) % dockButtons.length].focus();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          dockButtons[(idx - 1 + dockButtons.length) % dockButtons.length].focus();
        } else if (e.key === 'Home') {
          e.preventDefault();
          dockButtons[0].focus();
        } else if (e.key === 'End') {
          e.preventDefault();
          dockButtons[dockButtons.length - 1].focus();
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          audio.playTap();
          if (state.screen !== 'title') switchScreen('title');
          switchTab(btn.dataset.tab);
        }
      });
    });

    window.addEventListener('hashchange', () => {
      const tab = parseTabFromHash();
      if (!tab) return;
      if (state.screen !== 'title') {
        closeSheet();
        clearPendingTimers();
        saveActiveGameSnapshot();
        switchScreen('title');
      }
      if (tab !== state.activeTab) {
        switchTab(tab, { updateHash: false });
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

    // Title actions
    dom.btnTitleSound.addEventListener('click', toggleSoundSetting);
    dom.btnSoundToggle.addEventListener('click', toggleSoundSetting);

    dom.btnResumeGame.addEventListener('click', () => {
      audio.playTap();
      resumeSavedGame();
    });

    dom.btnQuickStart.addEventListener('click', () => {
      audio.playTap();
      const lc = persisted.lastConfig;
      if (!lc) return;
      startMatch({
        mode: lc.mode,
        difficulty: lc.difficulty || 'medium',
        variant: lc.variant || 'classic',
        powerMode: typeof lc.powerMode === 'boolean' ? lc.powerMode : true,
        resetScores: true,
        resetTug: true
      });
    });

    dom.btnDailyPuzzle.addEventListener('click', () => {
      audio.playTap();
      startDailyPuzzle();
    });

    if (dom.btnTitleDaily) {
      dom.btnTitleDaily.addEventListener('click', () => {
        audio.playTap();
        startDailyPuzzle();
      });
    }

    if (dom.sidebarDaily) {
      dom.sidebarDaily.addEventListener('click', () => {
        audio.playTap();
        closeSheet();
        startDailyPuzzle();
      });
    }

    if (dom.menuDailyPuzzle) {
      dom.menuDailyPuzzle.addEventListener('click', () => {
        audio.playTap();
        closeSheet();
        startDailyPuzzle();
      });
    }

    if (dom.btnTitleTourPlay) {
      dom.btnTitleTourPlay.addEventListener('click', () => {
        audio.playTap();
        startTourStage(persisted.tour?.unlockedStage || 1);
      });
    }

    if (dom.tourStageList) {
      dom.tourStageList.addEventListener('click', (e) => {
        const card = e.target.closest('[data-tour-stage]');
        if (!card || card.disabled) return;
        audio.playTap();
        startTourStage(Number(card.dataset.tourStage));
      });
    }

    if (dom.titleRulesetGroup) {
      dom.titleRulesetGroup.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-ruleset]');
        if (!btn) return;
        audio.playTap();
        state.powerMode = btn.dataset.ruleset === 'power';
        syncTitleSetupUi();
      });
    }

    if (dom.sheetRulesetPills) {
      dom.sheetRulesetPills.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-ruleset]');
        if (!btn) return;
        audio.playTap();
        sheetDraft.powerMode = btn.dataset.ruleset === 'power';
        renderNewGameSheetDraft();
      });
    }

    if (dom.btnPowerBomb) dom.btnPowerBomb.addEventListener('click', () => togglePowerArm('bomb'));
    if (dom.btnPowerWild) dom.btnPowerWild.addEventListener('click', () => togglePowerArm('wild'));
    if (dom.btnPowerPop) dom.btnPowerPop.addEventListener('click', () => togglePowerArm('pop'));

    if (dom.btnOnboardSkip) {
      dom.btnOnboardSkip.addEventListener('click', (e) => {
        e.stopPropagation();
        audio.playTap();
        dismissGameplayOnboard();
      });
    }

    if (dom.btnResultNextRival) {
      dom.btnResultNextRival.addEventListener('click', async () => {
        audio.playTap();
        const nextId = Math.min(TOUR_STAGES.length, (state.tourStage || 1) + 1);
        closeSheet();
        if (platform.isCrazyGames || platform.useLocalSdk) {
          await platform.requestMidgameAd({
            onAdStarted: () => audio.setAdMuted(true),
            onAdFinished: () => audio.setAdMuted(false)
          });
        }
        startTourStage(nextId);
      });
    }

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
      const targetMode = state.mode === 'local' ? 'local' : 'cpu';
      startMatch({
        mode: targetMode,
        difficulty: state.difficulty,
        variant: state.variant,
        resetScores: true,
        resetTug: true
      });
    });

    // Tutorial overlay
    dom.btnTutorialSkip.addEventListener('click', () => {
      audio.playTap();
      closeTutorial();
    });

    dom.btnTutorialNext.addEventListener('click', () => {
      audio.playTap();
      if (state.tutorialStep < TUTORIAL_STEPS.length - 1) {
        state.tutorialStep += 1;
        renderTutorialStep();
      } else {
        closeTutorial();
      }
    });

    dom.btnShowTutorial.addEventListener('click', () => {
      audio.playTap();
      closeSheet();
      switchScreen('title');
      switchTab('play');
      openTutorial();
    });

    document.querySelectorAll('[data-show-tutorial]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playTap();
        closeSheet();
        switchScreen('title');
        switchTab('play');
        openTutorial();
      });
    });

    if (dom.btnHelpShowTutorial) {
      dom.btnHelpShowTutorial.addEventListener('click', () => {
        audio.playTap();
        switchTab('play');
        openTutorial();
      });
    }

    // Game topbar, dock & desktop sidebar actions (returns to last active tab!)
    const goHome = () => {
      audio.playTap();
      closeSheet();
      clearPendingTimers();
      saveActiveGameSnapshot();
      switchScreen('title');
      switchTab(state.returnTab || state.activeTab || 'play');
    };

    dom.btnHome.addEventListener('click', goHome);
    dom.menuGoTitle.addEventListener('click', goHome);
    dom.sidebarGoTitle.addEventListener('click', goHome);

    const restartBoard = () => {
      audio.playTap();
      closeSheet();
      if (state.mode === 'daily' && state.daily.initialBoard) {
        initRoundFromPresetBoard(state.daily.initialBoard);
        showToast('Daily puzzle reset!');
      } else {
        initRound();
        showToast('Fresh board ready!');
      }
    };

    dom.menuQuickRematch.addEventListener('click', restartBoard);
    dom.sidebarRestart.addEventListener('click', restartBoard);

    dom.btnUndo.addEventListener('click', performUndo);
    dom.btnHint.addEventListener('click', performHint);

    // Mouse-only pointer tracking across the board frame (prevents sticky hover on touch!)
    dom.boardFrame.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !canHumanActNow()) return;
      const rect = dom.boardFrame.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      previewAnim.isPointerOver = true;
      previewAnim.setTargetX(relX);

      const { w } = boardSvgDimensions();
      const svgX = (relX / rect.width) * w;
      const col = Math.floor((svgX - PAD_UNIT) / CELL_UNIT);
      if (col >= 0 && col < state.cols && col !== state.hoveredCol) {
        setHoveredColumn(col, true, 'mouse');
      }
    });

    dom.boardFrame.addEventListener('pointerleave', () => {
      previewAnim.isPointerOver = false;
      clearAllColumnHover();
      previewAnim.setTargetX(previewAnim.colToPxX(state.hoveredCol));
    });

    // New game sheet
    dom.sheetModeGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      if (platform.isCrazyGames && btn.dataset.mode === 'online') return;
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
        startMatch({
          mode: sheetDraft.mode,
          difficulty: sheetDraft.difficulty,
          variant: sheetDraft.variant,
          powerMode: sheetDraft.powerMode,
          resetScores: true,
          resetTug: true
        });
      }
    });

    // Result sheet buttons
    dom.btnResultRematch.addEventListener('click', () => {
      audio.playTap();
      startNextRound();
    });

    dom.btnResultReplay.addEventListener('click', () => {
      audio.playTap();
      enterReplayMode();
    });

    dom.btnResultShare.addEventListener('click', () => {
      audio.playTap();
      shareResultCard();
    });

    // Replay & Review buttons
    dom.btnReplayPrev.addEventListener('click', () => {
      audio.playTap();
      stopReplayPlayback();
      renderReplayStep(state.replay.step - 1);
    });

    dom.btnReplayNext.addEventListener('click', () => {
      audio.playTap();
      stopReplayPlayback();
      renderReplayStep(state.replay.step + 1);
    });

    dom.btnReplayPlay.addEventListener('click', () => {
      audio.playTap();
      if (state.replay.playTimer) {
        stopReplayPlayback();
        return;
      }
      if (state.replay.step >= state.history.length) {
        renderReplayStep(0);
      }
      dom.btnReplayPlay.textContent = 'Pause';
      state.replay.playTimer = setInterval(() => {
        if (state.replay.step >= state.history.length) {
          stopReplayPlayback();
          return;
        }
        renderReplayStep(state.replay.step + 1);
      }, 650);
    });

    dom.btnReplayReview.addEventListener('click', () => {
      audio.playTap();
      runHintReview();
    });

    dom.btnReplayMissed.addEventListener('click', () => {
      audio.playTap();
      stopReplayPlayback();
      const missedForCurrent = state.replay.step > 0 ? state.replay.missedMap[state.replay.step - 1] : null;
      if (missedForCurrent) {
        highlightReplayBetterCol(missedForCurrent.bestCol);
        return;
      }
      const indices = Object.keys(state.replay.missedMap).map(Number).sort((a, b) => a - b);
      if (!indices.length) return;
      const nextIdx = indices.find((idx) => idx + 1 > state.replay.step) ?? indices[0];
      renderReplayStep(nextIdx + 1);
      highlightReplayBetterCol(state.replay.missedMap[nextIdx].bestCol);
    });

    dom.btnReplayExit.addEventListener('click', () => {
      audio.playTap();
      exitReplayMode();
    });

    // Statistics bucket arrows & reset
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

    function performFullDataReset() {
      const fresh = defaultPersisted();
      persisted.statsByBucket = fresh.statsByBucket;
      persisted.highScores = [];
      persisted.achievements = fresh.achievements;
      persisted.tour = fresh.tour;
      persisted.onboardSeen = false;
      persisted.lastOutcome = null;
      persisted.lastConfig = null;
      persisted.daily = fresh.daily;
      persisted.savedGame = null;
      persisted.recentRooms = [];
      state.justSetBestTime = false;
      savePersisted();
      renderStats();
      renderHighScores();
      renderAchievements();
      renderTourSheet();
      renderSidebarStats();
      renderTitleShortcuts();
      renderRecentRooms();
      updateNotificationDots();
      updateDockBadges();
      showToast('All saved stats, scores & achievements reset.');
    }

    dom.btnResetStats.addEventListener('click', () => {
      audio.playTap();
      openSheet('sheet-confirm-reset');
    });

    if (dom.btnSettingsResetData) {
      dom.btnSettingsResetData.addEventListener('click', () => {
        audio.playTap();
        openSheet('sheet-confirm-reset');
      });
    }

    if (dom.btnConfirmResetYes) {
      dom.btnConfirmResetYes.addEventListener('click', () => {
        audio.playTap();
        closeSheet();
        performFullDataReset();
      });
    }

    // Unified Settings toggles (keeps Settings tab & in-game Settings sheet 100% synced)
    document.addEventListener('change', (e) => {
      const input = e.target.closest('[data-setting-toggle]');
      if (!input) return;
      const key = input.dataset.settingToggle;
      if (!(key in persisted.settings)) return;
      if (key === 'sound' && audio.platformMuted) {
        input.checked = false;
        applySettings();
        showToast('Muted by portal audio setting');
        return;
      }
      persisted.settings[key] = Boolean(input.checked);
      savePersisted();
      applySettings();
      if (key === 'vibration' && persisted.settings.vibration) triggerHaptic(14);
      if (key !== 'sound' || persisted.settings.sound) audio.playTap();
    });

    // Online tab handlers
    if (dom.onlineVariantPills) {
      dom.onlineVariantPills.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-online-variant]');
        if (!btn) return;
        audio.playTap();
        state.variant = btn.dataset.onlineVariant;
        syncOnlineVariantPills();
        syncTitleSetupUi();
      });
    }

    dom.btnOnlineHost.addEventListener('click', () => {
      audio.playTap();
      hostOnlineTable();
    });

    dom.formOnlineJoin.addEventListener('submit', (e) => {
      e.preventDefault();
      audio.playTap();
      joinOnlineTable(syncHiddenJoinCode());
    });

    // 5-box room code input: auto-advance, backspace, arrows & paste support
    const joinBoxes = getJoinCodeBoxes();
    joinBoxes.forEach((box, idx) => {
      box.addEventListener('input', () => {
        const clean = box.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (clean.length > 1) {
          setJoinCodeBoxes(clean);
          const focusIdx = Math.min(4, clean.length);
          if (joinBoxes[focusIdx]) joinBoxes[focusIdx].focus();
          return;
        }
        box.value = clean.slice(0, 1);
        syncHiddenJoinCode();
        if (box.value && idx < joinBoxes.length - 1) {
          joinBoxes[idx + 1].focus();
        }
      });

      box.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !box.value && idx > 0) {
          e.preventDefault();
          joinBoxes[idx - 1].value = '';
          joinBoxes[idx - 1].focus();
          syncHiddenJoinCode();
        } else if (e.key === 'ArrowLeft' && idx > 0) {
          e.preventDefault();
          joinBoxes[idx - 1].focus();
        } else if (e.key === 'ArrowRight' && idx < joinBoxes.length - 1) {
          e.preventDefault();
          joinBoxes[idx + 1].focus();
        }
      });

      box.addEventListener('paste', (e) => {
        e.preventDefault();
        const text = (e.clipboardData || window.clipboardData).getData('text') || '';
        const roomMatch = text.match(/[?&]room=([A-Za-z0-9]{5})/i);
        const extracted = roomMatch ? roomMatch[1] : text;
        setJoinCodeBoxes(extracted);
        const filled = syncHiddenJoinCode().length;
        if (joinBoxes[Math.min(4, filled)]) joinBoxes[Math.min(4, filled)].focus();
      });
    });

    if (dom.recentRoomsList) {
      dom.recentRoomsList.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-rejoin-code]');
        if (!btn) return;
        audio.playTap();
        const code = btn.dataset.rejoinCode;
        const role = btn.dataset.rejoinRole;
        const variant = btn.dataset.rejoinVariant;
        if (VARIANTS[variant]) {
          state.variant = variant;
          syncOnlineVariantPills();
        }
        setJoinCodeBoxes(code);
        if (role === 'host') {
          hostOnlineTable(code);
        } else {
          joinOnlineTable(code);
        }
      });
    }

    if (dom.btnOnlineBackBoard) {
      dom.btnOnlineBackBoard.addEventListener('click', () => {
        audio.playTap();
        switchScreen('game');
      });
    }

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

    dom.btnShareInvite.addEventListener('click', () => {
      audio.playTap();
      shareOnlineInviteLink();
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

    // Keyboard controls: AZERTY-safe Digit1-9, Arrows, A/D, Space/Enter, Q/W/E powers, U, H, N
    // Note: Never intercept Escape on CrazyGames (Quality Guidelines: Escape exits fullscreen).
    document.addEventListener('keydown', (e) => {
      const allowEsc = !platform.isCrazyGames;
      if (!dom.tutorialOverlay.hidden) {
        if (allowEsc && e.key === 'Escape') { e.preventDefault(); closeTutorial(); }
        return;
      }

      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
        if (allowEsc && e.key === 'Escape' && activeSheet) closeSheet();
        return;
      }

      if (allowEsc && e.key === 'Escape' && activeSheet) {
        e.preventDefault();
        closeSheet();
        return;
      }

      if (activeSheet || state.screen !== 'game') return;

      if (state.replay.active) {
        if (e.key === 'ArrowLeft') { e.preventDefault(); stopReplayPlayback(); renderReplayStep(state.replay.step - 1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); stopReplayPlayback(); renderReplayStep(state.replay.step + 1); }
        else if (allowEsc && e.key === 'Escape') { e.preventDefault(); exitReplayMode(); }
        return;
      }

      const code = e.code || '';
      const key = e.key;

      // AZERTY/QWERTZ/QWERTY-safe number column drop via physical e.code Digit1-Digit9 / Numpad1-Numpad9
      const digitMatch = code.match(/^(?:Digit|Numpad)([1-9])$/);
      if (digitMatch || (key >= '1' && key <= '9')) {
        const col = Number(digitMatch ? digitMatch[1] : key) - 1;
        if (col < state.cols) {
          e.preventDefault();
          previewAnim.isPointerOver = false;
          setHoveredColumn(col, false, 'keyboard');
          handleHumanColumnSelect(col);
        }
        return;
      }

      if (key === 'ArrowLeft' || code === 'KeyA') {
        e.preventDefault();
        previewAnim.isPointerOver = false;
        setHoveredColumn((state.hoveredCol - 1 + state.cols) % state.cols, true, 'keyboard');
        return;
      }

      if (key === 'ArrowRight' || code === 'KeyD') {
        e.preventDefault();
        previewAnim.isPointerOver = false;
        setHoveredColumn((state.hoveredCol + 1) % state.cols, true, 'keyboard');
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

      if (code === 'KeyQ') {
        e.preventDefault();
        togglePowerArm('bomb');
        return;
      }
      if (code === 'KeyW') {
        e.preventDefault();
        togglePowerArm('wild');
        return;
      }
      if (code === 'KeyE') {
        e.preventDefault();
        togglePowerArm('pop');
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
        if (state.mode === 'daily' && state.daily.initialBoard) {
          initRoundFromPresetBoard(state.daily.initialBoard);
          showToast('Daily puzzle reset!');
        } else if (state.status === 'won' || state.status === 'draw') {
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

  /* ==================== PWA SERVICE WORKER & POST-FIRST-WIN INSTALL BANNER ==================== */
  let deferredInstallPrompt = null;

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
    const hasFirstWin = computeAggregateStats().totalWins >= 1;

    if (dom.menuInstallApp) {
      dom.menuInstallApp.hidden = !canNative;
    }

    const banners = document.querySelectorAll('[data-pwa-banner]');
    if (!banners.length) return;

    // Show install banner ONLY on Settings & More after player's first win, remembering "Not now"
    const show = hasFirstWin && !persisted.installDismissed && !standalone && (canNative || canIos);
    banners.forEach((banner) => {
      banner.hidden = !show;
      if (!show) return;
      const sub = banner.querySelector('[data-pwa-banner-sub]');
      const installBtn = banner.querySelector('[data-pwa-install-btn]');
      if (canNative) {
        if (sub) sub.textContent = 'Play full-screen & offline from your home screen.';
        if (installBtn) installBtn.hidden = false;
      } else {
        if (sub) sub.textContent = 'Tap Share → "Add to Home Screen" for full-screen offline play.';
        if (installBtn) installBtn.hidden = true;
      }
    });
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
      // Ignore prompt errors
    }
  }

  function registerPwa() {
    if (platform.isCrazyGames) {
      updatePwaInstallUi();
      return;
    }

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      deferredInstallPrompt = event;
      updatePwaInstallUi();
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      persisted.installDismissed = true;
      savePersisted();
      updatePwaInstallUi();
      showToast('Stack Four installed!');
    });

    document.querySelectorAll('[data-pwa-install-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playTap();
        triggerPwaInstall();
      });
    });

    document.querySelectorAll('[data-pwa-dismiss-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playTap();
        persisted.installDismissed = true;
        savePersisted();
        updatePwaInstallUi();
      });
    });

    dom.menuInstallApp.addEventListener('click', () => {
      audio.playTap();
      closeSheet();
      triggerPwaInstall();
    });

    updatePwaInstallUi();

    if ('serviceWorker' in navigator) {
      const doRegister = () => {
        navigator.serviceWorker
          .register('./sw.js', { scope: './' })
          .catch(() => {});
      };
      if (document.readyState === 'complete' || document.readyState === 'interactive') {
        doRegister();
      } else {
        window.addEventListener('load', doRegister, { once: true });
      }
    }
  }

  /* ==================== URL PARAMS (?room=CODE & PWA ?action=...) ==================== */
  function handleLaunchUrlParams() {
    try {
      const params = new URLSearchParams(window.location.search);
      const room = (params.get('room') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
      if (room.length === 5 && !platform.isCrazyGames) {
        state.pendingInviteCode = room;
        setJoinCodeBoxes(room);
        updateDockBadges();
        switchTab('online');
        return true;
      }

      const showTut = params.get('tutorial');
      if (showTut === '1' || showTut === 'true') {
        switchTab('play', { updateHash: true, animate: false });
        openTutorial();
        try {
          const cleanUrl = `${window.location.pathname}#play`;
          window.history.replaceState(null, '', cleanUrl);
        } catch {
          // Ignore history error
        }
        return true;
      }

      const action = (params.get('action') || '').toLowerCase();
      if (action === 'daily') {
        startDailyPuzzle();
        return true;
      }
      if (action === 'cpu') {
        startMatch({ mode: 'cpu', difficulty: state.difficulty, variant: state.variant, resetScores: true, resetTug: true });
        return true;
      }
      if (action === 'local') {
        startMatch({ mode: 'local', variant: state.variant, resetScores: true, resetTug: true });
        return true;
      }
    } catch {
      // Ignore malformed URL params
    }
    return false;
  }

  /* ==================== VIEWPORT HEIGHT SYNC (Android/iOS PWA safe) ==================== */
  function syncAppViewportHeight() {
    const active = document.activeElement;
    const isTyping = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA');
    const candidates = [
      window.innerHeight || 0,
      document.documentElement.clientHeight || 0,
      !isTyping && window.visualViewport ? window.visualViewport.height : 0
    ].filter((v) => v > 200);
    if (candidates.length > 0) {
      const h = Math.round(Math.min(...candidates));
      dom.html.style.setProperty('--app-height', `${h}px`);
    }
    fitBoardToStage();
  }

  /* ==================== BOOT ==================== */
  function init() {
    syncAppViewportHeight();
    applySettings();
    syncTitleSetupUi();
    renderSidebarStats();
    renderTitleShortcuts();
    bindEvents();
    registerPwa();
    stageResizeObserver.observe(dom.boardStage);
    window.addEventListener('resize', syncAppViewportHeight, { passive: true });
    window.addEventListener('orientationchange', () => setTimeout(syncAppViewportHeight, 120), { passive: true });
    window.addEventListener('pageshow', syncAppViewportHeight, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        audio.stopMusic();
      } else {
        syncAppViewportHeight();
        audio.syncMusic();
      }
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncAppViewportHeight, { passive: true });
    }

    // Unlock & resume Web Audio only after a user gesture (with iOS touchend/click resume fix)
    const handleAudioGesture = () => audio.unlockFromGesture();
    window.addEventListener('pointerdown', handleAudioGesture, { passive: true });
    window.addEventListener('touchend', handleAudioGesture, { passive: true });
    window.addEventListener('click', handleAudioGesture, { passive: true });
    window.addEventListener('keydown', handleAudioGesture, { passive: true });

    // Initialize platform wrapper (CrazyGames SDK v3 on CrazyGames build; safe no-op on main domain)
    platform.loadingStart();
    platform.onMuteChange((isMuted) => {
      audio.setPlatformMuted(isMuted);
      applySettings();
    });
    platform.init().then(() => {
      const initialMute = platform.getMuteAudio();
      if (typeof initialMute === 'boolean') {
        audio.setPlatformMuted(initialMute);
        applySettings();
      }
      platform.loadingStop();
      syncGameplayState();
    });

    const launchedDirect = handleLaunchUrlParams();
    if (!launchedDirect) {
      if (platform.isCrazyGames) {
        // CrazyGames requirement: land directly in gameplay with Tabletop Tour Stage 1 + Power Stack + visual onboarding cue
        persisted.tutorialSeen = true;
        switchTab('play', { updateHash: false, animate: false });
        startTourStage(persisted.tour?.unlockedStage || 1);
      } else {
        let initialTab = parseTabFromHash();
        if (!initialTab) {
          try {
            const savedSessionTab = sessionStorage.getItem(SESSION_TAB_KEY);
            if (TABS.includes(savedSessionTab)) initialTab = savedSessionTab;
          } catch {
            // Ignore
          }
        }
        switchTab(initialTab || 'play', { updateHash: true, animate: false });
        if (!persisted.tutorialSeen) {
          openTutorial();
        }
      }
    }
    updateDockVisibility();
  }

  init();
})();
