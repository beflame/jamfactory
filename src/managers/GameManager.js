/**
 * GameManager — global singleton for all game state.
 * Include via <script src="src/managers/GameManager.js"></script>
 * Then call GameManager.load(), .checkStreak(), .updateBars()
 */
(function() {
  const STORAGE_KEY = 'jamFactory';

  const DEFAULTS = {
    jam: 0,
    coins: 0,
    streak: 1,
    lastLoginDate: null,
    factoryLevel: 1,
    factoryJamInvested: 0,
    factoryLastCollect: Date.now(),
    bestScores: { zigzag: 0, jellyjump: 0, jammatch: 0, beesfly: 0 },
    gamesPlayed: 0,

    selectedAvatar: 'avatar_builder',
    selectedFrame: 'frame_wood_light',
    selectedBg: 'bg_profile_kitchen',
    unlockedAvatars: ['avatar_builder'],
    unlockedFrames: ['frame_wood_light'],
    unlockedBgs: ['bg_profile_kitchen'],

    selectedHat: null,
    unlockedHats: [],

    satiety: 100,
    joy: 100,
    energy: 100,
    barsLastUpdate: Date.now(),
  };

  const GM = {
    // ── Internal data ──
    _data: null,

    // ══════════════════════════════════════
    // SAVE / LOAD
    // ══════════════════════════════════════
    save() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._data));
    },

    load() {
      let raw = null;
      try { raw = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch(e) {}

      // Migrate from old 'jamfactory_save' if new key doesn't exist
      if (!raw) {
        try {
          const old = JSON.parse(localStorage.getItem('jamfactory_save'));
          if (old) {
            raw = {};
            raw.jam = old.jam ?? 0;
            raw.streak = old.streak ?? 1;
            raw.factoryLevel = old.level ?? 1;
            raw.bestScores = { zigzag: old.bestScore ?? 0, jellyjump: 0, jammatch: 0, beesfly: 0 };
            // Migrate bars from 0-1 range to 0-100
            if (old.bars) {
              raw.satiety = Math.round((old.bars.satiety ?? 0.8) * 100);
              raw.joy = Math.round((old.bars.joy ?? 0.5) * 100);
              raw.energy = Math.round((old.bars.energy ?? 0.9) * 100);
            }
          }
        } catch(e) {}
      }

      // Migrate from old 'jamfactory_profile'
      if (raw) {
        try {
          const prof = JSON.parse(localStorage.getItem('jamfactory_profile'));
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
      for (const key in DEFAULTS) {
        if (raw && raw[key] !== undefined) {
          // Deep-copy arrays/objects
          if (Array.isArray(DEFAULTS[key])) {
            this._data[key] = Array.isArray(raw[key]) ? [...raw[key]] : [...DEFAULTS[key]];
          } else if (typeof DEFAULTS[key] === 'object' && DEFAULTS[key] !== null) {
            this._data[key] = { ...DEFAULTS[key], ...raw[key] };
          } else {
            this._data[key] = raw[key];
          }
        } else {
          if (Array.isArray(DEFAULTS[key])) {
            this._data[key] = [...DEFAULTS[key]];
          } else if (typeof DEFAULTS[key] === 'object' && DEFAULTS[key] !== null) {
            this._data[key] = { ...DEFAULTS[key] };
          } else {
            this._data[key] = DEFAULTS[key];
          }
        }
      }

      this.save();
    },

    // ══════════════════════════════════════
    // CURRENCIES
    // ══════════════════════════════════════
    getJam()   { return this._data.jam; },
    getCoins() { return this._data.coins; },

    addJam(amount) {
      this._data.jam += amount;
      this.save();
    },

    spendJam(amount) {
      if (this._data.jam >= amount) {
        this._data.jam -= amount;
        this.save();
        return true;
      }
      return false;
    },

    addCoins(amount) {
      this._data.coins += amount;
      this.save();
    },

    spendCoins(amount) {
      if (this._data.coins >= amount) {
        this._data.coins -= amount;
        this.save();
        return true;
      }
      return false;
    },

    // ══════════════════════════════════════
    // FACTORY
    // ══════════════════════════════════════
    getFactoryLevel() { return this._data.factoryLevel; },
    getFactoryJamInvested() { return this._data.factoryJamInvested; },

    investJam(amount) {
      if (this.spendJam(amount)) {
        this._data.factoryJamInvested += amount;
        this.save();
        return true;
      }
      return false;
    },

    getPendingCoins() {
      const now = Date.now();
      const minutesPassed = (now - this._data.factoryLastCollect) / 60000;
      const coinsPerMinute = this._data.factoryLevel * 0.1;
      const maxFromInvested = Math.floor(this._data.factoryJamInvested / 50);
      return Math.floor(Math.min(maxFromInvested, minutesPassed * coinsPerMinute));
    },

    collectCoins() {
      const pending = this.getPendingCoins();
      if (pending > 0) {
        this._data.coins += pending;
        this._data.factoryJamInvested -= pending * 50;
        this._data.factoryLastCollect = Date.now();
        this.save();
      }
      return pending;
    },

    upgradeFactory() {
      const cost = this.getUpgradeCost();
      if (this.spendJam(cost)) {
        this._data.factoryLevel++;
        this.save();
        return true;
      }
      return false;
    },

    getUpgradeCost() {
      return this._data.factoryLevel * 500;
    },

    // ══════════════════════════════════════
    // JEMCHIK BARS
    // ══════════════════════════════════════
    getSatiety() { return this._data.satiety; },
    getJoy()     { return this._data.joy; },
    getEnergy()  { return this._data.energy; },

    feedJemchik() {
      if (this.spendCoins(5)) {
        this._data.satiety = Math.min(100, this._data.satiety + 25);
        this.save();
        return true;
      }
      return false;
    },

    playWithJemchik() {
      if (this.spendCoins(3)) {
        this._data.joy = Math.min(100, this._data.joy + 20);
        this.save();
        return true;
      }
      return false;
    },

    updateBars() {
      const now = Date.now();
      const mins = (now - this._data.barsLastUpdate) / 60000;
      this._data.satiety = Math.max(0, this._data.satiety - mins * 0.1);
      this._data.joy     = Math.max(0, this._data.joy - mins * 0.15);
      this._data.energy  = Math.min(100, this._data.energy + mins * 0.2);
      this._data.barsLastUpdate = now;
      this.save();
    },

    // ══════════════════════════════════════
    // STREAK
    // ══════════════════════════════════════
    getStreak() { return this._data.streak; },

    checkStreak() {
      const today = new Date().toDateString();
      if (this._data.lastLoginDate !== today) {
        const yesterday = new Date(Date.now() - 86400000).toDateString();
        if (this._data.lastLoginDate === yesterday) {
          this._data.streak++;
        } else if (this._data.lastLoginDate !== null) {
          this._data.streak = 1;
        }
        this._data.lastLoginDate = today;
        this.save();
      }
    },

    // ══════════════════════════════════════
    // BEST SCORES
    // ══════════════════════════════════════
    getBestScore(game) {
      return this._data.bestScores[game] || 0;
    },

    updateBestScore(game, score) {
      if (score > (this._data.bestScores[game] || 0)) {
        this._data.bestScores[game] = score;
        this.save();
      }
    },

    // ══════════════════════════════════════
    // GAMES PLAYED
    // ══════════════════════════════════════
    getGamesPlayed() { return this._data.gamesPlayed; },

    incrementGamesPlayed() {
      this._data.gamesPlayed++;
      this.save();
    },

    // ══════════════════════════════════════
    // PROFILE — AVATARS, FRAMES, BGS (jam)
    // ══════════════════════════════════════
    getSelectedAvatar() { return this._data.selectedAvatar; },
    getSelectedFrame()  { return this._data.selectedFrame; },
    getSelectedBg()     { return this._data.selectedBg; },
    getUnlockedAvatars(){ return this._data.unlockedAvatars; },
    getUnlockedFrames() { return this._data.unlockedFrames; },
    getUnlockedBgs()    { return this._data.unlockedBgs; },

    buyAvatar(id, price) {
      if (this.spendJam(price)) {
        if (!this._data.unlockedAvatars.includes(id)) this._data.unlockedAvatars.push(id);
        this._data.selectedAvatar = id;
        this.save();
        return true;
      }
      return false;
    },

    buyFrame(id, price) {
      if (this.spendJam(price)) {
        if (!this._data.unlockedFrames.includes(id)) this._data.unlockedFrames.push(id);
        this._data.selectedFrame = id;
        this.save();
        return true;
      }
      return false;
    },

    buyBg(id, price) {
      if (this.spendJam(price)) {
        if (!this._data.unlockedBgs.includes(id)) this._data.unlockedBgs.push(id);
        this._data.selectedBg = id;
        this.save();
        return true;
      }
      return false;
    },

    selectAvatar(id) {
      if (this._data.unlockedAvatars.includes(id)) {
        this._data.selectedAvatar = id;
        this.save();
        return true;
      }
      return false;
    },

    selectFrame(id) {
      if (this._data.unlockedFrames.includes(id)) {
        this._data.selectedFrame = id;
        this.save();
        return true;
      }
      return false;
    },

    selectBg(id) {
      if (this._data.unlockedBgs.includes(id)) {
        this._data.selectedBg = id;
        this.save();
        return true;
      }
      return false;
    },

    // ══════════════════════════════════════
    // HATS (coins)
    // ══════════════════════════════════════
    getSelectedHat()  { return this._data.selectedHat; },
    getUnlockedHats() { return this._data.unlockedHats; },

    buyHat(id, price) {
      if (this.spendCoins(price)) {
        if (!this._data.unlockedHats.includes(id)) this._data.unlockedHats.push(id);
        this._data.selectedHat = id;
        this.save();
        return true;
      }
      return false;
    },

    selectHat(id) {
      if (this._data.unlockedHats.includes(id)) {
        this._data.selectedHat = id;
        this.save();
        return true;
      }
      return false;
    },
  };

  window.GameManager = GM;
})();
