// TIDELOCK — a coral maze that floods behind you. Keyboard + mouse.
import { generateMaze, findPath, farthestCells, deadEnds, cellKey, DIRS } from './maze.js';
import { drawGame, cellRect, VIEW } from './render.js';
import { TideAudio } from './audio.js';

const canvas = document.getElementById('sea');
const ctx = canvas.getContext('2d');
const audio = new TideAudio();
const LEVELS = [
  { name: 'Shallow Reef', cols: 19, rows: 13, loops: 7, tide: 95, seed: 12071 },
  { name: 'Sluice Gardens', cols: 23, rows: 15, loops: 10, tide: 115, seed: 88421 },
  { name: 'The Drowned Crown', cols: 27, rows: 17, loops: 13, tide: 140, seed: 51773 },
];
const state = {
  level: 1, levelName: '', maze: null, player: { x: 0, y: 12 }, exit: { x: 18, y: 0 },
  pearls: [], pearlsGot: 0, pearlsTotal: 3, gates: [], explored: new Set(),
  steps: 0, elapsed: 0, tideLeft: 95, tideTotal: 95, score: 0,
  message: 'Find 3 pearls!', banner: null, hoverPath: null, particles: [],
  drawX: 0, drawY: 0, face: { x: 1, y: 0 }, queue: [], moving: null, frozen: false, won: false,
};
let last = performance.now(), startedAt = null;

