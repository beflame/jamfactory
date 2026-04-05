/**
 * NotificationManager — local push notifications via Capacitor.
 * Must be loaded in the parent frame (index.html) where the Capacitor bridge lives.
 * Iframe pages access via window.parent.NotificationManager.
 *
 * 4 notification types:
 *   1001 — Jemchik hungry (3h after last action)
 *   1002 — Coins ready (2h after last collect)
 *   1003 — Streak reminder (20:00 today)
 *   1004 — Daily challenges (09:00 tomorrow)
 */
(function() {
  'use strict';

  var NM = {
    _plugin: null,

    init: function() {
      // Only works on native Capacitor platform
      if (!window.Capacitor || !Capacitor.isNativePlatform()) {
        console.log('[Notifications] Not native platform, skipping');
        return;
      }

      var LocalNotifications = Capacitor.Plugins.LocalNotifications;
      if (!LocalNotifications) {
        console.log('[Notifications] Plugin not available');
        return;
      }

      this._plugin = LocalNotifications;
      var self = this;

      // Request permission once
      LocalNotifications.requestPermissions().then(function(result) {
        if (result.display !== 'granted') {
          console.log('[Notifications] Permission denied');
          self._plugin = null;
          return;
        }
        // Cancel stale and reschedule
        self.refresh();
      }).catch(function(e) {
        console.error('[Notifications] Permission error:', e);
      });
    },

    cancelAll: function() {
      if (!this._plugin) return Promise.resolve();
      return this._plugin.getPending().then(function(pending) {
        if (pending.notifications.length > 0) {
          return NM._plugin.cancel(pending);
        }
      }).catch(function(e) {
        console.error('[Notifications] Cancel error:', e);
      });
    },

    scheduleAll: function() {
      if (!this._plugin) return;
      if (!GameManager._data.notificationsEnabled) return;

      var notifications = [];
      var now = new Date();

      // 1. Jemchik hungry — 3 hours from now
      var hungryTime = new Date(now.getTime() + 3 * 60 * 60 * 1000);
      notifications.push({
        id: 1001,
        title: this._t('notifications.hungryTitle', 'Jemchik is hungry!'),
        body: this._t('notifications.hungryBody', 'Your jelly pet needs you! Come feed Jemchik \uD83C\uDF53'),
        schedule: { at: hungryTime },
        sound: null,
        smallIcon: 'ic_launcher',
        iconColor: '#E85BAF'
      });

      // 2. Coins ready — 2 hours from now (only if jam invested)
      if (GameManager._data.factoryJamInvested > 0) {
        var coinsTime = new Date(now.getTime() + 2 * 60 * 60 * 1000);
        notifications.push({
          id: 1002,
          title: this._t('notifications.coinsTitle', 'Coins ready!'),
          body: this._t('notifications.coinsBody', 'Your factory produced coins! Collect them now \uD83E\uDE99'),
          schedule: { at: coinsTime },
          sound: null,
          smallIcon: 'ic_launcher',
          iconColor: '#FFB347'
        });
      }

      // 3. Streak reminder — today at 20:00 (if still in the future)
      var tonight = new Date(now);
      tonight.setHours(20, 0, 0, 0);
      if (tonight > now) {
        var streak = GameManager._data.streak || 1;
        notifications.push({
          id: 1003,
          title: this._t('notifications.streakTitle', "Don't lose your streak!"),
          body: this._tReplace(
            this._t('notifications.streakBody', 'Day {streak} streak! Open Jam Factory to keep it \uD83D\uDD25'),
            { streak: streak }
          ),
          schedule: { at: tonight },
          sound: null,
          smallIcon: 'ic_launcher',
          iconColor: '#FF9800'
        });
      }

      // 4. Daily challenges — tomorrow at 09:00
      var tomorrow9 = new Date(now);
      tomorrow9.setDate(tomorrow9.getDate() + 1);
      tomorrow9.setHours(9, 0, 0, 0);
      notifications.push({
        id: 1004,
        title: this._t('notifications.challengesTitle', 'New daily challenges!'),
        body: this._t('notifications.challengesBody', '3 fresh challenges are waiting for you! \uD83C\uDFAF'),
        schedule: { at: tomorrow9 },
        sound: null,
        smallIcon: 'ic_launcher',
        iconColor: '#4CAF50'
      });

      this._plugin.schedule({ notifications: notifications }).then(function() {
        console.log('[Notifications] Scheduled ' + notifications.length + ' notifications');
      }).catch(function(e) {
        console.error('[Notifications] Schedule error:', e);
      });
    },

    refresh: function() {
      var self = this;
      this.cancelAll().then(function() {
        if (GameManager._data.notificationsEnabled) {
          self.scheduleAll();
        }
      });
    },

    toggle: function(enabled) {
      GameManager._data.notificationsEnabled = enabled;
      GameManager.save();
      if (enabled) {
        this.refresh();
      } else {
        this.cancelAll();
      }
    },

    // Try to get localized string from I18n, fallback to default
    _t: function(key, fallback) {
      if (typeof I18n !== 'undefined' && I18n.t) {
        var val = I18n.t(key);
        if (val && val !== key) return val;
      }
      return fallback;
    },

    _tReplace: function(str, params) {
      if (!params) return str;
      for (var k in params) {
        str = str.replace('{' + k + '}', params[k]);
      }
      return str;
    }
  };

  window.NotificationManager = NM;
})();
