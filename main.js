/**
 * main.js
 * Screen switching, UI events, high score persistence, and game bootstrap.
 *
 * Defensive initialization ensures the Play button always works, even if the DOM isn't fully ready.
 */

import { createSnakeGame } from './games.js';
import { flashElement, pulseText } from './animations.js';

function ready(fn) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', fn, { once: true });
  } else {
    fn();
  }
}

ready(() => {
  // Screens
  const mainMenu = document.getElementById('main-menu');
  const snakeScreen = document.getElementById('snake-game');
  const loadingScreen = document.getElementById('loading-screen');

  // HUD
  const highScoreEl = document.getElementById('high-score');
  const bestLengthEl = document.getElementById('best-length');

  // Controls (menu)
  const playBtn = document.getElementById('play-btn');
  const difficultySel = document.getElementById('difficulty');
  const wrapSel = document.getElementById('wrap');
  const gridSel = document.getElementById('gridSize');

  // Game elements
  const backBtn = document.getElementById('back-btn');
  const pauseBtn = document.getElementById('pause-btn');
  const restartBtn = document.getElementById('restart-btn');
  const scoreEl = document.getElementById('snake-score');
  const lengthEl = document.getElementById('snake-length');
  const canvas = document.getElementById('snake-canvas');

  // Overlay
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlaySubtitle = document.getElementById('overlay-subtitle');
  const resumeBtn = document.getElementById('resume-btn');
  const overlayRestartBtn = document.getElementById('overlay-restart-btn');
  const overlayMenuBtn = document.getElementById('overlay-menu-btn');

  // Mobile gesture target is the canvas surface
  const surface = document.getElementById('snake-canvas');

  // Guard critical elements
  const required = { mainMenu, snakeScreen, loadingScreen, playBtn, canvas, scoreEl, lengthEl, overlay, overlayTitle, overlaySubtitle };
  for (const [k, v] of Object.entries(required)) {
    if (!v) console.warn(`[NeoSnake] Missing DOM element: ${k}`);
  }

  // Persistence keys
  const HS_KEY = 'neo-snake-highscore';
  const BL_KEY = 'neo-snake-bestlength';

  let highScore = Number(localStorage.getItem(HS_KEY) || 0);
  let bestLength = Number(localStorage.getItem(BL_KEY) || 0);
  renderBest();

  function renderBest() {
    if (highScoreEl) highScoreEl.textContent = String(highScore);
    if (bestLengthEl) bestLengthEl.textContent = String(bestLength);
  }

  // Settings provider - read from UI
  function getSettings() {
    const difficulty = difficultySel?.value || 'normal';
    const wrapMode = wrapSel?.value || 'solid';
    const gridSize = Number(gridSel?.value || 16);

    let speedMs = 110; // base
    if (difficulty === 'easy') speedMs = 140;
    else if (difficulty === 'normal') speedMs = 110;
    else if (difficulty === 'hard') speedMs = 85;
    else if (difficulty === 'extreme') speedMs = 65;

    return { speedMs, gridSize, wrapMode };
  }

  let game = null;

  // Screen management
  function showScreen(el) {
    [mainMenu, snakeScreen, loadingScreen].forEach(s => s?.classList.remove('active'));
    el?.classList.add('active');
  }

  function startLoadingThen(fn) {
    showScreen(loadingScreen);
    setTimeout(() => { fn(); }, 250);
  }

  // Initialize game instance
  function ensureGame() {
    if (game) return;

    game = createSnakeGame({
      canvas,
      scoreEl,
      lengthEl,
      overlay,
      overlayTitle,
      overlaySubtitle,
      settingsProvider: getSettings,
      onScore: (score, len) => {
        if (score > highScore) {
          highScore = score;
          localStorage.setItem(HS_KEY, String(highScore));
          renderBest();
          flashElement(highScoreEl, '#7cff6b');
          pulseText(highScoreEl);
        }
        if (len > bestLength) {
          bestLength = len;
          localStorage.setItem(BL_KEY, String(bestLength));
          renderBest();
          flashElement(bestLengthEl, '#7cff6b');
          pulseText(bestLengthEl);
        }
      },
      onGameOver: (score, len) => {
        if (score > highScore) {
          highScore = score;
          localStorage.setItem(HS_KEY, String(highScore));
        }
        if (len > bestLength) {
          bestLength = len;
          localStorage.setItem(BL_KEY, String(bestLength));
        }
        renderBest();
      },
    });

    // Keyboard
    window.addEventListener('keydown', (e) => {
      const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '];
      if (keys.includes(e.key)) e.preventDefault();
      game.handleKey(e);
    }, { passive: false });
  }

  // Wire menu actions
  playBtn?.addEventListener('click', () => {
    console.debug('[NeoSnake] Play clicked');
    ensureGame();
    startLoadingThen(() => {
      showScreen(snakeScreen);
      game.applySettings();
      game.start();
      if (scoreEl) scoreEl.textContent = '0';
      if (lengthEl) lengthEl.textContent = '1';
    });
  });

  // Update settings on change
  [difficultySel, wrapSel, gridSel].forEach(sel => {
    sel?.addEventListener('change', () => {
      if (!game) return;
      game.applySettings();
    });
  });

  // Game header actions
  backBtn?.addEventListener('click', () => {
    game?.stop();
    showScreen(mainMenu);
  });
  pauseBtn?.addEventListener('click', () => game?.pause());
  restartBtn?.addEventListener('click', () => game?.restart());

  // Overlay actions
  resumeBtn?.addEventListener('click', () => game?.resume());
  overlayRestartBtn?.addEventListener('click', () => game?.restart());
  overlayMenuBtn?.addEventListener('click', () => {
    game?.stop();
    showScreen(mainMenu);
  });

  // Mobile swipe gestures for direction control
  (function setupSwipe() {
    if (!surface) return;

    let startX = 0, startY = 0, startT = 0;
    const MIN_DIST = 24;        // px movement threshold
    const MAX_OFF_AXIS = 2000;  // effectively ignore
    const MAX_TAP_TIME = 350;   // ms considered a quick swipe
    let scrolling = false;

    surface.addEventListener('touchstart', (e) => {
      if (!e.touches || e.touches.length === 0) return;
      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      startT = performance.now();
      scrolling = false;
    }, { passive: true });

    surface.addEventListener('touchmove', (e) => {
      // prevent page scroll if movement is strongly directional
      if (!e.touches || e.touches.length === 0) return;
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      if (Math.abs(dx) > MIN_DIST || Math.abs(dy) > MIN_DIST) {
        // lock scroll on intended swipe axis
        const horizontal = Math.abs(dx) > Math.abs(dy);
        if (horizontal && Math.abs(dy) < MAX_OFF_AXIS) {
          e.preventDefault();
          scrolling = true;
        } else if (!horizontal && Math.abs(dx) < MAX_OFF_AXIS) {
          e.preventDefault();
          scrolling = true;
        }
      }
    }, { passive: false });

    surface.addEventListener('touchend', (e) => {
      const endT = performance.now();
      const touch = (e.changedTouches && e.changedTouches[0]) || null;
      if (!touch) return;

      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      const adx = Math.abs(dx);
      const ady = Math.abs(dy);

      if (adx < MIN_DIST && ady < MIN_DIST) {
        // small tap - no direction change
        return;
      }

      // Quick gesture bias
      const isQuick = (endT - startT) <= MAX_TAP_TIME;

      if (adx > ady) {
        // horizontal swipe
        if (dx > 0) game?.tapDirection('right'); else game?.tapDirection('left');
      } else {
        // vertical swipe
        if (dy > 0) game?.tapDirection('down'); else game?.tapDirection('up');
      }

      if (scrolling || isQuick) {
        e.preventDefault();
      }
    }, { passive: false });

    // Prevent double-tap zoom on iOS when tapping quickly on the canvas
    surface.addEventListener('touchstart', (e) => {
      if (e.touches.length > 1) e.preventDefault();
    }, { passive: false });
  })();

  // Initial
  showScreen(mainMenu);
});