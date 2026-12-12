// Glossy coral-reef rendering for TIDELOCK. Every shape is drawn in code.
export const VIEW = { w: 1280, h: 720, boardX: 30, boardY: 92, boardW: 876, boardH: 572 };
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function gloss(ctx, x, y, w, h, r, top, bottom) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  rr(ctx, x, y, w, h, r); ctx.fillStyle = g; ctx.fill();
  rr(ctx, x + 3, y + 3, w - 6, Math.min(16, Math.max(6, h * 0.42)), r);
  ctx.fillStyle = 'rgba(255,255,255,0.20)'; ctx.fill();
}
function text(ctx, s, x, y, size, color, align, weight) {
  ctx.font = (weight || 800) + ' ' + size + 'px Verdana, Geneva, sans-serif';
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
export function cellRect(state, x, y) {
  const m = state.maze;
  const cw = VIEW.boardW / m.cols, ch = VIEW.boardH / m.rows;
  return { x: VIEW.boardX + x * cw, y: VIEW.boardY + y * ch, w: cw, h: ch, cx: VIEW.boardX + (x + 0.5) * cw, cy: VIEW.boardY + (y + 0.5) * ch };
}
function drawSea(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#073b63'); g.addColorStop(0.55, '#0a5d7d'); g.addColorStop(1, '#06304f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.save(); ctx.globalAlpha = 0.16; ctx.strokeStyle = '#bff3ff'; ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    for (let x = -20; x <= VIEW.w + 20; x += 28) {
      const y = 46 + i * 82 + Math.sin(x / 95 + t / 900 + i) * 9;
      x === -20 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 46; i++) {
    const x = (i * 173) % VIEW.w, y = (VIEW.h - ((i * 97 + t / 24) % VIEW.h));
    ctx.beginPath(); ctx.arc(x, y, 2 + (i % 4), 0, 7);
    ctx.strokeStyle = 'rgba(210,250,255,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
}
function drawFloor(ctx, state) {
  gloss(ctx, VIEW.boardX - 12, VIEW.boardY - 12, VIEW.boardW + 24, VIEW.boardH + 24, 26, '#f7dfae', '#dfb978');
  ctx.save(); rr(ctx, VIEW.boardX, VIEW.boardY, VIEW.boardW, VIEW.boardH, 16); ctx.clip();
  for (const c of state.maze.cells) {
    const r = cellRect(state, c.x, c.y), key = c.x + ',' + c.y;
    const explored = state.explored.has(key);
    const near = Math.abs(c.x - state.player.x) + Math.abs(c.y - state.player.y) <= 2;
    ctx.fillStyle = explored ? '#38b6c9' : (near ? '#f2d492' : '#d9bd83');
    ctx.fillRect(r.x, r.y, r.w + 1, r.h + 1);
    if (explored) {
      ctx.fillStyle = 'rgba(255,255,255,0.20)';
      ctx.beginPath(); ctx.ellipse(r.cx - r.w * 0.16, r.cy - r.h * 0.2, r.w * 0.3, r.h * 0.13, -0.4, 0, 7); ctx.fill();
    }
    if (c.deco > 0.72) {
      ctx.fillStyle = explored ? 'rgba(255,255,255,0.5)' : 'rgba(146,104,52,0.35)';
      ctx.beginPath(); ctx.arc(r.x + r.w * c.deco, r.y + r.h * (1 - c.deco), 2.2, 0, 7); ctx.fill();
    }
  }
  // Hover path preview: a dotted pearl-string route.
  if (state.hoverPath && state.hoverPath.length > 1) {
    ctx.save(); ctx.strokeStyle = '#fff7c2'; ctx.lineWidth = 5; ctx.setLineDash([2, 11]); ctx.lineCap = 'round';
    ctx.beginPath();
    state.hoverPath.forEach((p, i) => { const r = cellRect(state, p.x, p.y); i ? ctx.lineTo(r.cx, r.cy) : ctx.moveTo(r.cx, r.cy); });
    ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}
function wallSegment(ctx, x1, y1, x2, y2, thick, hue) {
  ctx.save(); ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(70,25,35,0.35)'; ctx.lineWidth = thick + 5;
  ctx.beginPath(); ctx.moveTo(x1, y1 + 4); ctx.lineTo(x2, y2 + 4); ctx.stroke();
  const g = ctx.createLinearGradient(x1, y1 - thick, x1, y1 + thick);
  g.addColorStop(0, hue[0]); g.addColorStop(0.5, hue[1]); g.addColorStop(1, hue[2]);
  ctx.strokeStyle = g; ctx.lineWidth = thick;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(2, thick * 0.24);
  ctx.beginPath(); ctx.moveTo(x1, y1 - thick * 0.24); ctx.lineTo(x2, y2 - thick * 0.24); ctx.stroke();
  ctx.restore();
}
function drawWalls(ctx, state) {
  const hues = [['#ffb1a1', '#f2665c', '#b7374a'], ['#ffc46b', '#f28c4b', '#c85a32'], ['#ff9ecf', '#e75d9b', '#a83a72']];
  for (const c of state.maze.cells) {
    const r = cellRect(state, c.x, c.y);
    const thick = Math.min(r.w, r.h) * 0.34;
    const hue = hues[Math.floor(c.deco * 3) % 3];
    if (c.n) wallSegment(ctx, r.x, r.y, r.x + r.w, r.y, thick, hue);
    if (c.w) wallSegment(ctx, r.x, r.y, r.x, r.y + r.h, thick, hue);
    if (c.y === state.maze.rows - 1 && c.s) wallSegment(ctx, r.x, r.y + r.h, r.x + r.w, r.y + r.h, thick, hue);
    if (c.x === state.maze.cols - 1 && c.e) wallSegment(ctx, r.x + r.w, r.y, r.x + r.w, r.y + r.h, thick, hue);
    if (c.deco > 0.86 && c.n) { // coral polyp
      ctx.beginPath(); ctx.arc(r.cx, r.y, thick * 0.42, 0, 7);
      ctx.fillStyle = '#ffd166'; ctx.fill(); ctx.strokeStyle = '#c85a32'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
}
function drawPearl(ctx, cx, cy, r, t) {
  const bob = Math.sin(t / 420 + cx) * 2;
  ctx.save();
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 2.1);
  halo.addColorStop(0, 'rgba(255,183,217,0.75)');
  halo.addColorStop(1, 'rgba(255,183,217,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, cy, r * 2.1, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.9, r * 1.15, r * 0.34, 0, 0, 7);
  ctx.fillStyle = 'rgba(60,40,20,0.25)'; ctx.fill();
  // open shell
  ctx.fillStyle = '#8e5bb5';
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.45 + bob, r * 1.25, r * 0.62, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#c99ae0';
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.42 + bob, r * 1.02, r * 0.44, 0, 0, Math.PI); ctx.fill();
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.45 + bob, 1, cx, cy + bob, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#fff3d6'); g.addColorStop(1, '#e8b06a');
  ctx.beginPath(); ctx.arc(cx, cy + bob, r * 0.78, 0, 7); ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.34 + bob, r * 0.2, 0, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill();
  ctx.restore();
}
function drawExit(ctx, state, t) {
  const r = cellRect(state, state.exit.x, state.exit.y);
  const open = state.pearlsGot >= state.pearlsTotal;
  ctx.save();
  const glow = ctx.createRadialGradient(r.cx, r.cy, 2, r.cx, r.cy, r.w * 1.15);
  glow.addColorStop(0, open ? 'rgba(255,240,150,0.95)' : 'rgba(150,220,255,0.55)');
  glow.addColorStop(1, 'rgba(255,240,150,0)');
  ctx.fillStyle = glow; ctx.fillRect(r.x - r.w, r.y - r.h, r.w * 3, r.h * 3);
  // brass arch portal, drawn large so the way out reads at a glance
  ctx.fillStyle = open ? '#fff3a6' : '#7fd4e8';
  ctx.beginPath(); ctx.ellipse(r.cx, r.cy, r.w * 0.42, r.h * 0.47, 0, 0, 7); ctx.fill();
  ctx.lineWidth = Math.max(6, r.w * 0.18); ctx.strokeStyle = '#8a5a1d';
  ctx.beginPath(); ctx.ellipse(r.cx, r.cy, r.w * 0.42, r.h * 0.47, 0, 0, 7); ctx.stroke();
  ctx.lineWidth = Math.max(3, r.w * 0.09); ctx.strokeStyle = '#f4b942';
  ctx.beginPath(); ctx.ellipse(r.cx, r.cy, r.w * 0.42, r.h * 0.47, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = open ? '#d98a1f' : '#1d7fa8';
  ctx.beginPath();
  ctx.moveTo(r.cx - r.w * 0.16, r.cy + r.h * 0.2);
  ctx.lineTo(r.cx + r.w * 0.2, r.cy);
  ctx.lineTo(r.cx - r.w * 0.16, r.cy - r.h * 0.2);
  ctx.closePath(); ctx.fill();
  if (!open) { // chain
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 4; ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.moveTo(r.x + 4, r.cy); ctx.lineTo(r.x + r.w - 4, r.cy); ctx.stroke(); ctx.setLineDash([]);
  }
  gloss(ctx, r.cx - 62, r.y + r.h - 22, 56, 22, 10, open ? '#ffe66d' : '#bfe9f5', open ? '#f0a832' : '#5aa9c4');
  text(ctx, 'EXIT →', r.cx - 34, r.y + r.h - 11, 13, '#17324a', 'center', 900);
  ctx.restore();
}
function drawGates(ctx, state, t) {
  for (const gate of state.gates) {
    const r = cellRect(state, gate.x, gate.y);
    ctx.save(); ctx.translate(r.cx, r.cy);
    // brass sluice wheel: gold rim, four spokes, green/red hub for open/closed
    ctx.beginPath(); ctx.arc(0, 0, r.w * 0.36, 0, 7);
    ctx.fillStyle = 'rgba(8,47,74,0.85)'; ctx.fill();
    ctx.lineWidth = Math.max(4, r.w * 0.13); ctx.strokeStyle = '#f4b942'; ctx.stroke();
    ctx.rotate(gate.open ? 0.4 : 0.9);
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = Math.max(3, r.w * 0.09); ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(i * 1.57) * r.w * 0.3, Math.sin(i * 1.57) * r.w * 0.3);
      ctx.lineTo(Math.cos(i * 1.57 + 3.14) * r.w * 0.3, Math.sin(i * 1.57 + 3.14) * r.w * 0.3);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, r.w * 0.14, 0, 7);
    ctx.fillStyle = gate.open ? '#35d99a' : '#e74c3c'; ctx.fill();
    ctx.restore();
  }
}
function drawPlayer(ctx, state, t) {
  const px = state.drawX, py = state.drawY;
  const r = cellRect(state, state.player.x, state.player.y);
  const rad = Math.min(r.w, r.h) * 0.42;
  ctx.save(); ctx.translate(px, py + Math.sin(t / 300) * 1.6);
  // lantern light
  const lg = ctx.createRadialGradient(0, 0, 4, 0, 0, rad * 3.4);
  lg.addColorStop(0, 'rgba(255,244,170,0.5)'); lg.addColorStop(1, 'rgba(255,244,170,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(0, 0, rad * 3.4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, rad * 0.95, rad * 1.05, rad * 0.3, 0, 0, 7);
  ctx.fillStyle = 'rgba(40,30,20,0.3)'; ctx.fill();
  // fins
  ctx.fillStyle = '#d97742';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * rad * 0.7, rad * 0.25);
    ctx.quadraticCurveTo(s * rad * 1.45, rad * 0.75, s * rad * 0.75, rad * 0.95);
    ctx.quadraticCurveTo(s * rad * 0.45, rad * 0.6, s * rad * 0.7, rad * 0.25); ctx.fill();
  }
  // brass hull
  const g = ctx.createRadialGradient(-rad * 0.4, -rad * 0.5, 2, 0, 0, rad * 1.25);
  g.addColorStop(0, '#fff0b3'); g.addColorStop(0.45, '#f4b942'); g.addColorStop(1, '#a86a17');
  ctx.beginPath(); ctx.arc(0, 0, rad, 0, 7); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#7c4a10'; ctx.stroke();
  // rivets + porthole
  ctx.fillStyle = '#7c4a10';
  for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 0.785) * rad * 0.86, Math.sin(i * 0.785) * rad * 0.86, 2.2, 0, 7); ctx.fill(); }
  const pg = ctx.createRadialGradient(-rad * 0.18, -rad * 0.28, 1, 0, -rad * 0.08, rad * 0.58);
  pg.addColorStop(0, '#dffaff'); pg.addColorStop(1, '#1d7fa8');
  ctx.beginPath(); ctx.arc(0, -rad * 0.08, rad * 0.52, 0, 7); ctx.fillStyle = pg; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#7c4a10'; ctx.stroke();
  // eyes looking toward travel
  const ex = state.face.x * rad * 0.14, ey = state.face.y * rad * 0.1;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.arc(s * rad * 0.2 + ex, -rad * 0.14 + ey, rad * 0.11, 0, 7);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.beginPath(); ctx.arc(s * rad * 0.2 + ex * 1.7, -rad * 0.14 + ey * 1.7, rad * 0.055, 0, 7);
    ctx.fillStyle = '#17324a'; ctx.fill();
  }
  ctx.beginPath(); ctx.arc(ex, rad * 0.16 + ey, rad * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.strokeStyle = '#17324a'; ctx.lineWidth = 2.4; ctx.stroke();
  // periscope lamp
  ctx.strokeStyle = '#7c4a10'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, -rad); ctx.lineTo(0, -rad * 1.35); ctx.lineTo(rad * 0.4, -rad * 1.35); ctx.stroke();
  ctx.beginPath(); ctx.arc(rad * 0.48, -rad * 1.35, rad * 0.17, 0, 7);
  ctx.fillStyle = '#fff7ae'; ctx.fill(); ctx.strokeStyle = '#a86a17'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}
