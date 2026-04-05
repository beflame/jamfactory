/**
 * DailyChallenges — daily challenge system.
 * Requires GameManager to be loaded first.
 * Include via <script src="src/managers/DailyChallenges.js"></script>
 */
(function() {
  'use strict';

  var DC = {

    challengePool: [
      // === MINI-GAMES ===
      { id: 'play_any_3',       type: 'games_played',       target: 3,   reward: 80,  main: true,  icon: 'assets/hub/icon_games_trimmed.png' },
      { id: 'play_any_5',       type: 'games_played',       target: 5,   reward: 150, main: true,  icon: 'assets/hub/icon_games_trimmed.png' },
      { id: 'play_any_1',       type: 'games_played',       target: 1,   reward: 30,  main: false, icon: 'assets/hub/icon_games_trimmed.png' },
      { id: 'play_zigzag',      type: 'play_specific',   game: 'zigzag',     target: 1, reward: 40,  main: false, icon: 'assets/hub/icon_games_trimmed.png' },
      { id: 'play_jellyjump',   type: 'play_specific',   game: 'jellyjump',  target: 1, reward: 40,  main: false, icon: 'assets/hub/icon_games_trimmed.png' },
      { id: 'play_jammatch',    type: 'play_specific',   game: 'jammatch',   target: 1, reward: 40,  main: false, icon: 'assets/hub/icon_games_trimmed.png' },
      { id: 'play_beesfly',     type: 'play_specific',   game: 'beesfly',    target: 1, reward: 40,  main: false, icon: 'assets/hub/icon_games_trimmed.png' },
      { id: 'score_any_50',     type: 'score_any',       target: 50,  reward: 60,  main: false, icon: 'assets/profile/stats/icon_best.png' },
      { id: 'score_any_100',    type: 'score_any',       target: 100, reward: 120, main: true,  icon: 'assets/profile/stats/icon_best.png' },
      { id: 'score_any_200',    type: 'score_any',       target: 200, reward: 200, main: true,  icon: 'assets/profile/stats/icon_best.png' },

      // === JEMCHIK ===
      { id: 'feed_2',           type: 'feed_count',         target: 2,   reward: 40,  main: false, icon: 'assets/ui/icon_feed.png' },
      { id: 'feed_4',           type: 'feed_count',         target: 4,   reward: 100, main: true,  icon: 'assets/ui/icon_feed.png' },
      { id: 'play_jemchik_2',   type: 'play_jemchik_count', target: 2,   reward: 40,  main: false, icon: 'assets/ui/icon_play.png' },
      { id: 'sleep_jemchik',    type: 'sleep_count',        target: 1,   reward: 30,  main: false, icon: 'assets/ui/icon_sleep.png' },
      { id: 'bath_jemchik',     type: 'bath_count',         target: 1,   reward: 30,  main: false, icon: 'assets/ui/icon_bath.png' },
      { id: 'all_actions',      type: 'all_actions',        target: 1,   reward: 120, main: true,  icon: 'assets/hub/icon_jemchik_trimmed.png' },
      { id: 'make_happy',       type: 'make_happy',         target: 1,   reward: 80,  main: true,  icon: 'assets/hub/icon_jemchik_trimmed.png' },

      // === FACTORY ===
      { id: 'invest_100',       type: 'invest_amount',   target: 100, reward: 50,  main: false, icon: 'assets/hub/icon_hub_trimmed.png' },
      { id: 'invest_500',       type: 'invest_amount',   target: 500, reward: 150, main: true,  icon: 'assets/hub/icon_hub_trimmed.png' },
      { id: 'collect_coins',    type: 'collect_coins',   target: 1,   reward: 40,  main: false, icon: 'assets/hub/icon_coin.png' },
      { id: 'upgrade_factory',  type: 'upgrade_factory', target: 1,   reward: 100, main: true,  icon: 'assets/hub/icon_hub_trimmed.png' },

      // === EARN ===
      { id: 'earn_jam_200',     type: 'earn_jam',        target: 200, reward: 60,  main: false, icon: 'assets/hub/icon_jam_trimmed.png' },
      { id: 'earn_jam_500',     type: 'earn_jam',        target: 500, reward: 150, main: true,  icon: 'assets/hub/icon_jam_trimmed.png' }
    ],

    active: null,

    init: function() {
      var saved = GameManager._data.dailyChallenges;
      var today = new Date().toDateString();

      if (saved && saved.date === today) {
        this.active = saved;
      } else {
        this.generate(today);
      }
    },

    generate: function(dateStr) {
      var mainPool = this.challengePool.filter(function(c) { return c.main; });
      var bonusPool = this.challengePool.filter(function(c) { return !c.main; });

      var mainChallenge = this.pickRandom(mainPool, 1)[0];

      var filteredBonus = bonusPool.filter(function(c) { return c.type !== mainChallenge.type; });
      var bonusChallenges = this.pickRandom(filteredBonus, 2);

      var challenges = [
        this._makeActive(mainChallenge, true)
      ];
      for (var i = 0; i < bonusChallenges.length; i++) {
        challenges.push(this._makeActive(bonusChallenges[i], false));
      }

      this.active = {
        date: dateStr,
        challenges: challenges,
        allCompleted: false,
        allCompletedRewardClaimed: false
      };

      this.save();
    },

    _makeActive: function(ch, isMain) {
      var obj = {};
      for (var k in ch) obj[k] = ch[k];
      obj.progress = 0;
      obj.completed = false;
      obj.isMain = isMain;
      return obj;
    },

    pickRandom: function(pool, count) {
      var shuffled = pool.slice().sort(function() { return Math.random() - 0.5; });
      return shuffled.slice(0, count);
    },

    trackProgress: function(type, data) {
      if (!this.active) return;
      data = data || {};

      var changed = false;

      for (var i = 0; i < this.active.challenges.length; i++) {
        var ch = this.active.challenges[i];
        if (ch.completed) continue;

        var match = false;

        switch (ch.type) {
          case 'games_played':
            match = (type === 'game_complete');
            break;
          case 'play_specific':
            match = (type === 'game_complete' && data.game === ch.game);
            break;
          case 'score_any':
            if (type === 'game_complete' && (data.score || 0) >= ch.target) {
              ch.progress = ch.target;
            }
            break;
          case 'feed_count':
            match = (type === 'feed');
            break;
          case 'play_jemchik_count':
            match = (type === 'play_jemchik');
            break;
          case 'sleep_count':
            match = (type === 'sleep');
            break;
          case 'bath_count':
            match = (type === 'bath');
            break;
          case 'all_actions':
            if (type === 'feed' || type === 'play_jemchik' || type === 'sleep' || type === 'bath') {
              var actions = GameManager._data.todayActions || {};
              if (actions.feed && actions.play && actions.sleep && actions.bath) {
                ch.progress = 1;
              }
            }
            break;
          case 'make_happy':
            if (type === 'bars_updated') {
              var state = GameManager.getJemchikState();
              if (state === 'happy' || state === 'love') {
                ch.progress = 1;
              }
            }
            break;
          case 'invest_amount':
            if (type === 'invest') {
              ch.progress += (data.amount || 0);
            }
            break;
          case 'collect_coins':
            match = (type === 'collect');
            break;
          case 'upgrade_factory':
            match = (type === 'upgrade');
            break;
          case 'earn_jam':
            if (type === 'earn_jam') {
              ch.progress += (data.amount || 0);
            }
            break;
        }

        if (match) {
          ch.progress++;
        }

        if (!ch.completed && ch.progress >= ch.target) {
          ch.completed = true;
          var multiplier = GameManager.getStageMultiplier ? GameManager.getStageMultiplier() : 1;
          var reward = Math.floor(ch.reward * multiplier);
          GameManager._data.jam += reward;
          changed = true;
        }
      }

      if (!this.active.allCompleted) {
        var allDone = true;
        for (var j = 0; j < this.active.challenges.length; j++) {
          if (!this.active.challenges[j].completed) { allDone = false; break; }
        }
        if (allDone) {
          this.active.allCompleted = true;
          changed = true;
        }
      }

      if (changed) {
        this.save();
        GameManager.save();
      }
    },

    claimAllCompletedBonus: function() {
      if (!this.active || !this.active.allCompleted || this.active.allCompletedRewardClaimed) return 0;

      var multiplier = GameManager.getStageMultiplier ? GameManager.getStageMultiplier() : 1;
      var bonus = Math.floor(5 * multiplier);
      GameManager._data.coins += bonus;
      this.active.allCompletedRewardClaimed = true;
      this.save();
      GameManager.save();
      return bonus;
    },

    save: function() {
      GameManager._data.dailyChallenges = this.active;
      GameManager.save();
    },

    getChallenges: function() {
      return this.active ? this.active.challenges : [];
    },

    isAllCompleted: function() {
      return this.active ? this.active.allCompleted : false;
    },

    isBonusClaimed: function() {
      return this.active ? this.active.allCompletedRewardClaimed : false;
    }
  };

  window.DailyChallenges = DC;
})();
