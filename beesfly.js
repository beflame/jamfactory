/**
 * Bees Fly — Flappy Bird style mini-game.
 * Tap to fly the bee through flower obstacles.
 *
 * startBeesFly(canvas, onGameOver) → cleanup function
 */
function startBeesFly(canvas, onGameOver) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;   // 390
  const H = canvas.height;  // 844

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

  function getSpeed() {
    return BASE_SPEED + Math.floor(score / 10) * SPEED_INC;
  }

  // ── Spawn pipe ──
  function spawnPipe(x) {
    const minGapY = 120;
    const maxGapY = H - 120 - GAP_SIZE;
    const gapY = minGapY + Math.random() * (maxGapY - minGapY);
    const pipeType = pipes.length % 2;
    const idx = pipes.length;
    pipes.push({
      x: x,
      gapY: gapY,
      scored: false,
      pipeType: pipeType,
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
    bee.vy = FLAP_FORCE;
  }

  canvas.addEventListener('pointerdown', onDown);

  // ── Game Over UI ──
  function goL() {
    const pw = W * 0.82, ph = pw * 0.52;
    const px = (W - pw) / 2, py = H / 2 - ph / 2 - 20;
    return { pw, ph, px, py, bw: 140, bh: 46, g: 8, by: py + ph + 12 };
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
      cleanup(); onGameOver(score);
    }
  }
  function drawGO() {
    const L = goL();
    if (imgPanel.complete) {
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 20;
      ctx.drawImage(imgPanel, L.px, L.py, L.pw, L.ph); ctx.restore();
    } else {
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 20;
      rr(L.px, L.py, L.pw, L.ph, 20);
      const g = ctx.createLinearGradient(L.px, L.py, L.px, L.py + L.ph);
      g.addColorStop(0, '#f5e6d0'); g.addColorStop(1, '#d4b896');
      ctx.fillStyle = g; ctx.fill(); ctx.restore();
    }
    const ct = L.py + L.ph * 0.15, ch = L.ph * 0.7;
    ctx.fillStyle = '#4a2000'; ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Game Over', W / 2, ct + ch * 0.15);
    if (imgJam.complete) ctx.drawImage(imgJam, W / 2 - 55, ct + ch * 0.5 - 17, 34, 34);
    ctx.fillStyle = '#7B2060'; ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'left'; ctx.fillText(score, W / 2 - 13, ct + ch * 0.5 + 2);
    // Buttons
    const rx = W / 2 - L.bw - L.g;
    if (imgBtnO.complete) ctx.drawImage(imgBtnO, rx, L.by, L.bw, L.bh);
    else { rr(rx, L.by, L.bw, L.bh, 12); ctx.fillStyle = '#e8832a'; ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
    ctx.save(); ctx.shadowColor = 'rgba(100,30,0,0.6)'; ctx.shadowBlur = 2; ctx.shadowOffsetY = 1;
    ctx.fillText('\u0415\u0449\u0451 \u0440\u0430\u0437', rx + L.bw / 2, L.by + L.bh / 2 + 1); ctx.restore();
    const hx = W / 2 + L.g;
    if (imgBtnG.complete) ctx.drawImage(imgBtnG, hx, L.by, L.bw, L.bh);
    else { rr(hx, L.by, L.bw, L.bh, 12); ctx.fillStyle = '#4caf50'; ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
    ctx.save(); ctx.shadowColor = 'rgba(0,60,0,0.6)'; ctx.shadowBlur = 2; ctx.shadowOffsetY = 1;
    ctx.fillText('\u0412 \u0445\u0430\u0431', hx + L.bw / 2, L.by + L.bh / 2 + 1); ctx.restore();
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

    // Pipes (both use flower images; top is flipped vertically)
    for (const p of pipes) {
      const img1 = p.pipeType === 0 ? imgPipeB1 : imgPipeB2;
      const img2 = p.pipeType === 0 ? imgPipeB2 : imgPipeB1;

      // Top pipe — flower flipped upside-down, hanging from ceiling
      const topH = p.gapY;
      if (topH > 0 && img2.complete) {
        ctx.save();
        ctx.translate(p.x, 0);
        ctx.translate(0, topH);
        ctx.scale(1, -1);
        ctx.drawImage(img2, 0, 0, PIPE_WIDTH, topH);
        ctx.restore();
      } else if (topH > 0) {
        ctx.fillStyle = '#2d8c2d';
        ctx.fillRect(p.x + 10, 0, PIPE_WIDTH - 20, topH);
      }

      // Bottom pipe — flower growing up from ground
      const botY = p.gapY + GAP_SIZE;
      const botH = H - botY;
      if (botH > 0 && img1.complete) {
        ctx.drawImage(img1, p.x, botY, PIPE_WIDTH, botH);
      } else if (botH > 0) {
        ctx.fillStyle = '#e84b9b';
        ctx.fillRect(p.x + 5, botY, PIPE_WIDTH - 10, botH);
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
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 4;
    ctx.strokeText(score, W / 2, 60);
    ctx.fillStyle = '#fff';
    ctx.fillText(score, W / 2, 60);
    ctx.restore();

    // "Tap to fly" hint
    if (!started) {
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.sin(Date.now() * 0.005) * 0.5;
      ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center';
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