function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.save(); ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7);
    ctx.fillStyle = p.color; ctx.fill(); ctx.restore();
  }
}
function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return m + ':' + String(s).padStart(2, '0');
}
function drawPanel(ctx, state) {
  const x = 932, w = 318;
  gloss(ctx, x, 92, w, 572, 24, '#0e4d6e', '#082f4a');
  ctx.strokeStyle = 'rgba(160,230,255,0.5)'; ctx.lineWidth = 2; rr(ctx, x, 92, w, 572, 24); ctx.stroke();
  text(ctx, 'CHAMBER ' + state.level + ' / 3', x + 24, 122, 17, '#9fe8ff');
  text(ctx, state.levelName, x + 24, 150, 25, '#ffffff');
  // minimap that fills as you explore
  const mx = x + 24, my = 206, mw = w - 48, mh = 176;
  gloss(ctx, mx - 6, my - 26, mw + 12, mh + 38, 16, '#0a3a56', '#062740');
  text(ctx, 'MAP FILLS AS YOU SWIM', mx, my - 12, 13, '#ffe66d');
  const cw = mw / state.maze.cols, ch = mh / state.maze.rows;
  for (const c of state.maze.cells) {
    const explored = state.explored.has(c.x + ',' + c.y);
    ctx.fillStyle = explored ? '#43c6d8' : '#174a66';
    ctx.fillRect(mx + c.x * cw, my + c.y * ch, cw - 0.6, ch - 0.6);
  }
  ctx.fillStyle = '#ffe66d';
  ctx.beginPath(); ctx.arc(mx + (state.exit.x + 0.5) * cw, my + (state.exit.y + 0.5) * ch, 6, 0, 7); ctx.fill();
  text(ctx, 'EXIT', mx + (state.exit.x + 0.5) * cw, my + (state.exit.y + 0.5) * ch - 13, 11, '#ffe66d', 'center', 900);
  for (const p of state.pearls) if (!p.got) {
    ctx.beginPath(); ctx.arc(mx + (p.x + 0.5) * cw, my + (p.y + 0.5) * ch, 4, 0, 7);
    ctx.fillStyle = '#ffb7d9'; ctx.fill();
  }
  ctx.beginPath(); ctx.arc(mx + (state.player.x + 0.5) * cw, my + (state.player.y + 0.5) * ch, 6, 0, 7);
  ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = '#f4b942'; ctx.lineWidth = 3; ctx.stroke();
  const pct = Math.round(100 * state.explored.size / state.maze.cells.length);
  text(ctx, 'Charted ' + pct + '%', mx, my + mh + 22, 15, '#c9f2ff');
  // counters
  const rows = [
    ['TIME', fmtTime(state.elapsed), '#ffffff'],
    ['STEPS', String(state.steps), '#ffffff'],
    ['PEARLS', state.pearlsGot + ' / ' + state.pearlsTotal, '#ffb7d9'],
    ['SCORE', String(state.score), '#ffe66d'],
  ];
  rows.forEach((row, i) => {
    const y = 446 + i * 42;
    gloss(ctx, x + 24, y - 18, w - 48, 36, 12, 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0.05)');
    text(ctx, row[0], x + 40, y, 15, '#9fe8ff');
    text(ctx, row[1], x + w - 40, y, 22, row[2], 'right', 900);
  });
  // tide bar
  const frac = Math.max(0, Math.min(1, state.tideLeft / state.tideTotal));
  text(ctx, 'TIDE ' + Math.ceil(state.tideLeft) + 's', x + 24, 614, 15, frac < 0.25 ? '#ff9d9d' : '#9fe8ff');
  rr(ctx, x + 24, 630, w - 48, 18, 9); ctx.fillStyle = '#062740'; ctx.fill();
  if (frac > 0) gloss(ctx, x + 24, 630, (w - 48) * frac, 18, 9, frac < 0.25 ? '#ff8a7a' : '#4fd8e8', frac < 0.25 ? '#d64541' : '#1d8fb8');
}
function drawHeader(ctx, state) {
  text(ctx, 'TIDELOCK', 32, 40, 42, '#ffffff', 'left', 900);
  text(ctx, 'the coral maze floods behind you — grab 3 pearls, reach the EXIT', 252, 42, 19, '#c9f2ff');
  gloss(ctx, 932, 22, 318, 52, 16, '#f4b942', '#d98a1f');
  text(ctx, state.message, 1091, 48, 17, '#17324a', 'center', 900);
}
function drawFooter(ctx, state) {
  text(ctx, 'WASD / arrows swim · click a tile to chart a route · click a brass sluice to open/close it · SPACE dash · R restart · M mute',
    32, 692, 15, '#c9f2ff');
}
function drawBanner(ctx, state) {
  if (!state.banner) return;
  ctx.save();
  ctx.fillStyle = 'rgba(4,32,52,0.55)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  gloss(ctx, 330, 238, 620, 232, 30, '#fff7d6', '#f7dfae');
  ctx.strokeStyle = '#d98a1f'; ctx.lineWidth = 4; rr(ctx, 330, 238, 620, 232, 30); ctx.stroke();
  text(ctx, state.banner.title, 640, 300, 44, '#17324a', 'center', 900);
  state.banner.lines.forEach((line, i) => text(ctx, line, 640, 352 + i * 34, 21, '#31536e', 'center', 700));
  ctx.restore();
}
export function drawGame(ctx, state, t) {
  drawSea(ctx, t);
  drawHeader(ctx, state);
  drawFloor(ctx, state);
  drawWalls(ctx, state);
  for (const p of state.pearls) if (!p.got) {
    const r = cellRect(state, p.x, p.y);
    drawPearl(ctx, r.cx, r.cy, Math.min(r.w, r.h) * 0.36, t);
  }
  drawExit(ctx, state, t);
  drawGates(ctx, state, t);
  drawPlayer(ctx, state, t);
  drawParticles(ctx, state);
  drawPanel(ctx, state);
  drawFooter(ctx, state);
  drawBanner(ctx, state);
}
