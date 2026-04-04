/**
 * ZigZag mini-game — Jam Factory themed, NEON + industrial style.
 * Based on https://github.com/gniziemazity/zig-zag-game
 *
 * Usage: startZigZag(canvasElement, onGameOver)
 *   onGameOver(score) called when player exits to hub.
 */
function startZigZag(canvas, onGameOver) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  // ── Tuning ──
  const SHORT_SIDE = 90;
  const LONG_SIDE  = 270;
  const NUM_RECTS  = 14;
  const BASE_SPEED = 2;
  const SPEED_INC  = 0.15;
  const MAX_SPEED  = 4.5;
  const BALL_R     = SHORT_SIDE * 0.27;
  const JEM_SIZE   = 56;
  const JAM_SIZE   = 24;
  const PICKUP_EVERY = 5;
  const PICKUP_BONUS = 3;
  const COMP_ROT   = 135 * Math.PI / 180;

  // ── Preload images ──
  const imgJemchik   = new Image(); imgJemchik.src   = 'assets/zigzag/jemchik_zigzag.png';
  const imgJam       = new Image(); imgJam.src       = 'assets/hub/icon_jam_trimmed.png';
  const imgBtnGreen  = new Image(); imgBtnGreen.src  = 'assets/hub/btn_green_trimmed.png';
  const imgBtnOrange = new Image(); imgBtnOrange.src = 'assets/hub/btn_orange_trimmed.png';
  const imgPanel     = new Image(); imgPanel.src     = 'assets/hub/panel_popup_trimmed.png';

  // ── Particles (neon jam trail) ──
  const particles = [];
  const MAX_PARTICLES = 30;
  const PARTICLE_COLORS = ['#e879f9', '#a855f7', '#c084fc', '#f0abfc'];

  // ── Floating texts (+3) ──
  const floatingTexts = [];

  // ── Trail points (neon trail behind jemchik) ──
  const trailPoints = [];
  const MAX_TRAIL = 20;

  // ── Rectangle (track segment) ──
  class Rectangle {
    constructor(x, y, width, height, tileIndex, isHorizontal) {
      this.x = x; this.y = y;
      this.width = width; this.height = height;
      this.tileIndex = tileIndex;
      this.isHorizontal = isHorizontal;
      this.hasPickup = (tileIndex > 0 && tileIndex % PICKUP_EVERY === 0);
      this.pickupCollected = false;
      this.pickupAnim = 0;
    }
    cx() { return this.x + this.width / 2; }
    cy() { return this.y + this.height / 2; }
    contains(px, py, r) {
      return (
        px >= this.x + r &&
        px <= this.x + this.width - r &&
        py >= this.y + r &&
        py <= this.y + this.height - r
      );
    }
    drawTile(c) {
      const tileSize = Math.min(this.width, this.height);
      const count = Math.round(Math.max(this.width, this.height) / tileSize);

      for (let i = 0; i < count; i++) {
        const tx = this.width > this.height ? this.x + i * tileSize : this.x;
        const ty = this.width > this.height ? this.y : this.y + i * tileSize;

        // Neon glow
        c.shadowColor = '#a855f7';
        c.shadowBlur = 15;

        // Dark platform with purple border
        c.fillStyle = 'rgba(20, 10, 40, 0.85)';
        c.strokeStyle = '#a855f7';
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(tx + 2, ty + 2, tileSize - 4, tileSize - 4, 4);
        c.fill();
        c.stroke();

        // Roller lines (neon)
        c.shadowBlur = 0;
        c.strokeStyle = 'rgba(168, 85, 247, 0.3)';
        c.lineWidth = 1;
        const lines = 3;
        for (let j = 1; j <= lines; j++) {
          const ratio = j / (lines + 1);
          c.beginPath();
          if (this.width > this.height) {
            c.moveTo(tx + 2, ty + tileSize * ratio);
            c.lineTo(tx + tileSize - 2, ty + tileSize * ratio);
          } else {
            c.moveTo(tx + tileSize * ratio, ty + 2);
            c.lineTo(tx + tileSize * ratio, ty + tileSize - 2);
          }
          c.stroke();
        }

        // Corner dots (rivet lights)
        const dotR = 2.5;
        c.fillStyle = '#e879f9';
        c.shadowColor = '#e879f9';
        c.shadowBlur = 6;
        const corners = [
          [tx + 8, ty + 8], [tx + tileSize - 8, ty + 8],
          [tx + 8, ty + tileSize - 8], [tx + tileSize - 8, ty + tileSize - 8]
        ];
        for (const [dx, dy] of corners) {
          c.beginPath();
          c.arc(dx, dy, dotR, 0, Math.PI * 2);
          c.fill();
        }
        c.shadowBlur = 0;
      }
    }
    drawPickups(c) {
      if (this.hasPickup && !this.pickupCollected && imgJam.complete) {
        const pulse = 0.8 + Math.sin(Date.now() * 0.008) * 0.2;
        c.save();
        c.translate(this.cx(), this.cy());
        c.rotate(COMP_ROT);
        c.shadowColor = '#fbbf24';
        c.shadowBlur = 12 * pulse;
        c.drawImage(imgJam, -JAM_SIZE / 2, -JAM_SIZE / 2, JAM_SIZE, JAM_SIZE);
        c.shadowBlur = 0;
        c.restore();
      }
      if (this.pickupAnim > 0 && this.pickupAnim < 1 && imgJam.complete) {
        const s = 1 + this.pickupAnim * 0.8;
        const a = 1 - this.pickupAnim;
        c.save();
        c.globalAlpha = a;
        c.translate(this.cx(), this.cy());
        c.rotate(COMP_ROT);
        c.scale(s, s);
        c.shadowColor = '#fbbf24';
        c.shadowBlur = 12;
        c.drawImage(imgJam, -JAM_SIZE / 2, -JAM_SIZE / 2, JAM_SIZE, JAM_SIZE);
        c.shadowBlur = 0;
        c.restore();
      }
    }
  }

  // ── Track ──
  class Track {
    constructor(left, top, num, shortSide, longSide) {
      this.left = left;
      this.top = top;
      this.shortSide = shortSide;
      this.longSide = longSide;
      this.rectangles = [];
      this.index = 0;
      this.tilesPassedTotal = 0;
      while (this.index < num) {
        this.enqueueRectangle();
      }
    }
    enqueueRectangle() {
      if (this.index % 2 === 0) {
        const w = this.longSide, h = this.shortSide;
        this.rectangles.push(new Rectangle(this.left, this.top, w, h, this.index, true));
        this.left += w - this.shortSide;
      } else {
        const w = this.shortSide, h = this.longSide;
        this.rectangles.push(new Rectangle(this.left, this.top, w, h, this.index, false));
        this.top += h - this.shortSide;
      }
      this.index++;
    }
    dequeueRectangle() {
      this.rectangles.shift();
      this.tilesPassedTotal++;
    }
    adjustFor(px, py) {
      for (let i = 0; i < this.rectangles.length; i++) {
        if (this.rectangles[i].contains(px, py, BALL_R)) {
          if (i > this.rectangles.length / 2) {
            this.dequeueRectangle();
            this.enqueueRectangle();
            return true;
          }
        }
      }
      return false;
    }
    contains(px, py) {
      for (const rect of this.rectangles) {
        if (rect.contains(px, py, BALL_R)) return true;
      }
      return false;
    }
    checkPickups(px, py) {
      let bonus = 0;
      for (const rect of this.rectangles) {
        if (rect.hasPickup && !rect.pickupCollected) {
          const dx = px - rect.cx();
          const dy = py - rect.cy();
          if (Math.abs(dx) < JAM_SIZE && Math.abs(dy) < JAM_SIZE) {
            rect.pickupCollected = true;
            rect.pickupAnim = 0.01;
            bonus += PICKUP_BONUS;
            floatingTexts.push({
              x: rect.cx(), y: rect.cy(),
              text: '+' + PICKUP_BONUS,
              life: 1.0, vy: -1.5
            });
          }
        }
      }
      return bonus;
    }
    updatePickupAnims(dt) {
      for (const rect of this.rectangles) {
        if (rect.pickupAnim > 0 && rect.pickupAnim < 1) {
          rect.pickupAnim += 0.05 * dt;
          if (rect.pickupAnim >= 1) rect.pickupAnim = 1;
        }
      }
    }
    draw(c) {
      for (let i = this.rectangles.length - 1; i >= 0; i--) {
        this.rectangles[i].drawTile(c);
      }
      for (let i = this.rectangles.length - 1; i >= 0; i--) {
        this.rectangles[i].drawPickups(c);
      }
    }
  }

  // ── State ──
  const track = new Track(0, 0, NUM_RECTS, SHORT_SIDE, LONG_SIDE);

  let playerX = SHORT_SIDE / 2;
  let playerY = SHORT_SIDE / 2;
  let direction = 'right';
  let facingRight = true;
  let score = 0;
  let alive = true;
  let gameStarted = false;
  let animFrame = null;
  let fallOffset = 0;
  let totalTime = 0;

  // Smooth camera
  let camX = playerX;
  let camY = playerY;

  // Game Over state
  let gameOverTimer = 0;
  const GAMEOVER_PAUSE = 0.5;
  let gameOverPhase = 0;
  let overlayAlpha = 0;

  // ── Input ──
  function onTap(e) {
    e.preventDefault();
    if (gameOverPhase === 2) {
      handleGameOverTap(e);
      return;
    }
    if (!alive) return;
    if (!gameStarted) {
      gameStarted = true;
      return;
    }
    direction = direction === 'right' ? 'down' : 'right';
    facingRight = !facingRight;
  }
  canvas.addEventListener('pointerdown', onTap);

  // ── Game Over button detection ──
  function getGameOverLayout() {
    const panelW = W * 0.82;
    const panelH = panelW * 0.52;
    const panelX = (W - panelW) / 2;
    const panelY = H / 2 - panelH / 2 - 20;
    const btnW = 140, btnH = 46, gap = 8;
    const btnY = panelY + panelH + 12;
    return { panelW, panelH, panelX, panelY, btnW, btnH, gap, btnY };
  }

  function handleGameOverTap(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const scaleY = H / rect.height;
    const tx = (e.clientX - rect.left) * scaleX;
    const ty = (e.clientY - rect.top) * scaleY;

    const L = getGameOverLayout();

    const retryX = W / 2 - L.btnW - L.gap;
    if (tx >= retryX && tx <= retryX + L.btnW && ty >= L.btnY && ty <= L.btnY + L.btnH) {
      cleanup();
      startZigZag(canvas, onGameOver);
      return;
    }
    const hubX = W / 2 + L.gap;
    if (tx >= hubX && tx <= hubX + L.btnW && ty >= L.btnY && ty <= L.btnY + L.btnH) {
      cleanup();
      onGameOver(score);
      return;
    }
  }

  // ── Speed ──
  function currentSpeed() {
    return Math.min(BASE_SPEED + Math.floor(score / 10) * SPEED_INC, MAX_SPEED);
  }

  // ── Particle helpers ──
  function spawnParticles(px, py) {
    if (particles.length >= MAX_PARTICLES) return;
    particles.push({
      ox: (Math.random() - 0.5) * 40,
      oy: (Math.random() - 0.5) * 40,
      vx: (Math.random() - 0.5) * 1.5,
      vy: (Math.random() - 0.5) * 1.5,
      life: 1.0,
      size: 2 + Math.random() * 3,
      color: PARTICLE_COLORS[Math.floor(Math.random() * PARTICLE_COLORS.length)]
    });
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.ox += p.vx * dt;
      p.oy += p.vy * dt;
      p.life -= 0.03 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function drawParticles(c, ballX, ballY) {
    for (const p of particles) {
      c.save();
      c.globalAlpha = p.life * 0.4;
      c.shadowColor = p.color;
      c.shadowBlur = 4;
      c.beginPath();
      c.arc(ballX + p.ox, ballY + p.oy, p.size * p.life, 0, Math.PI * 2);
      c.fillStyle = p.color;
      c.fill();
      c.restore();
    }
  }

  // ── Trail helpers ──
  function updateTrail(dt) {
    for (let i = trailPoints.length - 1; i >= 0; i--) {
      trailPoints[i].life -= 0.05 * dt;
      if (trailPoints[i].life <= 0) trailPoints.splice(i, 1);
    }
  }

  function drawTrail(c) {
    for (const tp of trailPoints) {
      c.save();
      c.globalAlpha = tp.life * 0.3;
      c.fillStyle = '#a855f7';
      c.shadowColor = '#a855f7';
      c.shadowBlur = 8;
      c.beginPath();
      c.arc(tp.x, tp.y, 6 * tp.life, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }

  // ── Floating text helpers ──
  function updateFloatingTexts(dt) {
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= 0.025 * dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }
  }

  function drawFloatingTexts(c) {
    for (const ft of floatingTexts) {
      c.save();
      c.translate(ft.x, ft.y);
      c.rotate(COMP_ROT);
      c.globalAlpha = ft.life;
      c.font = 'bold 24px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.shadowColor = '#fbbf24';
      c.shadowBlur = 8;
      c.strokeStyle = '#7c3aed';
      c.lineWidth = 2;
      c.strokeText(ft.text, 0, 0);
      c.fillStyle = '#fbbf24';
      c.fillText(ft.text, 0, 0);
      c.shadowBlur = 0;
      c.restore();
    }
  }

  // ── Draw helpers ──
  function drawBg() {
    // Dark neon gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#0a0a1a');
    bgGrad.addColorStop(0.5, '#0f0f2a');
    bgGrad.addColorStop(1, '#1a0a2e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Tron-style grid
    ctx.strokeStyle = 'rgba(100, 50, 255, 0.08)';
    ctx.lineWidth = 1;
    const gridSize = 40;
    for (let x = 0; x < W; x += gridSize) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += gridSize) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
  }

  function drawJemchik(px, py, fo) {
    // Shadow
    ctx.save();
    ctx.translate(px, py + (fo || 0) + 5);
    ctx.rotate(COMP_ROT);
    ctx.beginPath();
    ctx.ellipse(0, 18, 14, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(168, 85, 247, 0.2)';
    ctx.fill();
    ctx.restore();

    // Jemchik sprite with neon glow
    if (imgJemchik.complete) {
      ctx.save();
      ctx.translate(px, py + (fo || 0));
      ctx.rotate(COMP_ROT);
      if (facingRight) ctx.scale(-1, 1);
      ctx.shadowColor = '#e879f9';
      ctx.shadowBlur = 20;
      ctx.drawImage(imgJemchik, -JEM_SIZE / 2, -JEM_SIZE / 2, JEM_SIZE, JEM_SIZE);
      ctx.shadowBlur = 0;
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(px, py + (fo || 0), BALL_R, 0, Math.PI * 2);
      ctx.fillStyle = '#a855f7';
      ctx.fill();
    }
  }

  function drawScoreBadge() {
    ctx.save();

    const scoreStr = '' + score;
    const iconSz = 28;
    ctx.font = 'bold 44px sans-serif';
    const textW = ctx.measureText(scoreStr).width;
    const totalW = iconSz + 10 + textW;
    const startX = (W - totalW) / 2;
    const yPos = 48;

    // Jam icon with glow
    if (imgJam.complete) {
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 8;
      ctx.drawImage(imgJam, startX, yPos - iconSz / 2, iconSz, iconSz);
      ctx.shadowBlur = 0;
    }

    // Neon score text
    ctx.shadowColor = '#a855f7';
    ctx.shadowBlur = 10;
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#7c3aed';
    ctx.lineWidth = 3;
    ctx.strokeText(scoreStr, startX + iconSz + 10, yPos);
    ctx.fillStyle = '#fff';
    ctx.fillText(scoreStr, startX + iconSz + 10, yPos);
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  function drawHint() {
    if (!gameStarted) {
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.sin(Date.now() * 0.005) * 0.5;
      ctx.shadowColor = '#e879f9';
      ctx.shadowBlur = 15;
      ctx.fillStyle = '#e879f9';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Tap to start', W / 2, 100);
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      ctx.restore();
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // ── Game Over panel — UNCHANGED ──
  function drawGameOverPanel() {
    if (overlayAlpha < 0.95) return;

    const L = getGameOverLayout();

    if (imgPanel.complete) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 20;
      ctx.drawImage(imgPanel, L.panelX, L.panelY, L.panelW, L.panelH);
      ctx.restore();
    } else {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 20;
      roundRect(L.panelX, L.panelY, L.panelW, L.panelH, 20);
      const g = ctx.createLinearGradient(L.panelX, L.panelY, L.panelX, L.panelY + L.panelH);
      g.addColorStop(0, '#f5e6d0');
      g.addColorStop(1, '#d4b896');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
    }

    const contentTop = L.panelY + L.panelH * 0.15;
    const contentH = L.panelH * 0.7;

    ctx.fillStyle = '#4a2000';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Game Over', W / 2, contentTop + contentH * 0.15);

    const rowY = contentTop + contentH * 0.5;
    const jamSz = 34;
    if (imgJam.complete) {
      ctx.drawImage(imgJam, W / 2 - 55, rowY - jamSz / 2, jamSz, jamSz);
    }
    ctx.fillStyle = '#7B2060';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(score, W / 2 - 55 + jamSz + 8, rowY + 2);

    ctx.fillStyle = '#6a4a2a';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Собрано ' + score + ' джема!', W / 2, contentTop + contentH * 0.78);

    const retryX = W / 2 - L.btnW - L.gap;
    if (imgBtnOrange.complete) {
      ctx.drawImage(imgBtnOrange, retryX, L.btnY, L.btnW, L.btnH);
    } else {
      roundRect(retryX, L.btnY, L.btnW, L.btnH, 12);
      ctx.fillStyle = '#e8832a'; ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.save();
    ctx.shadowColor = 'rgba(100,30,0,0.6)';
    ctx.shadowBlur = 2; ctx.shadowOffsetY = 1;
    ctx.fillText('Ещё раз', retryX + L.btnW / 2, L.btnY + L.btnH / 2 + 1);
    ctx.restore();

    const hubX = W / 2 + L.gap;
    if (imgBtnGreen.complete) {
      ctx.drawImage(imgBtnGreen, hubX, L.btnY, L.btnW, L.btnH);
    } else {
      roundRect(hubX, L.btnY, L.btnW, L.btnH, 12);
      ctx.fillStyle = '#4caf50'; ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.save();
    ctx.shadowColor = 'rgba(0,60,0,0.6)';
    ctx.shadowBlur = 2; ctx.shadowOffsetY = 1;
    ctx.fillText('В хаб', hubX + L.btnW / 2, L.btnY + L.btnH / 2 + 1);
    ctx.restore();
  }

  // ── Game loop ──
  let lastTime = 0;

  function tick(timestamp) {
    if (animFrame === null) return;
    const dt = lastTime ? Math.min((timestamp - lastTime) / 16.67, 3) : 1;
    lastTime = timestamp;
    totalTime += dt / 60;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // ── Update ──
    if (alive && gameStarted) {
      const step = currentSpeed() * dt;
      if (direction === 'right') {
        playerX += step;
      } else {
        playerY += step;
      }

      track.adjustFor(playerX, playerY);

      const bonus = track.checkPickups(playerX, playerY);
      if (bonus > 0) score += bonus;

      if (!track.contains(playerX, playerY)) {
        alive = false;
        gameOverPhase = 0;
        gameOverTimer = 0;
        fallOffset = 0;
      }

      const distScore = Math.floor(
        track.tilesPassedTotal + playerX / LONG_SIDE + playerY / LONG_SIDE
      );
      if (distScore > score) score = distScore;

      // Spawn jam trail particles
      spawnParticles(playerX, playerY);

      // Add trail point
      if (trailPoints.length < MAX_TRAIL) {
        trailPoints.push({ x: playerX, y: playerY, life: 1.0 });
      }
    }

    // Update systems
    updateParticles(dt);
    updateTrail(dt);
    updateFloatingTexts(dt);
    track.updatePickupAnims(dt);

    // Smooth camera
    if (gameStarted) {
      camX += (playerX - camX) * 0.08;
      camY += (playerY - camY) * 0.08;
    } else {
      camX = playerX;
      camY = playerY;
    }

    // Game Over sequence
    if (!alive) {
      if (gameOverPhase === 0) {
        fallOffset += 6 * dt;
        if (fallOffset > 80) {
          gameOverPhase = 1;
          gameOverTimer = 0;
        }
      } else if (gameOverPhase === 1) {
        gameOverTimer += dt / 60;
        overlayAlpha += 0.04 * dt;
        if (overlayAlpha > 1) overlayAlpha = 1;
        if (gameOverTimer > GAMEOVER_PAUSE && overlayAlpha >= 0.95) {
          gameOverPhase = 2;
        }
      }
    }

    // ── Draw ──
    drawBg();

    ctx.save();
    ctx.translate(W / 2, H * 0.35);
    ctx.rotate(-3 * Math.PI / 4);
    ctx.translate(-camX, -camY);

    // Z-order: conveyors → pickups → trail → shadow → jemchik → particles → floating texts
    track.draw(ctx);
    drawTrail(ctx);
    drawJemchik(playerX, playerY, alive ? 0 : fallOffset);
    drawParticles(ctx, playerX, playerY);
    drawFloatingTexts(ctx);

    ctx.restore();

    // UI
    drawScoreBadge();
    drawHint();

    if (!alive && gameOverPhase >= 1) {
      drawGameOverPanel();
    }

    animFrame = requestAnimationFrame(tick);
  }

  function cleanup() {
    if (animFrame !== null) {
      cancelAnimationFrame(animFrame);
      animFrame = null;
    }
    canvas.removeEventListener('pointerdown', onTap);
  }

  animFrame = requestAnimationFrame(tick);
  return cleanup;
}
