/**
 * AdManager — interstitial + rewarded ads via Capacitor AdMob.
 * Lives in parent frame (index.html) where Capacitor bridge exists.
 * Iframe pages access via window.parent.AdManager.
 *
 * Interstitial: shown every 2 games at Game Over.
 * Rewarded: optional "x2 Jam!" button on Game Over screen.
 */
(function() {
  'use strict';

  var AM = {
    _plugin: null,
    initialized: false,
    gamesPlayedSinceAd: 0,
    interstitialFrequency: 2,
    _rewardCallback: null,
    _interstitialReady: false,

    // Test IDs — REPLACE WITH REAL IDS BEFORE RELEASE
    AD_IDS: {
      interstitial: 'ca-app-pub-3940256099942544/1033173712',
      rewarded: 'ca-app-pub-3940256099942544/5224354917'
    },

    init: function() {
      if (!window.Capacitor || !Capacitor.isNativePlatform()) {
        console.log('[AdManager] Not native platform, ads disabled');
        return;
      }

      var AdMob = Capacitor.Plugins.AdMob;
      if (!AdMob) {
        console.log('[AdManager] Plugin not available');
        return;
      }

      this._plugin = AdMob;
      var self = this;

      AdMob.initialize({
        initializeForTesting: true
      }).then(function() {
        self.initialized = true;
        console.log('[AdManager] Initialized');
        self.prepareInterstitial();

        // Listen for reward
        AdMob.addListener('onRewardedVideoAdReward', function() {
          console.log('[AdManager] Reward earned');
          if (self._rewardCallback) {
            self._rewardCallback();
            self._rewardCallback = null;
          }
        });
      }).catch(function(e) {
        console.error('[AdManager] Init error:', e);
      });
    },

    // === INTERSTITIAL ===

    prepareInterstitial: function() {
      if (!this.initialized || !this._plugin) return;
      var self = this;
      this._plugin.prepareInterstitial({
        adId: this.AD_IDS.interstitial,
        isTesting: true
      }).then(function() {
        self._interstitialReady = true;
      }).catch(function(e) {
        console.error('[AdManager] Prepare interstitial error:', e);
      });
    },

    onGameFinished: function() {
      this.gamesPlayedSinceAd++;
      if (this.gamesPlayedSinceAd >= this.interstitialFrequency) {
        this.gamesPlayedSinceAd = 0;
        this.showInterstitial();
      }
    },

    showInterstitial: function() {
      if (!this.initialized || !this._plugin || !this._interstitialReady) return;
      var self = this;
      this._interstitialReady = false;
      this._plugin.showInterstitial().then(function() {
        self.prepareInterstitial();
      }).catch(function(e) {
        console.error('[AdManager] Show interstitial error:', e);
        self.prepareInterstitial();
      });
    },

    // === REWARDED ===

    showRewarded: function(callback) {
      if (!this.initialized || !this._plugin) {
        // In browser — skip (no free reward)
        return;
      }

      this._rewardCallback = callback;
      var self = this;

      this._plugin.prepareRewardVideoAd({
        adId: this.AD_IDS.rewarded,
        isTesting: true
      }).then(function() {
        return self._plugin.showRewardVideoAd();
      }).catch(function(e) {
        console.error('[AdManager] Rewarded error:', e);
        self._rewardCallback = null;
      });
    },

    isAvailable: function() {
      return this.initialized;
    }
  };

  window.AdManager = AM;
})();
