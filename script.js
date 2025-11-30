(function () {
  'use strict';

  const SIZE = 4;
  let board = [];
  let score = 0;
  let bestScore = 0;
  let gameOver = false;

  let undoAvailable = false;
  let prevState = null;

  let boardEl, scoreEl, bestScoreEl;
  let newGameBtn, undoBtn, leaderboardBtn;
  let mobileControlsEl;

  let gameOverOverlayEl, gameOverMessageEl, saveRecordBlockEl,
      playerNameInputEl, saveScoreBtnEl, saveStatusEl,
      restartFromOverlayBtnEl, closeOverlayBtnEl;

  let leaderboardModalEl, leaderboardBodyEl, closeLeaderboardBtnEl;

  document.addEventListener('DOMContentLoaded', init);

  function init() {
    cacheDom();
    initEventListeners();
    startNewGame();
  }

  function cacheDom() {
    boardEl = document.getElementById('game-board');
    scoreEl = document.getElementById('score');
    bestScoreEl = document.getElementById('best-score');

    newGameBtn = document.getElementById('new-game-btn');
    undoBtn = document.getElementById('undo-btn');
    leaderboardBtn = document.getElementById('leaderboard-btn');

    mobileControlsEl = document.getElementById('mobile-controls');

    gameOverOverlayEl = document.getElementById('game-over-overlay');
    gameOverMessageEl = document.getElementById('game-over-message');
    saveRecordBlockEl = document.getElementById('save-record-block');
    playerNameInputEl = document.getElementById('player-name');
    saveScoreBtnEl = document.getElementById('save-score-btn');
    saveStatusEl = document.getElementById('save-status');
    restartFromOverlayBtnEl = document.getElementById('restart-from-overlay-btn');
    closeOverlayBtnEl = document.getElementById('close-overlay-btn');

    leaderboardModalEl = document.getElementById('leaderboard-modal');
    leaderboardBodyEl = document.getElementById('leaderboard-body');
    closeLeaderboardBtnEl = document.getElementById('close-leaderboard-btn');
  }

  function initEventListeners() {
    newGameBtn.addEventListener('click', () => {
      startNewGame();
    });
  }

  function createEmptyBoard() {
    const arr = [];
    for (let r = 0; r < SIZE; r++) {
      arr[r] = new Array(SIZE).fill(0);
    }
    return arr;
  }

  function cloneBoard(b) {
    return b.map(row => row.slice());
  }

  function getRandomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
    }

  function getEmptyCells(b) {
    const cells = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (b[r][c] === 0) cells.push({ row: r, col: c });
      }
    }
    return cells;
  }

  function addRandomTile(b) {
    const empties = getEmptyCells(b);
    if (empties.length === 0) return null;

    const randIndex = getRandomInt(0, empties.length - 1);
    const cell = empties[randIndex];

    const value = Math.random() < 0.9 ? 2 : 4;
    b[cell.row][cell.col] = value;

    return cell;
  }

  function startNewGame() {
    board = createEmptyBoard();
    score = 0;
    gameOver = false;
    undoAvailable = false;
    prevState = null;

    const initialTiles = getRandomInt(1, 3);
    const newTiles = [];
    for (let i = 0; i < initialTiles; i++) {
      const cell = addRandomTile(board);
      if (cell) newTiles.push(cell);
    }

    render(newTiles, []);
    hideGameOverOverlay();
  }

  function render(newTiles = [], mergedPositions = []) {
    renderBoard(newTiles, mergedPositions);
    scoreEl.textContent = String(score);
    bestScoreEl.textContent = String(bestScore);

    undoBtn.disabled = !undoAvailable || gameOver;

  }

  function renderBoard(newTiles, mergedPositions) {
    boardEl.innerHTML = '';
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const value = board[r][c];
        const tile = document.createElement('div');
        tile.classList.add('tile');

        if (value === 0) {
          tile.classList.add('tile-empty');
        } else {
          tile.textContent = value;
          let valClass = 'tile-super';
          if (value <= 2048) {
            valClass = 'tile-' + value;
          }
          tile.classList.add(valClass);

          if (newTiles.some(cell => cell.row === r && cell.col === c)) {
            tile.classList.add('tile-new');
          }
          if (mergedPositions.some(cell => cell.row === r && cell.col === c)) {
            tile.classList.add('tile-merged');
          }
        }

        boardEl.appendChild(tile);
      }
    }
  }


  function hideGameOverOverlay() {
    gameOverOverlayEl.classList.add('hidden');
  }

})(); 