// OpenCV page finder: edges (Canny on brightness and on colour) → contours → the largest convex 4-corner shape.
let CV = null, cvLoading = null;
function loadCV(src) {
  if (CV) return Promise.resolve(true); // never resolve with the module itself: it is 'thenable' and would loop forever
  if (!cvLoading) cvLoading = new Promise((ok, bad) => {
    const t0 = Date.now(); window.Module = { onRuntimeInitialized() {} };
    const s = document.createElement("script"); s.src = src; s.async = true; s.onerror = bad;
    (function wait() { const m = window.cv; if (m && m.Mat && m.imread) { CV = m; return ok(true); }
      if (Date.now() - t0 > 90000) return bad(new Error("OpenCV did not start")); setTimeout(wait, 100); })();
    document.head.appendChild(s); });
  return cvLoading;
}
function cvFindPage(c) {
  // v1.18: text and drawings are wiped first (morphological close), so only the paper's outline is left; edges from
  // brightness and colour, a bright-paper region and a GrabCut region all suggest shapes; each is judged on how well its
  // four sides sit on real edges, how even the paper margin just inside each side is, and the contrast across it.
  const cv = CV, k = 720 / Math.max(c.width, c.height), W = Math.max(16, Math.round(c.width * k)), H = Math.max(16, Math.round(c.height * k)), N = W * H;
  const t = document.createElement('canvas'); t.width = W; t.height = H; const tx = t.getContext('2d'); tx.imageSmoothingQuality = 'high'; tx.drawImage(c, 0, 0, W, H);
  const del = []; const M = m => (del.push(m), m);
  const order = q => { const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
    q = q.slice().sort((p1, p2) => Math.atan2(p1[1] - cy, p1[0] - cx) - Math.atan2(p2[1] - cy, p2[0] - cx));
    const s1 = q.map(p => p[0] + p[1]), i0 = s1.indexOf(Math.min(...s1)); return q.slice(i0).concat(q.slice(0, i0)); };
  const area = q => { let a = 0; for (let i = 0; i < 4; i++) a += q[i][0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * q[i][1]; return Math.abs(a) / 2; };
  const cr = (o, a2, b) => (a2[0] - o[0]) * (b[1] - o[1]) - (a2[1] - o[1]) * (b[0] - o[0]);
  const to4 = h => { h = h.slice(); while (h.length > 4) { let mi = 0, mv = Infinity; for (let j = 0; j < h.length; j++) { const v = Math.abs(cr(h[(j - 1 + h.length) % h.length], h[j], h[(j + 1) % h.length])); if (v < mv) { mv = v; mi = j; } } h.splice(mi, 1); } return h.length === 4 ? h : null; };
  const inside = (q, x, y) => { let s = 0; for (let i = 0; i < 4; i++) { const v = cr(q[i], q[(i + 1) % 4], [x, y]); if (v !== 0) { if (s && Math.sign(v) !== s) return false; s = Math.sign(v); } } return true; };
  try {
    const src = M(cv.imread(t)), rgb = M(new cv.Mat()), lab = M(new cv.Mat()), hsv = M(new cv.Mat());
    cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB); cv.cvtColor(rgb, lab, cv.COLOR_RGB2Lab); cv.cvtColor(rgb, hsv, cv.COLOR_RGB2HSV);
    const lv = M(new cv.MatVector()), hv = M(new cv.MatVector()); cv.split(lab, lv); cv.split(hsv, hv);
    const L = M(lv.get(0)), A = M(lv.get(1)), B = M(lv.get(2)), S = M(hv.get(1));
    const ker = M(cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(9, 9))), k3 = M(cv.Mat.ones(3, 3, cv.CV_8U)), k5 = M(cv.Mat.ones(5, 5, cv.CV_8U)), org = new cv.Point(-1, -1);
    const edges = M(cv.Mat.zeros(H, W, cv.CV_8UC1)), maps = [], cl = M(new cv.Mat()), bl = M(new cv.Mat()), gx = M(new cv.Mat()), gy = M(new cv.Mat());
    for (const ch of [L, A, B, S]) {
      cv.morphologyEx(ch, cl, cv.MORPH_CLOSE, ker); cv.GaussianBlur(cl, bl, new cv.Size(5, 5), 0);
      cv.Sobel(bl, gx, cv.CV_16S, 1, 0); cv.Sobel(bl, gy, cv.CV_16S, 0, 1);
      const X = gx.data16S, Y = gy.data16S, hist = new Uint32Array(4096); for (let i = 0; i < X.length; i++) hist[Math.min(4095, Math.abs(X[i]) + Math.abs(Y[i]))]++;
      let acc = 0, hi = 0; for (let i = 4095; i >= 0; i--) { acc += hist[i]; if (acc >= X.length * 0.07) { hi = i; break; } }
      hi = Math.max(12, hi); const e = M(new cv.Mat()); cv.Canny(bl, e, hi * 0.35, hi); maps.push(e); cv.bitwise_or(edges, e, edges); }
    const sup = M(new cv.Mat()); cv.dilate(edges, sup, k3, org, 1); const SD = sup.data;
    const cands = [];
    const pts = m => { const o = []; for (let j = 0; j < m.rows; j++) o.push([m.data32S[j * 2], m.data32S[j * 2 + 1]]); return o; };
    const shapes = (bin, external, top) => { const cs = new cv.MatVector(), hy = new cv.Mat(); cv.findContours(bin, cs, hy, external ? cv.RETR_EXTERNAL : cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
      let list = []; for (let i = 0; i < cs.size(); i++) { const cnt = cs.get(i), a = cv.contourArea(cnt); if (a >= N * 0.06) list.push([a, cnt]); else cnt.delete(); }
      list.sort((x, y) => y[0] - x[0]); if (top) { list.slice(top).forEach(x => x[1].delete()); list = list.slice(0, top); }
      for (const [, cnt] of list) { const per = cv.arcLength(cnt, true);
        for (const eps of external ? [0.03] : [0.01, 0.02, 0.035, 0.05]) { const ap = new cv.Mat(); cv.approxPolyDP(cnt, ap, eps * per, true);
          if (ap.rows === 4 && (external || cv.isContourConvex(ap))) cands.push(pts(ap)); ap.delete(); }
        const hull = new cv.Mat(); cv.convexHull(cnt, hull, false, true); const h4 = to4(pts(hull)); hull.delete(); if (h4) cands.push(h4); cnt.delete(); }
      cs.delete(); hy.delete(); };
    const tmp = M(new cv.Mat());
    for (const m of maps.concat([edges])) { cv.dilate(m, tmp, k3, org, 2); shapes(tmp, false); }
    // regions: bright, colourless paper (three thresholds), then GrabCut from a centred box
    const blob = m => { cv.morphologyEx(m, m, cv.MORPH_OPEN, k5); cv.morphologyEx(m, m, cv.MORPH_CLOSE, ker); shapes(m, true, 3); };
    const ps = M(new cv.Mat(H, W, cv.CV_8UC1)), LD = L.data, AD = A.data, BD = B.data, PD = ps.data;
    for (let i = 0; i < N; i++) PD[i] = Math.max(0, Math.min(255, LD[i] - 2 * Math.hypot(AD[i] - 128, BD[i] - 128)));
    cv.GaussianBlur(ps, ps, new cv.Size(5, 5), 0); cv.morphologyEx(ps, ps, cv.MORPH_CLOSE, ker);
    const bin = M(new cv.Mat()), th = cv.threshold(ps, bin, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
    for (const tt of [th, th * 0.85, th * 1.12]) { cv.threshold(ps, bin, tt, 255, cv.THRESH_BINARY); blob(bin); }
    try { const g = M(new cv.Mat()), gw = W >> 1, gh = H >> 1; cv.resize(rgb, g, new cv.Size(gw, gh), 0, 0, cv.INTER_AREA);
      const gm = M(new cv.Mat()), bgm = M(new cv.Mat()), fgm = M(new cv.Mat());
      cv.grabCut(g, gm, new cv.Rect(Math.round(gw * .06), Math.round(gh * .06), Math.round(gw * .88), Math.round(gh * .88)), bgm, fgm, 3, cv.GC_INIT_WITH_RECT);
      const fm = M(new cv.Mat(gh, gw, cv.CV_8UC1)); for (let i = 0; i < gm.data.length; i++) fm.data[i] = (gm.data[i] === 1 || gm.data[i] === 3) ? 255 : 0;
      const big = M(new cv.Mat()); cv.resize(fm, big, new cv.Size(W, H), 0, 0, cv.INTER_NEAREST); blob(big); } catch (e) {}
    // straight lines: two across, two up-down, corners where they cross
    { const lines = M(new cv.Mat()); cv.HoughLinesP(edges, lines, 1, Math.PI / 180, 50, Math.min(W, H) * 0.18, 14);
      const Ls = []; for (let i = 0; i < lines.rows; i++) { const [x1, y1, x2, y2] = lines.data32S.slice(i * 4, i * 4 + 4); Ls.push({ x1, y1, x2, y2, len: Math.hypot(x2 - x1, y2 - y1), ang: Math.atan2(y2 - y1, x2 - x1) }); }
      const hor = Ls.filter(l => Math.abs(Math.cos(l.ang)) > 0.7).sort((a, b) => b.len - a.len).slice(0, 10);
      const ver = Ls.filter(l => Math.abs(Math.cos(l.ang)) <= 0.7).sort((a, b) => b.len - a.len).slice(0, 10);
      const X = (a, b) => { const d = (a.x1 - a.x2) * (b.y1 - b.y2) - (a.y1 - a.y2) * (b.x1 - b.x2); if (Math.abs(d) < 1e-6) return null;
        const t1 = a.x1 * a.y2 - a.y1 * a.x2, t2 = b.x1 * b.y2 - b.y1 * b.x2; return [(t1 * (b.x1 - b.x2) - (a.x1 - a.x2) * t2) / d, (t1 * (b.y1 - b.y2) - (a.y1 - a.y2) * t2) / d]; };
      const midY = l => (l.y1 + l.y2) / 2, midX = l => (l.x1 + l.x2) / 2;
      for (const a of hor) for (const b of hor) { if (midY(a) >= midY(b) - H * 0.15) continue;
        for (const c1 of ver) for (const d of ver) { if (midX(c1) >= midX(d) - W * 0.15) continue;
          const q = [X(a, c1), X(a, d), X(b, d), X(b, c1)];
          if (q.some(p => !p || p[0] < -W * 0.03 || p[1] < -H * 0.03 || p[0] > W * 1.03 || p[1] > H * 1.03)) continue;
          cands.push(q.map(([x, y]) => [Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y))])); } } }
    if (typeof findPage === 'function') { const v2 = findPage(c); if (v2) cands.push(v2.map(([x, y]) => [x * k, y * k])); }
    // judging a shape
    const LB = lab.data, med = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
    const samp = (sub, nx, ny, off) => { const o = []; for (const [x0, y0] of sub) { const x = Math.round(x0 + nx * off), y = Math.round(y0 + ny * off);
      if (x >= 0 && y >= 0 && x < W && y < H) { const j = (y * W + x) * 3; o.push([LB[j], LB[j + 1], LB[j + 2]]); } } return o; };
    const median3 = arr => [0, 1, 2].map(ch => med(arr.map(v => v[ch])));
    const smooth = s => { if (s.length < 10) return 0; let ok = 0; const n = s.length;
      for (let i = 0; i < n; i++) { const w = []; for (let j = i - 7; j <= i + 7; j++) w.push(s[Math.max(0, Math.min(n - 1, j))]);
        const m = median3(w); if (Math.hypot(s[i][0] - m[0], s[i][1] - m[1], s[i][2] - m[2]) < 10) ok++; } return ok / n; };
    function score(q0) {
      const q = order(q0), Ar = area(q) / N; if (!(Ar >= 0.08 && Ar <= 0.995)) return null;
      const sd = i => Math.hypot(q[(i + 1) % 4][0] - q[i][0], q[(i + 1) % 4][1] - q[i][1]);
      if (Math.max(sd(0), sd(2)) > 3 * Math.min(sd(0), sd(2)) || Math.max(sd(1), sd(3)) > 3 * Math.min(sd(1), sd(3))) return null;
      const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
      let worst = 1; const uni = [], con = [];
      for (let i = 0; i < 4; i++) { const p = q[i], n = q[(i + 1) % 4], len = Math.hypot(n[0] - p[0], n[1] - p[1]), Ls = Math.max(8, len | 0);
        let all = []; for (let j = 0; j < Ls; j++) all.push([p[0] + (n[0] - p[0]) * j / Ls, p[1] + (n[1] - p[1]) * j / Ls]); if (Ls > 8) all = all.slice(2, -2);
        let hit = 0; for (const [x0, y0] of all) { const x = Math.max(0, Math.min(W - 1, Math.round(x0))), y = Math.max(0, Math.min(H - 1, Math.round(y0))); if (SD[y * W + x]) hit++; }
        worst = Math.min(worst, hit / all.length);
        let nx = -(n[1] - p[1]) / len, ny = (n[0] - p[0]) / len; if ((cx - (p[0] + n[0]) / 2) * nx + (cy - (p[1] + n[1]) / 2) * ny < 0) { nx = -nx; ny = -ny; }
        let sub = all.slice(Math.floor(all.length * .1), Math.floor(all.length * .9) + 1);
        if (sub.length > 120) { const s2 = []; for (let j = 0; j < 120; j++) s2.push(sub[Math.floor(j * (sub.length - 1) / 119)]); sub = s2; }
        uni.push(smooth(samp(sub, nx, ny, 7)));
        // contrast must hold along the whole side, not just part of it (a side running off the paper onto the table fails here)
        const dd = []; for (const [x0, y0] of sub) { const xi = Math.round(x0 + nx * 6), yi = Math.round(y0 + ny * 6), xo = Math.round(x0 - nx * 6), yo = Math.round(y0 - ny * 6);
          if (xi >= 0 && yi >= 0 && xi < W && yi < H && xo >= 0 && yo >= 0 && xo < W && yo < H) { const a = (yi * W + xi) * 3, b = (yo * W + xo) * 3; dd.push(Math.hypot(LB[a] - LB[b], LB[a + 1] - LB[b + 1], LB[a + 2] - LB[b + 2])); } }
        if (dd.length >= 5) { const th = Math.max(3, 0.5 * med(dd)); con.push(dd.filter(v => v > th).length / dd.length); } else con.push(1); }
      uni.sort((a, b) => a - b); const U = (uni[0] + uni[1]) / 2, C = Math.min(...con), cen = inside(q, W / 2, H / 2);
      return [worst * worst * Math.sqrt(Ar) * U * U * C * C * (cen ? 1 : 0.5), q, worst, cen]; }
    // nudge each side onto the edge pixels next to it (robust line fit), then meet the lines at new corners
    const EX = [], EY = []; { const ED = edges.data; for (let i = 0; i < N; i++) if (ED[i]) { EX.push(i % W); EY.push((i / W) | 0); } }
    function fit(xs, ys) { let w = xs.map(() => 1), mx, my, ux, uy;
      for (let it = 0; it < 4; it++) { let sw = 0; mx = 0; my = 0; for (let i = 0; i < xs.length; i++) { sw += w[i]; mx += w[i] * xs[i]; my += w[i] * ys[i]; } mx /= sw; my /= sw;
        let sxx = 0, syy = 0, sxy = 0; for (let i = 0; i < xs.length; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxx += w[i] * dx * dx; syy += w[i] * dy * dy; sxy += w[i] * dx * dy; }
        const th2 = 0.5 * Math.atan2(2 * sxy, sxx - syy); ux = Math.cos(th2); uy = Math.sin(th2);
        w = xs.map((x, i) => { const r = Math.abs(-(x - mx) * uy + (ys[i] - my) * ux); return r <= 1.345 ? 1 : 1.345 / r; }); }
      return [[mx, my], [ux, uy]]; }
    function refine(q) { q = order(q);
      for (const d of [10, 5]) { const lines = [];
        for (let i = 0; i < 4; i++) { const p = q[i], n = q[(i + 1) % 4], len = Math.hypot(n[0] - p[0], n[1] - p[1]), ux = (n[0] - p[0]) / len, uy = (n[1] - p[1]) / len;
          const xs = [], ys = []; for (let j = 0; j < EX.length; j++) { const rx = EX[j] - p[0], ry = EY[j] - p[1], tt = rx * ux + ry * uy;
            if (tt > 0.08 * len && tt < 0.92 * len && Math.abs(-rx * uy + ry * ux) < d) { xs.push(EX[j]); ys.push(EY[j]); } }
          lines.push(xs.length < 0.25 * len ? [p, [ux, uy]] : fit(xs, ys)); }
        const nq = [];
        for (let i = 0; i < 4; i++) { const [p1, u1] = lines[(i + 3) % 4], [p2, u2] = lines[i], det = u1[0] * -u2[1] - -u2[0] * u1[1];
          if (Math.abs(det) < 1e-6) return q; const bx = p2[0] - p1[0], by = p2[1] - p1[1], t1 = (bx * -u2[1] - -u2[0] * by) / det; nq.push([p1[0] + u1[0] * t1, p1[1] + u1[1] * t1]); }
        if (nq.some((p, i) => Math.abs(p[0] - q[i][0]) > Math.max(W, H) * 0.05 || Math.abs(p[1] - q[i][1]) > Math.max(W, H) * 0.05)) return q;
        q = order(nq); }
      return q; }
    // snap: walk along each side, look across it (up to d px) for the nearest edge pixel, and fit a line through those
    const ED = edges.data;
    function snap(q) { q = order(q);
      for (const d of [8, 4]) { const lines = [];
        for (let i = 0; i < 4; i++) { const p = q[i], n = q[(i + 1) % 4], len = Math.hypot(n[0] - p[0], n[1] - p[1]); if (len < 10) return q;
          const ux = (n[0] - p[0]) / len, uy = (n[1] - p[1]) / len, xs = [], ys = []; let tries = 0;
          for (let t = 0.08 * len; t < 0.92 * len; t += 1) { tries++; const bx = p[0] + ux * t, by = p[1] + uy * t;
            for (let o = 0; o <= d; o++) { let found = false;
              for (const sg of o ? [-1, 1] : [1]) { const x = Math.round(bx - uy * o * sg), y = Math.round(by + ux * o * sg);
                if (x >= 0 && y >= 0 && x < W && y < H && ED[y * W + x]) { xs.push(x); ys.push(y); found = true; break; } }
              if (found) break; } }
          lines.push(xs.length < 0.25 * tries ? [p, [ux, uy]] : fit(xs, ys)); }
        const nq = [];
        for (let i = 0; i < 4; i++) { const [p1, u1] = lines[(i + 3) % 4], [p2, u2] = lines[i], det = u1[0] * -u2[1] - -u2[0] * u1[1];
          if (Math.abs(det) < 1e-6) return q; const bx = p2[0] - p1[0], by = p2[1] - p1[1], t1 = (bx * -u2[1] - -u2[0] * by) / det; nq.push([p1[0] + u1[0] * t1, p1[1] + u1[1] * t1]); }
        if (nq.some((p, i) => Math.abs(p[0] - q[i][0]) > Math.max(W, H) * 0.05 || Math.abs(p[1] - q[i][1]) > Math.max(W, H) * 0.05)) return q;
        q = order(nq); }
      return q; }
    const seen = new Set(), scored = [];
    for (const q0 of cands) { const key = order(q0).map(p => Math.round(p[0] / 3) + ',' + Math.round(p[1] / 3)).join(';'); if (seen.has(key)) continue; seen.add(key);
      for (const q of [q0, snap(q0)]) { const r = score(q); if (r) scored.push(r); } }
    scored.sort((a, b) => b[0] - a[0]); const top = [];
    for (const r of scored) { if (top.every(tq => r[1].some((p, j) => Math.abs(p[0] - tq[1][j][0]) > 4 || Math.abs(p[1] - tq[1][j][1]) > 4))) top.push(r); if (top.length >= 30) break; }
    let best = null; for (const r0 of top) for (const q of [r0[1], refine(r0[1])]) { const r = score(q); if (r && (!best || r[0] > best[0])) best = r; }
    if (!best) return null;
    return { q: best[1].map(([x, y]) => [x / k, y / k]), sure: best[2] > 0.6 && !!best[3], score: best[2] };
  } catch (e) { return null; } finally { del.forEach(m => { try { m.delete(); } catch (e) {} }); }
}

