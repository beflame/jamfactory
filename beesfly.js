/**
 * Bees Fly — Flappy Bird style mini-game.
 * Tap to fly the bee through flower obstacles.
 *
 * startBeesFly(canvas, onGameOver) → cleanup function
 */
function startBeesFly(canvas, onGameOver) {
  const ctx = canvas.getContext('2d');
  const _dpr = canvas._dpr || 1;
  const W = canvas.width / _dpr;
  const H = canvas.height / _dpr;
  ctx.setTransform(_dpr, 0, 0, _dpr, 0, 0);

  // ── Constants ──
  const GRAVITY      = 0.35;
  const FLAP_FORCE   = -7;
  const BASE_SPEED   = 2.5;
  const SPEED_INC    = 0.3;     // every 10 points
  const GAP_SIZE     = 140;
  const PIPE_WIDTH   = 70;
  const PIPE_SPACING = 220;    // horizontal distance between pipes
  const BEE_X        = W * 0.25;
  const BEE_SIZE     = 48;
  const HONEY_SIZE   = 32;
  const HONEY_EVERY  = 3;      // every N pipes
  const HONEY_BONUS  = 5;

  // ── Images ──
  const imgBee     = new Image(); imgBee.src     = 'assets/beesfly/bee_trimmed.png';
  const imgBg      = new Image(); imgBg.src      = 'assets/beesfly/bg_beesfly.png';
  const imgHoney   = new Image(); imgHoney.src   = 'assets/beesfly/honey_drop_trimmed.png';
  const imgPipeB1  = new Image(); imgPipeB1.src  = 'assets/beesfly/pipe_bottom1_trimmed.png';
  const imgPipeB2  = new Image(); imgPipeB2.src  = 'assets/beesfly/pipe_bottom2_trimmed.png';
  const imgJam     = new Image(); imgJam.src     = 'assets/hub/icon_jam_trimmed.png';
  const imgPanel   = new Image(); imgPanel.src   = 'assets/hub/panel_popup_trimmed.png';
  const imgBtnG    = new Image(); imgBtnG.src    = 'assets/hub/btn_green_trimmed.png';
  const imgBtnO    = new Image(); imgBtnO.src    = 'assets/hub/btn_orange_trimmed.png';

  // ── State ──
  let bee = { y: H * 0.4, vy: 0, rotation: 0 };
  let pipes = [];        // { x, gapY, scored, pipeType, hasHoney, honeyTaken }
  let score = 0;
  let alive = true;
  let started = false;
  let animFrame = null;
  let lastTime = 0;
  let bgScrollX = 0;
  let wingPhase = 0;
  let goPhase = 0, goAlpha = 0, goTimer = 0;
  let rewardClaimed = false;
  let _jamEarned = 0;
  var _adMgr = null;
  try { _adMgr = window.parent && window.parent.AdManager; } catch(e) {}

  function getSpeed() {
    return BASE_SPEED + Math.floor(score / 10) * SPEED_INC;
  }

  // ── Spawn pipe ──
  // ── Pipe color palettes (button-style) ──
  const PIPE_COLORS = [
    { top: '#FF9A3E', bot: '#E67E22', border: '#C0651A', shadow: '#B85A18' }, // orange
    { top: '#5ECE5E', bot: '#27AE60', border: '#1E8B4E', shadow: '#1A7A43' }, // green
    { top: '#5DADE2', bot: '#2E86C1', border: '#1B6FA0', shadow: '#155D8A' }, // blue
    { top: '#AF7AC5', bot: '#8E44AD', border: '#6C3483', shadow: '#5B2C6F' }, // purple
    { top: '#F1948A', bot: '#E74C3C', border: '#C0392B', shadow: '#A93226' }, // red
    { top: '#F7DC6F', bot: '#F1C40F', border: '#D4AC0D', shadow: '#B7950B' }, // yellow
  ];

  function spawnPipe(x) {
    const minGapY = 120;
    const maxGapY = H - 120 - GAP_SIZE;
    const gapY = minGapY + Math.random() * (maxGapY - minGapY);
    const pipeType = pipes.length % 2;
    const idx = pipes.length;
    const colorIdx = Math.floor(Math.random() * PIPE_COLORS.length);
    pipes.push({
      x: x,
      gapY: gapY,
      scored: false,
      pipeType: pipeType,
      colorIdx: colorIdx,
      hasHoney: (idx + 1) % HONEY_EVERY === 0,
      honeyTaken: false,
    });
  }

  // ── Init pipes ──
  function initPipes() {
    pipes = [];
    let x = W + 100;
    for (let i = 0; i < 5; i++) {
      spawnPipe(x);
      x += PIPE_SPACING;
    }
  }

  // ── Collision ──
  const HIT_INSET = 18; // shrink hitbox on each side (stem is narrow)
  function checkCollision() {
    const bx = BEE_X - BEE_SIZE / 2 + 6;  // slight inset on bee too
    const by = bee.y - BEE_SIZE / 2 + 6;
    const bw = BEE_SIZE - 12;
    const bh = BEE_SIZE - 12;

    // Floor / ceiling
    if (by + bh > H || by < 0) return true;

    for (const p of pipes) {
      const px = p.x + HIT_INSET;
      const pw = PIPE_WIDTH - HIT_INSET * 2;
      // Top pipe: from 0 to gapY
      // Bottom pipe: from gapY + GAP_SIZE to H
      if (bx + bw > px && bx < px + pw) {
        if (by < p.gapY || by + bh > p.gapY + GAP_SIZE) {
          return true;
        }
      }
    }
    return false;
  }

  // ── Input ──
  function onDown(e) {
    e.preventDefault();
    if (!alive && goPhase >= 2) { handleGO(e); return; }
    if (!alive) return;
    if (!started) { started = true; }
    // Exit button hit check
    const pos = getPos(e);
    if (started && pos.x >= 0 && pos.x <= 56 && pos.y >= 0 && pos.y <= 56) {
      cleanup();
      onGameOver(score);
      return;
    }
    if (typeof AudioManager !== 'undefined') AudioManager.playSFX('flap');
    bee.vy = FLAP_FORCE;
  }

  canvas.addEventListener('pointerdown', onDown);

  // ── Game Over UI ──
  function goL() {
    const pw = W * 0.82, hasAd = _adMgr && _adMgr.isAvailable() && !rewardClaimed;
    const ph = pw * (hasAd ? 0.95 : 0.78);
    const px = (W - pw) / 2, py = H / 2 - ph / 2 - 10;
    const bw = (pw - 56) / 2, bh = 50, g = 8;
    const by = py + ph - bh - (hasAd ? 80 : 24);
    const x2W = pw - 48, x2H = 46, x2X = px + 24, x2Y = by + bh + 12;
    return { pw, ph, px, py, bw, bh, g, by, x2W, x2H, x2X, x2Y, hasAd };
  }
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches ? e.touches[0] : e;
    return {
      x: (touch.clientX - rect.left) * (W / rect.width),
      y: (touch.clientY - rect.top) * (H / rect.height)
    };
  }
  function handleGO(e) {
    if (goPhase < 2) return;
    const pos = getPos(e);
    const L = goL();
    const rx = W / 2 - L.bw - L.g;
    if (pos.x >= rx && pos.x <= rx + L.bw && pos.y >= L.by && pos.y <= L.by + L.bh) {
      cleanup(); startBeesFly(canvas, onGameOver); return;
    }
    const hx = W / 2 + L.g;
    if (pos.x >= hx && pos.x <= hx + L.bw && pos.y >= L.by && pos.y <= L.by + L.bh) {
      cleanup(); onGameOver(score); return;
    }
    if (L.hasAd && pos.x >= L.x2X && pos.x <= L.x2X + L.x2W && pos.y >= L.x2Y && pos.y <= L.x2Y + L.x2H) {
      if (!rewardClaimed && _adMgr) { _adMgr.showRewarded(function() { GameManager.addJam(_jamEarned); rewardClaimed = true; }); }
    }
  }
  function drawBtn(x, y, w, h, colorTop, colorBot, borderColor, shadowColor) {
    rr(x, y + 4, w, h, 14); ctx.fillStyle = shadowColor; ctx.fill();
    rr(x, y, w, h - 4, 14);
    const g = ctx.createLinearGradient(x, y, x, y + h - 4);
    g.addColorStop(0, colorTop); g.addColorStop(1, colorBot);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = borderColor; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.save();
    rr(x + 6, y + 2, w - 12, (h - 4) * 0.45, 10); ctx.clip();
    const gl = ctx.createLinearGradient(x, y, x, y + (h - 4) * 0.45);
    gl.addColorStop(0, 'rgba(255,255,255,0.35)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  function drawGO() {
    const L = goL();
    const cx = W / 2;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
    rr(L.px, L.py, L.pw, L.ph, 20); ctx.fillStyle = '#FFF8EB'; ctx.fill();
    ctx.restore();

    rr(L.px, L.py, L.pw, L.ph, 20);
    ctx.strokeStyle = '#D4A06A'; ctx.lineWidth = 3; ctx.stroke();

    rr(L.px + 3, L.py + 3, L.pw - 6, L.ph - 6, 17);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();

    // Title with text-shadow
    ctx.save();
    ctx.font = '700 32px Fredoka';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#8B6340'; ctx.lineWidth = 5;
    ctx.strokeText('Game Over', cx, L.py + 48);
    ctx.fillText('Game Over', cx, L.py + 48);
    ctx.restore();

    const divY = L.py + 76;
    ctx.beginPath(); ctx.moveTo(L.px + 30, divY); ctx.lineTo(L.px + L.pw - 30, divY);
    ctx.strokeStyle = '#D4A06A'; ctx.lineWidth = 1.5; ctx.stroke();

    const scoreY = L.py + L.ph * 0.42;
    if (imgJam.complete) ctx.drawImage(imgJam, cx - 38, scoreY - 18, 36, 36);
    ctx.save();
    ctx.font = '800 42px Fredoka';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.2)'; ctx.shadowBlur = 2; ctx.shadowOffsetY = 1;
    ctx.fillStyle = '#D4A017';
    ctx.strokeStyle = '#A07D10'; ctx.lineWidth = 3;
    ctx.strokeText(score, cx + 4, scoreY);
    ctx.fillText(score, cx + 4, scoreY);
    ctx.restore();

    ctx.save();
    ctx.font = '700 15px Nunito';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8B6340';
    ctx.shadowColor = 'rgba(0,0,0,0.15)'; ctx.shadowBlur = 1; ctx.shadowOffsetY = 1;
    ctx.fillText('Score: ' + score, cx, scoreY + 42);
    ctx.restore();

    const rx = cx - L.bw - L.g / 2;
    drawBtn(rx, L.by, L.bw, L.bh, '#FF9A3E', '#E67E22', '#C0651A', '#B85A18');
    ctx.fillStyle = '#fff'; ctx.font = '800 19px Nunito'; ctx.textAlign = 'center';
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 2; ctx.shadowOffsetY = 1;
    ctx.fillText('\u0415\u0449\u0451 \u0440\u0430\u0437', rx + L.bw / 2, L.by + (L.bh - 4) / 2 + 1); ctx.restore();

    const hx = cx + L.g / 2;
    drawBtn(hx, L.by, L.bw, L.bh, '#5ECE5E', '#27AE60', '#1E8B4E', '#1A7A43');
    ctx.fillStyle = '#fff'; ctx.font = '800 19px Nunito'; ctx.textAlign = 'center';
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 2; ctx.shadowOffsetY = 1;
    ctx.fillText('\u0412 \u0445\u0430\u0431', hx + L.bw / 2, L.by + (L.bh - 4) / 2 + 1); ctx.restore();

    if (L.hasAd) {
      rr(L.x2X, L.x2Y, L.x2W, L.x2H, 12); ctx.fillStyle = 'rgba(255,179,71,0.15)'; ctx.fill();
      ctx.strokeStyle = '#FFB347'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#FF9800'; ctx.font = '700 17px Fredoka'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('\uD83C\uDFAC x2 Jam! (+' + _jamEarned + ')', L.x2X + L.x2W / 2, L.x2Y + L.x2H / 2);
    } else if (rewardClaimed) {
      ctx.fillStyle = '#4CAF50'; ctx.font = '700 15px Nunito'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('\u2705 +' + _jamEarned + ' Jam!', cx, L.by + L.bh + 28);
    }
  }

  // ── Game Loop ──
  function tick(ts) {
    if (animFrame === null) return;
    const dtMs = lastTime ? Math.min(ts - lastTime, 100) : 16.67;
    lastTime = ts;
    const dt = dtMs / 16.67; // normalize to ~60fps

    // ── UPDATE ──
    wingPhase += dt * 0.6;

    if (alive && started) {
      const speed = getSpeed();

      // Bee physics
      bee.vy += GRAVITY * dt;
      bee.y += bee.vy * dt;

      // Rotation
      if (bee.vy < -2) bee.rotation = -20 * Math.PI / 180;
      else if (bee.vy > 4) bee.rotation = 20 * Math.PI / 180;
      else bee.rotation = (bee.vy / 4) * 20 * Math.PI / 180;

      // Move pipes
      for (const p of pipes) {
        p.x -= speed * dt;
      }

      // Score
      for (const p of pipes) {
        if (!p.scored && p.x + PIPE_WIDTH < BEE_X) {
          p.scored = true;
          score += 1;
          if (typeof AudioManager !== 'undefined') AudioManager.playSFX('score');
        }
      }

      // Honey pickup
      for (const p of pipes) {
        if (p.hasHoney && !p.honeyTaken) {
          const hx = p.x + PIPE_WIDTH / 2;
          const hy = p.gapY + GAP_SIZE / 2;
          const dist = Math.hypot(BEE_X - hx, bee.y - hy);
          if (dist < (BEE_SIZE + HONEY_SIZE) / 2) {
            p.honeyTaken = true;
            score += HONEY_BONUS;
          }
        }
      }

      // Remove off-screen pipes, spawn new ones
      while (pipes.length > 0 && pipes[0].x + PIPE_WIDTH < -10) {
        pipes.shift();
      }
      if (pipes.length > 0) {
        const last = pipes[pipes.length - 1];
        if (last.x + PIPE_SPACING < W + 100) {
          spawnPipe(last.x + PIPE_SPACING);
        }
      }

      // Background scroll
      bgScrollX -= speed * dt;

      // Collision
      if (checkCollision()) {
        alive = false;
        rewardClaimed = false;
        _jamEarned = Math.max(1, Math.floor(score * 0.5 * (GameManager ? GameManager.getStageMultiplier() : 1)));
        if (_adMgr) _adMgr.onGameFinished();
        if (typeof AudioManager !== 'undefined') AudioManager.playSFX('game_over');
        goPhase = 0; goTimer = 0; goAlpha = 0;
      }
    }

    // Game over fade
    if (!alive) {
      goTimer += dt / 60;
      goAlpha += 0.05 * dt;
      if (goAlpha > 1) goAlpha = 1;
      if (goTimer > 0.5 && goAlpha >= 0.95) goPhase = 2;
    }

    // ── DRAW ──
    // Background (parallax scroll, two copies, moving right-to-left)
    if (imgBg.complete) {
      const bgW = imgBg.naturalWidth * (H / imgBg.naturalHeight);
      const scrollX = ((bgScrollX % bgW) + bgW) % bgW;
      ctx.drawImage(imgBg, scrollX - bgW, 0, bgW, H);
      ctx.drawImage(imgBg, scrollX, 0, bgW, H);
      if (scrollX + bgW < W) {
        ctx.drawImage(imgBg, scrollX + bgW, 0, bgW, H);
      }
    } else {
      ctx.fillStyle = '#87CEEB';
      ctx.fillRect(0, 0, W, H);
    }

    // Pipes — 3D button-style columns
    for (const p of pipes) {
      const col = PIPE_COLORS[p.colorIdx];
      const capH = 18; // cap at pipe end near gap
      const capExtra = 8; // cap wider than pipe body

      // Top pipe column
      const topH = p.gapY;
      if (topH > 0) {
        // Body shadow
        rr(p.x + 4, -4, PIPE_WIDTH, topH + 4, 0);
        ctx.fillStyle = col.shadow; ctx.fill();
        // Body gradient
        const gt = ctx.createLinearGradient(p.x, 0, p.x + PIPE_WIDTH, 0);
        gt.addColorStop(0, col.top); gt.addColorStop(1, col.bot);
        rr(p.x, -4, PIPE_WIDTH, topH + 4, 0);
        ctx.fillStyle = gt; ctx.fill();
        // Border
        ctx.strokeStyle = col.border; ctx.lineWidth = 2.5; ctx.stroke();
        // Gloss
        ctx.save();
        ctx.beginPath(); ctx.rect(p.x + 5, -4, PIPE_WIDTH * 0.35, topH + 4); ctx.clip();
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(p.x + 5, -4, PIPE_WIDTH * 0.35, topH + 4);
        ctx.restore();
        // Cap at bottom of top pipe
        rr(p.x - capExtra, topH - capH, PIPE_WIDTH + capExtra * 2, capH, 8);
        const gc = ctx.createLinearGradient(p.x, topH - capH, p.x + PIPE_WIDTH, topH - capH);
        gc.addColorStop(0, col.top); gc.addColorStop(1, col.bot);
        ctx.fillStyle = gc; ctx.fill();
        ctx.strokeStyle = col.border; ctx.lineWidth = 2; ctx.stroke();
      }

      // Bottom pipe column
      const botY = p.gapY + GAP_SIZE;
      const botH = H - botY;
      if (botH > 0) {
        // Body shadow
        rr(p.x + 4, botY, PIPE_WIDTH, botH + 4, 0);
        ctx.fillStyle = col.shadow; ctx.fill();
        // Body gradient
        const gb = ctx.createLinearGradient(p.x, 0, p.x + PIPE_WIDTH, 0);
        gb.addColorStop(0, col.top); gb.addColorStop(1, col.bot);
        rr(p.x, botY, PIPE_WIDTH, botH + 4, 0);
        ctx.fillStyle = gb; ctx.fill();
        ctx.strokeStyle = col.border; ctx.lineWidth = 2.5; ctx.stroke();
        // Gloss
        ctx.save();
        ctx.beginPath(); ctx.rect(p.x + 5, botY, PIPE_WIDTH * 0.35, botH + 4); ctx.clip();
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(p.x + 5, botY, PIPE_WIDTH * 0.35, botH + 4);
        ctx.restore();
        // Cap at top of bottom pipe
        rr(p.x - capExtra, botY, PIPE_WIDTH + capExtra * 2, capH, 8);
        const gc2 = ctx.createLinearGradient(p.x, botY, p.x + PIPE_WIDTH, botY);
        gc2.addColorStop(0, col.top); gc2.addColorStop(1, col.bot);
        ctx.fillStyle = gc2; ctx.fill();
        ctx.strokeStyle = col.border; ctx.lineWidth = 2; ctx.stroke();
      }

      // Honey drop
      if (p.hasHoney && !p.honeyTaken) {
        const hx = p.x + PIPE_WIDTH / 2 - HONEY_SIZE / 2;
        const hy = p.gapY + GAP_SIZE / 2 - HONEY_SIZE / 2;
        if (imgHoney.complete) {
          ctx.drawImage(imgHoney, hx, hy, HONEY_SIZE, HONEY_SIZE);
        } else {
          ctx.fillStyle = '#FFD700';
          ctx.beginPath();
          ctx.arc(hx + HONEY_SIZE / 2, hy + HONEY_SIZE / 2, HONEY_SIZE / 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Bee
    ctx.save();
    ctx.translate(BEE_X, bee.y);
    ctx.rotate(bee.rotation);
    // Wing flap animation
    const wingScale = 0.9 + 0.1 * Math.sin(wingPhase * 10);
    ctx.scale(1, wingScale);
    if (imgBee.complete) {
      ctx.drawImage(imgBee, -BEE_SIZE / 2, -BEE_SIZE / 2, BEE_SIZE, BEE_SIZE);
    } else {
      ctx.fillStyle = '#FFD700';
      ctx.beginPath();
      ctx.ellipse(0, 0, BEE_SIZE / 2, BEE_SIZE / 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#333';
      ctx.fillRect(-BEE_SIZE / 4, -BEE_SIZE / 4, BEE_SIZE / 2, 4);
      ctx.fillRect(-BEE_SIZE / 4, -BEE_SIZE / 4 + 10, BEE_SIZE / 2, 4);
    }
    ctx.restore();

    // Score display
    ctx.save();
    ctx.font = 'bold 44px Fredoka';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 4;
    ctx.strokeText(score, W / 2, 60);
    ctx.fillStyle = '#fff';
    ctx.fillText(score, W / 2, 60);
    ctx.restore();

    // Exit button
    if (started && alive) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(16, 16, 36, 36, 12);
      ctx.fillStyle = 'rgba(139,99,64,0.2)';
      ctx.fill();
      ctx.font = 'bold 20px Nunito';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#8B6340';
      ctx.fillText('\u2190', 34, 34);
      ctx.restore();
    }

    // "Tap to fly" hint
    if (!started) {
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.sin(Date.now() * 0.005) * 0.5;
      ctx.fillStyle = '#fff'; ctx.font = 'bold 22px Nunito'; ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 4;
      ctx.fillText('Tap to fly!', W / 2, H * 0.55);
      ctx.restore();
    }

    // Game Over
    if (!alive) {
      ctx.fillStyle = 'rgba(0,0,0,' + (goAlpha * 0.6) + ')';
      ctx.fillRect(0, 0, W, H);
      if (goPhase >= 2) drawGO();
    }

    animFrame = requestAnimationFrame(tick);
  }

  // ── Init ──
  initPipes();
  animFrame = requestAnimationFrame(tick);

  // ── Cleanup ──
  function cleanup() {
    if (animFrame !== null) { cancelAnimationFrame(animFrame); animFrame = null; }
    canvas.removeEventListener('pointerdown', onDown);
  }

  return cleanup;
}
