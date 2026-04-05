/**
 * Jam Match — match-3 mini-game.
 * Swap jam jars to match 3+ in a row/column.
 *
 * startMatch3(canvas, onGameOver) → cleanup function
 */
function startMatch3(canvas, onGameOver) {
  const ctx = canvas.getContext('2d');
  const _dpr = canvas._dpr || 1;
  const W = canvas.width / _dpr;
  const H = canvas.height / _dpr;
  ctx.setTransform(_dpr, 0, 0, _dpr, 0, 0);

  // ── Constants ──
  const COLS = 7;
  const ROWS = 8;
  const PADDING = 14;
  const TILE_SIZE = Math.floor((W - PADDING * 2) / COLS); // ~51
  const BOARD_W = COLS * TILE_SIZE;
  const BOARD_H = ROWS * TILE_SIZE;
  const BOARD_X = (W - BOARD_W) / 2;
  const BOARD_Y = 160; // space for top UI
  const NUM_TYPES = 5;
  const ANIM_DURATION = 0.25; // seconds
  const GAME_TIME = 60; // seconds
  const POINTS_PER_JAR = 10;

  // ── Images ──
  const jarNames = ['red', 'orange', 'purple', 'green', 'yellow'];
  const jarImgs = jarNames.map(n => {
    const img = new Image();
    img.src = 'assets/match3/jar_' + n + '_trimmed.png';
    return img;
  });
  const imgBg = new Image(); imgBg.src = 'assets/match3/bg_match3_trimmed.png';
  const imgFx = new Image(); imgFx.src = 'assets/match3/fx_match_trimmed.png';
  const imgJam = new Image(); imgJam.src = 'assets/hub/icon_jam_trimmed.png';
  const imgPanel = new Image(); imgPanel.src = 'assets/hub/panel_popup_trimmed.png';
  const imgBtnG = new Image(); imgBtnG.src = 'assets/hub/btn_green_trimmed.png';
  const imgBtnO = new Image(); imgBtnO.src = 'assets/hub/btn_orange_trimmed.png';

  // ── Board state ──
  // tiles[col][row] = { type: 0..4, shift: 0 }
  const tiles = [];
  for (let i = 0; i < COLS; i++) {
    tiles[i] = [];
    for (let j = 0; j < ROWS; j++) {
      tiles[i][j] = { type: 0, shift: 0 };
    }
  }

  // ── Game state ──
  const STATES = { ready: 0, resolve: 1 };
  let gamestate = STATES.ready;
  let score = 0;
  let combo = 0;
  let timeLeft = GAME_TIME;
  let gameOver = false;
  let animFrame = null;
  let lastTime = 0;

  // ── Selection & animation ──
  let selectedTile = { selected: false, col: 0, row: 0 };
  let drag = false;
  let animState = 0; // 0=remove, 1=shift, 2=swap, 3=rewind
  let animTime = 0;
  let currentMove = { c1: 0, r1: 0, c2: 0, r2: 0 };

  // ── Match effects ──
  let effects = []; // { x, y, time, maxTime }

  // ── Clusters & moves ──
  let clusters = [];
  let moves = [];

  // Game over UI state
  let goPhase = 0, goAlpha = 0, goTimer = 0;
  let rewardClaimed = false;
  let _jamEarned = 0;
  var _adMgr = null;
  try { _adMgr = window.parent && window.parent.AdManager; } catch(e) {}

  // ── Helper functions ──
  function randType() {
    return Math.floor(Math.random() * NUM_TYPES);
  }

  function swap(c1, r1, c2, r2) {
    const tmp = tiles[c1][r1].type;
    tiles[c1][r1].type = tiles[c2][r2].type;
    tiles[c2][r2].type = tmp;
  }

  function findClusters() {
    clusters = [];
    // Horizontal
    for (let j = 0; j < ROWS; j++) {
      let len = 1;
      for (let i = 0; i < COLS; i++) {
        let check = false;
        if (i === COLS - 1) {
          check = true;
        } else if (tiles[i][j].type === tiles[i + 1][j].type && tiles[i][j].type !== -1) {
          len++;
        } else {
          check = true;
        }
        if (check) {
          if (len >= 3) {
            clusters.push({ col: i + 1 - len, row: j, length: len, horizontal: true });
          }
          len = 1;
        }
      }
    }
    // Vertical
    for (let i = 0; i < COLS; i++) {
      let len = 1;
      for (let j = 0; j < ROWS; j++) {
        let check = false;
        if (j === ROWS - 1) {
          check = true;
        } else if (tiles[i][j].type === tiles[i][j + 1].type && tiles[i][j].type !== -1) {
          len++;
        } else {
          check = true;
        }
        if (check) {
          if (len >= 3) {
            clusters.push({ col: i, row: j + 1 - len, length: len, horizontal: false });
          }
          len = 1;
        }
      }
    }
  }

  function findMoves() {
    moves = [];
    // Horizontal swaps
    for (let j = 0; j < ROWS; j++) {
      for (let i = 0; i < COLS - 1; i++) {
        swap(i, j, i + 1, j);
        findClusters();
        swap(i, j, i + 1, j);
        if (clusters.length > 0) {
          moves.push({ c1: i, r1: j, c2: i + 1, r2: j });
        }
      }
    }
    // Vertical swaps
    for (let i = 0; i < COLS; i++) {
      for (let j = 0; j < ROWS - 1; j++) {
        swap(i, j, i, j + 1);
        findClusters();
        swap(i, j, i, j + 1);
        if (clusters.length > 0) {
          moves.push({ c1: i, r1: j, c2: i, r2: j + 1 });
        }
      }
    }
    clusters = [];
  }

  function loopClusters(fn) {
    for (let i = 0; i < clusters.length; i++) {
      const c = clusters[i];
      for (let j = 0; j < c.length; j++) {
        const col = c.col + (c.horizontal ? j : 0);
        const row = c.row + (c.horizontal ? 0 : j);
        fn(i, col, row, c);
      }
    }
  }

  function removeClusters() {
    // Spawn effects and mark tiles
    loopClusters(function(idx, col, row) {
      if (tiles[col][row].type !== -1) {
        effects.push({
          x: BOARD_X + col * TILE_SIZE + TILE_SIZE / 2,
          y: BOARD_Y + row * TILE_SIZE + TILE_SIZE / 2,
          time: 0,
          maxTime: 0.3
        });
      }
      tiles[col][row].type = -1;
    });
    // Calculate shifts
    for (let i = 0; i < COLS; i++) {
      let shift = 0;
      for (let j = ROWS - 1; j >= 0; j--) {
        if (tiles[i][j].type === -1) {
          shift++;
          tiles[i][j].shift = 0;
        } else {
          tiles[i][j].shift = shift;
        }
      }
    }
  }

  function shiftTiles() {
    for (let i = 0; i < COLS; i++) {
      for (let j = ROWS - 1; j >= 0; j--) {
        if (tiles[i][j].type === -1) {
          tiles[i][j].type = randType();
        } else {
          const s = tiles[i][j].shift;
          if (s > 0) swap(i, j, i, j + s);
        }
        tiles[i][j].shift = 0;
      }
    }
  }

  function resolveClusters() {
    findClusters();
    while (clusters.length > 0) {
      removeClusters();
      shiftTiles();
      findClusters();
    }
  }

  function createLevel() {
    let done = false;
    while (!done) {
      for (let i = 0; i < COLS; i++)
        for (let j = 0; j < ROWS; j++)
          tiles[i][j].type = randType();
      resolveClusters();
      findMoves();
      if (moves.length > 0) done = true;
    }
  }

  function canSwap(c1, r1, c2, r2) {
    return (Math.abs(c1 - c2) === 1 && r1 === r2) ||
           (Math.abs(r1 - r2) === 1 && c1 === c2);
  }

  function mouseSwap(c1, r1, c2, r2) {
    currentMove = { c1, r1, c2, r2 };
    selectedTile.selected = false;
    animState = 2;
    animTime = 0;
    gamestate = STATES.resolve;
  }

  function getTileAt(px, py) {
    const tx = Math.floor((px - BOARD_X) / TILE_SIZE);
    const ty = Math.floor((py - BOARD_Y) / TILE_SIZE);
    if (tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS) {
      return { valid: true, col: tx, row: ty };
    }
    return { valid: false, col: 0, row: 0 };
  }

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches ? e.touches[0] : e;
    return {
      x: (touch.clientX - rect.left) * (W / rect.width),
      y: (touch.clientY - rect.top) * (H / rect.height)
    };
  }

  // ── Input handling ──
  let dragStartTile = null;
  let dragStartPos = null;

  function onDown(e) {
    e.preventDefault();
    if (gameOver) { handleGO(e); return; }
    if (gamestate !== STATES.ready) return;

    const pos = getPos(e);
    // Exit button hit check
    if (pos.x >= 0 && pos.x <= 56 && pos.y >= 0 && pos.y <= 56) {
      cleanup();
      onGameOver(score);
      return;
    }
    const mt = getTileAt(pos.x, pos.y);

    if (mt.valid) {
      let swapped = false;
      if (selectedTile.selected) {
        if (mt.col === selectedTile.col && mt.row === selectedTile.row) {
          selectedTile.selected = false;
          drag = true;
          dragStartTile = mt;
          dragStartPos = pos;
          return;
        } else if (canSwap(mt.col, mt.row, selectedTile.col, selectedTile.row)) {
          mouseSwap(mt.col, mt.row, selectedTile.col, selectedTile.row);
          swapped = true;
        }
      }
      if (!swapped) {
        selectedTile.col = mt.col;
        selectedTile.row = mt.row;
        selectedTile.selected = true;
      }
      drag = true;
      dragStartTile = mt;
      dragStartPos = pos;
    } else {
      selectedTile.selected = false;
    }
  }

  function onMove(e) {
    e.preventDefault();
    if (gameOver || gamestate !== STATES.ready || !drag || !dragStartTile) return;

    const pos = getPos(e);
    const dx = pos.x - dragStartPos.x;
    const dy = pos.y - dragStartPos.y;
    const threshold = TILE_SIZE * 0.3;

    if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
      let tc, tr;
      if (Math.abs(dx) > Math.abs(dy)) {
        tc = dragStartTile.col + (dx > 0 ? 1 : -1);
        tr = dragStartTile.row;
      } else {
        tc = dragStartTile.col;
        tr = dragStartTile.row + (dy > 0 ? 1 : -1);
      }
      if (tc >= 0 && tc < COLS && tr >= 0 && tr < ROWS) {
        mouseSwap(dragStartTile.col, dragStartTile.row, tc, tr);
      }
      drag = false;
      dragStartTile = null;
    }
  }

  function onUp(e) {
    drag = false;
    dragStartTile = null;
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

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

  function handleGO(e) {
    if (goPhase < 2) return;
    const pos = getPos(e);
    const L = goL();
    const rx = W / 2 - L.bw - L.g;
    if (pos.x >= rx && pos.x <= rx + L.bw && pos.y >= L.by && pos.y <= L.by + L.bh) {
      cleanup();
      startMatch3(canvas, onGameOver);
      return;
    }
    const hx = W / 2 + L.g;
    if (pos.x >= hx && pos.x <= hx + L.bw && pos.y >= L.by && pos.y <= L.by + L.bh) {
      cleanup();
      onGameOver(score);
      return;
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

    ctx.save();
    ctx.font = '700 32px Fredoka';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
    ctx.strokeStyle = '#8B6340'; ctx.lineWidth = 5;
    ctx.strokeText('Время вышло!', cx, L.py + 48);
    ctx.fillStyle = '#fff';
    ctx.fillText('Время вышло!', cx, L.py + 48);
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
    ctx.strokeStyle = '#A07D10'; ctx.lineWidth = 3;
    ctx.strokeText(score, cx + 4, scoreY);
    ctx.fillStyle = '#D4A017';
    ctx.fillText(score, cx + 4, scoreY);
    ctx.restore();

    ctx.save();
    ctx.font = '700 15px Nunito';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8B6340';
    ctx.shadowColor = 'rgba(0,0,0,0.15)'; ctx.shadowBlur = 1; ctx.shadowOffsetY = 1;
    ctx.fillText('Очков: ' + score, cx, scoreY + 42);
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

  // ── Update ──
  function update(dt) {
    // Timer
    if (!gameOver && gamestate === STATES.ready) {
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        gameOver = true;
        rewardClaimed = false;
        _jamEarned = Math.max(1, Math.floor(score * 0.5 * (GameManager ? GameManager.getStageMultiplier() : 1)));
        if (_adMgr) _adMgr.onGameFinished();
        if (typeof AudioManager !== 'undefined') AudioManager.playSFX('game_over');
        goPhase = 0; goTimer = 0; goAlpha = 0;
      }
    }

    // Update effects
    for (let i = effects.length - 1; i >= 0; i--) {
      effects[i].time += dt;
      if (effects[i].time >= effects[i].maxTime) effects.splice(i, 1);
    }

    if (gameOver) {
      goTimer += dt;
      goAlpha += 3 * dt;
      if (goAlpha > 1) goAlpha = 1;
      if (goTimer > 0.5 && goAlpha >= 0.95) goPhase = 2;
      return;
    }

    if (gamestate === STATES.ready) {
      // Check for no moves
      findMoves();
      if (moves.length <= 0) {
        // Reshuffle
        createLevel();
      }
    } else if (gamestate === STATES.resolve) {
      animTime += dt;

      if (animState === 0) {
        // Remove clusters
        if (animTime > ANIM_DURATION) {
          findClusters();
          if (clusters.length > 0) {
            combo++;
            if (typeof AudioManager !== 'undefined') {
              if (combo > 1) AudioManager.playSFX('combo');
              else AudioManager.playSFX('match');
            }
            for (let i = 0; i < clusters.length; i++) {
              score += POINTS_PER_JAR * clusters[i].length * combo;
            }
            removeClusters();
            animState = 1;
          } else {
            combo = 0;
            gamestate = STATES.ready;
          }
          animTime = 0;
        }
      } else if (animState === 1) {
        // Shift tiles down
        if (animTime > ANIM_DURATION) {
          shiftTiles();
          animState = 0;
          animTime = 0;
          findClusters();
          if (clusters.length <= 0) {
            combo = 0;
            gamestate = STATES.ready;
          }
        }
      } else if (animState === 2) {
        // Swap animation
        if (animTime > ANIM_DURATION) {
          swap(currentMove.c1, currentMove.r1, currentMove.c2, currentMove.r2);
          findClusters();
          if (clusters.length > 0) {
            animState = 0;
            animTime = 0;
            combo = 0;
            gamestate = STATES.resolve;
          } else {
            animState = 3;
            animTime = 0;
          }
          findMoves();
          findClusters();
        }
      } else if (animState === 3) {
        // Rewind swap
        if (animTime > ANIM_DURATION) {
          swap(currentMove.c1, currentMove.r1, currentMove.c2, currentMove.r2);
          gamestate = STATES.ready;
        }
      }
    }
  }

  // ── Draw ──
  function draw() {
    // Background
    if (imgBg.complete) {
      // Cover the entire canvas
      const imgAspect = imgBg.naturalWidth / imgBg.naturalHeight;
      const canvasAspect = W / H;
      let sw, sh, sx, sy;
      if (canvasAspect > imgAspect) {
        sw = imgBg.naturalWidth;
        sh = sw / canvasAspect;
        sx = 0;
        sy = (imgBg.naturalHeight - sh) / 2;
      } else {
        sh = imgBg.naturalHeight;
        sw = sh * canvasAspect;
        sx = (imgBg.naturalWidth - sw) / 2;
        sy = 0;
      }
      ctx.drawImage(imgBg, sx, sy, sw, sh, 0, 0, W, H);
    } else {
      ctx.fillStyle = '#8B5E3C';
      ctx.fillRect(0, 0, W, H);
    }

    // Board background (semi-transparent dark)
    ctx.fillStyle = 'rgba(30, 15, 5, 0.35)';
    rr(BOARD_X - 6, BOARD_Y - 6, BOARD_W + 12, BOARD_H + 12, 12);
    ctx.fill();

    // Draw tiles
    for (let i = 0; i < COLS; i++) {
      for (let j = 0; j < ROWS; j++) {
        const t = tiles[i][j];
        if (t.type < 0) continue;

        const shift = t.shift;
        const progress = Math.min(animTime / ANIM_DURATION, 1);
        const yOff = (gamestate === STATES.resolve && animState === 1) ? progress * shift : 0;

        const tx = BOARD_X + i * TILE_SIZE;
        const ty = BOARD_Y + (j - shift + yOff * shift) * TILE_SIZE;
        // Actually: shift means tile needs to move DOWN by shift rows
        // During anim state 1, tiles visually move from (j) to (j + shift)
        const drawY = BOARD_Y + j * TILE_SIZE + (gamestate === STATES.resolve && animState === 1 ? progress * shift * TILE_SIZE : 0);

        const pad = 2;
        const img = jarImgs[t.type];
        if (img && img.complete) {
          ctx.drawImage(img, tx + pad, BOARD_Y + j * TILE_SIZE + pad, TILE_SIZE - pad * 2, TILE_SIZE - pad * 2);
        } else {
          const colors = ['#e74c3c', '#e67e22', '#9b59b6', '#2ecc71', '#f1c40f'];
          ctx.fillStyle = colors[t.type];
          rr(tx + pad, BOARD_Y + j * TILE_SIZE + pad, TILE_SIZE - pad * 2, TILE_SIZE - pad * 2, 6);
          ctx.fill();
        }

        // Selection highlight
        if (selectedTile.selected && selectedTile.col === i && selectedTile.row === j) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.lineWidth = 3;
          rr(tx + 1, BOARD_Y + j * TILE_SIZE + 1, TILE_SIZE - 2, TILE_SIZE - 2, 6);
          ctx.stroke();
        }
      }
    }

    // Swap animation overlay
    if (gamestate === STATES.resolve && (animState === 2 || animState === 3)) {
      const progress = Math.min(animTime / ANIM_DURATION, 1);
      const p = animState === 2 ? progress : 1 - progress;
      const dc = currentMove.c2 - currentMove.c1;
      const dr = currentMove.r2 - currentMove.r1;

      // Draw black under both tiles
      const x1 = BOARD_X + currentMove.c1 * TILE_SIZE;
      const y1 = BOARD_Y + currentMove.r1 * TILE_SIZE;
      const x2 = BOARD_X + currentMove.c2 * TILE_SIZE;
      const y2 = BOARD_Y + currentMove.r2 * TILE_SIZE;

      ctx.fillStyle = 'rgba(30, 15, 5, 0.6)';
      ctx.fillRect(x1, y1, TILE_SIZE, TILE_SIZE);
      ctx.fillRect(x2, y2, TILE_SIZE, TILE_SIZE);

      // Tile 1 moves towards tile 2
      const ax1 = x1 + dc * p * TILE_SIZE;
      const ay1 = y1 + dr * p * TILE_SIZE;
      // Tile 2 moves towards tile 1
      const ax2 = x2 - dc * p * TILE_SIZE;
      const ay2 = y2 - dr * p * TILE_SIZE;

      const t1 = tiles[currentMove.c1][currentMove.r1].type;
      const t2 = tiles[currentMove.c2][currentMove.r2].type;
      const pad = 2;

      function drawJar(type, x, y) {
        if (type >= 0 && jarImgs[type] && jarImgs[type].complete) {
          ctx.drawImage(jarImgs[type], x + pad, y + pad, TILE_SIZE - pad * 2, TILE_SIZE - pad * 2);
        }
      }

      drawJar(t1, ax1, ay1);
      drawJar(t2, ax2, ay2);
    }

    // Match effects
    for (const fx of effects) {
      if (!imgFx.complete) continue;
      const p = fx.time / fx.maxTime;
      const scale = 0.5 + p * 0.8;
      const alpha = 1 - p;
      const sz = TILE_SIZE * scale;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(imgFx, fx.x - sz / 2, fx.y - sz / 2, sz, sz);
      ctx.restore();
    }

    // ── Top UI ──
    // Score with jam icon
    ctx.save();
    // Dark capsule background
    rr(W / 2 - 70, 50, 140, 36, 18);
    ctx.fillStyle = 'rgba(40, 20, 10, 0.75)';
    ctx.fill();
    if (imgJam.complete) ctx.drawImage(imgJam, W / 2 - 58, 54, 28, 28);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 22px Nunito';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(score, W / 2 - 24, 68);
    ctx.restore();

    // Timer
    ctx.save();
    rr(W / 2 - 45, 96, 90, 30, 15);
    ctx.fillStyle = timeLeft <= 10 ? 'rgba(180, 30, 30, 0.8)' : 'rgba(40, 20, 10, 0.65)';
    ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 18px Nunito';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const mins = Math.floor(timeLeft / 60);
    const secs = Math.floor(timeLeft % 60);
    ctx.fillText((mins > 0 ? mins + ':' : '') + (secs < 10 && mins > 0 ? '0' : '') + secs, W / 2, 111);
    ctx.restore();

    // Combo text
    if (combo > 1) {
      ctx.save();
      ctx.fillStyle = '#FFD700';
      ctx.font = 'bold 28px Fredoka';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 4;
      ctx.fillText('x' + combo + ' COMBO!', W / 2, 140);
      ctx.restore();
    }

    // Exit button
    if (!gameOver) {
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

    // Hint text at bottom
    if (gamestate === STATES.ready && !gameOver) {
      ctx.save();
      ctx.globalAlpha = 0.4 + Math.sin(Date.now() * 0.003) * 0.2;
      ctx.fillStyle = '#fff'; ctx.font = '14px Nunito';
      ctx.textAlign = 'center';
      ctx.fillText('Свайпни банку для обмена', W / 2, BOARD_Y + BOARD_H + 30);
      ctx.restore();
    }

    // Game Over
    if (gameOver) {
      ctx.fillStyle = 'rgba(0,0,0,' + (goAlpha * 0.6) + ')';
      ctx.fillRect(0, 0, W, H);
      if (goPhase >= 2) drawGO();
    }
  }

  // ── Game loop ──
  function tick(ts) {
    if (animFrame === null) return;
    const dtMs = lastTime ? Math.min(ts - lastTime, 100) : 16.67;
    lastTime = ts;
    const dt = dtMs / 1000;

    update(dt);
    draw();

    animFrame = requestAnimationFrame(tick);
  }

  // ── Init ──
  createLevel();
  findMoves();
  findClusters();

  animFrame = requestAnimationFrame(tick);

  // ── Cleanup ──
  function cleanup() {
    if (animFrame !== null) { cancelAnimationFrame(animFrame); animFrame = null; }
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
  }

  return cleanup;
}
