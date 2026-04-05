/**
 * Jelly Jump — simple vertical platformer.
 * Jemchik bounces up across platforms. Fall off = game over.
 *
 * startJellyJump(canvas, onGameOver) → cleanup function
 */
function startJellyJump(canvas, onGameOver) {
  const ctx = canvas.getContext('2d');
  const _dpr = canvas._dpr || 1;
  const W = canvas.width / _dpr;
  const H = canvas.height / _dpr;
  ctx.setTransform(_dpr, 0, 0, _dpr, 0, 0);

  // ── Constants ──
  const GRAVITY     = 0.35;
  const JUMP_FORCE  = -11;
  const PLAYER_W    = 44;
  const PLAYER_H    = 44;
  const PLAT_H      = 15;
  const PLAT_MIN_W  = 60;
  const PLAT_MAX_W  = 90;
  const PLAT_GAP_Y  = 90;       // vertical gap between platforms
  const MOVE_SPEED  = 1.2;      // moving platform speed
  const BREAK_TIME  = 30;       // frames until breaking platform vanishes
  const PICKUP_EVERY = 5;
  const PICKUP_BONUS = 5;
  const JAM_SZ       = 22;

  // ── Images ──
  const imgPlayer = new Image(); imgPlayer.src = 'assets/zigzag/jemchik_zigzag.png';
  const imgJam    = new Image(); imgJam.src    = 'assets/hub/icon_jam_trimmed.png';
  const imgBtnG   = new Image(); imgBtnG.src   = 'assets/hub/btn_green_trimmed.png';
  const imgBtnO   = new Image(); imgBtnO.src   = 'assets/hub/btn_orange_trimmed.png';
  const imgPanel  = new Image(); imgPanel.src  = 'assets/hub/panel_popup_trimmed.png';

  // ── Platform types ──
  const PTYPE_NORMAL  = 0;  // green, static
  const PTYPE_MOVING  = 1;  // yellow, moves left-right
  const PTYPE_BREAK   = 2;  // red, breaks after landing

  function makePlatform(x, y, w, type, idx) {
    return {
      x, y, w, type, idx,
      moveDir: Math.random() < 0.5 ? 1 : -1,
      breakTimer: -1,        // -1 = not triggered, >=0 = counting
      alive: true,
      hasPickup: idx > 0 && idx % PICKUP_EVERY === 0,
      pickupTaken: false
    };
  }

  function platColor(type) {
    if (type === PTYPE_MOVING) return '#FFE66D';
    if (type === PTYPE_BREAK) return '#FF6B6B';
    return '#4ECDC4';
  }

  function randomPlatType(idx) {
    if (idx < 5) return PTYPE_NORMAL; // first 5 always normal
    const r = Math.random();
    if (r < 0.55) return PTYPE_NORMAL;
    if (r < 0.80) return PTYPE_MOVING;
    return PTYPE_BREAK;
  }

  // ── Clouds (decorative) ──
  const clouds = [];
  for (let i = 0; i < 20; i++) {
    clouds.push({
      x: Math.random() * W,
      y: -Math.random() * 3000,
      w: 50 + Math.random() * 80,
      h: 20 + Math.random() * 25,
      alpha: 0.2 + Math.random() * 0.3
    });
  }

  // ── Player ──
  const player = {
    x: W / 2 - PLAYER_W / 2,
    y: 0,
    vx: 0,
    vy: 0,
    scX: 1, scY: 1,
    tSX: 1, tSY: 1,
    onGround: false,
    facingRight: true,

    jump() {
      this.vy = JUMP_FORCE;
      this.onGround = false;
      // Squash → stretch
      this.tSX = 0.8; this.tSY = 1.25;
      if (typeof AudioManager !== 'undefined') AudioManager.playSFX('bounce');
    },

    update(dt) {
      // Gravity
      this.vy += GRAVITY * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Air stretch / squash
      if (this.vy < -2) {
        // Rising: stretch vertically
        this.tSX = 0.9; this.tSY = 1.15;
      } else if (this.vy > 2) {
        // Falling: squash vertically
        this.tSX = 1.1; this.tSY = 0.9;
      } else {
        this.tSX = 1; this.tSY = 1;
      }

      // Squash lerp
      this.scX += (this.tSX - this.scX) * 0.15 * dt;
      this.scY += (this.tSY - this.scY) * 0.15 * dt;

      // Screen wrap (horizontal)
      if (this.x + PLAYER_W < 0) this.x = W;
      if (this.x > W) this.x = -PLAYER_W;

      // Horizontal deceleration
      this.vx *= 0.92;

      // Face direction
      if (this.vx > 0.5) this.facingRight = true;
      if (this.vx < -0.5) this.facingRight = false;
    },

    draw(c) {
      c.save();
      const cx = this.x + PLAYER_W / 2;
      const cy = this.y + PLAYER_H / 2;
      c.translate(cx, cy);
      c.scale(this.facingRight ? this.scX : -this.scX, this.scY);
      if (imgPlayer.complete) {
        c.drawImage(imgPlayer, -PLAYER_W / 2, -PLAYER_H / 2, PLAYER_W, PLAYER_H);
      } else {
        // Fallback circle
        c.fillStyle = '#E84B9B';
        c.beginPath(); c.arc(0, 0, PLAYER_W / 2, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    },

    bottom() { return this.y + PLAYER_H; },
    centerX() { return this.x + PLAYER_W / 2; }
  };

  // ── State ──
  const platforms = [];
  let score = 0;
  let maxHeight = 0;
  let alive = true;
  let started = false;
  let animFrame = null;
  let camY = 0;
  let goPhase = 0, goAlpha = 0, goTimer = 0;
  let platIdx = 0;
  let rewardClaimed = false;
  let _jamEarned = 0;
  var _adMgr = null;
  try { _adMgr = window.parent && window.parent.AdManager; } catch(e) {}

  // ── Generate initial platforms ──
  // Floor platform (wide, at bottom)
  platforms.push(makePlatform(W / 2 - 60, H - 50, 120, PTYPE_NORMAL, platIdx++));

  // Stack of platforms going up
  let ny = H - 50 - PLAT_GAP_Y;
  for (let i = 0; i < 30; i++) {
    const w = PLAT_MIN_W + Math.random() * (PLAT_MAX_W - PLAT_MIN_W);
    const x = Math.random() * (W - w);
    platforms.push(makePlatform(x, ny, w, randomPlatType(platIdx), platIdx));
    platIdx++;
    ny -= PLAT_GAP_Y;
  }

  // Player starts on first platform
  player.x = platforms[0].x + platforms[0].w / 2 - PLAYER_W / 2;
  player.y = platforms[0].y - PLAYER_H;
  player.onGround = true;

  // ── Input ──
  let touchX = null;

  function onDown(e) {
    e.preventDefault();
    if (goPhase === 2) { handleGO(e); return; }
    if (!alive) return;
    if (!started) { started = true; player.jump(); return; }

    const rect = canvas.getBoundingClientRect();
    const tx = (e.clientX - rect.left) * (W / rect.width);
    const ty = (e.clientY - rect.top) * (H / rect.height);
    if (tx >= 0 && tx <= 56 && ty >= 0 && ty <= 56) {
      cleanup();
      onGameOver(score);
      return;
    }
    touchX = tx;

    // Jump if on ground
    if (player.onGround) player.jump();
  }

  function onMove(e) {
    if (!alive || !started || touchX === null) return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const newX = (e.clientX - rect.left) * (W / rect.width);
    const dx = newX - touchX;
    player.vx = dx * 0.4;
    touchX = newX;
  }

  function onUp() { touchX = null; }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  // Also support tilt left/right by tap position
  function handleTapDirection(e) {
    if (!alive || !started) return;
    const rect = canvas.getBoundingClientRect();
    const tx = (e.clientX - rect.left) * (W / rect.width);
    if (tx < W / 2) player.vx -= 3;
    else player.vx += 3;
  }

  // ── Game Over UI ──
  function goL(){const pw=W*0.82,hasAd=_adMgr&&_adMgr.isAvailable()&&!rewardClaimed,ph=pw*(hasAd?0.95:0.78),px=(W-pw)/2,py=H/2-ph/2-10;const bw=(pw-56)/2,bh=50,g=8,by=py+ph-bh-(hasAd?80:24);const x2W=pw-48,x2H=46,x2X=px+24,x2Y=by+bh+12;return{pw,ph,px,py,bw,bh,g,by,x2W,x2H,x2X,x2Y,hasAd};}
  function handleGO(e){
    const r=canvas.getBoundingClientRect(),tx=(e.clientX-r.left)*(W/r.width),ty=(e.clientY-r.top)*(H/r.height),L=goL(),rx=W/2-L.bw-L.g/2;
    if(tx>=rx&&tx<=rx+L.bw&&ty>=L.by&&ty<=L.by+L.bh){cleanup();startJellyJump(canvas,onGameOver);return;}
    const hx=W/2+L.g/2;
    if(tx>=hx&&tx<=hx+L.bw&&ty>=L.by&&ty<=L.by+L.bh){cleanup();onGameOver(score);return;}
    if(L.hasAd&&tx>=L.x2X&&tx<=L.x2X+L.x2W&&ty>=L.x2Y&&ty<=L.x2Y+L.x2H){
      if(!rewardClaimed&&_adMgr){_adMgr.showRewarded(function(){GameManager.addJam(_jamEarned);rewardClaimed=true;});}
    }
  }
  function rr(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();}
  function drawBtn(x,y,w,h,ct,cb,bc,sc){rr(x,y+4,w,h,14);ctx.fillStyle=sc;ctx.fill();rr(x,y,w,h-4,14);const g=ctx.createLinearGradient(x,y,x,y+h-4);g.addColorStop(0,ct);g.addColorStop(1,cb);ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=bc;ctx.lineWidth=2.5;ctx.stroke();ctx.save();rr(x+6,y+2,w-12,(h-4)*0.45,10);ctx.clip();const gl=ctx.createLinearGradient(x,y,x,y+(h-4)*0.45);gl.addColorStop(0,'rgba(255,255,255,0.35)');gl.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=gl;ctx.fillRect(x,y,w,h);ctx.restore();}
  function drawGO(){
    const L=goL(),cx=W/2;
    ctx.save();ctx.shadowColor='rgba(0,0,0,0.35)';ctx.shadowBlur=30;ctx.shadowOffsetY=8;
    rr(L.px,L.py,L.pw,L.ph,20);ctx.fillStyle='#FFF8EB';ctx.fill();ctx.restore();
    rr(L.px,L.py,L.pw,L.ph,20);ctx.strokeStyle='#D4A06A';ctx.lineWidth=3;ctx.stroke();
    rr(L.px+3,L.py+3,L.pw-6,L.ph-6,17);ctx.strokeStyle='rgba(255,255,255,0.4)';ctx.lineWidth=1.5;ctx.stroke();
    ctx.save();ctx.font='700 32px Fredoka';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.shadowColor='rgba(0,0,0,0.4)';ctx.shadowBlur=4;ctx.shadowOffsetY=2;
    ctx.strokeStyle='#8B6340';ctx.lineWidth=5;ctx.strokeText('Game Over',cx,L.py+48);
    ctx.fillStyle='#fff';ctx.fillText('Game Over',cx,L.py+48);ctx.restore();
    ctx.beginPath();ctx.moveTo(L.px+30,L.py+76);ctx.lineTo(L.px+L.pw-30,L.py+76);ctx.strokeStyle='#D4A06A';ctx.lineWidth=1.5;ctx.stroke();
    const scoreY=L.py+L.ph*0.42;
    if(imgJam.complete)ctx.drawImage(imgJam,cx-38,scoreY-18,36,36);
    ctx.save();ctx.font='800 42px Fredoka';ctx.textAlign='left';ctx.textBaseline='middle';
    ctx.shadowColor='rgba(0,0,0,0.2)';ctx.shadowBlur=2;ctx.shadowOffsetY=1;
    ctx.strokeStyle='#A07D10';ctx.lineWidth=3;ctx.strokeText(score,cx+4,scoreY);
    ctx.fillStyle='#D4A017';ctx.fillText(score,cx+4,scoreY);ctx.restore();
    ctx.save();ctx.font='700 15px Nunito';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#8B6340';ctx.shadowColor='rgba(0,0,0,0.15)';ctx.shadowBlur=1;ctx.shadowOffsetY=1;
    ctx.fillText('\u0412\u044B\u0441\u043E\u0442\u0430: '+score,cx,scoreY+42);ctx.restore();
    const rx=cx-L.bw-L.g/2;
    drawBtn(rx,L.by,L.bw,L.bh,'#FF9A3E','#E67E22','#C0651A','#B85A18');
    ctx.fillStyle='#fff';ctx.font='800 19px Nunito';ctx.textAlign='center';
    ctx.save();ctx.shadowColor='rgba(0,0,0,0.3)';ctx.shadowBlur=2;ctx.shadowOffsetY=1;
    ctx.fillText('\u0415\u0449\u0451 \u0440\u0430\u0437',rx+L.bw/2,L.by+(L.bh-4)/2+1);ctx.restore();
    const hx=cx+L.g/2;
    drawBtn(hx,L.by,L.bw,L.bh,'#5ECE5E','#27AE60','#1E8B4E','#1A7A43');
    ctx.fillStyle='#fff';ctx.font='800 19px Nunito';ctx.textAlign='center';
    ctx.save();ctx.shadowColor='rgba(0,0,0,0.3)';ctx.shadowBlur=2;ctx.shadowOffsetY=1;
    ctx.fillText('\u0412 \u0445\u0430\u0431',hx+L.bw/2,L.by+(L.bh-4)/2+1);ctx.restore();
    if(L.hasAd){rr(L.x2X,L.x2Y,L.x2W,L.x2H,12);ctx.fillStyle='rgba(255,179,71,0.15)';ctx.fill();ctx.strokeStyle='#FFB347';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#FF9800';ctx.font='700 17px Fredoka';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('\uD83C\uDFAC x2 Jam! (+'+_jamEarned+')',L.x2X+L.x2W/2,L.x2Y+L.x2H/2);}
    else if(rewardClaimed){ctx.fillStyle='#4CAF50';ctx.font='700 15px Nunito';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('\u2705 +'+_jamEarned+' Jam!',cx,L.by+L.bh+28);}
  }

  // ── Game Loop ──
  let lastTime = 0;

  function tick(ts) {
    if (animFrame === null) return;
    const dt = lastTime ? Math.min((ts - lastTime) / 16.67, 3) : 1;
    lastTime = ts;

    // ── UPDATE ──
    if (alive && started) {
      player.update(dt);

      // Update platforms
      for (const p of platforms) {
        if (!p.alive) continue;
        // Moving platforms
        if (p.type === PTYPE_MOVING) {
          p.x += MOVE_SPEED * p.moveDir * dt;
          if (p.x <= 0) { p.x = 0; p.moveDir = 1; }
          if (p.x + p.w >= W) { p.x = W - p.w; p.moveDir = -1; }
        }
        // Breaking platforms
        if (p.type === PTYPE_BREAK && p.breakTimer >= 0) {
          p.breakTimer += dt;
          if (p.breakTimer > BREAK_TIME) p.alive = false;
        }
      }

      // ── Collision: only when FALLING ──
      if (player.vy > 0) {
        for (const p of platforms) {
          if (!p.alive) continue;
          const pBot = player.bottom();
          const prevBot = pBot - player.vy * dt;

          // Check if player's bottom crossed platform top this frame
          if (prevBot <= p.y && pBot >= p.y) {
            // Horizontal overlap check
            if (player.x + PLAYER_W > p.x + 4 && player.x < p.x + p.w - 4) {
              player.y = p.y - PLAYER_H;
              player.vy = 0;
              player.onGround = true;
              // Landing squash
              player.scX = 1.3; player.scY = 0.7;

              // Auto-bounce! (Doodle Jump style)
              player.jump();

              // Break platform
              if (p.type === PTYPE_BREAK && p.breakTimer < 0) {
                p.breakTimer = 0;
              }

              // Pickup
              if (p.hasPickup && !p.pickupTaken) {
                p.pickupTaken = true;
                score += PICKUP_BONUS;
                if (typeof AudioManager !== 'undefined') AudioManager.playSFX('score');
              }
              break;
            }
          }
        }
      }

      // Score = height
      const height = Math.floor((H - 50 - player.y) / 10);
      if (height > maxHeight) {
        maxHeight = height;
        score = maxHeight;
      }

      // Camera follows player upward
      const targetCamY = player.y - H * 0.4;
      if (targetCamY < camY) {
        camY += (targetCamY - camY) * 0.08 * dt;
      }

      // Spawn platforms above
      const highest = platforms.reduce((m, p) => p.alive ? Math.min(m, p.y) : m, Infinity);
      while (highest > camY - 300) {
        const w = PLAT_MIN_W + Math.random() * (PLAT_MAX_W - PLAT_MIN_W);
        const x = Math.random() * (W - w);
        const newY = platforms.reduce((m, p) => p.alive ? Math.min(m, p.y) : m, Infinity) - PLAT_GAP_Y;
        platforms.push(makePlatform(x, newY, w, randomPlatType(platIdx), platIdx));
        platIdx++;
        break;
      }

      // Cull platforms far below
      for (let i = platforms.length - 1; i >= 0; i--) {
        if (platforms[i].y > camY + H + 200) platforms.splice(i, 1);
      }

      // Game over: fell below screen
      if (player.y > camY + H + 50) {
        alive = false; goPhase = 0; goTimer = 0;
        rewardClaimed = false;
        _jamEarned = Math.max(1, Math.floor(score * 0.5 * (GameManager ? GameManager.getStageMultiplier() : 1)));
        if (_adMgr) _adMgr.onGameFinished();
        if (typeof AudioManager !== 'undefined') AudioManager.playSFX('game_over');
      }
    }

    // Game over fade
    if (!alive) {
      goTimer += dt / 60; goAlpha += 0.05 * dt;
      if (goAlpha > 1) goAlpha = 1;
      if (goTimer > 0.5 && goAlpha >= 0.95) goPhase = 2;
    }

    // ── DRAW ──
    // Sky gradient background
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#87CEEB');
    sky.addColorStop(1, '#E0F0FF');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(0, -camY);

    // Clouds
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (const cl of clouds) {
      const cy = cl.y;
      if (cy > camY - 100 && cy < camY + H + 100) {
        ctx.globalAlpha = cl.alpha;
        ctx.beginPath();
        ctx.ellipse(cl.x, cy, cl.w / 2, cl.h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cl.x - cl.w * 0.25, cy + 5, cl.w * 0.3, cl.h * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cl.x + cl.w * 0.3, cy + 3, cl.w * 0.25, cl.h * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Platforms
    for (const p of platforms) {
      if (!p.alive) continue;
      // Breaking platforms fade out
      let alpha = 1;
      if (p.type === PTYPE_BREAK && p.breakTimer >= 0) {
        alpha = 1 - p.breakTimer / BREAK_TIME;
        // Shake
        ctx.save();
        ctx.translate(Math.random() * 4 - 2, Math.random() * 2 - 1);
      }

      ctx.globalAlpha = alpha;
      ctx.fillStyle = platColor(p.type);
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, PLAT_H, 8);
      ctx.fill();

      // Highlight
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.roundRect(p.x + 3, p.y + 2, p.w - 6, PLAT_H * 0.4, 4);
      ctx.fill();

      ctx.globalAlpha = 1;
      if (p.type === PTYPE_BREAK && p.breakTimer >= 0) ctx.restore();

      // Pickup (jam jar)
      if (p.hasPickup && !p.pickupTaken && imgJam.complete) {
        ctx.drawImage(imgJam, p.x + p.w / 2 - JAM_SZ / 2, p.y - JAM_SZ - 4, JAM_SZ, JAM_SZ);
      }
    }

    // Player
    player.draw(ctx);

    ctx.restore();

    // Score
    ctx.save();
    ctx.font = 'bold 44px Fredoka'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(0,0,0,0.1)'; ctx.lineWidth = 4;
    ctx.strokeText(score, W / 2, 50);
    ctx.fillStyle = '#fff'; ctx.fillText(score, W / 2, 50);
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

    // Hint
    if (!started) {
      ctx.save();
      ctx.globalAlpha = 0.5 + Math.sin(Date.now() * 0.005) * 0.5;
      ctx.fillStyle = '#2a5a8a'; ctx.font = 'bold 22px Nunito'; ctx.textAlign = 'center';
      ctx.fillText('Tap to jump!', W / 2, 110);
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

  function cleanup() {
    if (animFrame !== null) { cancelAnimationFrame(animFrame); animFrame = null; }
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
  }

  animFrame = requestAnimationFrame(tick);
  return cleanup;
}
