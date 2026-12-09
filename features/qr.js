// tiny qr code maker for "send to phone". byte mode, error correction level M, versions 1-20 (links up to ~650 characters).
// made from scratch after the qr spec (iso 18004), runs fully on ur pc. usage: const m = qrMatrix("https://..."); m[y][x] = true/false
(() => {
  // per version (1-20), level M: [ec codewords per block, blocks in group 1, data cw per block g1, blocks g2, data cw per block g2]
  const M = [null, [10,1,16,0,0],[16,1,28,0,0],[26,1,44,0,0],[18,2,32,0,0],[24,2,43,0,0],[16,4,27,0,0],[18,4,31,0,0],[22,2,38,2,39],[22,3,36,2,37],[26,4,43,1,44],
    [30,1,50,4,51],[22,6,36,2,37],[22,8,37,1,38],[24,4,40,5,41],[24,5,41,5,42],[28,7,45,3,46],[28,10,46,1,47],[26,9,43,4,44],[26,3,44,11,45],[26,3,41,13,42]];
  const ALIGN = [null, [], [6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90]];
  // galois field math for reed-solomon error correction
  const EXP = new Array(512), LOG = new Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;
  function ecc(data, n){
    let g = [1]; for (let i = 0; i < n; i++) { const ng = new Array(g.length + 1).fill(0); for (let j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= mul(g[j], EXP[i]); } g = ng; }
    const r = new Array(n).fill(0);
    for (const d of data) { const f = d ^ r.shift(); r.push(0); for (let j = 0; j < n; j++) r[j] ^= mul(g[j + 1], f); }
    return r;
  }
  window.qrMatrix = function(text){
    const bytes = [...new TextEncoder().encode(text)];
    let v = 1; for (; v <= 20; v++) { const [, b1, d1, b2, d2] = M[v]; if (b1 * d1 + b2 * d2 >= bytes.length + (v < 10 ? 2 : 3)) break; }
    if (v > 20) return null;
    const [ecn, b1, d1, b2, d2] = M[v], cap = b1 * d1 + b2 * d2;
    // bits: mode 0100 (bytes), length, data, terminator, pad
    const bits = []; const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => put(b, 8));
    put(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
    for (let p = 0; data.length < cap; p++) data.push(p % 2 ? 0x11 : 0xec);
    // split into blocks, add error correction, interleave
    const blocks = []; let k = 0;
    for (let i = 0; i < b1 + b2; i++) { const n = i < b1 ? d1 : d2; const d = data.slice(k, k + n); k += n; blocks.push({ d, e: ecc(d, ecn) }); }
    const out = [];
    for (let i = 0; i < Math.max(d1, d2); i++) blocks.forEach(b => { if (i < b.d.length) out.push(b.d[i]); });
    for (let i = 0; i < ecn; i++) blocks.forEach(b => out.push(b.e[i]));
    // draw the fixed patterns
    const N = v * 4 + 17, mod = [...Array(N)].map(() => new Array(N).fill(false)), fixed = [...Array(N)].map(() => new Array(N).fill(false));
    const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < N && y < N) { mod[y][x] = on; fixed[y][x] = true; } };
    const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); } };
    finder(3, 3); finder(N - 4, 3); finder(3, N - 4);
    for (let i = 0; i < N; i++) { if (!fixed[6][i]) set(i, 6, i % 2 === 0); if (!fixed[i][6]) set(6, i, i % 2 === 0); }
    const al = ALIGN[v];
    for (const ay of al) for (const ax of al) { if ((ax === 6 && ay === 6) || (ax === 6 && ay === al[al.length - 1]) || (ax === al[al.length - 1] && ay === 6)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
    const fmtArea = () => { for (let i = 0; i < 9; i++) { fixed[8][i] = fixed[i][8] = true; } for (let i = 0; i < 8; i++) { fixed[8][N - 1 - i] = fixed[N - 1 - i][8] = true; } set(8, N - 8, true); };
    fmtArea();
    if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1f25); const bitsV = (v << 12) | r;
      for (let i = 0; i < 18; i++) { const b = ((bitsV >> i) & 1) === 1, a = N - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, b); set(c, a, b); } }
    // place the data in the zigzag
    const all = []; out.forEach(b => { for (let i = 7; i >= 0; i--) all.push((b >> i) & 1); });
    let bi = 0;
    for (let right = N - 1; right >= 1; right -= 2) { if (right === 6) right = 5;
      for (let vert = 0; vert < N; vert++) for (let j = 0; j < 2; j++) {
        const x = right - j, up = ((right + 1) & 2) === 0, y = up ? N - 1 - vert : vert;
        if (!fixed[y][x]) { mod[y][x] = bi < all.length ? all[bi] === 1 : false; bi++; } } }
    // pick the mask that looks least confusing to scanners
    const MASK = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
      (x, y) => (x * y) % 2 + (x * y) % 3 === 0, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0];
    const withMask = m => { const g = mod.map(r => r.slice());
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!fixed[y][x] && MASK[m](x, y)) g[y][x] = !g[y][x];
      // format bits: level M = 00, then mask number, bch protected
      let d = (0 << 3) | m, r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537); const f = ((d << 10) | r) ^ 0x5412;
      const b = i => ((f >> i) & 1) === 1;
      for (let i = 0; i <= 5; i++) g[i][8] = b(i); g[7][8] = b(6); g[8][8] = b(7); g[8][7] = b(8); for (let i = 9; i < 15; i++) g[8][14 - i] = b(i);
      for (let i = 0; i < 8; i++) g[8][N - 1 - i] = b(i); for (let i = 8; i < 15; i++) g[N - 15 + i][8] = b(i); g[N - 8][8] = true;
      return g; };
    const score = g => { let p = 0;
      for (let y = 0; y < N; y++) for (const line of [g[y], g.map(r => r[y])]) { let run = 1; for (let x = 1; x < N; x++) { if (line[x] === line[x - 1]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
      for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) { const c = g[y][x]; if (c === g[y][x + 1] && c === g[y + 1][x] && c === g[y + 1][x + 1]) p += 3; }
      let dark = 0; g.forEach(r => r.forEach(c => dark += c)); p += Math.floor(Math.abs(dark * 20 - N * N * 10) / (N * N)) * 10;
      return p; };
    let best = null, bs = Infinity; for (let m = 0; m < 8; m++) { const g = withMask(m), s = score(g); if (s < bs) { bs = s; best = g; } }
    return best;
  };
  // draws it buffer-style: dark squares on white, magenta corner eyes, buffer's face in the middle.
  // the face covers a small middle patch; the error correction rebuilds what's under it. the white border is needed by scanners.
  window.qrDraw = function(canvas, text, px = 6, logo){
    const m = qrMatrix(text); if (!m) return false; const N = m.length, q = 4, S = (N + q * 2) * px;
    canvas.width = canvas.height = S; const c = canvas.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, S, S);
    const L = Math.max(5, Math.round(N * 0.17) | 1), l0 = (N - L) >> 1; // logo patch in modules, odd so it's centered
    const eye = (x, y) => (x < 8 && y < 8) || (x >= N - 8 && y < 8) || (x < 8 && y >= N - 8);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!m[y][x] || eye(x, y)) continue;
      if (logo && x >= l0 && x < l0 + L && y >= l0 && y < l0 + L) continue;
      c.fillStyle = "#1b1420"; c.beginPath(); c.roundRect((x + q) * px + .4, (y + q) * px + .4, px - .8, px - .8, px * .3); c.fill();
    }
    // corner eyes: magenta frame, dark center
    for (const [ex, ey] of [[0, 0], [N - 7, 0], [0, N - 7]]) {
      const X = (ex + q) * px, Y = (ey + q) * px;
      c.fillStyle = "#d43fd4"; c.beginPath(); c.roundRect(X, Y, 7 * px, 7 * px, px * 1.6); c.fill();
      c.fillStyle = "#fff"; c.beginPath(); c.roundRect(X + px, Y + px, 5 * px, 5 * px, px * 1.1); c.fill();
      c.fillStyle = "#1b1420"; c.beginPath(); c.roundRect(X + 2 * px, Y + 2 * px, 3 * px, 3 * px, px * .8); c.fill();
    }
    if (logo) { const X = (l0 + q) * px, s = L * px;
      c.fillStyle = "#fff"; c.strokeStyle = "#d43fd4"; c.lineWidth = Math.max(2, px * .5); c.beginPath(); c.roundRect(X, X, s, s, px * 1.4); c.fill(); c.stroke();
      c.drawImage(logo, X + px * .5, X + px * .5, s - px, s - px); }
    return true;
  };
})();
