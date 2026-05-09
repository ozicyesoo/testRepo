const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;

const boardCanvas = document.getElementById('board');
const boardCtx = boardCanvas.getContext('2d');
const nextCanvas = document.getElementById('next');
const nextCtx = nextCanvas.getContext('2d');

const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlayTitle');
const overlayText = document.getElementById('overlayText');
const restartButton = document.getElementById('restartButton');

const COLORS = {
  I: '#06b6d4',
  O: '#facc15',
  T: '#a855f7',
  S: '#22c55e',
  Z: '#ef4444',
  J: '#3b82f6',
  L: '#f97316',
};

const SHAPES = {
  I: [[1, 1, 1, 1]],
  O: [[1, 1], [1, 1]],
  T: [[0, 1, 0], [1, 1, 1]],
  S: [[0, 1, 1], [1, 1, 0]],
  Z: [[1, 1, 0], [0, 1, 1]],
  J: [[1, 0, 0], [1, 1, 1]],
  L: [[0, 0, 1], [1, 1, 1]],
};

let board;
let current;
let next;
let dropCounter;
let dropInterval;
let lastTime;
let score;
let lines;
let level;
let isPaused;
let isGameOver;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function randomTetromino() {
  const keys = Object.keys(SHAPES);
  const type = keys[Math.floor(Math.random() * keys.length)];
  return {
    type,
    matrix: SHAPES[type].map((row) => [...row]),
    x: Math.floor(COLS / 2) - 1,
    y: 0,
  };
}

function rotate(matrix) {
  return matrix[0].map((_, i) => matrix.map((row) => row[i]).reverse());
}

function collide(piece, offsetX = 0, offsetY = 0, matrix = piece.matrix) {
  for (let y = 0; y < matrix.length; y++) {
    for (let x = 0; x < matrix[y].length; x++) {
      if (!matrix[y][x]) continue;
      const nx = piece.x + x + offsetX;
      const ny = piece.y + y + offsetY;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function merge(piece) {
  piece.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value && piece.y + y >= 0) {
        board[piece.y + y][piece.x + x] = piece.type;
      }
    });
  });
}

function clearLines() {
  let cleared = 0;
  for (let y = ROWS - 1; y >= 0; y--) {
    if (board[y].every(Boolean)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(null));
      cleared++;
      y++;
    }
  }

  if (cleared > 0) {
    const table = [0, 100, 300, 500, 800];
    score += table[cleared] * level;
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(120, 700 - (level - 1) * 60);
  }
}

function spawnPiece() {
  current = next;
  current.x = Math.floor(COLS / 2) - Math.ceil(current.matrix[0].length / 2);
  current.y = -1;
  next = randomTetromino();

  if (collide(current)) {
    gameOver();
  }
}

function gameOver() {
  isGameOver = true;
  overlayTitle.textContent = '게임 오버';
  overlayText.textContent = '점수: ' + score + '점';
  overlay.classList.remove('hidden');
}

function hardDrop() {
  while (!collide(current, 0, 1)) {
    current.y++;
    score += 2;
  }
  lockPiece();
}

function lockPiece() {
  merge(current);
  clearLines();
  spawnPiece();
  updateStats();
}

function move(dir) {
  if (!collide(current, dir, 0)) {
    current.x += dir;
  }
}

function softDrop() {
  if (!collide(current, 0, 1)) {
    current.y++;
    score += 1;
  } else {
    lockPiece();
  }
  updateStats();
}

function tryRotate() {
  const rotated = rotate(current.matrix);
  const kicks = [0, -1, 1, -2, 2];
  for (const offset of kicks) {
    if (!collide(current, offset, 0, rotated)) {
      current.matrix = rotated;
      current.x += offset;
      return;
    }
  }
}

function drawCell(ctx, x, y, color, size = BLOCK_SIZE) {
  ctx.fillStyle = color;
  ctx.fillRect(x * size, y * size, size, size);
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.strokeRect(x * size, y * size, size, size);
}

function drawBoard() {
  boardCtx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
  board.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell) drawCell(boardCtx, x, y, COLORS[cell]);
    });
  });

  current.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (!value) return;
      const px = current.x + x;
      const py = current.y + y;
      if (py >= 0) drawCell(boardCtx, px, py, COLORS[current.type]);
    });
  });
}

function drawNext() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const size = 24;
  const m = next.matrix;
  const offsetX = Math.floor((nextCanvas.width / size - m[0].length) / 2);
  const offsetY = Math.floor((nextCanvas.height / size - m.length) / 2);
  m.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value) drawCell(nextCtx, x + offsetX, y + offsetY, COLORS[next.type], size);
    });
  });
}

function updateStats() {
  scoreEl.textContent = score;
  levelEl.textContent = level;
  linesEl.textContent = lines;
}

function togglePause() {
  if (isGameOver) return;
  isPaused = !isPaused;
  if (isPaused) {
    overlayTitle.textContent = '일시정지';
    overlayText.textContent = 'P 키를 눌러 계속하세요.';
    overlay.classList.remove('hidden');
  } else {
    overlay.classList.add('hidden');
    lastTime = performance.now();
    requestAnimationFrame(update);
  }
}

function update(time = 0) {
  if (isPaused || isGameOver) return;

  const delta = time - lastTime;
  lastTime = time;
  dropCounter += delta;

  if (dropCounter > dropInterval) {
    softDrop();
    dropCounter = 0;
  }

  drawBoard();
  drawNext();
  requestAnimationFrame(update);
}

function resetGame() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  dropInterval = 700;
  dropCounter = 0;
  lastTime = 0;
  isPaused = false;
  isGameOver = false;
  next = randomTetromino();
  spawnPiece();
  updateStats();
  overlay.classList.add('hidden');
  requestAnimationFrame(update);
}

window.addEventListener('keydown', (e) => {
  if (isGameOver) return;

  if (e.key.toLowerCase() === 'p') {
    togglePause();
    return;
  }

  if (isPaused) return;

  if (e.key === 'ArrowLeft') move(-1);
  else if (e.key === 'ArrowRight') move(1);
  else if (e.key === 'ArrowDown') softDrop();
  else if (e.key === 'ArrowUp') tryRotate();
  else if (e.code === 'Space') {
    e.preventDefault();
    hardDrop();
  }

  drawBoard();
  drawNext();
});

restartButton.addEventListener('click', resetGame);
resetGame();
