/**
 * games.js
 * Snake game implementation with adjustable difficulty, wrap/solid walls,
 * pause/restart, high score persistence, and mobile controls.
 *
 * Exports:
 *   createSnakeGame(options)
 */

import { flashElement, pulseText, confetti } from './animations.js';

export function createSnakeGame({
  canvas,
  scoreEl,
  lengthEl,
  overlay,
  overlayTitle,
  overlaySubtitle,
  onGameOver,
  onScore,
  settingsProvider, // () => { speedMs, gridSize, wrapMode: 'wrap'|'solid' }
}) {
  const ctx = canvas.getContext('2d');
  let rafId = null;
  let lastTick = 0;

  // Game state
  let grid = 16; // dynamic via settings
  let cell = 0;
  let speedMs = 110;
  let wrapMode = 'solid';

  let snake = [];
  let dir = { x: 1, y: 0 };
  let nextDir = { x: 1, y: 0 };
  let food = { x: 5, y: 5 };
  let score = 0;
  let running = false;
  let paused = false;
  let gameOver = false;

  function applySettings() {
    const s = settingsProvider?.() || {};
    grid = s.gridSize || 16;
    speedMs = s.speedMs || 110;
    wrapMode = s.wrapMode || 'solid';
    cell = Math.floor(canvas.width / grid);
  }

  function init() {
    applySettings();
    snake = [{ x: Math.floor(grid / 2), y: Math.floor(grid / 2) }];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    placeFood();
    score = 0;
    updateHUD();
    gameOver = false;
    paused = false;
  }

  function updateHUD() {
    if (scoreEl) scoreEl.textContent = String(score);
    if (lengthEl) lengthEl.textContent = String(snake.length);
  }

  function placeFood() {
    let tries = 0;
    do {
      food.x = Math.floor(Math.random() * grid);
      food.y = Math.floor(Math.random() * grid);
      tries++;
      if (tries > 200) break;
    } while (snake.some(s => s.x === food.x && s.y === food.y));
  }

  function setDirection(nx, ny) {
    // Prevent reversing directly
    if (nx === -dir.x && ny === -dir.y) return;
    nextDir = { x: nx, y: ny };
  }

  function tickFrame(ts) {
    if (!running) return;
    rafId = requestAnimationFrame(tickFrame);
    if (paused || gameOver) return;

    if (ts - lastTick < speedMs) return;
    lastTick = ts;

    step();
    draw();
  }

  function wrapCoord(v) {
    if (v < 0) return grid - 1;
    if (v >= grid) return 0;
    return v;
  }

  function collideWall(x, y) {
    return x < 0 || x >= grid || y < 0 || y >= grid;
  }

  function step() {
    dir = nextDir;
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    if (wrapMode === 'wrap') {
      head.x = wrapCoord(head.x);
      head.y = wrapCoord(head.y);
    } else {
      if (collideWall(head.x, head.y)) {
        endGame('Game Over', 'You hit the wall');
        return;
      }
    }

    // Self-collision
    if (snake.some((s, i) => i > 0 && s.x === head.x && s.y === head.y)) {
      endGame('Game Over', 'You bit yourself');
      return;
    }

    snake.unshift(head);

    // Eat food
    if (head.x === food.x && head.y === food.y) {
      score += 10;
      onScore?.(score, snake.length);
      updateHUD();
      placeFood();
      // confetti on canvas center
      const rect = canvas.getBoundingClientRect();
      confetti(canvas.parentElement, rect.width / 2, rect.height / 2, 18);
      flashElement(scoreEl?.closest('.hud-card') || scoreEl);
    } else {
      snake.pop();
    }
  }

  function drawGrid() {
    const w = canvas.width;
    const h = canvas.height;

    // base subtle checkerboard to enhance "classic grid" feel
    const checker = Math.max(1, Math.floor(cell));
    for (let y = 0; y < grid; y++) {
      for (let x = 0; x < grid; x++) {
        const px = x * cell;
        const py = y * cell;
        const on = (x + y) % 2 === 0;
        ctx.fillStyle = on ? 'rgba(148,163,184,0.06)' : 'rgba(148,163,184,0.03)';
        ctx.fillRect(px, py, checker, checker);
        // stretch to full cell with alpha; cheaper than many strokes
        ctx.globalAlpha = 0.08;
        ctx.fillRect(px, py, cell, cell);
        ctx.globalAlpha = 1;
      }
    }

    // thin grid lines on top
    ctx.strokeStyle = 'rgba(148,163,184,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= grid; i++) {
      const p = i * cell + 0.5;
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
    }
    ctx.stroke();
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // vignette background stays via CSS, we just draw game
    drawGrid();

    // draw food as a glossy apple with leaf + soft glow
    const fx = food.x * cell;
    const fy = food.y * cell;

    // soft outer glow
    {
      const g = ctx.createRadialGradient(
        fx + cell * 0.5, fy + cell * 0.5, 2,
        fx + cell * 0.5, fy + cell * 0.5, cell * 0.8
      );
      g.addColorStop(0, 'rgba(255, 78, 78, 0.55)');
      g.addColorStop(1, 'rgba(255, 78, 78, 0.04)');
      ctx.fillStyle = g;
      ctx.fillRect(fx, fy, cell, cell);
    }

    // apple body with radial highlight
    {
      const cx = fx + cell * 0.5;
      const cy = fy + cell * 0.5;
      const radius = Math.max(4, cell * 0.34);
      const g = ctx.createRadialGradient(
        cx - radius * 0.4, cy - radius * 0.4, 1,
        cx, cy, radius
      );
      g.addColorStop(0, '#ff7a7a');
      g.addColorStop(1, '#e83d3d');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // specular highlight
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.ellipse(cx - radius * 0.35, cy - radius * 0.35, radius * 0.28, radius * 0.18, -0.6, 0, Math.PI * 2);
      ctx.fill();

      // stem
      ctx.strokeStyle = '#5a3a1f';
      ctx.lineWidth = Math.max(1, Math.floor(cell * 0.08));
      ctx.beginPath();
      ctx.moveTo(cx, cy - radius * 0.9);
      ctx.quadraticCurveTo(cx + radius * 0.1, cy - radius * 1.2, cx + radius * 0.02, cy - radius * 1.4);
      ctx.stroke();

      // leaf
      ctx.fillStyle = '#78dd5b';
      ctx.beginPath();
      ctx.moveTo(cx + radius * 0.05, cy - radius * 1.1);
      ctx.quadraticCurveTo(cx + radius * 0.55, cy - radius * 1.25, cx + radius * 0.35, cy - radius * 0.8);
      ctx.quadraticCurveTo(cx + radius * 0.15, cy - radius * 0.95, cx + radius * 0.05, cy - radius * 1.1);
      ctx.fill();
    }

    // snake - rounded segments with gradient, distinct glossy head, subtle segment spacing
    const gap = Math.max(0.5, Math.floor(cell * 0.08));
    const radius = Math.max(2, Math.floor(cell * 0.25));

    function drawRoundedRect(px, py, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(px + rr, py);
      ctx.arcTo(px + w, py, px + w, py + h, rr);
      ctx.arcTo(px + w, py + h, px, py + h, rr);
      ctx.arcTo(px, py + h, px, py, rr);
      ctx.arcTo(px, py, px + w, py, rr);
      ctx.closePath();
      ctx.fill();
    }

    for (let i = snake.length - 1; i >= 0; i--) {
      const s = snake[i];
      const x = s.x * cell + gap / 2;
      const y = s.y * cell + gap / 2;
      const w = cell - gap;
      const h = cell - gap;

      // Body green gradient slightly changing towards tail
      const t = i / Math.max(1, snake.length - 1);
      const g1 = `rgba(${Math.floor(46 + t * 20)}, ${Math.floor(190 + t * 30)}, ${Math.floor(70 + t * 10)}, 1)`;
      const g2 = `rgba(${Math.floor(22 + t * 10)}, ${Math.floor(120 + t * 20)}, ${Math.floor(40 + t * 8)}, 1)`;
      const lg = ctx.createLinearGradient(x, y, x, y + h);
      lg.addColorStop(0, g1);
      lg.addColorStop(1, g2);
      ctx.fillStyle = lg;
      drawRoundedRect(x, y, w, h, radius);

      // glossy highlight stripe
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      drawRoundedRect(x + w * 0.15, y + h * 0.12, w * 0.7, h * 0.14, radius * 0.6);
    }

    // head with distinct color, eyes that follow direction, and subtle nose
    const h = snake[0];
    if (h) {
      const hx = h.x * cell + gap / 2;
      const hy = h.y * cell + gap / 2;
      const w = cell - gap;
      const hgt = cell - gap;

      // head gradient (brighter)
      const lg = ctx.createLinearGradient(hx, hy, hx, hy + hgt);
      lg.addColorStop(0, '#69ff8a');
      lg.addColorStop(1, '#2bbb56');
      ctx.fillStyle = lg;
      drawRoundedRect(hx, hy, w, hgt, radius);

      // tiny nostril / mouth mark on movement direction
      ctx.fillStyle = 'rgba(10,16,28,0.35)';
      const dot = Math.max(2, Math.floor(cell * 0.12));
      if (dir.x === 1) ctx.fillRect(hx + w - dot - 2, hy + hgt / 2 - 1, dot, 2);
      if (dir.x === -1) ctx.fillRect(hx + 2, hy + hgt / 2 - 1, dot, 2);
      if (dir.y === 1) ctx.fillRect(hx + w / 2 - 1, hy + hgt - dot - 2, 2, dot);
      if (dir.y === -1) ctx.fillRect(hx + w / 2 - 1, hy + 2, 2, dot);

      // eyes (white + pupil)
      const eyeR = Math.max(2, Math.floor(cell * 0.16));
      const pupilR = Math.max(1, Math.floor(cell * 0.08));
      ctx.fillStyle = '#ffffff';

      if (dir.x !== 0) {
        const ex = dir.x > 0 ? hx + w - eyeR - 3 : hx + 3;
        const ey1 = hy + 3 + eyeR * 0.1;
        const ey2 = hy + hgt - eyeR - 3 - eyeR * 0.1;

        ctx.beginPath(); ctx.arc(ex, ey1, eyeR, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(ex, ey2, eyeR, 0, Math.PI * 2); ctx.fill();

        // pupils biased towards movement
        ctx.fillStyle = '#0b0f19';
        const px = dir.x > 0 ? ex + eyeR * 0.25 : ex - eyeR * 0.25;
        ctx.beginPath(); ctx.arc(px, ey1, pupilR, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(px, ey2, pupilR, 0, Math.PI * 2); ctx.fill();
      } else {
        const ey = dir.y > 0 ? hy + hgt - eyeR - 3 : hy + 3;
        const ex1 = hx + 3 + eyeR * 0.1;
        const ex2 = hx + w - eyeR - 3 - eyeR * 0.1;

        ctx.beginPath(); ctx.arc(ex1, ey, eyeR, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(ex2, ey, eyeR, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = '#0b0f19';
        const py = dir.y > 0 ? ey + eyeR * 0.25 : ey - eyeR * 0.25;
        ctx.beginPath(); ctx.arc(ex1, py, pupilR, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(ex2, py, pupilR, 0, Math.PI * 2); ctx.fill();
      }

      // fast tongue flick
      if (speedMs <= 85) {
        ctx.fillStyle = '#ff4d6d';
        if (dir.x === 1) ctx.fillRect(hx + w - 1, hy + hgt / 2 - 1, 2, 2);
        if (dir.x === -1) ctx.fillRect(hx - 1, hy + hgt / 2 - 1, 2, 2);
        if (dir.y === 1) ctx.fillRect(hx + w / 2 - 1, hy + hgt - 1, 2, 2);
        if (dir.y === -1) ctx.fillRect(hx + w / 2 - 1, hy - 1, 2, 2);
      }
    }
  }

  function endGame(title, subtitle) {
    gameOver = true;
    paused = false;
    running = false;
    overlayTitle.textContent = title;
    overlaySubtitle.textContent = `${subtitle} • Score ${score} • Length ${snake.length}`;
    overlay.classList.remove('hidden');
    onGameOver?.(score, snake.length);
  }

  // removed legacy no-op

  // Public API
  function start() {
    if (running) return;
    init();
    running = true;
    overlay.classList.add('hidden');
    lastTick = performance.now();
    draw(); // first paint
    rafId = requestAnimationFrame(tickFrame);
  }

  function pause() {
    if (!running || gameOver) return;
    paused = true;
    overlayTitle.textContent = 'Paused';
    overlaySubtitle.textContent = 'Press Resume or P';
    overlay.classList.remove('hidden');
  }

  function resume() {
    if (!running || gameOver) return;
    paused = false;
    overlay.classList.add('hidden');
  }

  function restart() {
    cancelAnimationFrame(rafId);
    running = false;
    gameOver = false;
    init();
    running = true;
    overlay.classList.add('hidden');
    lastTick = performance.now();
    draw();
    rafId = requestAnimationFrame(tickFrame);
  }

  function stop() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
  }

  function handleKey(e) {
    const k = e.key.toLowerCase();
    if (k === 'arrowup' || k === 'w') setDirection(0, -1);
    else if (k === 'arrowdown' || k === 's') setDirection(0, 1);
    else if (k === 'arrowleft' || k === 'a') setDirection(-1, 0);
    else if (k === 'arrowright' || k === 'd') setDirection(1, 0);
    else if (k === 'p') {
      if (paused) resume(); else pause();
      pulseText(overlayTitle);
    } else if (k === 'r') {
      restart();
    }
  }

  function tapDirection(dirName) {
    if (dirName === 'up') setDirection(0, -1);
    if (dirName === 'down') setDirection(0, 1);
    if (dirName === 'left') setDirection(-1, 0);
    if (dirName === 'right') setDirection(1, 0);
  }

  return {
    start,
    pause,
    resume,
    restart,
    stop,
    handleKey,
    tapDirection,
    getState: () => ({ score, length: snake.length }),
    applySettings: () => { applySettings(); draw(); },
  };
}