// TIDELOCK maze generation: seeded coral labyrinths with loops and sluices.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}
export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];
export function cellKey(x, y) { return x + ',' + y; }
export function generateMaze(cols, rows, seed, loopCount) {
  const rand = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    cells.push({ x, y, n: true, e: true, s: true, w: true, seen: false, deco: rand() });
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  const stack = [at(0, rows - 1)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.map(d => ({ d, cell: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter(o => o.cell && !o.cell.seen);
    if (!options.length) { stack.pop(); continue; }
    const pick = options[Math.floor(rand() * options.length)];
    cur[pick.d.wall] = false;
    pick.cell[pick.d.opposite] = false;
    pick.cell.seen = true;
    stack.push(pick.cell);
  }
  // Knock extra loops so a wrong turn can become a shortcut, not a prison.
  let knocked = 0, guard = 0;
  while (knocked < loopCount && guard++ < 900) {
    const c = cells[Math.floor(rand() * cells.length)];
    const d = DIRS[Math.floor(rand() * 4)];
    const n = at(c.x + d.dx, c.y + d.dy);
    if (n && c[d.wall]) { c[d.wall] = false; n[d.opposite] = false; knocked++; }
  }
  for (const c of cells) c.seen = false;
  return { cols, rows, cells, at };
}
export function neighbours(maze, x, y, blocked) {
  const c = maze.at(x, y), out = [];
  if (!c) return out;
  for (const d of DIRS) {
    if (c[d.wall]) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (blocked && blocked.has(cellKey(nx, ny))) continue;
    out.push({ x: nx, y: ny, dir: d.name });
  }
  return out;
}
export function findPath(maze, from, to, blocked) {
  const queue = [{ x: from.x, y: from.y }];
  const came = new Map([[cellKey(from.x, from.y), null]]);
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    for (const n of neighbours(maze, cur.x, cur.y, blocked)) {
      const k = cellKey(n.x, n.y);
      if (!came.has(k)) { came.set(k, cur); queue.push(n); }
    }
  }
  if (!came.has(cellKey(to.x, to.y))) return null;
  const path = [];
  let cur = { x: to.x, y: to.y };
  while (cur) { path.unshift(cur); cur = came.get(cellKey(cur.x, cur.y)); }
  return path;
}
export function farthestCells(maze, from, count, blocked) {
  const dist = new Map([[cellKey(from.x, from.y), 0]]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of neighbours(maze, cur.x, cur.y, blocked)) {
      const k = cellKey(n.x, n.y);
      if (!dist.has(k)) { dist.set(k, dist.get(cellKey(cur.x, cur.y)) + 1); queue.push(n); }
    }
  }
  return [...dist.entries()]
    .map(([k, d]) => { const [x, y] = k.split(',').map(Number); return { x, y, d }; })
    .sort((a, b) => b.d - a.d)
    .filter((c, i, arr) => arr.findIndex(o => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 4) === i)
    .slice(0, count);
}
export function deadEnds(maze) {
  return maze.cells.filter(c => [c.n, c.e, c.s, c.w].filter(Boolean).length === 3);
}
