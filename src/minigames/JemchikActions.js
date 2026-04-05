/**
 * JemchikActions — Canvas mini-games for Jemchik care actions
 * Feed, Play, Sleep, Bath — Talking Tom style 3-5 second activities
 */
(function() {
'use strict';

var DPR = window.devicePixelRatio || 1;

// ══════════════════════════════════════
// DRAWING HELPERS
// ══════════════════════════════════════

function drawJemchik(ctx, cx, cy, size, opts) {
  opts = opts || {};
  var squish = opts.squish || 0;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1 + squish * 0.1, 1 - squish * 0.1);

  var r = size * 0.5;

  // Body — rounded triangle blob
  var grad = ctx.createRadialGradient(0, -r * 0.1, r * 0.1, 0, r * 0.1, r * 1.2);
  grad.addColorStop(0, '#FF9ED8');
  grad.addColorStop(0.5, '#E85BAF');
  grad.addColorStop(1, '#C44B99');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(0, -r * 0.85);
  ctx.quadraticCurveTo(r * 0.9, -r * 0.5, r * 0.85, r * 0.3);
  ctx.quadraticCurveTo(r * 0.6, r * 0.85, 0, r * 0.8);
  ctx.quadraticCurveTo(-r * 0.6, r * 0.85, -r * 0.85, r * 0.3);
  ctx.quadraticCurveTo(-r * 0.9, -r * 0.5, 0, -r * 0.85);
  ctx.closePath();
  ctx.fill();

  // Highlight blob
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.ellipse(-r * 0.25, -r * 0.45, r * 0.35, r * 0.22, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Eyes
  if (opts.sleeping) {
    // Closed eyes — arcs
    ctx.strokeStyle = '#2D1B4E';
    ctx.lineWidth = size * 0.03;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.08, r * 0.1, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.28, -r * 0.08, r * 0.1, 0, Math.PI);
    ctx.stroke();
  } else {
    // Open eyes
    ctx.fillStyle = '#2D1B4E';
    ctx.beginPath();
    ctx.ellipse(-r * 0.28, -r * 0.05, r * 0.1, r * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(r * 0.28, -r * 0.05, r * 0.1, r * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eye highlights
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(-r * 0.25, -r * 0.1, r * 0.04, r * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(r * 0.31, -r * 0.1, r * 0.04, r * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cheeks
  ctx.fillStyle = 'rgba(255,130,170,0.45)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.48, r * 0.15, r * 0.12, r * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(r * 0.48, r * 0.15, r * 0.12, r * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mouth
  if (opts.mouthOpen) {
    ctx.fillStyle = '#8B2252';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.25, r * 0.15, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tongue
    ctx.fillStyle = '#FF7EB3';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.32, r * 0.08, r * 0.06, 0, 0, Math.PI);
    ctx.fill();
  } else if (opts.happy) {
    ctx.strokeStyle = '#2D1B4E';
    ctx.lineWidth = size * 0.025;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, r * 0.15, r * 0.15, 0.1, Math.PI - 0.1);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#2D1B4E';
    ctx.lineWidth = size * 0.02;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, r * 0.18, r * 0.1, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }

  // Dirt spots
  if (opts.dirt) {
    for (var i = 0; i < opts.dirt.length; i++) {
      var d = opts.dirt[i];
      if (d.opacity <= 0) continue;
      ctx.fillStyle = 'rgba(101,67,33,' + d.opacity + ')';
      ctx.beginPath();
      ctx.ellipse(d.x * r, d.y * r, d.size * r, d.size * 0.7 * r, d.angle, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function spawnCSSParticle(container, emoji, x, y) {
  var el = document.createElement('div');
  el.textContent = emoji;
  el.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;font-size:24px;pointer-events:none;z-index:110;' +
    'animation:mg-float-up 0.8s ease-out forwards;';
  container.appendChild(el);
  setTimeout(function() { el.remove(); }, 800);
}

// ══════════════════════════════════════
// JemchikActions CLASS
// ══════════════════════════════════════

function JemchikActions(containerEl) {
  this.container = containerEl;
  this._active = false;
}

JemchikActions.prototype._createOverlay = function() {
  var self = this;
  this._active = true;

  // Inject keyframes once
  if (!document.getElementById('mg-keyframes')) {
    var style = document.createElement('style');
    style.id = 'mg-keyframes';
    style.textContent =
      '@keyframes mg-float-up{0%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(-80px) scale(0.5)}}' +
      '@keyframes mg-hint-pulse{0%,100%{opacity:0.7;transform:translate(-50%,0) scale(1)}50%{opacity:1;transform:translate(-50%,0) scale(1.05)}}' +
      '@keyframes mg-result-pop{0%{opacity:0;transform:translate(-50%,-50%) scale(0.8)}100%{opacity:1;transform:translate(-50%,-50%) scale(1)}}';
    document.head.appendChild(style);
  }

  var overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:100;display:flex;align-items:center;justify-content:center;';

  var wrap = document.createElement('div');
  wrap.style.cssText = 'position:relative;width:100%;max-width:430px;height:100%;overflow:hidden;';

  var canvas = document.createElement('canvas');
  var rect = wrap.getBoundingClientRect();
  // We'll size after append
  canvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;touch-action:none;';

  // HUD
  var hud = document.createElement('div');
  hud.style.cssText = 'position:absolute;top:20px;left:16px;right:16px;display:flex;align-items:center;gap:10px;z-index:105;';
  var hudLabel = document.createElement('div');
  hudLabel.style.cssText = 'font:700 16px "Fredoka",sans-serif;color:#fff;text-shadow:0 2px 4px rgba(0,0,0,0.4);white-space:nowrap;';
  var hudBarWrap = document.createElement('div');
  hudBarWrap.style.cssText = 'flex:1;height:14px;background:rgba(255,255,255,0.3);border-radius:7px;overflow:hidden;';
  var hudBarFill = document.createElement('div');
  hudBarFill.style.cssText = 'height:100%;width:0%;background:linear-gradient(90deg,#FFD700,#FFA500);border-radius:7px;transition:width 0.3s;';
  hudBarWrap.appendChild(hudBarFill);
  hud.appendChild(hudLabel);
  hud.appendChild(hudBarWrap);

  // Hint
  var hint = document.createElement('div');
  hint.style.cssText = 'position:absolute;bottom:80px;left:50%;transform:translateX(-50%);font:700 18px "Fredoka",sans-serif;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,0.5);z-index:105;white-space:nowrap;animation:mg-hint-pulse 1s infinite;pointer-events:none;';
  setTimeout(function() { hint.style.opacity = '0'; hint.style.transition = 'opacity 0.5s'; }, 2500);

  wrap.appendChild(canvas);
  wrap.appendChild(hud);
  wrap.appendChild(hint);
  overlay.appendChild(wrap);
  document.body.appendChild(overlay);

  // Size canvas
  var w = wrap.clientWidth || 390;
  var h = wrap.clientHeight || window.innerHeight;
  canvas.width = w * DPR;
  canvas.height = h * DPR;
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  var ctx = canvas.getContext('2d');
  ctx.scale(DPR, DPR);

  this._overlay = overlay;
  this._wrap = wrap;
  this._canvas = canvas;
  this._ctx = ctx;
  this._w = w;
  this._h = h;
  this._hudLabel = hudLabel;
  this._hudBarFill = hudBarFill;
  this._hint = hint;
  this._rafId = null;

  return { overlay: overlay, wrap: wrap, canvas: canvas, ctx: ctx, w: w, h: h };
};

JemchikActions.prototype._setProgress = function(pct) {
  this._hudBarFill.style.width = Math.min(100, Math.max(0, pct)) + '%';
};

JemchikActions.prototype._showResult = function(emoji, title, subtitle, callback) {
  var self = this;
  var wrap = this._wrap;

  // Dim
  var dim = document.createElement('div');
  dim.style.cssText = 'position:absolute;inset:0;background:rgba(0,0,0,0.5);z-index:106;';

  // Card
  var card = document.createElement('div');
  card.style.cssText = 'position:absolute;top:50%;left:50%;z-index:107;background:#fff;border-radius:24px;padding:30px 40px;text-align:center;' +
    'animation:mg-result-pop 0.4s cubic-bezier(0.34,1.56,0.64,1) forwards;';

  var emojiEl = document.createElement('div');
  emojiEl.style.cssText = 'font-size:64px;margin-bottom:8px;';
  emojiEl.textContent = emoji;

  var titleEl = document.createElement('div');
  titleEl.style.cssText = 'font:800 24px "Fredoka",sans-serif;color:#5C3A1E;margin-bottom:4px;';
  titleEl.textContent = title;

  var subEl = document.createElement('div');
  subEl.style.cssText = 'font:700 14px "Nunito",sans-serif;color:#8B6914;margin-bottom:16px;';
  subEl.textContent = subtitle;

  var btn = document.createElement('button');
  btn.style.cssText = 'font:700 18px "Fredoka",sans-serif;color:#fff;background:linear-gradient(180deg,#C8944A,#A0722A);border:none;border-radius:12px;padding:10px 40px;cursor:pointer;box-shadow:0 4px 0 #7A5520;';
  btn.textContent = (typeof I18n !== 'undefined' ? I18n.t('common.ok') : 'OK') + '!';
  btn.addEventListener('click', function() {
    if (callback) callback();
    self.destroy();
  });

  card.appendChild(emojiEl);
  card.appendChild(titleEl);
  card.appendChild(subEl);
  card.appendChild(btn);
  wrap.appendChild(dim);
  wrap.appendChild(card);
};

JemchikActions.prototype.destroy = function() {
  this._active = false;
  if (this._rafId) cancelAnimationFrame(this._rafId);
  if (this._overlay && this._overlay.parentNode) {
    this._overlay.parentNode.removeChild(this._overlay);
  }
  this._overlay = null;
};

// ══════════════════════════════════════
// 1. FEED
// ══════════════════════════════════════
JemchikActions.prototype.startFeed = function(callback) {
  var o = this._createOverlay();
  var self = this;
  var ctx = o.ctx, w = o.w, h = o.h;
  var GOAL = 6;
  var caught = 0;
  var squish = 0;
  var mouthOpen = 0;

  this._hudLabel.textContent = '\uD83C\uDF56 ' + (typeof I18n !== 'undefined' ? I18n.t('jemchik.feed') : 'Feed');
  this._hint.textContent = '\uD83D\uDC46 ' + (typeof I18n !== 'undefined' ? I18n.t('actions.feedHint') : 'Tap the fruits!');

  var FRUIT_EMOJIS = ['\uD83C\uDF53', '\uD83C\uDF47', '\uD83C\uDF4A', '\uD83E\uDED0', '\uD83C\uDF52', '\uD83C\uDF4E', '\uD83C\uDF51', '\uD83E\uDD5D'];
  var fruits = [];
  for (var i = 0; i < 8; i++) {
    fruits.push({
      x: 30 + Math.random() * (w - 60),
      y: -30 - Math.random() * h * 0.5,
      speed: 1.5 + Math.random() * 1.5,
      size: 28 + Math.random() * 10,
      wobble: Math.random() * Math.PI * 2,
      emoji: FRUIT_EMOJIS[Math.floor(Math.random() * FRUIT_EMOJIS.length)],
      alive: true
    });
  }

  var jemX = w / 2, jemY = h * 0.72, jemSize = w * 0.38;

  // Touch handler
  var onTap = function(e) {
    e.preventDefault();
    if (!self._active || caught >= GOAL) return;
    var rect = self._canvas.getBoundingClientRect();
    var touches = e.changedTouches || [e];
    for (var t = 0; t < touches.length; t++) {
      var tx = (touches[t].clientX || touches[t].pageX) - rect.left;
      var ty = (touches[t].clientY || touches[t].pageY) - rect.top;
      for (var i = 0; i < fruits.length; i++) {
        var f = fruits[i];
        if (!f.alive) continue;
        var dx = tx - f.x, dy = ty - f.y;
        if (dx * dx + dy * dy < (f.size + 10) * (f.size + 10)) {
          f.alive = false;
          caught++;
          squish = 1;
          mouthOpen = 12;
          if (typeof AudioManager !== 'undefined') AudioManager.playSFX('catch');
          self._setProgress((caught / GOAL) * 100);
          spawnCSSParticle(self._wrap, '\u2728', f.x, f.y);
          // Respawn
          setTimeout(function(fr) {
            fr.x = 30 + Math.random() * (w - 60);
            fr.y = -30 - Math.random() * 100;
            fr.alive = true;
            fr.emoji = FRUIT_EMOJIS[Math.floor(Math.random() * FRUIT_EMOJIS.length)];
          }.bind(null, f), 500);

          if (caught >= GOAL) {
            setTimeout(function() {
              var _t = typeof I18n !== 'undefined' ? I18n.t.bind(I18n) : function(k) { return k; };
              self._showResult('\uD83D\uDE0B', _t('actions.feedDone'), _t('actions.feedStat'), callback);
            }, 400);
          }
          break;
        }
      }
    }
  };
  self._canvas.addEventListener('touchstart', onTap, { passive: false });
  self._canvas.addEventListener('mousedown', onTap);

  // Game loop
  function loop() {
    if (!self._active) return;
    ctx.clearRect(0, 0, w, h);

    // Background gradient
    var bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#FFE4C4');
    bg.addColorStop(1, '#FFECD2');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Table
    ctx.fillStyle = '#D4A055';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.88, w * 0.45, h * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();

    // Jemchik
    if (mouthOpen > 0) mouthOpen--;
    drawJemchik(ctx, jemX, jemY, jemSize, { squish: squish, mouthOpen: mouthOpen > 0, happy: caught > 0 });
    squish *= 0.9;

    // Fruits
    var t = Date.now() * 0.003;
    for (var i = 0; i < fruits.length; i++) {
      var f = fruits[i];
      if (!f.alive) continue;
      f.y += f.speed;
      f.x += Math.sin(t + f.wobble) * 0.8;
      if (f.y > h + 40) {
        f.y = -30 - Math.random() * 60;
        f.x = 30 + Math.random() * (w - 60);
      }
      ctx.font = f.size + 'px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.emoji, f.x, f.y);
    }

    self._rafId = requestAnimationFrame(loop);
  }
  loop();
};

// ══════════════════════════════════════
// 2. PLAY (Bubbles)
// ══════════════════════════════════════
JemchikActions.prototype.startPlay = function(callback) {
  var o = this._createOverlay();
  var self = this;
  var ctx = o.ctx, w = o.w, h = o.h;
  var GOAL = 10;
  var popped = 0;

  this._hudLabel.textContent = '\u2B50 ' + (typeof I18n !== 'undefined' ? I18n.t('jemchik.play') : 'Play');
  this._hint.textContent = '\uD83D\uDC46 ' + (typeof I18n !== 'undefined' ? I18n.t('actions.playHint') : 'Pop the bubbles!');

  var COLORS = [
    ['rgba(255,150,200,0.5)', 'rgba(255,100,170,0.7)'],
    ['rgba(150,200,255,0.5)', 'rgba(100,170,255,0.7)'],
    ['rgba(255,200,100,0.5)', 'rgba(255,160,50,0.7)'],
    ['rgba(200,150,255,0.5)', 'rgba(170,100,255,0.7)'],
    ['rgba(150,255,180,0.5)', 'rgba(80,220,120,0.7)'],
    ['rgba(255,130,130,0.5)', 'rgba(255,80,80,0.7)']
  ];

  var jemX = w / 2, jemY = h * 0.55, jemSize = w * 0.35;
  var bubbles = [];
  var particles = [];
  var spawnTimer = 0;

  function makeBubble() {
    var angle = Math.random() * Math.PI * 2;
    var dist = 100 + Math.random() * (Math.min(w, h) * 0.3);
    var r = 22 + Math.random() * 20;
    var col = COLORS[Math.floor(Math.random() * COLORS.length)];
    return {
      x: jemX + Math.cos(angle) * dist,
      y: jemY + Math.sin(angle) * dist - 40,
      r: r, maxR: r, scale: 0,
      vx: (Math.random() - 0.5) * 0.3,
      vy: -0.3 - Math.random() * 0.3,
      wobbleX: Math.random() * Math.PI * 2,
      wobbleY: Math.random() * Math.PI * 2,
      color: col,
      alive: true
    };
  }

  for (var i = 0; i < 5; i++) bubbles.push(makeBubble());

  var onTap = function(e) {
    e.preventDefault();
    if (!self._active || popped >= GOAL) return;
    var rect = self._canvas.getBoundingClientRect();
    var touches = e.changedTouches || [e];
    for (var t = 0; t < touches.length; t++) {
      var tx = (touches[t].clientX || touches[t].pageX) - rect.left;
      var ty = (touches[t].clientY || touches[t].pageY) - rect.top;
      for (var i = bubbles.length - 1; i >= 0; i--) {
        var b = bubbles[i];
        if (!b.alive) continue;
        var dx = tx - b.x, dy = ty - b.y;
        if (dx * dx + dy * dy < (b.r * b.scale + 10) * (b.r * b.scale + 10)) {
          b.alive = false;
          popped++;
          if (typeof AudioManager !== 'undefined') AudioManager.playSFX('pop');
          self._setProgress((popped / GOAL) * 100);
          spawnCSSParticle(self._wrap, '\u2728', b.x, b.y);
          // Burst particles
          for (var j = 0; j < 8; j++) {
            var a = (Math.PI * 2 / 8) * j + Math.random() * 0.5;
            var spd = 2 + Math.random() * 3;
            particles.push({
              x: b.x, y: b.y,
              vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
              r: 2 + Math.random() * 3,
              life: 1,
              color: b.color[1]
            });
          }
          if (popped >= GOAL) {
            setTimeout(function() {
              var _t = typeof I18n !== 'undefined' ? I18n.t.bind(I18n) : function(k) { return k; };
              self._showResult('\uD83C\uDF89', _t('actions.playDone'), _t('actions.playStat'), callback);
            }, 400);
          }
          break;
        }
      }
    }
  };
  self._canvas.addEventListener('touchstart', onTap, { passive: false });
  self._canvas.addEventListener('mousedown', onTap);

  function loop() {
    if (!self._active) return;
    ctx.clearRect(0, 0, w, h);
    var time = Date.now() * 0.002;

    // BG
    var bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#FFF8E1');
    bg.addColorStop(0.5, '#FFF3E0');
    bg.addColorStop(1, '#FFECB3');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Jemchik
    drawJemchik(ctx, jemX, jemY, jemSize, { happy: popped > 2 });

    // Spawn
    spawnTimer++;
    if (spawnTimer > 36 && bubbles.filter(function(b) { return b.alive; }).length < 6 && popped < GOAL) {
      bubbles.push(makeBubble());
      spawnTimer = 0;
    }

    // Draw bubbles
    for (var i = 0; i < bubbles.length; i++) {
      var b = bubbles[i];
      if (!b.alive) continue;
      if (b.scale < 1) b.scale = Math.min(1, b.scale + 0.06);
      b.x += Math.sin(time + b.wobbleX) * 0.5 + b.vx;
      b.y += Math.cos(time + b.wobbleY) * 0.3 + b.vy;
      // Keep on screen
      if (b.y < -b.r * 2) { b.y = h + b.r; }
      if (b.x < -b.r) b.x = w + b.r;
      if (b.x > w + b.r) b.x = -b.r;

      var dr = b.r * b.scale;
      var grd = ctx.createRadialGradient(b.x - dr * 0.3, b.y - dr * 0.3, dr * 0.1, b.x, b.y, dr);
      grd.addColorStop(0, 'rgba(255,255,255,0.6)');
      grd.addColorStop(0.4, b.color[0]);
      grd.addColorStop(1, b.color[1]);
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(b.x, b.y, dr, 0, Math.PI * 2);
      ctx.fill();
      // Stroke
      ctx.strokeStyle = b.color[1];
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Highlight
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(b.x - dr * 0.25, b.y - dr * 0.3, dr * 0.25, dr * 0.15, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Burst particles
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.15;
      p.life -= 0.025;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    self._rafId = requestAnimationFrame(loop);
  }
  loop();
};

// ══════════════════════════════════════
// 3. SLEEP (Candles)
// ══════════════════════════════════════
JemchikActions.prototype.startSleep = function(callback) {
  var o = this._createOverlay();
  var self = this;
  var ctx = o.ctx, w = o.w, h = o.h;
  var GOAL = 5;
  var blown = 0;

  this._hudLabel.textContent = '\uD83D\uDCA4 ' + (typeof I18n !== 'undefined' ? I18n.t('jemchik.sleep') : 'Sleep');
  this._hint.textContent = '\uD83D\uDC46 ' + (typeof I18n !== 'undefined' ? I18n.t('actions.sleepHint') : 'Tap candles to blow out!');

  var jemX = w / 2, jemY = h * 0.62, jemSize = w * 0.32;

  var candles = [];
  for (var i = 0; i < 5; i++) {
    candles.push({
      x: w * 0.12 + (w * 0.76 / 4) * i,
      y: h * 0.42 + Math.sin(i * 1.2) * 12,
      lit: true,
      flicker: Math.random() * Math.PI * 2
    });
  }

  // Stars (fixed positions)
  var stars = [];
  for (var i = 0; i < 20; i++) {
    stars.push({ x: Math.random() * w, y: Math.random() * h * 0.5, r: 1 + Math.random() * 1.5, twinkle: Math.random() * Math.PI * 2 });
  }

  var zzzParticles = [];

  var onTap = function(e) {
    e.preventDefault();
    if (!self._active || blown >= GOAL) return;
    var rect = self._canvas.getBoundingClientRect();
    var touches = e.changedTouches || [e];
    for (var t = 0; t < touches.length; t++) {
      var tx = (touches[t].clientX || touches[t].pageX) - rect.left;
      var ty = (touches[t].clientY || touches[t].pageY) - rect.top;
      for (var i = 0; i < candles.length; i++) {
        var c = candles[i];
        if (!c.lit) continue;
        var dx = tx - c.x, dy = ty - (c.y - 30);
        if (dx * dx + dy * dy < 50 * 50) {
          c.lit = false;
          blown++;
          if (typeof AudioManager !== 'undefined') AudioManager.playSFX('candle');
          self._setProgress((blown / GOAL) * 100);
          spawnCSSParticle(self._wrap, '\uD83D\uDCA8', c.x, c.y - 40);
          if (blown >= GOAL) {
            setTimeout(function() {
              var _t = typeof I18n !== 'undefined' ? I18n.t.bind(I18n) : function(k) { return k; };
              self._showResult('\uD83D\uDE34', _t('actions.sleepDone'), _t('actions.sleepStat'), callback);
            }, 600);
          }
          break;
        }
      }
    }
  };
  self._canvas.addEventListener('touchstart', onTap, { passive: false });
  self._canvas.addEventListener('mousedown', onTap);

  function loop() {
    if (!self._active) return;
    ctx.clearRect(0, 0, w, h);
    var time = Date.now() * 0.003;
    var darkness = blown / GOAL;

    // BG — darkening
    var r = Math.round(40 + (1 - darkness) * 30);
    var g = Math.round(30 + (1 - darkness) * 30);
    var b2 = Math.round(80 + (1 - darkness) * 40);
    ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b2 + ')';
    ctx.fillRect(0, 0, w, h);

    // Stars
    if (darkness > 0.3) {
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var alpha = Math.min(1, (darkness - 0.3) * 2) * (0.5 + 0.5 * Math.sin(time * 2 + s.twinkle));
        ctx.fillStyle = 'rgba(255,255,220,' + alpha + ')';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Moon
    if (darkness > 0.4) {
      var moonAlpha = Math.min(1, (darkness - 0.4) * 2.5);
      ctx.fillStyle = 'rgba(255,255,200,' + moonAlpha + ')';
      ctx.beginPath();
      ctx.arc(w * 0.82, h * 0.1, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b2 + ')';
      ctx.beginPath();
      ctx.arc(w * 0.82 + 10, h * 0.1 - 5, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    // Candles
    for (var i = 0; i < candles.length; i++) {
      var c = candles[i];
      var cx2 = c.x, cy2 = c.y;
      var candleW = 14, candleH = 50;

      // Stand
      ctx.fillStyle = '#D4A546';
      ctx.beginPath();
      ctx.ellipse(cx2, cy2 + candleH / 2 + 4, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Body
      var cGrad = ctx.createLinearGradient(cx2 - candleW / 2, 0, cx2 + candleW / 2, 0);
      cGrad.addColorStop(0, '#FFF8DC');
      cGrad.addColorStop(1, '#FFEFD5');
      ctx.fillStyle = cGrad;
      ctx.fillRect(cx2 - candleW / 2, cy2 - candleH / 2, candleW, candleH);

      // Wick
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx2, cy2 - candleH / 2);
      ctx.lineTo(cx2, cy2 - candleH / 2 - 8);
      ctx.stroke();

      if (c.lit) {
        var flick = Math.sin(time * 5 + c.flicker) * 0.15;
        var flameH = 18 + flick * 10;
        var flameW = 8 + flick * 3;
        var fy = cy2 - candleH / 2 - 8;

        // Glow
        var glow = ctx.createRadialGradient(cx2, fy - flameH / 2, 2, cx2, fy - flameH / 2, 50);
        glow.addColorStop(0, 'rgba(255,200,50,0.3)');
        glow.addColorStop(1, 'rgba(255,200,50,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(cx2 - 50, fy - flameH - 30, 100, 80);

        // Outer flame
        ctx.fillStyle = '#FFB300';
        ctx.beginPath();
        ctx.moveTo(cx2 - flameW, fy);
        ctx.quadraticCurveTo(cx2 - flameW * 0.8, fy - flameH * 0.6, cx2, fy - flameH);
        ctx.quadraticCurveTo(cx2 + flameW * 0.8, fy - flameH * 0.6, cx2 + flameW, fy);
        ctx.closePath();
        ctx.fill();

        // Inner flame
        ctx.fillStyle = '#FFF176';
        ctx.beginPath();
        ctx.moveTo(cx2 - flameW * 0.5, fy);
        ctx.quadraticCurveTo(cx2 - flameW * 0.3, fy - flameH * 0.5, cx2, fy - flameH * 0.7);
        ctx.quadraticCurveTo(cx2 + flameW * 0.3, fy - flameH * 0.5, cx2 + flameW * 0.5, fy);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Jemchik
    var sleeping = blown >= Math.ceil(GOAL * 0.6);
    drawJemchik(ctx, jemX, jemY, jemSize, { sleeping: sleeping });

    // ZZZ when all done
    if (blown >= GOAL) {
      if (zzzParticles.length < 6 && Math.random() < 0.03) {
        zzzParticles.push({
          x: jemX + jemSize * 0.2,
          y: jemY - jemSize * 0.3,
          vx: 0.5 + Math.random() * 0.5,
          vy: -1 - Math.random(),
          size: 16 + Math.random() * 10,
          life: 1
        });
      }
      for (var i = zzzParticles.length - 1; i >= 0; i--) {
        var z = zzzParticles[i];
        z.x += z.vx;
        z.y += z.vy;
        z.life -= 0.012;
        if (z.life <= 0) { zzzParticles.splice(i, 1); continue; }
        ctx.globalAlpha = z.life;
        ctx.fillStyle = '#B39DDB';
        ctx.font = '700 ' + z.size + 'px "Fredoka",sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Z', z.x, z.y);
        ctx.globalAlpha = 1;
      }
    }

    self._rafId = requestAnimationFrame(loop);
  }
  loop();
};

// ══════════════════════════════════════
// 4. BATH (Scrubbing)
// ══════════════════════════════════════
JemchikActions.prototype.startBath = function(callback) {
  var o = this._createOverlay();
  var self = this;
  var ctx = o.ctx, w = o.w, h = o.h;

  this._hudLabel.textContent = '\uD83D\uDEC1 ' + (typeof I18n !== 'undefined' ? I18n.t('jemchik.bath') : 'Bath');
  this._hint.textContent = '\uD83D\uDC46 ' + (typeof I18n !== 'undefined' ? I18n.t('actions.bathHint') : 'Swipe to scrub clean!');

  var jemX = w / 2, jemY = h * 0.48, jemSize = w * 0.42;
  var jemR = jemSize * 0.5;

  // Dirt spots — relative coords
  var dirt = [];
  var totalInitialOpacity = 0;
  for (var i = 0; i < 12; i++) {
    var d = {
      x: (Math.random() - 0.5) * 1.2,
      y: (Math.random() - 0.5) * 1.0,
      size: 0.06 + Math.random() * 0.08,
      angle: Math.random() * Math.PI,
      opacity: 0.6 + Math.random() * 0.4
    };
    totalInitialOpacity += d.opacity;
    dirt.push(d);
  }

  // Decorative floating bubbles
  var decoBubbles = [];
  for (var i = 0; i < 6; i++) {
    decoBubbles.push({
      x: 30 + Math.random() * (w - 60),
      y: h * 0.65 + Math.random() * h * 0.2,
      r: 6 + Math.random() * 10,
      wobble: Math.random() * Math.PI * 2
    });
  }

  // Scrub bubbles (spawned on swipe)
  var scrubBubbles = [];
  var lastSplashTime = 0;

  var pressed = false;

  function scrubAt(tx, ty) {
    if (!self._active) return;
    // Check if near jemchik body
    var dx0 = tx - jemX, dy0 = ty - jemY;
    if (dx0 * dx0 + dy0 * dy0 > (jemR + 30) * (jemR + 30)) return;

    for (var i = 0; i < dirt.length; i++) {
      var d = dirt[i];
      if (d.opacity <= 0) continue;
      var spotX = jemX + d.x * jemR;
      var spotY = jemY + d.y * jemR;
      var sdx = tx - spotX, sdy = ty - spotY;
      if (sdx * sdx + sdy * sdy < 35 * 35) {
        d.opacity = Math.max(0, d.opacity - 0.15);
      }
    }

    // Spawn scrub bubbles
    for (var j = 0; j < 2; j++) {
      scrubBubbles.push({
        x: tx + (Math.random() - 0.5) * 20,
        y: ty,
        r: 3 + Math.random() * 5,
        vy: -1 - Math.random() * 2,
        life: 1
      });
    }

    // Update progress
    var remaining = 0;
    for (var k = 0; k < dirt.length; k++) remaining += dirt[k].opacity;
    var progress = 1 - remaining / totalInitialOpacity;
    self._setProgress(progress * 100);

    if (progress >= 0.95) {
      // Clear all dirt
      for (var k = 0; k < dirt.length; k++) dirt[k].opacity = 0;
      self._setProgress(100);
      setTimeout(function() {
        var _t = typeof I18n !== 'undefined' ? I18n.t.bind(I18n) : function(k) { return k; };
        self._showResult('\u2728', _t('actions.bathDone'), _t('actions.bathStat'), callback);
      }, 500);
    }

    var now = Date.now();
    if (typeof AudioManager !== 'undefined' && now - lastSplashTime > 300) {
      AudioManager.playSFX('splash');
      lastSplashTime = now;
    }
    spawnCSSParticle(self._wrap, '\uD83E\uDEE7', tx, ty);
  }

  var onStart = function(e) {
    e.preventDefault();
    pressed = true;
    var rect = self._canvas.getBoundingClientRect();
    var t = e.changedTouches ? e.changedTouches[0] : e;
    scrubAt(t.clientX - rect.left, t.clientY - rect.top);
  };
  var onMove = function(e) {
    e.preventDefault();
    if (!pressed) return;
    var rect = self._canvas.getBoundingClientRect();
    var t = e.changedTouches ? e.changedTouches[0] : e;
    scrubAt(t.clientX - rect.left, t.clientY - rect.top);
  };
  var onEnd = function() { pressed = false; };

  self._canvas.addEventListener('touchstart', onStart, { passive: false });
  self._canvas.addEventListener('touchmove', onMove, { passive: false });
  self._canvas.addEventListener('touchend', onEnd);
  self._canvas.addEventListener('mousedown', onStart);
  self._canvas.addEventListener('mousemove', onMove);
  self._canvas.addEventListener('mouseup', onEnd);

  function loop() {
    if (!self._active) return;
    ctx.clearRect(0, 0, w, h);
    var time = Date.now() * 0.003;

    // BG
    var bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#E3F2FD');
    bg.addColorStop(1, '#BBDEFB');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Bathtub
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.72, w * 0.42, h * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    // Water
    ctx.fillStyle = 'rgba(100,200,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.71, w * 0.38, h * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deco bubbles
    for (var i = 0; i < decoBubbles.length; i++) {
      var db = decoBubbles[i];
      var bx = db.x + Math.sin(time + db.wobble) * 5;
      var by = db.y + Math.cos(time * 0.7 + db.wobble) * 3;
      ctx.fillStyle = 'rgba(150,220,255,0.35)';
      ctx.beginPath();
      ctx.arc(bx, by, db.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(bx - db.r * 0.3, by - db.r * 0.3, db.r * 0.25, db.r * 0.15, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Jemchik with dirt
    var remaining = 0;
    for (var k = 0; k < dirt.length; k++) remaining += dirt[k].opacity;
    var progress = 1 - remaining / totalInitialOpacity;
    drawJemchik(ctx, jemX, jemY, jemSize, { happy: progress > 0.5, dirt: dirt });

    // Scrub bubbles
    for (var i = scrubBubbles.length - 1; i >= 0; i--) {
      var sb = scrubBubbles[i];
      sb.y += sb.vy;
      sb.life -= 0.03;
      if (sb.life <= 0) { scrubBubbles.splice(i, 1); continue; }
      ctx.globalAlpha = sb.life * 0.6;
      ctx.fillStyle = 'rgba(150,220,255,0.6)';
      ctx.beginPath();
      ctx.arc(sb.x, sb.y, sb.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    self._rafId = requestAnimationFrame(loop);
  }
  loop();
};

window.JemchikActions = JemchikActions;
})();
