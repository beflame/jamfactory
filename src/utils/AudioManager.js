/**
 * AudioManager — music & SFX for Jam Factory.
 * Requires GameManager to be loaded first.
 * Uses HTML5 Audio (no Web Audio API).
 *
 * When loaded inside an iframe (index.html shell),
 * music is proxied to the parent AudioManager so it
 * never interrupts across page navigations.
 * SFX always plays locally.
 */
(function() {
  'use strict';

  var AudioManager = {
    music: null,
    currentTrack: null,
    sfxCache: {},
    musicVolume: 0.15,
    sfxVolume: 0.6,
    unlocked: false,
    _pendingTrack: null,
    _parentAM: null,

    init: function() {
      var self = this;

      // Detect iframe — proxy music to parent's AudioManager
      if (window.parent !== window) {
        try {
          var pam = window.parent.AudioManager;
          if (pam && pam !== this) {
            this._parentAM = pam;
          }
        } catch(e) {}
      }

      // Unlock on first user interaction
      var startOnInteraction = function() {
        self.unlocked = true;
        document.removeEventListener('touchstart', startOnInteraction, true);
        document.removeEventListener('click', startOnInteraction, true);

        if (self._parentAM) {
          // Unlock parent and start its pending music
          self._parentAM.unlocked = true;
          if (self._parentAM._pendingTrack && window.parent.GameManager._data.musicEnabled) {
            self._parentAM._doPlay(self._parentAM._pendingTrack);
            self._parentAM._pendingTrack = null;
          }
        } else if (self._pendingTrack && GameManager._data.musicEnabled) {
          self._doPlay(self._pendingTrack);
          self._pendingTrack = null;
        }
      };
      document.addEventListener('touchstart', startOnInteraction, { capture: true, once: false });
      document.addEventListener('click', startOnInteraction, { capture: true, once: false });
    },

    // === MUSIC ===

    playMusic: function(trackName) {
      if (this._parentAM) {
        if (!GameManager._data.musicEnabled) return;
        // Proxy to parent — parent keeps the Audio alive across iframe navigations
        this._parentAM.playMusic(trackName);
        return;
      }

      if (!GameManager._data.musicEnabled) return;
      if (this.currentTrack === trackName) return;
      this.stopMusic();
      this.currentTrack = trackName;

      if (this.unlocked) {
        this._doPlay(trackName);
      } else {
        this._pendingTrack = trackName;
        this._doPlay(trackName);
      }
    },

    _doPlay: function(trackName, startTime) {
      var self = this;
      var m = new Audio('assets/audio/music/' + trackName + '.mp3');
      m.loop = true;
      this.music = m;

      if (startTime) {
        m.volume = this.musicVolume;
        m.currentTime = startTime;
        m.play().then(function() {
          self._pendingTrack = null;
        }).catch(function() {});
      } else {
        m.volume = 0;
        m.play().then(function() {
          self._pendingTrack = null;
          self.fadeMusic(0, self.musicVolume, 800);
        }).catch(function() {});
      }
    },

    stopMusic: function() {
      if (this._parentAM) {
        this._parentAM.stopMusic();
        return;
      }

      this._pendingTrack = null;
      if (!this.music) { this.currentTrack = null; return; }
      var m = this.music;
      this.music = null;
      this.currentTrack = null;
      this._fadeOut(m);
    },

    _fadeOut: function(m) {
      var from = m.volume;
      var start = Date.now();
      var tick = function() {
        var t = Math.min(1, (Date.now() - start) / 500);
        try { m.volume = Math.max(0, from * (1 - t)); } catch(e) {}
        if (t < 1) requestAnimationFrame(tick);
        else { m.pause(); m.src = ''; }
      };
      tick();
    },

    fadeMusic: function(from, to, duration) {
      var m = this.music;
      if (!m) return;
      var start = Date.now();
      var tick = function() {
        var t = Math.min(1, (Date.now() - start) / duration);
        try { m.volume = Math.max(0, Math.min(1, from + (to - from) * t)); } catch(e) {}
        if (t < 1) requestAnimationFrame(tick);
      };
      tick();
    },

    // === SFX ===

    playSFX: function(name) {
      if (!GameManager._data.soundEnabled) return;

      var src = 'assets/audio/sfx/sfx_' + name + '.mp3';
      var audio = this.sfxCache[name];

      if (!audio) {
        audio = new Audio(src);
        this.sfxCache[name] = audio;
      }

      audio.currentTime = 0;
      audio.volume = this.sfxVolume;
      audio.play().catch(function() {});
    },

    // === CONTROLS ===

    toggleSound: function(on) {
      GameManager._data.soundEnabled = on;
      GameManager.save();
      if (this._parentAM) {
        window.parent.GameManager._data.soundEnabled = on;
      }
    },

    toggleMusic: function(on) {
      GameManager._data.musicEnabled = on;
      GameManager.save();
      if (this._parentAM) {
        window.parent.GameManager._data.musicEnabled = on;
        if (on && this._parentAM.currentTrack) {
          this._parentAM._doPlay(this._parentAM.currentTrack);
        } else if (!on) {
          this._parentAM.stopMusic();
        }
        return;
      }
      if (on && this.currentTrack) {
        this._doPlay(this.currentTrack);
      } else if (!on) {
        this.stopMusic();
      }
    }
  };

  window.AudioManager = AudioManager;
})();
