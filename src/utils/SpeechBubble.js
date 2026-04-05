/**
 * SpeechBubble — comic-style speech bubble for Jemchik
 * Uses I18n.getArray('quotes.{state}') for localized quotes.
 */
(function() {
'use strict';

function SpeechBubble(containerEl, options) {
  options = options || {};
  this.container = containerEl;
  this.bubble = null;
  this.hideTimeout = null;
  this.autoTalkTimeout = null;
  this.isVisible = false;
  this.lastQuote = '';
  this._init();
}

SpeechBubble.prototype._init = function() {
  this._createBubble();
  this._startAutoTalk();
};

SpeechBubble.prototype._createBubble = function() {
  var b = document.createElement('div');
  b.className = 'speech-bubble';
  b.style.cssText =
    'position:absolute;max-width:280px;padding:14px 18px;background:#fff;border-radius:18px;' +
    'border:2.5px solid #E8D5A8;font:700 15px/1.45 "Nunito",sans-serif;color:#5C4A2A;' +
    'box-shadow:0 3px 12px rgba(0,0,0,0.12);opacity:0;transform:scale(0.7) translateY(10px);' +
    'transition:opacity 0.3s ease,transform 0.3s cubic-bezier(0.34,1.56,0.64,1);' +
    'pointer-events:none;z-index:50;text-align:center;';

  var text = document.createElement('span');
  text.className = 'bubble-text';
  b.appendChild(text);

  // Tail border (behind)
  var tailBorder = document.createElement('div');
  tailBorder.className = 'tail-border';
  tailBorder.style.cssText =
    'position:absolute;bottom:-11px;left:50%;transform:translateX(-50%);width:0;height:0;' +
    'border-left:10px solid transparent;border-right:10px solid transparent;border-top:10px solid #E8D5A8;';
  b.appendChild(tailBorder);

  // Tail fill (white, on top)
  var tail = document.createElement('div');
  tail.className = 'tail-fill';
  tail.style.cssText =
    'position:absolute;bottom:-8px;left:50%;transform:translateX(-50%);width:0;height:0;' +
    'border-left:8px solid transparent;border-right:8px solid transparent;border-top:8px solid #fff;';
  b.appendChild(tail);

  this.bubble = b;
  this.container.appendChild(b);
};

SpeechBubble.prototype._getQuote = function(state) {
  var pool;
  if (typeof I18n !== 'undefined') {
    if (Math.random() < 0.7) {
      pool = I18n.getArray('quotes.' + state);
    }
    if (!pool || pool.length === 0) {
      pool = I18n.getArray('quotes.random');
    }
    if (!pool || pool.length === 0) {
      pool = I18n.getArray('quotes.content');
    }
  }
  if (!pool || pool.length === 0) return '...';

  var quote, attempts = 0;
  do {
    quote = pool[Math.floor(Math.random() * pool.length)];
    attempts++;
  } while (quote === this.lastQuote && pool.length > 1 && attempts < 5);

  this.lastQuote = quote;
  return quote;
};

SpeechBubble.prototype.show = function(state, anchorX, anchorY) {
  if (this.hideTimeout) clearTimeout(this.hideTimeout);
  var self = this;
  var b = this.bubble;

  var quote = this._getQuote(state);
  b.querySelector('.bubble-text').textContent = quote;

  // Position above jemchik, randomly offset left or right
  var bw = 280;
  var side = Math.random() > 0.5 ? 1 : -1;
  var offsetX = side * 30;
  var left = anchorX + offsetX - bw / 2;

  // Clamp to container
  var cw = this.container.clientWidth || 390;
  if (left < 8) left = 8;
  if (left + bw > cw - 8) left = cw - bw - 8;

  b.style.left = left + 'px';
  b.style.top = (anchorY - 20) + 'px';

  // Point tail toward jemchik
  var tailPct = Math.max(15, Math.min(85, ((anchorX - left) / bw) * 100));
  b.querySelector('.tail-fill').style.left = tailPct + '%';
  b.querySelector('.tail-border').style.left = tailPct + '%';

  requestAnimationFrame(function() {
    b.style.opacity = '1';
    b.style.transform = 'scale(1) translateY(0)';
  });

  this.isVisible = true;
  this.hideTimeout = setTimeout(function() { self.hide(); }, 3000);
};

SpeechBubble.prototype.hide = function() {
  this.bubble.style.opacity = '0';
  this.bubble.style.transform = 'scale(0.7) translateY(10px)';
  this.isVisible = false;
};

SpeechBubble.prototype._startAutoTalk = function() {
  var self = this;
  function schedule() {
    var delay = 30000 + Math.random() * 30000; // 30-60s
    self.autoTalkTimeout = setTimeout(function() {
      if (!self.isVisible) {
        var jemEl = document.getElementById('jemchik');
        if (jemEl && typeof GameManager !== 'undefined') {
          var rect = jemEl.getBoundingClientRect();
          var cRect = self.container.getBoundingClientRect();
          var cx = rect.left + rect.width / 2 - cRect.left;
          var cy = rect.top - cRect.top;
          self.show(GameManager.getJemchikState(), cx, cy);
        }
      }
      schedule();
    }, delay);
  }
  schedule();
};

SpeechBubble.prototype.destroy = function() {
  if (this.autoTalkTimeout) clearTimeout(this.autoTalkTimeout);
  if (this.hideTimeout) clearTimeout(this.hideTimeout);
  if (this.bubble && this.bubble.parentNode) this.bubble.parentNode.removeChild(this.bubble);
};

window.SpeechBubble = SpeechBubble;
})();
