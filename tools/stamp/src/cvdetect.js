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
  const cv = CV, k = 640 / Math.max(c.width, c.height), W = Math.round(c.width * k), H = Math.round(c.height * k), N = W * H;
  const t = document.createElement("canvas"); t.width = W; t.height = H; t.getContext("2d").drawImage(c, 0, 0, W, H);
  const del = []; const M = m => (del.push(m), m);
  const cr = (o, a2, b) => (a2[0] - o[0]) * (b[1] - o[1]) - (a2[1] - o[1]) * (b[0] - o[0]);
  const order = q => { const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
    q = q.slice().sort((p1, p2) => Math.atan2(p1[1] - cy, p1[0] - cx) - Math.atan2(p2[1] - cy, p2[0] - cx));
    const s1 = q.map(p => p[0] + p[1]), i0 = s1.indexOf(Math.min(...s1)); return q.slice(i0).concat(q.slice(0, i0)); };
  const area = q => { let a = 0; for (let i = 0; i < 4; i++) a += q[i][0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * q[i][1]; return Math.abs(a) / 2; };
  const to4 = h => { h = h.slice(); while (h.length > 4) { let mi = 0, mv = Infinity; for (let j = 0; j < h.length; j++) { const v = Math.abs(cr(h[(j - 1 + h.length) % h.length], h[j], h[(j + 1) % h.length])); if (v < mv) { mv = v; mi = j; } } h.splice(mi, 1); } return h.length === 4 ? h : null; };
  try {
    const src = M(cv.imread(t)), gray = M(new cv.Mat()), rgb = M(new cv.Mat()), hsv = M(new cv.Mat());
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY); cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB); cv.cvtColor(rgb, hsv, cv.COLOR_RGB2HSV);
    const chs = M(new cv.MatVector()); cv.split(hsv, chs); const sat = chs.get(1); del.push(sat);
    const clahe = new cv.CLAHE(2.0, new cv.Size(8, 8)), eq = M(new cv.Mat()); clahe.apply(gray, eq); clahe.delete();   // lifts faint white-on-white edges
    const blur = M(new cv.Mat()), e = M(new cv.Mat()), all = M(cv.Mat.zeros(H, W, cv.CV_8UC1)), ker = M(cv.Mat.ones(3, 3, cv.CV_8U));
    const maps = [];
    const lab = M(new cv.Mat()); cv.cvtColor(rgb, lab, cv.COLOR_RGB2Lab); const lch = M(new cv.MatVector()); cv.split(lab, lch);
    const la = lch.get(1), lb = lch.get(2); del.push(la, lb);
    // thresholds that adapt to the photo: from how strong the strongest 8% of edges are in that channel
    const dx = M(new cv.Mat()), dy = M(new cv.Mat());
    const auto = ch1 => { cv.GaussianBlur(ch1, blur, new cv.Size(5, 5), 0); cv.Sobel(blur, dx, cv.CV_16S, 1, 0); cv.Sobel(blur, dy, cv.CV_16S, 0, 1);
      const X = dx.data16S, Y = dy.data16S, hist = new Uint32Array(2048); for (let i = 0; i < X.length; i += 3) hist[Math.min(2047, Math.abs(X[i]) + Math.abs(Y[i]))]++;
      let tot = 0; for (const v of hist) tot += v; let acc = 0, hi = 0; for (let i = 2047; i >= 0; i--) { acc += hist[i]; if (acc >= tot * 0.08) { hi = i; break; } }
      return [Math.max(8, hi * 0.4), Math.max(20, hi)]; };
    for (const [ch1, lo, hi] of [[gray, 50, 150], [eq, 40, 120], [gray], [sat], [la], [lb]]) {
      const [l2, h2] = lo ? [lo, hi] : auto(ch1); if (!lo) cv.GaussianBlur(ch1, blur, new cv.Size(5, 5), 0); else cv.GaussianBlur(ch1, blur, new cv.Size(5, 5), 0);
      cv.Canny(blur, e, l2, h2); const m = M(e.clone()); maps.push(m); cv.bitwise_or(all, m, all); }
    const sup = M(new cv.Mat()); cv.dilate(all, sup, ker, new cv.Point(-1, -1), 1);
    const SD = sup.data;
    // how much of each side of a candidate lies on a real edge
    const support = q => { let worst = 1; for (let i = 0; i < 4; i++) { const p = q[i], n = q[(i + 1) % 4], L = Math.max(8, Math.hypot(n[0] - p[0], n[1] - p[1]) | 0); let hit = 0;
        for (let j = 0; j < L; j++) { const x = Math.round(p[0] + (n[0] - p[0]) * j / L), y = Math.round(p[1] + (n[1] - p[1]) * j / L);
          if (x >= 0 && y >= 0 && x < W && y < H && SD[y * W + x]) hit++; }
        worst = Math.min(worst, hit / L); } return worst; };
    const cands = [];
    const tmp = M(new cv.Mat());
    for (const m of maps) {
      cv.dilate(m, tmp, ker, new cv.Point(-1, -1), 2);
      const cs = new cv.MatVector(), hi = new cv.Mat(); cv.findContours(tmp, cs, hi, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);
      for (let i = 0; i < cs.size(); i++) { const cnt = cs.get(i), a = cv.contourArea(cnt);
        if (a > N * 0.06) { const per = cv.arcLength(cnt, true);
          for (const eps of [0.01, 0.02, 0.035, 0.05]) { const ap = new cv.Mat(); cv.approxPolyDP(cnt, ap, eps * per, true);
            if (ap.rows === 4 && cv.isContourConvex(ap)) cands.push([0, 1, 2, 3].map(j => [ap.data32S[j * 2], ap.data32S[j * 2 + 1]])); ap.delete(); }
          const hull = new cv.Mat(); cv.convexHull(cnt, hull, false, true); const hp = []; for (let j = 0; j < hull.rows; j++) hp.push([hull.data32S[j * 2], hull.data32S[j * 2 + 1]]); hull.delete();
          const h4 = to4(hp); if (h4) cands.push(h4); }
        cnt.delete(); }
      cs.delete(); hi.delete();
    }
    // straight-edge candidates: long lines (Hough), two roughly horizontal + two roughly vertical, corners where they cross
    { const lines = M(new cv.Mat()); cv.HoughLinesP(all, lines, 1, Math.PI / 180, 60, Math.min(W, H) * 0.22, 12);
      const Ls = []; for (let i = 0; i < lines.rows; i++) { const [x1, y1, x2, y2] = lines.data32S.slice(i * 4, i * 4 + 4); Ls.push({ x1, y1, x2, y2, len: Math.hypot(x2 - x1, y2 - y1), ang: Math.atan2(y2 - y1, x2 - x1) }); }
      const hor = Ls.filter(l => Math.abs(Math.cos(l.ang)) > 0.7).sort((a, b) => b.len - a.len).slice(0, 10);
      const ver = Ls.filter(l => Math.abs(Math.cos(l.ang)) <= 0.7).sort((a, b) => b.len - a.len).slice(0, 10);
      const X = (a, b) => { const d = (a.x1 - a.x2) * (b.y1 - b.y2) - (a.y1 - a.y2) * (b.x1 - b.x2); if (Math.abs(d) < 1e-6) return null;
        const t1 = a.x1 * a.y2 - a.y1 * a.x2, t2 = b.x1 * b.y2 - b.y1 * b.x2; return [(t1 * (b.x1 - b.x2) - (a.x1 - a.x2) * t2) / d, (t1 * (b.y1 - b.y2) - (a.y1 - a.y2) * t2) / d]; };
      const midY = l => (l.y1 + l.y2) / 2, midX = l => (l.x1 + l.x2) / 2;
      for (let i = 0; i < hor.length; i++) for (let j = 0; j < hor.length; j++) { if (midY(hor[i]) >= midY(hor[j]) - H * 0.15) continue;
        for (let a = 0; a < ver.length; a++) for (let b = 0; b < ver.length; b++) { if (midX(ver[a]) >= midX(ver[b]) - W * 0.15) continue;
          const q = [X(hor[i], ver[a]), X(hor[i], ver[b]), X(hor[j], ver[b]), X(hor[j], ver[a])];
          if (q.some(p => !p || p[0] < -W * 0.03 || p[1] < -H * 0.03 || p[0] > W * 1.03 || p[1] > H * 1.03)) continue;
          cands.push(q.map(([x, y]) => [Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y))])); } } }
    if (typeof findPage === 'function') { const v2 = findPage(c); if (v2) cands.push(v2.map(([x, y]) => [x * k, y * k])); } // colour/brightness finder as one more candidate
    let best = null, bs = 0, bsup = 0;
    for (let q of cands) { q = order(q); const A = area(q) / N; if (A < 0.08 || A > 0.995) continue;
      // reject very skewed shapes: opposite sides should be within 3x of each other
      const sd = i => Math.hypot(q[(i + 1) % 4][0] - q[i][0], q[(i + 1) % 4][1] - q[i][1]);
      if (Math.max(sd(0), sd(2)) > 3 * Math.min(sd(0), sd(2)) || Math.max(sd(1), sd(3)) > 3 * Math.min(sd(1), sd(3))) continue;
      const s0 = support(q), sc = s0 * s0 * Math.sqrt(A);
      if (sc > bs) { bs = sc; best = q; bsup = s0; } }
    if (!best) return null;
    return { q: best.map(([x, y]) => [x / k, y / k]), sure: bsup > 0.6 };
  } catch (e) { return null; } finally { del.forEach(m => { try { m.delete(); } catch (e) {} }); }
}
