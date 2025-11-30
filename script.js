(function () {
  'use strict';

  const SIZE = 4;

  const STORAGE_KEY_STATE = 'game2048_state';
  const STORAGE_KEY_BEST = 'game2048_bestScore';
  const STORAGE_KEY_LEADERBOARD = 'game2048_leaderboard';
  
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

  const SWIPE_THRESHOLD = 40;

  let touchStartX = null;
  let touchStartY = null;

  document.addEventListener('DOMContentLoaded', init);

  function init() {
    cacheDom();
    initEventListeners();
    loadBestScoreFromStorage();
    loadGameFromStorageOrStartNew();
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

    undoBtn.addEventListener('click', () => {
      handleUndo();
    });
    leaderboardBtn.addEventListener('click', () => {
      openLeaderboard();
    });

    closeLeaderboardBtnEl.addEventListener('click', () => {
      closeLeaderboard();
    });

    window.addEventListener('keydown', (e) => {
      if (isAnyOverlayVisible()) return;
      if (e.target && e.target.tagName === 'INPUT') return;

      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          handleMove('left');
          break;
        case 'ArrowRight':
          e.preventDefault();
          handleMove('right');
          break;
        case 'ArrowUp':
          e.preventDefault();
          handleMove('up');
          break;
        case 'ArrowDown':
          e.preventDefault();
          handleMove('down');
          break;
      }
    });

    saveScoreBtnEl.addEventListener('click', () => {
      handleSaveScore();
    });

    restartFromOverlayBtnEl.addEventListener('click', () => {
      hideGameOverOverlay();
      startNewGame();
    });

    closeOverlayBtnEl.addEventListener('click', () => {
      hideGameOverOverlay();
      updateControlsVisibility();
    });

    if (boardEl) {
      boardEl.addEventListener('touchstart', handleTouchStart, { passive: true });
      boardEl.addEventListener('touchend', handleTouchEnd, { passive: true });
    };
  }

  function handleTouchStart(e) {
    const touch = e.changedTouches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
  }

  function handleTouchEnd(e) {
    if (touchStartX === null || touchStartY === null) return;
    if (isAnyOverlayVisible()) {
      touchStartX = touchStartY = null;
      return;
    }

    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (Math.max(absX, absY) < SWIPE_THRESHOLD) {
      touchStartX = touchStartY = null;
      return;
    }

    let dir;
    if (absX > absY) {
      dir = dx > 0 ? 'right' : 'left';
    } else {
      dir = dy > 0 ? 'down' : 'up';
    }

    handleMove(dir);

    touchStartX = touchStartY = null;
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

  function processLineLeft(line) {
    let cells = line.filter(v => v !== 0);
    let scoreGained = 0;
    const mergedIndices = new Set();

    let merged;
    do {
      merged = false;
      for (let i = 0; i < cells.length - 1; i++) {
        if (cells[i] !== 0 && cells[i] === cells[i + 1]) {
          const mergedValue = cells[i] * 2;
          scoreGained += mergedValue;
          cells[i] = mergedValue;
          cells.splice(i + 1, 1);
          merged = true;
          mergedIndices.add(i);
          break;
        }
      }
    } while (merged);

    while (cells.length < SIZE) {
      cells.push(0);
    }

    return {
      newLine: cells,
      scoreGained,
      mergedIndices: Array.from(mergedIndices)
    };
  }

  function moveBoard(b, direction) {
    const newBoard = createEmptyBoard();
    let totalScoreGained = 0;
    let moved = false;
    const mergedPositions = [];

    if (direction === 'left' || direction === 'right') {
      for (let r = 0; r < SIZE; r++) {
        const row = b[r].slice();
        let line = row;
        let reversed = false;

        if (direction === 'right') {
          line = row.slice().reverse();
          reversed = true;
        }

        const { newLine, scoreGained, mergedIndices } = processLineLeft(line);
        totalScoreGained += scoreGained;

        let finalLine = newLine;
        if (reversed) {
          finalLine = newLine.slice().reverse();
        }

        for (let c = 0; c < SIZE; c++) {
          newBoard[r][c] = finalLine[c];
          if (finalLine[c] !== b[r][c]) moved = true;
        }

        mergedIndices.forEach(idx => {
          let col = idx;
          if (reversed) {
            col = SIZE - 1 - idx;
          }
          mergedPositions.push({ row: r, col });
        });
      }
    } else {
      for (let c = 0; c < SIZE; c++) {
        const col = [];
        for (let r = 0; r < SIZE; r++) {
          col.push(b[r][c]);
        }

        let line = col;
        let reversed = false;

        if (direction === 'down') {
          line = col.slice().reverse();
          reversed = true;
        }

        const { newLine, scoreGained, mergedIndices } = processLineLeft(line);
        totalScoreGained += scoreGained;

        let finalCol = newLine;
        if (reversed) {
          finalCol = newLine.slice().reverse();
        }

        for (let r = 0; r < SIZE; r++) {
          newBoard[r][c] = finalCol[r];
          if (finalCol[r] !== b[r][c]) moved = true;
        }

        mergedIndices.forEach(idx => {
          let row = idx;
          if (reversed) {
            row = SIZE - 1 - idx;
          }
          mergedPositions.push({ row, col: c });
        });
      }
    }

    return {
      board: newBoard,
      moved,
      scoreGained: totalScoreGained,
      mergedPositions
    };
  }

  function isGameOverBoard(b) {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (b[r][c] === 0) return false;
      }
    }

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const value = b[r][c];
        if (r + 1 < SIZE && b[r + 1][c] === value) return false;
        if (c + 1 < SIZE && b[r][c + 1] === value) return false;
      }
    }

    return true;
  }

  function handleMove(direction) {
    if (gameOver) return;
    if (isAnyOverlayVisible && isAnyOverlayVisible()) return;

    const prevBoardForAnim = cloneBoard(board);

    const result = moveBoard(board, direction);
    if (!result.moved) return;

    prevState = {
        board: cloneBoard(board),
        score,
        gameOver
    };
    undoAvailable = true;

    board = result.board;
    score += result.scoreGained;

    if (score > bestScore) {
        bestScore = score;
        saveBestScoreToStorage();
    }

    const tilesToAdd = getRandomInt(1, 2);
    const newTiles = [];
    for (let i = 0; i < tilesToAdd; i++) {
        const cell = addRandomTile(board);
        if (cell) newTiles.push(cell);
    }

    if (isGameOverBoard && isGameOverBoard(board)) {
        gameOver = true;
    }

    saveGameStateToStorage();

    render(newTiles, result.mergedPositions, direction, prevBoardForAnim);

    if (gameOver) {
        showGameOverOverlay();
    }
    }

  function handleUndo() {
    if (!undoAvailable || !prevState || gameOver) return;

    board = cloneBoard(prevState.board);
    score = prevState.score;
    gameOver = prevState.gameOver;
    undoAvailable = false;
    prevState = null;

    saveGameStateToStorage();
    render();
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

    saveGameStateToStorage();
    render(newTiles, []);
    hideGameOverOverlay();
  }

  function render(newTiles = [], mergedPositions = [], moveDirection = null, prevBoard = null) {
    renderBoard(newTiles, mergedPositions, moveDirection, prevBoard);
    scoreEl.textContent = String(score);
    bestScoreEl.textContent = String(bestScore);

    undoBtn.disabled = !undoAvailable || gameOver;

    updateControlsVisibility();
    }

  function renderBoard(newTiles, mergedPositions, moveDirection, prevBoard) {
    boardEl.innerHTML = '';

    const moveClass = moveDirection ? ('tile-move-' + moveDirection) : null;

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

            const isNew = newTiles.some(cell => cell.row === r && cell.col === c);
            const isMerged = mergedPositions.some(cell => cell.row === r && cell.col === c);

            if (isNew) {
            tile.classList.add('tile-new');
            } else if (isMerged) {
            tile.classList.add('tile-merged');
            } else if (moveClass && prevBoard) {
            const prevValue = prevBoard[r][c];
            const shouldSlide = prevValue !== value && value !== 0;
            if (shouldSlide) {
                tile.classList.add(moveClass);
            }
            }
        }

        boardEl.appendChild(tile);
        }
    }
    }

  function isAnyOverlayVisible() {
    return !gameOverOverlayEl.classList.contains('hidden') ||
           !leaderboardModalEl.classList.contains('hidden');
  }

  function updateControlsVisibility() {
    const shouldHideMobileControls = isAnyOverlayVisible() || gameOver;
    if (shouldHideMobileControls) {
      mobileControlsEl.classList.add('hidden');
    } else {
      mobileControlsEl.classList.remove('hidden');
    }
  }

  function saveGameStateToStorage() {
    const state = {
      board,
      score,
      gameOver
    };
    try {
      localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(state));
    } catch (e) {
      console.error('Не удалось сохранить состояние игры в localStorage', e);
    }
  }

  function loadGameFromStorageOrStartNew() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_STATE);
      if (!raw) {
        startNewGame();
        return;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.board) || parsed.board.length !== SIZE) {
        startNewGame();
        return;
      }
      board = parsed.board;
      score = parsed.score || 0;
      gameOver = !!parsed.gameOver;
      undoAvailable = false;
      prevState = null;

      render();
      if (gameOver) {
        showGameOverOverlay();
      }
    } catch (e) {
      console.error('Ошибка загрузки игры из localStorage', e);
      startNewGame();
    }
  }

  function loadBestScoreFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_BEST);
      const savedBest = raw ? parseInt(raw, 10) : 0;
      bestScore = Number.isFinite(savedBest) ? savedBest : 0;
    } catch (e) {
      bestScore = 0;
    }
  }

  function saveBestScoreToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY_BEST, String(bestScore));
    } catch (e) {
      console.error('Не удалось сохранить лучший счёт', e);
    }
  }

  function loadLeaderboard() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_LEADERBOARD);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed;
    } catch (e) {
      console.error('Ошибка чтения лидерборда', e);
      return [];
    }
  }

  function saveLeaderboard(list) {
    try {
      localStorage.setItem(STORAGE_KEY_LEADERBOARD, JSON.stringify(list));
    } catch (e) {
      console.error('Ошибка сохранения лидерборда', e);
    }
  }

  function handleSaveScore() {
    const nameRaw = playerNameInputEl.value.trim();
    const name = nameRaw || 'Аноним';

    if (score <= 0) {
      saveStatusEl.textContent = 'С нулевым счётом рекорд не сохраняется.';
      return;
    }

    const leaderboard = loadLeaderboard();
    const record = {
      name,
      score,
      date: new Date().toISOString()
    };

    leaderboard.push(record);

    leaderboard.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return new Date(b.date) - new Date(a.date);
    });

    const top10 = leaderboard.slice(0, 10);
    saveLeaderboard(top10);

    saveRecordBlockEl.classList.add('hidden');
    saveStatusEl.textContent = 'Ваш рекорд сохранён!';
    playerNameInputEl.value = '';

    if (score > bestScore) {
      bestScore = score;
      saveBestScoreToStorage();
      bestScoreEl.textContent = String(bestScore);
    }
  }

  function openLeaderboard() {
    const leaderboard = loadLeaderboard();

    leaderboardBodyEl.innerHTML = '';

    if (leaderboard.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 4;
      td.textContent = 'Пока нет сохранённых рекордов.';
      tr.appendChild(td);
      leaderboardBodyEl.appendChild(tr);
    } else {
      leaderboard.forEach((item, index) => {
        const tr = document.createElement('tr');

        const tdIndex = document.createElement('td');
        tdIndex.textContent = String(index + 1);
        tr.appendChild(tdIndex);

        const tdName = document.createElement('td');
        tdName.textContent = item.name || 'Аноним';
        tr.appendChild(tdName);

        const tdScore = document.createElement('td');
        tdScore.textContent = String(item.score);
        tr.appendChild(tdScore);

        const tdDate = document.createElement('td');
        tdDate.textContent = formatDateTime(item.date);
        tr.appendChild(tdDate);

        leaderboardBodyEl.appendChild(tr);
      });
    }

    leaderboardModalEl.classList.remove('hidden');
    updateControlsVisibility();
  }

  function closeLeaderboard() {
    leaderboardModalEl.classList.add('hidden');
    updateControlsVisibility();
  }

  function formatDateTime(str) {
    const d = new Date(str);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('ru-RU', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }


  function showGameOverOverlay() {
    gameOverMessageEl.textContent = `Ваш счёт: ${score}`;
    saveRecordBlockEl.classList.remove('hidden');
    saveStatusEl.textContent = '';
    playerNameInputEl.value = '';
    gameOverOverlayEl.classList.remove('hidden');
  }

  function hideGameOverOverlay() {
    gameOverOverlayEl.classList.add('hidden');
  }

})(); 