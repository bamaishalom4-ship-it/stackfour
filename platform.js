/* ==========================================================================
   Stack Four — Platform Wrapper (CrazyGames SDK v3)
   No-ops safely on the main Vercel build or if the SDK is missing/fails.
   ========================================================================== */

(() => {
  'use strict';

  const isCrazyGames = window.__STACKFOUR_PLATFORM__ === 'crazygames';
  const params = (() => {
    try {
      return new URLSearchParams(window.location.search);
    } catch {
      return new URLSearchParams();
    }
  })();
  const useLocalSdk = params.get('useLocalSdk') === 'true';
  const debugLog = (...args) => {
    if (isCrazyGames || useLocalSdk) {
      console.log('[CrazyGames]', ...args);
    }
  };

  let initPromise = null;
  let sdkReady = false;
  let gameplayActive = false;
  let sdkGameplaySent = false;
  let loadingActive = false;
  let sdkLoadingSent = false;
  let adActive = false;
  let currentMute = null;
  const muteListeners = new Set();

  function getSdk() {
    if (!isCrazyGames && !useLocalSdk) return null;
    return window.CrazyGames && window.CrazyGames.SDK ? window.CrazyGames.SDK : null;
  }

  function dispatchGameplayStart() {
    const sdk = getSdk();
    if (!sdk || !sdkReady || sdkGameplaySent) return;
    try {
      if (sdk.game && typeof sdk.game.gameplayStart === 'function') {
        sdk.game.gameplayStart();
        sdkGameplaySent = true;
      }
    } catch {
      // Safe no-op
    }
  }

  function dispatchGameplayStop() {
    const sdk = getSdk();
    if (!sdk || !sdkReady || !sdkGameplaySent) return;
    try {
      if (sdk.game && typeof sdk.game.gameplayStop === 'function') {
        sdk.game.gameplayStop();
        sdkGameplaySent = false;
      }
    } catch {
      // Safe no-op
    }
  }

  function loadingStart() {
    loadingActive = true;
    if (!isCrazyGames && !useLocalSdk) return;
    const sdk = getSdk();
    if (!sdk || !sdkReady || sdkLoadingSent) return;
    try {
      if (sdk.game && typeof sdk.game.loadingStart === 'function') {
        sdk.game.loadingStart();
        sdkLoadingSent = true;
        debugLog('game.loadingStart()');
      }
    } catch {
      // Safe no-op
    }
  }

  function loadingStop() {
    loadingActive = false;
    if (!isCrazyGames && !useLocalSdk) return;
    const sdk = getSdk();
    if (!sdk || !sdkReady || !sdkLoadingSent) return;
    try {
      if (sdk.game && typeof sdk.game.loadingStop === 'function') {
        sdk.game.loadingStop();
        sdkLoadingSent = false;
        debugLog('game.loadingStop()');
      }
    } catch {
      // Safe no-op
    }
  }

  function happytime() {
    if (!isCrazyGames && !useLocalSdk) return;
    const sdk = getSdk();
    if (!sdk || !sdkReady) return;
    try {
      if (sdk.game && typeof sdk.game.happytime === 'function') {
        sdk.game.happytime();
        debugLog('game.happytime()');
      }
    } catch {
      // Safe no-op
    }
  }

  function notifyMuteListeners(isMuted) {
    const val = Boolean(isMuted);
    if (currentMute === val) return;
    currentMute = val;
    muteListeners.forEach((cb) => {
      try {
        cb(val);
      } catch {
        // Isolate listener errors
      }
    });
  }

  async function init() {
    if (initPromise) return initPromise;

    initPromise = (async () => {
      if (!isCrazyGames && !useLocalSdk) {
        return false;
      }

      const sdk = getSdk();
      if (!sdk) {
        debugLog('SDK unavailable; running in safe no-op mode.');
        return false;
      }

      try {
        if (typeof sdk.init === 'function') {
          await sdk.init();
        }
        sdkReady = true;
        debugLog('SDK.init() complete', { environment: sdk.environment || (useLocalSdk ? 'local' : 'unknown') });

        // Read initial mute setting
        try {
          const settings = sdk.game && sdk.game.settings;
          if (settings && typeof settings.muteAudio === 'boolean') {
            debugLog('Initial muteAudio setting:', settings.muteAudio);
            notifyMuteListeners(settings.muteAudio);
          }
        } catch {
          // Ignore settings read errors
        }

        // Listen for runtime mute setting changes
        try {
          if (sdk.game && typeof sdk.game.addSettingsChangeListener === 'function') {
            sdk.game.addSettingsChangeListener((newSettings) => {
              if (newSettings && typeof newSettings.muteAudio === 'boolean') {
                debugLog('Settings changed muteAudio:', newSettings.muteAudio);
                notifyMuteListeners(newSettings.muteAudio);
              }
            });
          }
        } catch {
          // Ignore listener attach errors
        }

        // Flush loadingStart if still loading, else flush gameplayStart
        if (loadingActive && !sdkLoadingSent) {
          loadingStart();
        }
        if (gameplayActive && !adActive && !sdkGameplaySent) {
          debugLog('game.gameplayStart() (post-init flush)');
          dispatchGameplayStart();
        }

        return true;
      } catch (err) {
        debugLog('SDK.init() failed safely:', err && err.message ? err.message : err);
        sdkReady = false;
        return false;
      }
    })();

    return initPromise;
  }

  function gameplayStart() {
    if (adActive) return;
    const wasActive = gameplayActive;
    gameplayActive = true;

    if (!isCrazyGames && !useLocalSdk) return;
    if (!wasActive) {
      debugLog('game.gameplayStart()');
    }
    dispatchGameplayStart();
  }

  function gameplayStop() {
    const wasActive = gameplayActive;
    gameplayActive = false;

    if (!isCrazyGames && !useLocalSdk) return;
    if (wasActive) {
      debugLog('game.gameplayStop()');
    }
    dispatchGameplayStop();
  }

  function requestMidgameAd({ onAdStarted, onAdFinished } = {}) {
    if (!isCrazyGames && !useLocalSdk) {
      return Promise.resolve({ shown: false, reason: 'not-crazygames' });
    }

    gameplayStop();

    const sdk = getSdk();
    if (!sdk || !sdkReady || !sdk.ad || typeof sdk.ad.requestAd !== 'function') {
      debugLog('ad.requestAd("midgame") skipped (SDK unavailable)');
      return Promise.resolve({ shown: false, reason: 'sdk-unavailable' });
    }

    if (adActive) {
      return Promise.resolve({ shown: false, reason: 'ad-already-active' });
    }

    return new Promise((resolve) => {
      let settled = false;
      let started = false;

      const finish = (shown, reason) => {
        if (settled) return;
        settled = true;
        clearTimeout(safetyTimer);
        if (adActive || started) {
          adActive = false;
          try {
            if (typeof onAdFinished === 'function') onAdFinished();
          } catch {
            // Ignore restore errors
          }
        }
        resolve({ shown, reason });
      };

      // Never allow a broken ad callback to freeze the game
      const safetyTimer = setTimeout(() => {
        debugLog('ad.requestAd("midgame") safety timeout');
        finish(false, 'timeout');
      }, 12000);

      try {
        debugLog('ad.requestAd("midgame")');
        sdk.ad.requestAd('midgame', {
          adStarted: () => {
            started = true;
            adActive = true;
            clearTimeout(safetyTimer);
            debugLog('midgame adStarted');
            try {
              if (typeof onAdStarted === 'function') onAdStarted();
            } catch {
              // Ignore mute errors
            }
          },
          adFinished: () => {
            debugLog('midgame adFinished');
            finish(true, 'finished');
          },
          adError: (error) => {
            debugLog('midgame adError:', error && error.code ? error.code : error);
            finish(false, 'error');
          }
        });
      } catch (err) {
        debugLog('ad.requestAd("midgame") threw safely:', err && err.message ? err.message : err);
        finish(false, 'exception');
      }
    });
  }

  function onMuteChange(callback) {
    if (typeof callback !== 'function') return () => {};
    muteListeners.add(callback);
    if (currentMute !== null) {
      try {
        callback(currentMute);
      } catch {
        // Ignore
      }
    }
    return () => muteListeners.delete(callback);
  }

  window.StackFourPlatform = {
    isCrazyGames,
    useLocalSdk,
    init,
    loadingStart,
    loadingStop,
    gameplayStart,
    gameplayStop,
    happytime,
    requestMidgameAd,
    onMuteChange,
    getMuteAudio: () => currentMute,
    isAdActive: () => adActive
  };
})();
