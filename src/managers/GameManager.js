/**
 * GameManager — global singleton for all game state.
 * Include via <script src="src/managers/GameManager.js"></script>
 * Then call GameManager.load(), .checkStreak(), .updateBars()
 *
 * Economy:
 *   Jam (🍓)  — earned from mini-games & streaks. Spent on factory upgrades & investment.
 *   Coins (🪙) — produced by factory (jam→coins over time). Spent on ALL cosmetics.
 *   Jemchik actions (Feed/Play/Sleep/Bath) — FREE, no currency cost.
 */
(function() {
  'use strict';

  var STORAGE_KEY = 'jamFactory';

  var DEFAULTS = {
    jam: 0,
    coins: 0,

    streak: 1,
    lastLoginDate: null,

    factoryLevel: 1,
    factoryJamInvested: 0,
    factoryLastCollect: Date.now(),

    bestScores: { zigzag: 0, jellyjump: 0, jammatch: 0, beesfly: 0, stacktower: 0, snake: 0 },
    gamesPlayed: 0,

    selectedAvatar: 'avatar_default',
    selectedFrame: 'frame_default',
    selectedBg: 'bg_default',
    unlockedAvatars: ['avatar_default'],
    unlockedFrames: ['frame_default'],
    unlockedBgs: ['bg_default'],

    selectedHat: null,
    unlockedHats: [],

    satiety: 80,
    joy: 80,
    energy: 80,
    hygiene: 80,
    barsLastUpdate: Date.now(),

    totalFeedActions: 0,
    totalPlayActions: 0,
    totalSleepActions: 0,
    totalBathActions: 0,

    maxStreak: 0,
    jemchikStage: 1,

    dailyChallenges: null,
    todayActions: {},
    todayActionsDate: null,

    totalJamEarned: 0,
    totalCoinsEarned: 0,

    language: null,
    soundEnabled: true,
    musicEnabled: true,
    notificationsEnabled: true,
    onboardingCompleted: false
  };

  function deepCopy(val) {
    if (Array.isArray(val)) return val.slice();
    if (val && typeof val === 'object') {
      var out = {};
      for (var k in val) out[k] = val[k];
      return out;
    }
    return val;
  }

  var GM = {
    _data: null,

    // ══════════════════════════════════════
    // SAVE / LOAD
    // ══════════════════════════════════════
    _saveTimer: null,

    save: function() {
      if (this._saveTimer) return;
      var self = this;
      this._saveTimer = setTimeout(function() {
        self._saveTimer = null;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(self._data));
      }, 100);
    },

    saveNow: function() {
      if (this._saveTimer) { clearTimeout(this._saveTimer); this._saveTimer = null; }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._data));
    },

    load: function() {
      var raw = null;
      try { raw = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch(e) {}

      // Migrate from old 'jamfactory_save'
      if (!raw) {
        try {
          var old = JSON.parse(localStorage.getItem('jamfactory_save'));
          if (old) {
            raw = {};
            raw.jam = old.jam || 0;
            raw.streak = old.streak || 1;
            raw.factoryLevel = old.level || 1;
            raw.bestScores = { zigzag: old.bestScore || 0, jellyjump: 0, jammatch: 0, beesfly: 0, stacktower: 0, snake: 0 };
            if (old.bars) {
              raw.satiety = Math.round((old.bars.satiety || 0.8) * 100);
              raw.joy = Math.round((old.bars.joy || 0.5) * 100);
              raw.energy = Math.round((old.bars.energy || 0.9) * 100);
            }
          }
        } catch(e) {}
      }

      // Migrate from old 'jamfactory_profile'
      if (raw) {
        try {
          var prof = JSON.parse(localStorage.getItem('jamfactory_profile'));
          if (prof) {
            if (prof.selectedAvatar && !raw.selectedAvatar) raw.selectedAvatar = prof.selectedAvatar;
            if (prof.selectedFrame && !raw.selectedFrame)   raw.selectedFrame = prof.selectedFrame;
            if (prof.selectedBg && !raw.selectedBg)         raw.selectedBg = prof.selectedBg;
            if (prof.unlockedAvatars) raw.unlockedAvatars = prof.unlockedAvatars;
            if (prof.unlockedFrames)  raw.unlockedFrames = prof.unlockedFrames;
            if (prof.unlockedBgs)     raw.unlockedBgs = prof.unlockedBgs;
            if (prof.gamesPlayed)     raw.gamesPlayed = prof.gamesPlayed;
          }
        } catch(e) {}
      }

      // Merge with defaults
      this._data = {};
      for (var key in DEFAULTS) {
        if (raw && raw[key] !== undefined) {
          if (Array.isArray(DEFAULTS[key])) {
            this._data[key] = Array.isArray(raw[key]) ? raw[key].slice() : DEFAULTS[key].slice();
          } else if (typeof DEFAULTS[key] === 'object' && DEFAULTS[key] !== null) {
            var merged = {};
            for (var dk in DEFAULTS[key]) merged[dk] = DEFAULTS[key][dk];
            if (raw[key] && typeof raw[key] === 'object') {
              for (var rk in raw[key]) merged[rk] = raw[key][rk];
            }
            this._data[key] = merged;
          } else {
            this._data[key] = raw[key];
          }
        } else {
          this._data[key] = deepCopy(DEFAULTS[key]);
        }
      }

      this.save();
    },

    // ══════════════════════════════════════
    // CURRENCIES
    // ══════════════════════════════════════
    getJam: function()   { return this._data.jam; },
    getCoins: function() { return this._data.coins; },

    addJam: function(amount) {
      this._data.jam += amount;
      this._data.totalJamEarned = (this._data.totalJamEarned || 0) + amount;
      this.save();
    },

    spendJam: function(amount) {
      if (this._data.jam < amount) return false;
      this._data.jam -= amount;
      this.save();
      return true;
    },

    addCoins: function(amount) {
      this._data.coins += amount;
      this._data.totalCoinsEarned = (this._data.totalCoinsEarned || 0) + amount;
      this.save();
    },

    spendCoins: function(amount) {
      if (this._data.coins < amount) return false;
      this._data.coins -= amount;
      this.save();
      return true;
    },

    // ══════════════════════════════════════
    // FACTORY
    // ══════════════════════════════════════
    getFactoryLevel: function() { return this._data.factoryLevel; },
    getFactoryJamInvested: function() { return this._data.factoryJamInvested; },

    investJam: function(amount) {
      if (!this.spendJam(amount)) return false;
      this._data.factoryJamInvested += amount;
      this.save();
      if (typeof DailyChallenges !== 'undefined') DailyChallenges.trackProgress('invest', { amount: amount });
      return true;
    },

    getPendingCoins: function() {
      var now = Date.now();
      var minutesPassed = (now - this._data.factoryLastCollect) / 60000;
      var coinsPerMinute = this._data.factoryLevel * 0.1 * this.getStageMultiplier();
      var maxFromInvested = Math.floor(this._data.factoryJamInvested / 50);
      return Math.floor(Math.min(maxFromInvested, minutesPassed * coinsPerMinute));
    },

    collectCoins: function() {
      var pending = this.getPendingCoins();
      if (pending <= 0) return 0;
      this._data.coins += pending;
      this._data.totalCoinsEarned = (this._data.totalCoinsEarned || 0) + pending;
      this._data.factoryJamInvested -= pending * 50;
      this._data.factoryLastCollect = Date.now();
      this.save();
      if (typeof DailyChallenges !== 'undefined') DailyChallenges.trackProgress('collect');
      return pending;
    },

    getUpgradeCost: function() {
      return this._data.factoryLevel * 500;
    },

    getMaxFactoryLevel: function() { return 20; },

    upgradeFactory: function() {
      if (this._data.factoryLevel >= 20) return false;
      var cost = this.getUpgradeCost();
      if (!this.spendJam(cost)) return false;
      this._data.factoryLevel++;
      this.save();
      if (typeof DailyChallenges !== 'undefined') DailyChallenges.trackProgress('upgrade');
      return true;
    },

    getFactoryEpoch: function() {
      var level = this._data.factoryLevel;
      var id = level <= 5 ? 1 : level <= 10 ? 2 : level <= 15 ? 3 : 4;
      var key = 'hub.epoch' + id;
      var name = (typeof I18n !== 'undefined') ? I18n.t(key) : ['Grandma\'s Kitchen','Workshop','Factory','Mega Plant'][id - 1];
      return { id: id, name: name };
    },

    // ══════════════════════════════════════
    // JEMCHIK — FREE ACTIONS
    // ══════════════════════════════════════
    getSatiety: function() { return this._data.satiety; },
    getJoy: function()     { return this._data.joy; },
    getEnergy: function()  { return this._data.energy; },
    getHygiene: function() { return this._data.hygiene; },

    feedJemchik: function() {
      this._data.satiety = Math.min(100, this._data.satiety + 25);
      this._data.totalFeedActions = (this._data.totalFeedActions || 0) + 1;
      this.resetTodayActionsIfNeeded();
      this._data.todayActions.feed = true;
      this.save();
      if (typeof DailyChallenges !== 'undefined') {
        DailyChallenges.trackProgress('feed');
        DailyChallenges.trackProgress('bars_updated');
      }
      return true;
    },

    playWithJemchik: function() {
      this._data.joy = Math.min(100, this._data.joy + 20);
      this._data.totalPlayActions = (this._data.totalPlayActions || 0) + 1;
      this.resetTodayActionsIfNeeded();
      this._data.todayActions.play = true;
      this.save();
      if (typeof DailyChallenges !== 'undefined') {
        DailyChallenges.trackProgress('play_jemchik');
        DailyChallenges.trackProgress('bars_updated');
      }
      return true;
    },

    sleepJemchik: function() {
      this._data.energy = Math.min(100, this._data.energy + 30);
      this._data.totalSleepActions = (this._data.totalSleepActions || 0) + 1;
      this.resetTodayActionsIfNeeded();
      this._data.todayActions.sleep = true;
      this.save();
      if (typeof DailyChallenges !== 'undefined') {
        DailyChallenges.trackProgress('sleep');
        DailyChallenges.trackProgress('bars_updated');
      }
      return true;
    },

    bathJemchik: function() {
      this._data.hygiene = Math.min(100, this._data.hygiene + 30);
      this._data.totalBathActions = (this._data.totalBathActions || 0) + 1;
      this.resetTodayActionsIfNeeded();
      this._data.todayActions.bath = true;
      this.save();
      if (typeof DailyChallenges !== 'undefined') {
        DailyChallenges.trackProgress('bath');
        DailyChallenges.trackProgress('bars_updated');
      }
      return true;
    },

    // ══════════════════════════════════════
    // BARS — FAST DECAY
    // ══════════════════════════════════════
    updateBars: function() {
      var now = Date.now();
      var mins = (now - this._data.barsLastUpdate) / 60000;
      // Satiety: -1% per 3min (~5h full→0)
      this._data.satiety = Math.max(0, this._data.satiety - mins * 0.33);
      // Joy: -1% per 4min (~6.5h full→0)
      this._data.joy     = Math.max(0, this._data.joy - mins * 0.25);
      // Energy: -1% per 5min (~8h full→0)
      this._data.energy  = Math.max(0, this._data.energy - mins * 0.2);
      // Hygiene: -1% per 6min (~10h full→0)
      this._data.hygiene = Math.max(0, this._data.hygiene - mins * 0.167);
      this._data.barsLastUpdate = now;
      this.save();
      if (typeof DailyChallenges !== 'undefined') DailyChallenges.trackProgress('bars_updated');
    },

    // ══════════════════════════════════════
    // JEMCHIK STATE
    // ══════════════════════════════════════
    getJemchikState: function() {
      var s = this._data.satiety;
      var j = this._data.joy;
      var e = this._data.energy;
      var h = this._data.hygiene;
      var lowCount = [s, j, e, h].filter(function(v) { return v < 20; }).length;
      if (lowCount >= 2) return 'angry';
      if (s < 30) return 'hungry';
      if (j < 30 || h < 30) return 'sad';
      if (e < 30) return 'sleepy';
      if (s > 90 && j > 90 && e > 90 && h > 90) return 'love';
      if (s > 70 && j > 70 && e > 70 && h > 70) return 'happy';
      return 'content';
    },

    // ══════════════════════════════════════
    // STREAK
    // ══════════════════════════════════════
    getStreak: function() { return this._data.streak; },

    checkStreak: function() {
      var today = new Date().toDateString();
      if (this._data.lastLoginDate === today) return null;

      var yesterday = new Date(Date.now() - 86400000).toDateString();
      if (this._data.lastLoginDate === yesterday) {
        this._data.streak++;
      } else if (this._data.lastLoginDate !== null) {
        this._data.streak = 1;
      }
      this._data.lastLoginDate = today;

      // Update maxStreak
      if (this._data.streak > (this._data.maxStreak || 0)) {
        this._data.maxStreak = this._data.streak;
      }

      // Check evolution
      var oldStage = this._data.jemchikStage || 1;
      var newStage = this._data.maxStreak >= 21 ? 3 : this._data.maxStreak >= 7 ? 2 : 1;
      var evolved = newStage > oldStage;
      if (evolved) this._data.jemchikStage = newStage;

      // Rewards (with multiplier)
      var mult = this.getStageMultiplier();
      var jamReward = Math.floor((50 + this._data.streak * 10) * mult);
      this._data.jam += jamReward;
      this._data.totalJamEarned = (this._data.totalJamEarned || 0) + jamReward;
      var coinReward = Math.floor(this._data.streak / 3);
      if (coinReward > 0) {
        this._data.coins += coinReward;
        this._data.totalCoinsEarned = (this._data.totalCoinsEarned || 0) + coinReward;
      }

      this.save();
      return { jam: jamReward, coins: coinReward, streak: this._data.streak, evolved: evolved, newStage: newStage };
    },

    // ══════════════════════════════════════
    // EVOLUTION
    // ══════════════════════════════════════
    getMaxStreak: function() { return this._data.maxStreak || 0; },

    getJemchikStage: function() { return this._data.jemchikStage || 1; },

    getJemchikStageName: function() {
      var stage = this.getJemchikStage();
      var key = 'jemchik.stage' + stage;
      if (typeof I18n !== 'undefined') return I18n.t(key);
      return ['Jelly Drop', 'Jemchik', 'Jam Jar'][stage - 1];
    },

    getStageMultiplier: function() {
      var stage = this.getJemchikStage();
      return stage === 3 ? 1.5 : stage === 2 ? 1.25 : 1.0;
    },

    getEvolutionProgress: function() {
      var ms = this.getMaxStreak();
      var stage = this.getJemchikStage();
      if (stage >= 3) return { current: ms, target: 21, pct: 100 };
      var target = stage === 1 ? 7 : 21;
      var base = stage === 1 ? 0 : 7;
      var pct = Math.min(100, Math.round(((ms - base) / (target - base)) * 100));
      return { current: ms, target: target, pct: pct };
    },

    getDaysToNextStage: function() {
      var ms = this.getMaxStreak();
      var stage = this.getJemchikStage();
      if (stage >= 3) return 0;
      var target = stage === 1 ? 7 : 21;
      return Math.max(0, target - ms);
    },

    // ══════════════════════════════════════
    // MINI-GAMES
    // ══════════════════════════════════════
    getBestScore: function(game) {
      return this._data.bestScores[game] || 0;
    },

    updateBestScore: function(game, score) {
      if (score > (this._data.bestScores[game] || 0)) {
        this._data.bestScores[game] = score;
        this.save();
      }
    },

    getGamesPlayed: function() { return this._data.gamesPlayed; },

    incrementGamesPlayed: function() {
      this._data.gamesPlayed++;
      this.save();
    },

    onMiniGameComplete: function(gameName, score) {
      var jamEarned = Math.max(1, Math.floor(score * 0.5 * this.getStageMultiplier()));
      this._data.jam += jamEarned;
      this._data.totalJamEarned = (this._data.totalJamEarned || 0) + jamEarned;
      var isNew = score > (this._data.bestScores[gameName] || 0);
      if (isNew) this._data.bestScores[gameName] = score;
      this._data.gamesPlayed++;
      this.save();
      if (typeof DailyChallenges !== 'undefined') {
        DailyChallenges.trackProgress('game_complete', { game: gameName, score: score });
        DailyChallenges.trackProgress('earn_jam', { amount: jamEarned });
      }
      return { jamEarned: jamEarned, isNewRecord: isNew };
    },

    // ══════════════════════════════════════
    // COSMETICS — ALL COINS
    // ══════════════════════════════════════
    getSelectedAvatar: function() { return this._data.selectedAvatar; },
    getSelectedFrame: function()  { return this._data.selectedFrame; },
    getSelectedBg: function()     { return this._data.selectedBg; },
    getUnlockedAvatars: function(){ return this._data.unlockedAvatars; },
    getUnlockedFrames: function() { return this._data.unlockedFrames; },
    getUnlockedBgs: function()    { return this._data.unlockedBgs; },

    buyAvatar: function(id, price) {
      if (this._data.unlockedAvatars.indexOf(id) !== -1) return false;
      if (!this.spendCoins(price)) return false;
      this._data.unlockedAvatars.push(id);
      this.save();
      return true;
    },

    buyFrame: function(id, price) {
      if (this._data.unlockedFrames.indexOf(id) !== -1) return false;
      if (!this.spendCoins(price)) return false;
      this._data.unlockedFrames.push(id);
      this.save();
      return true;
    },

    buyBg: function(id, price) {
      if (this._data.unlockedBgs.indexOf(id) !== -1) return false;
      if (!this.spendCoins(price)) return false;
      this._data.unlockedBgs.push(id);
      this.save();
      return true;
    },

    selectAvatar: function(id) {
      if (this._data.unlockedAvatars.indexOf(id) === -1) return false;
      this._data.selectedAvatar = id;
      this.save();
      return true;
    },

    selectFrame: function(id) {
      if (this._data.unlockedFrames.indexOf(id) === -1) return false;
      this._data.selectedFrame = id;
      this.save();
      return true;
    },

    selectBg: function(id) {
      if (this._data.unlockedBgs.indexOf(id) === -1) return false;
      this._data.selectedBg = id;
      this.save();
      return true;
    },

    // Hats — COINS
    getSelectedHat: function()  { return this._data.selectedHat; },
    getUnlockedHats: function() { return this._data.unlockedHats; },

    buyHat: function(id, price) {
      if (this._data.unlockedHats.indexOf(id) !== -1) return false;
      if (!this.spendCoins(price)) return false;
      this._data.unlockedHats.push(id);
      this.save();
      return true;
    },

    selectHat: function(id) {
      if (id !== null && this._data.unlockedHats.indexOf(id) === -1) return false;
      this._data.selectedHat = id;
      this.save();
      return true;
    },

    // ══════════════════════════════════════
    // SETTINGS
    // ══════════════════════════════════════
    getLanguage: function() { return this._data.language; },
    setLanguage: function(lang) { this._data.language = lang; this.save(); },
    getSoundEnabled: function() { return this._data.soundEnabled; },
    setSoundEnabled: function(v) { this._data.soundEnabled = !!v; this.save(); },
    getMusicEnabled: function() { return this._data.musicEnabled; },
    setMusicEnabled: function(v) { this._data.musicEnabled = !!v; this.save(); },
    getNotificationsEnabled: function() { return this._data.notificationsEnabled; },
    setNotificationsEnabled: function(v) { this._data.notificationsEnabled = !!v; this.save(); },

    resetProgress: function() {
      localStorage.removeItem(STORAGE_KEY);
      this._data = null;
      this.load();
    },

    // ══════════════════════════════════════
    // DAILY ACTIONS TRACKING
    // ══════════════════════════════════════
    resetTodayActionsIfNeeded: function() {
      var today = new Date().toDateString();
      if (this._data.todayActionsDate !== today) {
        this._data.todayActions = {};
        this._data.todayActionsDate = today;
      }
    },

    // Legacy compat — petJemchik removed, but keep stub
    petJemchik: function() { return false; },
    getPetCooldown: function() { return 0; }
  };

  window.GameManager = GM;
})();
