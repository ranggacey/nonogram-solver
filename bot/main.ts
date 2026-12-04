// Nonogram solver: exact line DP + dirty propagation + probing + DFS.
// Deterministic. Reads MAKEFUN_INPUT_DIR, writes MAKEFUN_OUTPUT_DIR.
// Small puzzles (<=2500 cells): probe + DFS. Big ones: DFS only, small node cap.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const F = new Int32Array(8192), B = new Int32Array(8192), P = new Int32Array(256);
const KN = new Array(128), OU = new Array(128);
// exact line DP: K=known[0..n-1] (0/1/2), c=clues; writes deduced into o; null if contradiction
function L(K, c, o, n) {
  const k = c.length, W = k + 1, X = (i, j) => i * W + j;
  P[0] = 0;
  for (let i = 0; i < n; i++) P[i + 1] = P[i] + (K[i] === 2 ? 1 : 0);
  const ok = (s, e) => P[e + 1] - P[s] === 0;
  for (let j = 0; j <= k; j++) { F[X(0, j)] = j === 0 ? 1 : 0; B[X(n, j)] = j === 0 ? 1 : 0; }
  for (let i = 1; i <= n; i++) { F[X(i, 0)] = K[i - 1] !== 1 ? F[X(i - 1, 0)] : 0; if (F[X(i, 0)] > 2) F[X(i, 0)] = 2; }
  for (let j = 1; j <= k; j++) {
    const l = c[j - 1];
    for (let i = 1; i <= n; i++) {
      let v = 0;
      if (K[i - 1] !== 1) v += F[X(i - 1, j)];
      const s = i - l;
      if (s >= 0 && ok(s, i - 1)) {
        if (s === 0) { if (j === 1) v += 1; }
        else if (K[s - 1] !== 1) v += F[X(s - 1, j - 1)];
      }
      F[X(i, j)] = v > 2 ? 2 : v;
    }
  }
  if (F[X(n, k)] === 0) return null;
  for (let i = n - 1; i >= 0; i--) { B[X(i, 0)] = K[i] !== 1 ? B[X(i + 1, 0)] : 0; if (B[X(i, 0)] > 2) B[X(i, 0)] = 2; }
  for (let j = 1; j <= k; j++) {
    const l = c[k - j];
    for (let i = n - 1; i >= 0; i--) {
      let v = 0;
      if (K[i] !== 1) v += B[X(i + 1, j)];
      const e = i + l - 1;
      if (e < n && ok(i, e)) {
        if (e === n - 1) { if (j === 1) v += 1; }
        else if (K[e + 1] !== 1) v += B[X(e + 2, j - 1)];
      }
      B[X(i, j)] = v > 2 ? 2 : v;
    }
  }
  for (let i = 0; i < n; i++) {
    let f = false, e2 = false;
    for (let j = 0; j <= k; j++) if (K[i] !== 1 && F[X(i, j)] > 0 && B[X(i + 1, k - j)] > 0) { e2 = true; break; }
    for (let j = 0; j < k && !f; j++) {
      const l = c[j];
      for (let s = Math.max(0, i - l + 1); s <= Math.min(i, n - l); s++) {
        const e = s + l - 1;
        if (!ok(s, e)) continue;
        const p = s === 0 ? (j === 0 ? 1 : 0) : (K[s - 1] !== 1 ? F[X(s - 1, j)] : 0);
        if (!p) continue;
        const q = e === n - 1 ? (j === k - 1 ? 1 : 0) : (K[e + 1] !== 1 ? B[X(e + 2, k - 1 - j)] : 0);
        if (q) { f = true; break; }
      }
    }
    o[i] = f && !e2 ? 1 : !f && e2 ? 2 : 0;
  }
  return o;
}
// dirty-line propagation; initRows/initCols = lines to start dirty (default all).
// Returns 'solved' | 'stuck' | 'contradiction'. Mutates g.
function G(g, W, H, rows, cols, iR, iC) {
  const rq = iR ? iR.slice() : Array.from({ length: H }, (_, y) => y);
  const cq = iC ? iC.slice() : Array.from({ length: W }, (_, x) => x);
  const a = new Uint8Array(H), b = new Uint8Array(W);
  for (const y of rq) a[y] = 1;
  for (const x of cq) b[x] = 1;
  while (rq.length || cq.length) {
    while (rq.length) {
      const y = rq.pop(); a[y] = 0;
      for (let x = 0; x < W; x++) KN[x] = g[y * W + x];
      if (L(KN, rows[y], OU, W) === null) return 'contradiction';
      for (let x = 0; x < W; x++) if (OU[x] && !g[y * W + x]) { g[y * W + x] = OU[x]; if (!b[x]) { cq.push(x); b[x] = 1; } }
    }
    while (cq.length) {
      const x = cq.pop(); b[x] = 0;
      for (let y = 0; y < H; y++) KN[y] = g[y * W + x];
      if (L(KN, cols[x], OU, H) === null) return 'contradiction';
      for (let y = 0; y < H; y++) if (OU[y] && !g[y * W + x]) { g[y * W + x] = OU[y]; if (!a[y]) { rq.push(y); a[y] = 1; } }
    }
  }
  for (let i = 0; i < g.length; i++) if (!g[i]) return 'stuck';
  return 'solved';
}
// probing: try each unknown cell both ways; contradiction rules one out,
// cells both trials agree on are forced. Returns 'solved'|'stuck'|'contradiction'.
function R(g, W, H, rows, cols) {
  let ch = true;
  while (ch) {
    ch = false;
    for (let idx = 0; idx < g.length; idx++) {
      if (g[idx]) continue;
      const y = (idx / W) | 0, x = idx % W;
      const t1 = g.slice(); t1[idx] = 1;
      const s1 = G(t1, W, H, rows, cols, [y], [x]);
      const t2 = g.slice(); t2[idx] = 2;
      const s2 = G(t2, W, H, rows, cols, [y], [x]);
      if (s1 === 'contradiction' && s2 === 'contradiction') return 'contradiction';
      if (s1 === 'contradiction') { g[idx] = 2; ch = true; }
      else if (s2 === 'contradiction') { g[idx] = 1; ch = true; }
      else for (let i = 0; i < g.length; i++) if (!g[i] && t1[i] && t1[i] === t2[i]) { g[i] = t1[i]; ch = true; }
    }
  }
  for (let i = 0; i < g.length; i++) if (!g[i]) return 'stuck';
  return 'solved';
}
function C(g, W, H) {
  let best = -1, bn = 1e9;
  for (let y = 0; y < H; y++) {
    let n = 0, f = -1;
    for (let x = 0; x < W; x++) if (!g[y * W + x]) { n++; if (f < 0) f = y * W + x; }
    if (n > 0 && n < bn) { bn = n; best = f; }
  }
  for (let x = 0; x < W; x++) {
    let n = 0, f = -1;
    for (let y = 0; y < H; y++) if (!g[y * W + x]) { n++; if (f < 0) f = y * W + x; }
    if (n > 0 && n < bn) { bn = n; best = f; }
  }
  return best;
}
function S(W, H, rows, cols) {
  const small = W * H <= 2500, cap = small ? 300 : 200;
  const grid = new Uint8Array(W * H);
  const part = grid.slice();
  G(part, W, H, rows, cols);
  let nd = 0;
  const dfs = (g, d) => {
    const st = G(g, W, H, rows, cols);
    if (st === 'solved') return g;
    if (st === 'contradiction') return null;
    if (small && d === 0) {
      const ps = R(g, W, H, rows, cols);
      if (ps === 'solved') return g;
      if (ps === 'contradiction') return null;
    }
    if (++nd > cap) return null;
    const cell = C(g, W, H);
    if (cell < 0) return null;
    for (const v of [1, 2]) {
      const g2 = g.slice(); g2[cell] = v;
      const r = dfs(g2, d + 1);
      if (r) return r;
    }
    return null;
  };
  return dfs(grid, 0) || part;
}
for (const id of readdirSync(I).sort()) {
  const lines = readFileSync(join(I, id, 'puzzle.txt'), 'utf8').trim().split('\n');
  const [W, H] = lines[0].trim().split(/\s+/).map(Number);
  const cl = (l) => (l.trim() === '0' ? [] : l.trim().split(/\s+/).map(Number));
  const rows = lines.slice(1, 1 + H).map(cl);
  const cols = lines.slice(1 + H, 1 + H + W).map(cl);
  const g = S(W, H, rows, cols);
  const out = [];
  for (let y = 0; y < H; y++) {
    let r = '';
    for (let x = 0; x < W; x++) r += g[y * W + x] === 1 ? '#' : '.';
    out.push(r);
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), out.join('\n') + '\n');
}
