/**
 * I18n — lightweight localization module for Jam Factory
 * Usage: await I18n.load(); then I18n.t('hub.upgrade') or I18n.getArray('quotes.happy')
 */
(function() {
'use strict';

var I18n = {
  locale: 'en',
  strings: {},
  fallback: {},

  detectLanguage: function() {
    var nav = (navigator.language || navigator.userLanguage || 'en').toLowerCase();
    if (nav.indexOf('pt-br') === 0 || nav === 'pt') return 'pt-br';
    if (nav.indexOf('zh-tw') === 0 || nav === 'zh-hant') return 'zh-tw';
    if (nav.indexOf('zh') === 0) return 'zh-cn';
    var short = nav.slice(0, 2);
    var supported = ['en','ru','de','es','fr','ja','ko','tr','it','ar','hi','id','th'];
    if (supported.indexOf(short) !== -1) return short;
    return 'en';
  },

  load: function(locale) {
    var self = this;
    this.locale = locale || this.detectLanguage();

    // Try sessionStorage cache first
    var cacheKey = 'i18n_' + this.locale;
    var enCache = sessionStorage.getItem('i18n_en');
    var locCache = sessionStorage.getItem(cacheKey);
    if (enCache && (this.locale === 'en' || locCache)) {
      this.fallback = JSON.parse(enCache);
      this.strings = this.locale === 'en' ? this.fallback : JSON.parse(locCache);
      document.documentElement.dir = this.locale === 'ar' ? 'rtl' : 'ltr';
      document.documentElement.lang = this.locale;
      return Promise.resolve();
    }

    return fetch('src/data/locales/en.json')
      .then(function(r) { return r.json(); })
      .then(function(data) {
        self.fallback = data;
        try { sessionStorage.setItem('i18n_en', JSON.stringify(data)); } catch(e) {}
        if (self.locale === 'en') {
          self.strings = data;
          return;
        }
        return fetch('src/data/locales/' + self.locale + '.json')
          .then(function(r) { return r.json(); })
          .then(function(d) {
            self.strings = d;
            try { sessionStorage.setItem(cacheKey, JSON.stringify(d)); } catch(e) {}
          })
          .catch(function() { self.strings = self.fallback; self.locale = 'en'; });
      })
      .catch(function() {
        self.strings = {}; self.fallback = {}; self.locale = 'en';
      })
      .then(function() {
        document.documentElement.dir = self.locale === 'ar' ? 'rtl' : 'ltr';
        document.documentElement.lang = self.locale;
      });
  },

  t: function(key, params) {
    var keys = key.split('.');
    var value = this._resolve(this.strings, keys);
    if (value === undefined) value = this._resolve(this.fallback, keys);
    if (value === undefined) return key;
    if (params && typeof value === 'string') {
      for (var k in params) {
        value = value.replace(new RegExp('\\{' + k + '\\}', 'g'), params[k]);
      }
    }
    return value;
  },

  getArray: function(key) {
    var keys = key.split('.');
    var value = this._resolve(this.strings, keys);
    if (!Array.isArray(value)) value = this._resolve(this.fallback, keys);
    return Array.isArray(value) ? value : [];
  },

  _resolve: function(obj, keys) {
    var v = obj;
    for (var i = 0; i < keys.length; i++) {
      if (v == null) return undefined;
      v = v[keys[i]];
    }
    return v;
  },

  applyToDOM: function() {
    var self = this;
    var els = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < els.length; i++) {
      var k = els[i].getAttribute('data-i18n');
      var txt = self.t(k);
      if (txt !== k) els[i].textContent = txt;
    }
    var phs = document.querySelectorAll('[data-i18n-placeholder]');
    for (var j = 0; j < phs.length; j++) {
      var pk = phs[j].getAttribute('data-i18n-placeholder');
      var pt = self.t(pk);
      if (pt !== pk) phs[j].placeholder = pt;
    }
  },

  getLocale: function() { return this.locale; },

  getSupportedLanguages: function() {
    return [
      { code:'en',    native:'English' },
      { code:'ru',    native:'\u0420\u0443\u0441\u0441\u043a\u0438\u0439' },
      { code:'de',    native:'Deutsch' },
      { code:'es',    native:'Espa\u00f1ol' },
      { code:'pt-br', native:'Portugu\u00eas (BR)' },
      { code:'fr',    native:'Fran\u00e7ais' },
      { code:'ja',    native:'\u65e5\u672c\u8a9e' },
      { code:'ko',    native:'\ud55c\uad6d\uc5b4' },
      { code:'tr',    native:'T\u00fcrk\u00e7e' },
      { code:'it',    native:'Italiano' },
      { code:'ar',    native:'\u0627\u0644\u0639\u0631\u0628\u064a\u0629' },
      { code:'hi',    native:'\u0939\u093f\u0928\u094d\u0926\u0940' },
      { code:'id',    native:'Bahasa Indonesia' },
      { code:'th',    native:'\u0e44\u0e17\u0e22' },
      { code:'zh-cn', native:'\u7b80\u4f53\u4e2d\u6587' },
      { code:'zh-tw', native:'\u7e41\u9ad4\u4e2d\u6587' }
    ];
  }
};

window.I18n = I18n;
})();