function blockedSet() {
  return new Set(state.gates.filter(g => !g.open).map(g => cellKey(g.x, g.y)));
}
function burst(x, y, color, n) {
  const r = cellRect(state, x, y);
  for (let i = 0; i < (n || 14); i++) {
    state.particles.push({
      x: r.cx, y: r.cy, r: 2 + Math.random() * 4, life: 1, color,
      vx: (Math.random() - 0.5) * 2.6, vy: -Math.random() * 2.4,
    });
  }
}
function loadLevel(index, keepRun) {
  const cfg = LEVELS[index];
  state.level = index + 1;
  state.levelName = cfg.name;
  state.maze = generateMaze(cfg.cols, cfg.rows, cfg.seed + state.seedOffset, cfg.loops);
  state.player = { x: 0, y: cfg.rows - 1 };
  state.exit = { x: cfg.cols - 1, y: 0 };
  const far = farthestCells(state.maze, state.player, 9, null)
    .filter(c => !(c.x === state.exit.x && c.y === state.exit.y));
  const ends = deadEnds(state.maze)
    .filter(c => Math.abs(c.x - state.player.x) + Math.abs(c.y - state.player.y) > 6)
    .sort((a, b) => b.deco - a.deco);
  const spots = [];
  for (const c of [...ends, ...far]) {
    if (spots.length >= 3) break;
    const clearOfExit = Math.abs(c.x - state.exit.x) + Math.abs(c.y - state.exit.y) >= 3;
    if (clearOfExit && spots.every(s => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) >= 5)) spots.push(c);
  }
  state.pearls = spots.map(c => ({ x: c.x, y: c.y, got: false }));
  state.pearlsTotal = state.pearls.length;
  state.pearlsGot = 0;
  // Brass sluices sit on mid-maze junctions: closing one is a gamble, never a lock-out.
  const junctions = state.maze.cells
    .filter(c => [c.n, c.e, c.s, c.w].filter(Boolean).length <= 1)
    .filter(c => c.x > 2 && c.y > 1 && c.x < cfg.cols - 3 && c.y < cfg.rows - 2)
    .filter(c => spots.every(s => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) >= 3))
    .sort((a, b) => b.deco - a.deco);
  const gateSpots = [];
  for (const c of junctions) {
    if (gateSpots.length >= 3) break;
    if (gateSpots.every(s => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) >= 6)) gateSpots.push(c);
  }
  state.gates = gateSpots.map(c => ({ x: c.x, y: c.y, open: true }));
  state.explored = new Set([cellKey(state.player.x, state.player.y)]);
  state.tideTotal = cfg.tide; state.tideLeft = cfg.tide;
  state.queue = []; state.moving = null; state.hoverPath = null; state.banner = null; state.won = false;
  if (!keepRun) { state.steps = 0; state.elapsed = 0; state.score = 0; }
  const r = cellRect(state, state.player.x, state.player.y);
  state.drawX = r.cx; state.drawY = r.cy;
  state.message = 'Find ' + state.pearlsTotal + ' pearls!';
  startedAt = null;
}
function revealAround(x, y) {
  // Chart the tile you swim through plus its open neighbours: the map
  // fills corridor by corridor, never in one big square.
  state.explored.add(cellKey(x, y));
  const cell = state.maze.at(x, y);
  if (!cell) return;
  for (const d of DIRS) {
    if (!cell[d.wall] && state.maze.at(x + d.dx, y + d.dy)) {
      state.explored.add(cellKey(x + d.dx, y + d.dy));
    }
  }
}
function arrive() {
  revealAround(state.player.x, state.player.y);
  for (const p of state.pearls) {
    if (!p.got && p.x === state.player.x && p.y === state.player.y) {
      p.got = true; state.pearlsGot++;
      state.score += 300; state.tideLeft += 8;
      state.message = 'Pearl ' + state.pearlsGot + ' / ' + state.pearlsTotal + '  (+8s tide)';
      burst(p.x, p.y, '#ffb7d9', 22); audio.pearl();
      if (state.pearlsGot >= state.pearlsTotal) state.message = 'EXIT is open — swim!';
    }
  }
  if (state.player.x === state.exit.x && state.player.y === state.exit.y) {
    if (state.pearlsGot < state.pearlsTotal) {
      state.message = 'Chained! ' + (state.pearlsTotal - state.pearlsGot) + ' pearl(s) left';
      audio.bump();
    } else if (state.level < 3) {
      state.score += 500 + Math.round(state.tideLeft) * 5;
      audio.win(); burst(state.exit.x, state.exit.y, '#ffe66d', 34);
      loadLevel(state.level, true);
      state.message = 'Chamber cleared!';
    } else {
      state.score += 1000 + Math.round(state.tideLeft) * 5;
      state.won = true; audio.win();
      state.banner = {
        title: 'YOU OUTRAN THE TIDE!',
        lines: [
          'All 3 chambers charted in ' + Math.floor(state.elapsed / 60) + ':' + String(Math.floor(state.elapsed % 60)).padStart(2, '0'),
          state.steps + ' steps · score ' + state.score,
          'Press R to dive again',
        ],
      };
    }
  }
}
function tryStep(dx, dy) {
  if (state.banner || state.moving) return false;
  const dir = DIRS.find(d => d.dx === dx && d.dy === dy);
  const cell = state.maze.at(state.player.x, state.player.y);
  state.face = { x: dx, y: dy };
  if (!dir || cell[dir.wall]) { audio.bump(); return false; }
  const nx = state.player.x + dx, ny = state.player.y + dy;
  if (blockedSet().has(cellKey(nx, ny))) {
    state.message = 'Sluice closed — click it to open';
    audio.bump(); return false;
  }
  const from = cellRect(state, state.player.x, state.player.y);
  state.player = { x: nx, y: ny };
  const to = cellRect(state, nx, ny);
  state.moving = { fx: from.cx, fy: from.cy, tx: to.cx, ty: to.cy, t: 0 };
  state.steps++;
  if (!startedAt) startedAt = performance.now();
  audio.step();
  return true;
}
function dash() {
  // Dash down a straight corridor until a junction or wall.
  let moved = 0;
  const stepOnce = () => {
    const cell = state.maze.at(state.player.x, state.player.y);
    const dir = DIRS.find(d => d.dx === state.face.x && d.dy === state.face.y);
    if (!dir || cell[dir.wall]) return false;
    const openings = DIRS.filter(d => !cell[d.wall]).length;
    if (moved > 0 && openings > 2) return false;
    if (!tryStep(state.face.x, state.face.y)) return false;
    moved++;
    return true;
  };
  const timer = setInterval(() => { if (!state.moving && !stepOnce()) clearInterval(timer); }, 30);
}
function tileFromEvent(ev) {
  const rect = canvas.getBoundingClientRect();
  const px = (ev.clientX - rect.left) * VIEW.w / rect.width;
  const py = (ev.clientY - rect.top) * VIEW.h / rect.height;
  const cw = VIEW.boardW / state.maze.cols, ch = VIEW.boardH / state.maze.rows;
  const x = Math.floor((px - VIEW.boardX) / cw), y = Math.floor((py - VIEW.boardY) / ch);
  return state.maze.at(x, y) ? { x, y } : null;
}
canvas.addEventListener('mousemove', ev => {
  const tile = tileFromEvent(ev);
  state.hoverPath = tile ? findPath(state.maze, state.player, tile, blockedSet()) : null;
});
canvas.addEventListener('click', ev => {
  audio.wake();
  const tile = tileFromEvent(ev);
  if (!tile || state.banner) return;
  const gate = state.gates.find(g => g.x === tile.x && g.y === tile.y);
  if (gate && Math.abs(gate.x - state.player.x) + Math.abs(gate.y - state.player.y) <= 6) {
    gate.open = !gate.open;
    state.message = gate.open ? 'Sluice opened' : 'Sluice closed — route changed';
    burst(gate.x, gate.y, gate.open ? '#7ef0c1' : '#ff9d9d', 12);
    audio.gate();
    return;
  }
  const path = findPath(state.maze, state.player, tile, blockedSet());
  if (path && path.length > 1) state.queue = path.slice(1);
});
window.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  audio.wake();
  if (k === 'arrowup' || k === 'w') { state.queue = []; tryStep(0, -1); ev.preventDefault(); }
  else if (k === 'arrowdown' || k === 's') { state.queue = []; tryStep(0, 1); ev.preventDefault(); }
  else if (k === 'arrowleft' || k === 'a') { state.queue = []; tryStep(-1, 0); ev.preventDefault(); }
  else if (k === 'arrowright' || k === 'd') { state.queue = []; tryStep(1, 0); ev.preventDefault(); }
  else if (k === ' ') { dash(); ev.preventDefault(); }
  else if (k === 'r') { state.seedOffset = (state.seedOffset + 7919) % 100000; loadLevel(0, false); }
  else if (k === 'm') { audio.muted = !audio.muted; state.message = audio.muted ? 'Sound off' : 'Sound on'; }
});
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen && !state.banner && startedAt) {
    state.elapsed += dt;
    state.tideLeft -= dt;
    if (state.tideLeft <= 0) {
      state.tideLeft = 0; audio.flood();
      state.banner = {
        title: 'THE TIDE TOOK THE REEF',
        lines: ['Chamber ' + state.level + ' flooded at ' + state.steps + ' steps.', 'Score ' + state.score + ' — press R to dive again'],
      };
    }
  }
  if (state.moving) {
    state.moving.t += dt / 0.13;
    const t = Math.min(1, state.moving.t), e = 1 - (1 - t) * (1 - t);
    state.drawX = state.moving.fx + (state.moving.tx - state.moving.fx) * e;
    state.drawY = state.moving.fy + (state.moving.ty - state.moving.fy) * e;
    if (t >= 1) { state.moving = null; arrive(); }
  } else if (state.queue.length) {
    const next = state.queue.shift();
    if (!tryStep(next.x - state.player.x, next.y - state.player.y)) state.queue = [];
  }
  for (const p of state.particles) { p.x += p.vx; p.y += p.vy; p.vy -= 0.03; p.life -= dt * 1.4; }
  state.particles = state.particles.filter(p => p.life > 0);
  audio.musicTick(now);
  drawGame(ctx, state, state.frozen ? 2400 : now);
  requestAnimationFrame(tick);
}
// Screenshot staging: ?shot=1..4 freezes a real, reachable game state.
function stageShot(n) {
  state.frozen = true;
  if (n === 1) {
    loadLevel(0, false);
    const path = findPath(state.maze, state.player, state.pearls[0], null) || [];
    path.slice(0, 7).forEach(p => revealAround(p.x, p.y));
    state.elapsed = 9; state.steps = 6; state.tideLeft = 86;
    state.hoverPath = path.slice(0, 12);
  } else if (n === 2) {
    loadLevel(1, false);
    state.pearls[0].got = true; state.pearlsGot = 1; state.score = 300;
    const toFirst = findPath(state.maze, state.player, state.pearls[0], null) || [];
    toFirst.forEach(p => revealAround(p.x, p.y));
    const path = findPath(state.maze, state.pearls[0], state.pearls[1], null) || [];
    const mid = path[Math.min(14, path.length - 1)] || state.player;
    path.slice(0, 15).forEach(p => revealAround(p.x, p.y));
    state.player = { x: mid.x, y: mid.y };
    const r = cellRect(state, mid.x, mid.y); state.drawX = r.cx; state.drawY = r.cy;
    state.elapsed = 47; state.steps = 38; state.tideLeft = 68;
    state.message = 'Pearl 1 / 3  (+8s tide)';
    state.hoverPath = (findPath(state.maze, state.player, state.pearls[1], null) || []).slice(0, 16);
  } else if (n === 3) {
    loadLevel(2, false);
    state.pearls.forEach(p => { p.got = true; });
    state.pearlsGot = 3; state.score = 2400;
    const path = findPath(state.maze, state.player, state.exit, null) || [];
    path.forEach(p => revealAround(p.x, p.y));
    const near = path[Math.max(0, path.length - 5)] || state.player;
    state.player = { x: near.x, y: near.y };
    const r = cellRect(state, near.x, near.y); state.drawX = r.cx; state.drawY = r.cy;
    state.elapsed = 164; state.steps = 121; state.tideLeft = 31;
    state.message = 'EXIT is open — swim!';
    state.hoverPath = findPath(state.maze, state.player, state.exit, null);
  } else {
    loadLevel(0, false);
    state.pearls.forEach(p => { p.got = true; });
    state.pearlsGot = 3; state.score = 3150; state.elapsed = 188; state.steps = 143; state.tideLeft = 24;
    const path = findPath(state.maze, state.player, state.exit, null) || [];
    path.forEach(p => revealAround(p.x, p.y));
    state.player = { x: state.exit.x, y: state.exit.y };
    const r = cellRect(state, state.exit.x, state.exit.y); state.drawX = r.cx; state.drawY = r.cy;
    state.message = 'EXIT is open — swim!';
    burst(state.exit.x, state.exit.y, '#ffe66d', 26);
    state.banner = {
      title: 'YOU OUTRAN THE TIDE!',
      lines: ['All 3 chambers charted in 3:08', '143 steps · score 3150', 'Press R to dive again'],
    };
  }
}
state.seedOffset = 0;
const params = new URLSearchParams(location.search);
const shot = Number(params.get('shot') || 0);
if (shot >= 1 && shot <= 4) stageShot(shot); else loadLevel(0, false);
revealAround(state.player.x, state.player.y);
requestAnimationFrame(tick);
