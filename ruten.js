/* Ruten – levende forsidegrafik til coachbang.dk.
   Alt tegnes i kode: ét panorama i solnedgang, skåret over ved vandlinjen.
   En gylden prikket rute binder appsene sammen:
   Kurs (skoven, GPS-sporet og vibrationsringene) → Ekspeditionen (havkortets sti, ubåden, sonar, fund)
   → Hundebanden (Buller og ungerne på stranden) → badmintonbanen (NIF / kartoteket)
   → Defend Munkemaen (huset på bakken mod de sure ansigter).
   Himlen: MusikSpillets tidslinje som stjernebillede, Isstjernens nordlys,
   Tidsregistreringens halvtimer som solbue og havørnen fra "Jagten på Havørnen".
   URL-parametre til test: ?t=sekunder (starttid), &freeze (stillbillede). */
(() => {
  'use strict';
  const cv = document.getElementById('ruten');
  if (!cv || !cv.getContext) return;
  const ctx0 = cv.getContext('2d');
  let ctx = ctx0;
  // Undervandslivet tegnes på eget lærred (lyses i shaderen) og selvlysende ting på et emissivt lærred
  const uwCv = document.createElement('canvas'), emCv = document.createElement('canvas');
  const uwC = uwCv.getContext('2d'), emC = emCv.getContext('2d');
  let UWY = 0, uwK = 1;
  function em() { emC.globalCompositeOperation = 'lighter'; emC.globalAlpha = 1; ctx = emC; }
  function uw() { ctx = uwC; }
  const Q = new URLSearchParams(location.search);
  const FIX = Q.has('t') ? (parseFloat(Q.get('t')) || 0) : null;
  const FREEZE = Q.has('freeze');
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const fract = x => x - Math.floor(x);
  const hash = (n, s = 0) => fract(Math.sin(n * 127.1 + s * 311.7) * 43758.5453);
  const noise1 = (x, s = 0) => { const i = Math.floor(x); return lerp(hash(i, s), hash(i + 1, s), smooth(x - i)); };
  const fbm = (x, s = 0) => noise1(x, s) * .5 + noise1(x * 2.13, s + 1) * .25 + noise1(x * 4.37, s + 2) * .125 + noise1(x * 8.9, s + 3) * .0625;
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hex = (h, a = 1) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
  const mix = (h1, h2, t, a = 1) => { const a1 = parseInt(h1.slice(1), 16), a2 = parseInt(h2.slice(1), 16);
    const r = lerp(a1 >> 16, a2 >> 16, t), g = lerp(a1 >> 8 & 255, a2 >> 8 & 255, t), b = lerp(a1 & 255, a2 & 255, t);
    return `rgba(${r | 0},${g | 0},${b | 0},${a})`; };

  // Catmull-Rom gennem punkter
  function spline(pts, n = 10) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push([
          .5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          .5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]);
      }
    }
    out.push(pts[pts.length - 1].slice());
    return out;
  }
  function polyLen(pts) { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return L; }
  function atLen(pts, L, d) {
    d = clamp(d, 0, L[L.length - 1]);
    let lo = 0, hi = L.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] < d) lo = m; else hi = m; }
    const f = (d - L[lo]) / ((L[hi] - L[lo]) || 1);
    return [lerp(pts[lo][0], pts[hi][0], f), lerp(pts[lo][1], pts[hi][1], f), Math.atan2(pts[hi][1] - pts[lo][1], pts[hi][0] - pts[lo][0])];
  }

  // ---------- Lys-sprites ----------
  const sprites = new Map();
  function sprite(rgb, kind = 0) {
    const key = rgb + kind;
    let c = sprites.get(key);
    if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    if (kind === 1) { // hård kerne
      g.addColorStop(0, `rgba(255,255,255,1)`); g.addColorStop(.08, `rgba(${rgb},1)`); g.addColorStop(.22, `rgba(${rgb},.45)`);
      g.addColorStop(.5, `rgba(${rgb},.1)`); g.addColorStop(1, `rgba(${rgb},0)`);
    } else {
      g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(.18, `rgba(${rgb},.55)`); g.addColorStop(.45, `rgba(${rgb},.17)`);
      g.addColorStop(.75, `rgba(${rgb},.04)`); g.addColorStop(1, `rgba(${rgb},0)`);
    }
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    sprites.set(key, c); return c;
  }
  function glow(c, x, y, r, rgb, a, kind = 0) { if (DAY) { rgb = dayRGB(rgb); if (!rgb) return; } if (a <= 0.003 || r <= 0) return; c.globalAlpha = a > 1 ? 1 : a; c.drawImage(sprite(rgb, kind), x - r, y - r, 2 * r, 2 * r); }

  // ---------- Døgnet efter dansk tid ----------
  // Solhøjde over København ud fra klokkeslæt og årstid; wd = mod dag, wn = mod nat (0 = solnedgang)
  const DN = { el: -1, wd: 0, wn: 0, lamp: 1, star: 1, hor: 1, mist: 1, sunY: 0, moon: [0, 0, 0, 0], key: '', at: -1e9 };
  function cphNow() {
    const now = new Date();
    let hrs = now.getHours() + now.getMinutes() / 60, off = -now.getTimezoneOffset() / 60, y = now.getFullYear(), mo = now.getMonth(), d = now.getDate();
    try {
      const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Copenhagen', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(now);
      const g = k => +f.find(q => q.type === k).value;
      hrs = g('hour') + g('minute') / 60; y = g('year'); mo = g('month') - 1; d = g('day');
      off = Math.round(((hrs - (now.getUTCHours() + now.getUTCMinutes() / 60)) % 24 + 36) % 24 - 12);
    } catch (e) {}
    return { now, hrs, off, doy: Math.round((Date.UTC(y, mo, d) - Date.UTC(y, 0, 0)) / 864e5) };
  }
  function dayState() {
    const c = cphNow();
    const hrs = Q.has('hour') ? parseFloat(Q.get('hour')) : timelapse ? (timelapse.h0 + 24 * smooth(clamp((lastT - timelapse.t) / 9, 0, 1))) % 24 : c.hrs;
    const doy = Q.has('doy') ? +Q.get('doy') : c.doy;
    const R = Math.PI / 180, dec = 23.44 * Math.sin(TAU * (284 + doy) / 365) * R, lat = 55.68 * R;
    const ha = (hrs - c.off + 12.57 / 15 - 12) * 15 * R;
    const el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha)) / R;
    DN.el = el;
    DN.wd = smooth(clamp((el + 1) / 13, 0, 1));
    DN.wn = smooth(clamp((-1 - el) / 12, 0, 1));
    DN.lamp = 1 - smooth(clamp((el - 1) / 6, 0, 1));
    DN.star = Math.pow(1 - DN.wd, 3) * (1 + DN.wn * .5);
    DN.hor = (1 - smooth(clamp((el - .5) / 9, 0, 1))) * (1 - .8 * DN.wn);
    DN.mist = .55 + .7 * DN.wn + 1.1 * Math.exp(-Math.pow((el - 1.5) / 4, 2)) * (hrs < 13 ? 1 : .25);
    DN.sunY = yH + sunR * .28 - clamp(el + 1, -6, 42) * H * .0105;
    const ph = Q.has('moon') ? +Q.get('moon') : fract((c.now - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588);
    DN.moon = [VW * .3, yH - H * (W < 700 ? .2 : .335), ph, smooth(clamp((-el - 2) / 7, 0, 1))];
    const key = [DN.wd, DN.wn, DN.moon[3]].map(v => Math.round(v * 150)).join('/') + '/' + Math.round(ph * 60);
    const changed = key !== DN.key; DN.key = key; return changed;
  }

  // ---------- Tilstand og layout ----------
  let W = 0, H = 0, VW = 0, dpr = 1, ldpr = 1, s = 1;
  let yH, yS, yM, sunX, sunR;
  let L = {};          // forudtegnede lag
  let G = {};          // geometri (profiler, ruter, positioner)
  let camX = 0, dragging = false, dragX = 0, dragCam = 0, userCam = null, userCamT = -1e9;
  let ptx = 0, pty = 0, px = 0, py = 0, scrollY = 0;
  let running = false, visible = true, t0 = performance.now(), lastT = 0;
  const clicks = [];   // kometer og sonar fra klik
  let hover = null;

  function makeLayer(x0, y0, w, h) {
    const m = Math.round(40 * s);
    const c = document.createElement('canvas');
    c.width = Math.ceil((w + 2 * m) * ldpr); c.height = Math.ceil((h + 2 * m) * ldpr);
    const g = c.getContext('2d');
    if (MAT) { g.fillStyle = FLATN; g.fillRect(0, 0, c.width, c.height); }
    g.setTransform(ldpr, 0, 0, ldpr, (m - x0) * ldpr, (m - y0) * ldpr);
    return { cv: c, c: MAT ? matCtx(g) : DAY ? dayCtx(g) : g, x0, y0, w, h, m };
  }
  function drawLayer(l, ox, oy) {
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(l.cv, l.x0 - l.m + ox, l.y0 - l.m + oy, l.cv.width / ldpr, l.cv.height / ldpr);
  }

  function profile(ctrl, seed, rough) {
    const pts = spline(ctrl.map(p => [p[0] * VW, p[1] * H]), 24);
    for (const p of pts) p[1] += (fbm(p[0] / (60 * s), seed) - .5) * rough * s;
    const yAt = x => {
      if (x <= pts[0][0]) return pts[0][1];
      for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) { const a = pts[i - 1], b = pts[i]; return lerp(a[1], b[1], (x - a[0]) / ((b[0] - a[0]) || 1)); }
      return pts[pts.length - 1][1];
    };
    return { pts, yAt };
  }

  function layout() {
    const r = cv.getBoundingClientRect();
    W = Math.max(320, r.width); H = Math.max(420, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    VW = Math.max(W, H * 1.32);
    s = H / 800;
    ldpr = (VW * H * dpr * dpr > 7e6) ? Math.max(1, Math.sqrt(7e6 / (VW * H))) : dpr;
    cv.width = Math.round(W * dpr * quality); cv.height = Math.round(H * dpr * quality); dprQ = dpr * quality;
    yH = H * .50; yS = H * .566; yM = H * .615;
    sunX = VW * .535; sunR = H * .052;
    buildGeometry();
    dayState(); L.landDay = null; buildLand(); buildSea(); if (TEX.sten_n) buildMat(); if (DN.wd > .001) buildDay(); buildGrain(); glBuild();
    if (camX > VW - W) camX = VW - W;
  }

  // ---------- Geometri ----------
  function buildGeometry() {
    G.left = profile([[-.06, .45], [-.01, .41], [.06, .365], [.13, .338], [.19, .342], [.24, .385], [.28, .45], [.315, .505],
      [.345, .532], [.38, .539], [.43, .542], [.47, .552], [.50, .566]], 3, 7);
    G.right = profile([[.60, .566], [.625, .556], [.66, .52], [.70, .47], [.75, .40], [.80, .345], [.85, .312], [.90, .318],
      [.95, .345], [1.0, .37], [1.06, .38]], 9, 10);
    G.bed = profile([[-.05, .805], [.05, .825], [.16, .845], [.27, .862], [.36, .868], [.46, .874], [.56, .878], [.65, .869],
      [.74, .852], [.84, .832], [.94, .818], [1.06, .805]], 21, 9);
    const hx = VW * .175; G.house = { x: hx, y: G.left.yAt(hx) + 2 * s };
    G.tower = { x: hx - 40 * s, y: G.left.yAt(hx - 40 * s) + 2 * s };
    G.tower.top = [G.tower.x, G.tower.y - 74 * s];
    G.hall = { cx: VW * .83, fy: yS - 3 * s, hw: 94 * s, Hh: 76 * s };
    G.court = { x: G.hall.cx, y: yS - 25 * s };
    G.chest = { x: VW * .325 + 45 * s, y: G.bed.yAt(VW * .325) + 1 * s };
    // Ruten: skov → kyst → havbund → fund → strand → bane → huset
    const P = (x, y) => [x * VW, y * H];
    const land1 = [P(.915, .335), P(.885, .37), P(.845, .392), P(.80, .425), P(.77, .465), P(.735, .49), P(.70, .525), P(.67, .552), P(.645, .572), P(.625, .604)];
    const sea = [P(.625, .604), P(.62, .66), P(.6, .74), P(.555, .78), P(.49, .815), P(.44, .835), [G.chest.x + 24 * s, G.chest.y - 8 * s], [G.chest.x, G.chest.y - 20 * s],
      [G.chest.x - 10 * s, G.chest.y - 60 * s], P(.37, .72), P(.415, .665), P(.44, .604)];
    const land2 = [P(.44, .604), P(.435, .572), P(.42, .556), P(.37, .556), P(.33, .538), P(.29, .49), P(.255, .43), P(.22, .375), [G.house.x + 4 * s, G.house.y - 4 * s]];
    G.route = []; G.def = null;
    for (const seg of [land1, sea, land2]) { const p = spline(seg, 14); G.route.push({ p, L: polyLen(p), sea: seg === sea }); }
    G.forestTrail = G.route[0];
    // Fjern landsby på kysten mellem bjergene (tegnes i shaderen)
    G.village = [];
    for (let k = 0; k < 9; k++) G.village.push([VW * (.405 + k * .0072 + (hash(k, 7) - .5) * .004), yH - (.5 + .6 * hash(k, 8)) * s, k]);
    // Stjernebilledet (MusikSpillet)
    const years = ['1958', '1969', '1977', '1985', '1994', '2003', '2012', '2026'];
    const rnd = rng(77);
    G.stars = years.map((y, i) => ({ y, x: VW * (.70 + i * .037), yy: H * (.205 - i * .015 + (rnd() - .5) * .03) }));
  }

  // ---------- Himmel ----------
  function buildSky() {
    const l = L.sky = makeLayer(0, 0, VW, yM + 10 * s), c = l.c, m = l.m;
    let g = c.createLinearGradient(0, 0, 0, yH);
    [[0, '#06051a'], [.2, '#110c33'], [.42, '#251858'], [.6, '#4a2577'], [.74, '#83357f'], [.85, '#c6527d'], [.93, '#ef7f6c'], [.975, '#ffb06a'], [1, '#ffd38a']]
      .forEach(([o, col]) => g.addColorStop(o, col));
    c.fillStyle = g; c.fillRect(-m, -m, VW + 2 * m, yH + m);
    // Varmt lys om solen
    c.save(); c.globalCompositeOperation = 'screen';
    c.translate(sunX, yH); c.scale(1.6, 1);
    g = c.createRadialGradient(0, 0, 0, 0, 0, H * .62);
    g.addColorStop(0, 'rgba(255,215,150,.85)'); g.addColorStop(.18, 'rgba(255,150,110,.45)'); g.addColorStop(.5, 'rgba(190,70,120,.18)'); g.addColorStop(1, 'rgba(80,30,110,0)');
    c.fillStyle = g; c.fillRect(-VW, -H, 2 * VW, H * 1.2);
    c.restore();
    // Tynde skybånd, belyst nedefra
    const rnd = rng(5);
    for (let i = 0; i < 9; i++) {
      const cx = VW * (.1 + rnd() * .85), cy = yH - H * (.03 + rnd() * .17), cw = H * (.18 + rnd() * .35), ch = H * (.006 + rnd() * .012);
      const near = 1 - clamp(Math.abs(cx - sunX) / (VW * .55), 0, 1);
      for (let k = 0; k < 5; k++) {
        const ox = (rnd() - .5) * cw * .6, oy = (rnd() - .5) * ch * 2.5, w = cw * (.4 + rnd() * .6), h = ch * (.6 + rnd() * .8);
        c.save(); c.translate(cx + ox, cy + oy); c.scale(w / h, 1);
        g = c.createRadialGradient(0, h * .35, 0, 0, 0, h);
        g.addColorStop(0, mix('#ffd0a0', '#ff8c86', 1 - near, .5 * (.4 + near)));
        g.addColorStop(.6, mix('#b2507e', '#5a2a6e', 1 - near, .35));
        g.addColorStop(1, 'rgba(70,30,90,0)');
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, h, 0, TAU); c.fill(); c.restore();
      }
    }
    // Fjerne bjerge (Isstjernen): venstre isbjerge med alpenglød, højre lavere
    ridge(c, -.06, .50, .245, 31, true);
    ridge(c, .58, 1.06, .13, 47, false);
    // Solen
    c.save(); c.beginPath(); c.rect(-m, -m, VW + 2 * m, yH - -m); c.clip();
    g = c.createRadialGradient(sunX, yH - sunR * .2, 0, sunX, yH, sunR);
    g.addColorStop(0, '#fffbe6'); g.addColorStop(.55, '#ffe6a3'); g.addColorStop(.9, '#ffbf6a'); g.addColorStop(1, '#ff9f5a');
    c.fillStyle = g; c.beginPath(); c.arc(sunX, yH + sunR * .28, sunR, 0, TAU); c.fill();
    c.globalCompositeOperation = 'screen';
    glow(c, sunX, yH, sunR * 4.2, '255,210,140', .65);
    c.restore();
    // Fjernt hav
    g = c.createLinearGradient(0, yH, 0, yM + 10 * s);
    [[0, '#ffcf8a'], [.05, '#f59a76'], [.18, '#c15d80'], [.45, '#6b3279'], [.8, '#33205f'], [1, '#231a52']].forEach(([o, col]) => g.addColorStop(o, col));
    c.fillStyle = g; c.fillRect(-m, yH, VW + 2 * m, yM - yH + 10 * s + m);
    c.save(); c.globalCompositeOperation = 'screen';
    c.translate(sunX, yH); c.scale(1, .28);
    g = c.createRadialGradient(0, 0, 0, 0, 0, H * .55);
    g.addColorStop(0, 'rgba(255,220,160,.9)'); g.addColorStop(.25, 'rgba(255,150,110,.35)'); g.addColorStop(1, 'rgba(120,50,120,0)');
    c.fillStyle = g; c.fillRect(-VW, 0, 2 * VW, H * .6 / .28);
    c.restore();
    // Fine bølgestriber
    c.save(); c.globalCompositeOperation = 'screen';
    for (let i = 0; i < 120; i++) {
      const f = i / 120, y = yH + (yM - yH) * f * f;
      c.strokeStyle = `rgba(255,190,170,${.05 * (1 - f) + .015})`; c.lineWidth = .6 + f * 1.2;
      c.beginPath();
      for (let x = -m; x <= VW + m; x += 24 * s) { const yy = y + Math.sin(x * .02 / s + i * 1.7) * f * 1.5 * s; x === -m ? c.moveTo(x, yy) : c.lineTo(x, yy); }
      c.stroke();
    }
    c.restore();
  }

  function ridge(c, x0f, x1f, hf, seed, leftSide) {
    const x0 = x0f * VW, x1 = x1f * VW, n = Math.ceil((x1 - x0) / (5 * s)), pts = [];
    for (let i = 0; i <= n; i++) {
      const f = i / n, x = lerp(x0, x1, f);
      const env = leftSide ? Math.pow(Math.sin(Math.PI * clamp(f * 1.05, 0, 1)), .7) * (1 - f * .55) : Math.pow(Math.sin(Math.PI * f), .9);
      let h = hf * H * env * (.45 + .75 * fbm(x / (110 * s), seed));
      h += Math.abs(fbm(x / (26 * s), seed + 5) - .5) * 30 * s * env;
      pts.push([x, yH - h]);
    }
    // Grundfyld med dis
    let g = c.createLinearGradient(0, yH - hf * H, 0, yH);
    g.addColorStop(0, leftSide ? '#5b3a86' : '#553575'); g.addColorStop(.7, leftSide ? '#7a3f86' : '#6e3a7e'); g.addColorStop(1, '#c86a86');
    c.fillStyle = g; c.beginPath(); c.moveTo(x0, yH + 2); pts.forEach(p => c.lineTo(p[0], p[1])); c.lineTo(x1, yH + 2); c.closePath(); c.fill();
    // Facetter der vender mod solen
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], k = (b[1] - a[1]) / (b[0] - a[0]);
      const toSun = a[0] < sunX ? k : -k;
      const lit = clamp(toSun * 1.4, 0, 1) * (1 - clamp(Math.abs(a[0] - sunX) / (VW * .7), 0, 1) * .5);
      if (lit < .05) continue;
      const depth = (14 + 40 * hash(i, seed)) * s;
      g = c.createLinearGradient(0, Math.min(a[1], b[1]), 0, Math.min(a[1], b[1]) + depth);
      g.addColorStop(0, `rgba(255,190,190,${lit * .75})`); g.addColorStop(1, 'rgba(255,170,190,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(b[0] + depth * .5, b[1] + depth); c.lineTo(a[0] + depth * .5, a[1] + depth); c.fill();
    }
    // Sne på de højeste tinder
    c.save();
    c.beginPath(); c.moveTo(x0, yH); pts.forEach(p => c.lineTo(p[0], p[1])); c.lineTo(x1, yH); c.closePath(); c.clip();
    const snowLine = yH - hf * H * .55;
    g = c.createLinearGradient(0, yH - hf * H, 0, snowLine);
    g.addColorStop(0, 'rgba(255,230,240,.55)'); g.addColorStop(1, 'rgba(255,220,235,0)');
    c.fillStyle = g; c.fillRect(x0, yH - hf * H * 1.3, x1 - x0, hf * H * .8);
    // Dis ved foden
    g = c.createLinearGradient(0, yH - hf * H * .45, 0, yH);
    g.addColorStop(0, 'rgba(240,130,140,0)'); g.addColorStop(1, 'rgba(255,160,140,.55)');
    c.fillStyle = g; c.fillRect(x0, yH - hf * H, x1 - x0, hf * H);
    c.restore();
    // Kant mod himlen
    c.strokeStyle = 'rgba(255,215,215,.35)'; c.lineWidth = 1;
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
  }

  // ---------- Land ----------
  function rimColor(x, a = 1) { const n = 1 - clamp(Math.abs(x - sunX) / (VW * .6), 0, 1); return `rgba(255,${(170 + 60 * n) | 0},${(120 + 40 * n) | 0},${a * (.25 + .75 * n)})`; }

  function landShape(c, pr, xEnd, toRight) {
    c.beginPath();
    const p = pr.pts;
    if (toRight) { c.moveTo(p[0][0], yS); p.forEach(q => { if (q[0] <= xEnd) c.lineTo(q[0], Math.min(q[1], yS)); }); c.lineTo(xEnd, yS); }
    else { c.moveTo(xEnd, yS); p.forEach(q => { if (q[0] >= xEnd) c.lineTo(q[0], Math.min(q[1], yS)); }); c.lineTo(p[p.length - 1][0], yS); }
    c.closePath();
  }

  function buildLand() {
    const top = H * .25;
    const l = L.land = makeLayer(0, top, VW, yM - top + 6 * s), c = l.c;
    const rnd = rng(42);
    // --- Venstre land ---
    c.save(); landShape(c, G.left, VW * .50, true); c.clip();
    let g = c.createLinearGradient(0, H * .33, 0, yS);
    g.addColorStop(0, '#2e1a40'); g.addColorStop(.5, '#24153a'); g.addColorStop(1, '#170e28');
    c.fillStyle = g; c.fillRect(-100, top, VW * .6, yS);
    texturize(c, .55, 1.4); texturize(c, .3, .35, 'overlay');
    // bløde lyspletter: husets lys og banens projektører på jorden
    c.globalCompositeOperation = 'screen';
    glow(c, G.house.x, G.house.y + 8 * s, 120 * s, '255,160,80', .22);
    glow(c, G.court.x, G.court.y + 6 * s, 130 * s, '170,255,200', .12);
    c.globalCompositeOperation = 'source-over';
    // markskel / stendiger og hække på skråningen
    for (let k = 0; k < 3; k++) {
      const y0 = G.left.yAt(VW * (.05 + k * .05)) + 22 * s + k * 18 * s;
      c.strokeStyle = 'rgba(15,8,22,.6)'; c.lineWidth = 2.2 * s; c.beginPath();
      for (let x = -20; x < VW * .3; x += 4 * s) { const yy = Math.max(G.left.yAt(x) + 6 * s, y0 + Math.sin(x * .01 / s + k) * 6 * s + (x - VW * .1) * .12); x < -19 ? c.moveTo(x, yy) : c.lineTo(x, yy); } c.stroke();
    }
    footpath(c, G.route[2].p, 4 * s);
    grassField(c, G.left, -20, VW * .49, rnd, false);
    slopeDetail(c, G.left, 0, VW * .47, rnd);
    c.restore();
    grassField(c, G.left, -20, VW * .49, rnd, true);
    // Træer på bakken
    const trees = [];
    for (let i = 0; i < 95; i++) {
      const x = VW * (-.03 + rnd() * .31); if (Math.abs(x - G.house.x) < 55 * s || Math.abs(x - G.tower.x) < 14 * s) continue;
      const ty = G.left.yAt(x), d = rnd();
      const by = lerp(ty + 2 * s, Math.min(ty + 70 * s, yS - 14 * s), d * d);
      trees.push({ x, y: by, h: (22 + 30 * rnd()) * s * (.8 + .5 * d), d: .2 + d * .6, round: rnd() < .5 });
    }
    trees.sort((a, b) => a.y - b.y).forEach(t => { const col = mix('#3a2450', '#130a20', t.d); t.round ? broadleaf(c, t.x, t.y, t.h, col, rnd) : spruce(c, t.x, t.y, t.h, col, rnd); });
    lanterns(c, G.route[2]);
    beach(c, 0, VW * .50, G.left, rnd);
    house(c, rnd);
    jetty(c, rnd);
    // --- Højre land: Kurs-skoven ---
    c.save(); landShape(c, G.right, VW * .6, false); c.clip();
    g = c.createLinearGradient(0, H * .3, 0, yS);
    g.addColorStop(0, '#2c1a42'); g.addColorStop(1, '#140b24');
    c.fillStyle = g; c.fillRect(VW * .55, top, VW * .6, yS);
    texturize(c, .5, 1.2);
    footpath(c, G.route[0].p, 3 * s);
    c.restore();
    const forest = [];
    const nF = Math.round(780 * VW / (H * 1.8));
    for (let i = 0; i < nF; i++) {
      const x = VW * (.612 + rnd() * .44), ty = G.right.yAt(x); if (ty > yS - 6 * s) continue;
      const d = Math.pow(rnd(), .8), by = lerp(ty + 2 * s, yS - 3 * s, d);
      forest.push({ x, y: by, h: (26 + 22 * rnd()) * s * (.7 + .8 * d) * (1 - .25 * ((yS - ty) / (yS - H * .3)) * (1 - d)), d, round: rnd() < .12 });
    }
    const trail = G.forestTrail.p;
    const nearTrail = (x, y) => trail.some(p => Math.abs(p[0] - x) < 8 * s && Math.abs(p[1] - y) < 11 * s);
    const Hl = G.hall, inCave = (x, y) => Math.abs(x - Hl.cx) < Hl.hw + 14 * s && y > Hl.fy - Hl.Hh - 22 * s;
    forest.filter(t => !nearTrail(t.x, t.y) && !inCave(t.x, t.y)).sort((a, b) => a.y - b.y).forEach(t => {
      // dybde: træer højt oppe er længere væk og lysere i disen
      const col = mix('#4a3062', '#0f0819', clamp(t.d * 1.05, 0, 1));
      t.round ? broadleaf(c, t.x, t.y, t.h * .8, col, rnd) : spruce(c, t.x, t.y, t.h, col, rnd);
    });
    // bregner og sten i skovbrynet
    for (let i = 0; i < 160; i++) {
      const x = VW * (.6 + rnd() * .45), y = yS - (1 + rnd() * 7) * s; if (G.right.yAt(x) > y - 4 * s) continue;
      c.strokeStyle = 'rgba(14,8,22,.95)'; c.lineWidth = .6 * s; c.beginPath();
      for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k / 6 - .5) * 2.4, L2 = (5 + rnd() * 6) * s; c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * L2 * .5, y + Math.sin(a) * L2 * .8, x + Math.cos(a) * L2, y + Math.sin(a) * L2 * .6); }
      c.stroke();
    }
    hall(c, rnd);
    rocksShore(c, VW * .6, VW * 1.04, rnd);
  }

  function rimStroke(w, f) { ctx.save(); ctx.strokeStyle = RIM; ctx.lineWidth = w; ctx.lineCap = 'round'; f(); ctx.restore(); }

  // Firbenet gang: trav med diagonale benpar, forben bøjer bagud i svinget, bagben i hasen

  function grassAlong(c, pr, x0, x1, rnd) {
    c.save(); c.lineCap = 'round';
    for (let x = x0; x < x1; x += 1.6 * s) {
      const y = pr.yAt(x); if (y > yS - 4 * s) continue;
      const h = (2 + rnd() * 5) * s, lean = (rnd() - .4) * 2.5 * s;
      c.strokeStyle = rnd() < .5 ? rimColor(x, .55) : 'rgba(40,20,55,.9)'; c.lineWidth = .8 * s;
      c.beginPath(); c.moveTo(x, y + 1.5 * s); c.quadraticCurveTo(x + lean * .3, y - h * .5, x + lean, y - h); c.stroke();
    }
    c.restore();
  }

  function pine(c, x, y, h, d, rnd, rimA = 0) {
    const w = h * (.34 + .08 * rnd()), tiers = h > 34 * s ? 7 : 5, R = [];
    for (let i = 1; i <= tiers; i++) {
      const f = i / tiers, ty = y - h + h * .9 * f, hw = w * .5 * Math.pow(f, .85) * (.85 + .3 * rnd());
      R.push([x + hw, ty]); if (i < tiers) R.push([x + hw * .42, ty - h * .015]);
    }
    const col = mix('#5a3570', '#170c26', clamp(d, 0, 1));
    c.fillStyle = col; c.beginPath(); c.moveTo(x, y - h);
    R.forEach(p => c.lineTo(p[0], p[1]));
    c.lineTo(x + h * .035, y - h * .1); c.lineTo(x + h * .035, y); c.lineTo(x - h * .035, y); c.lineTo(x - h * .035, y - h * .1);
    for (let i = R.length - 1; i >= 0; i--) c.lineTo(2 * x - R[i][0], R[i][1]);
    c.closePath(); c.fill();
    if (rimA <= .02) return;
    // Kantlys kun på træer der står mod himlen – kun de øverste grene
    const side = x < sunX ? 1 : -1;
    c.strokeStyle = rimColor(x, rimA); c.lineWidth = .9 * s;
    c.beginPath(); c.moveTo(x, y - h);
    R.slice(0, 5).forEach(p => c.lineTo(x + side * (p[0] - x), p[1]));
    c.stroke();
  }

  function roundTree(c, x, y, h, d, rnd) {
    const col = mix('#563268', '#190d28', clamp(d, 0, 1));
    c.fillStyle = col;
    c.fillRect(x - h * .04, y - h * .45, h * .08, h * .45);
    for (let k = 0; k < 6; k++) {
      const a = rnd() * TAU, rr = h * (.18 + rnd() * .14);
      c.beginPath(); c.arc(x + Math.cos(a) * h * .14, y - h * .62 + Math.sin(a) * h * .12, rr, 0, TAU); c.fill();
    }
    const side = x < sunX ? 1 : -1;
    c.strokeStyle = rimColor(x, .55 * (1 - d * .5)); c.lineWidth = 1 * s;
    c.beginPath(); side > 0 ? c.arc(x + h * .05, y - h * .66, h * .3, -2.5, -1.2) : c.arc(x - h * .05, y - h * .66, h * .3, -1.95, -.65); c.stroke();
  }

  function beach(c, x0, x1, pr, rnd) {
    const top = yS - 9 * s;
    c.save();
    c.beginPath(); c.moveTo(x0 - 50 * s, yS + 1 * s);
    for (let x = x0 - 50 * s; x <= x1; x += 6 * s) c.lineTo(x, Math.max(top + Math.sin(x * .03 / s) * 1.5 * s, Math.min(pr.yAt(x) + 1, yS)));
    c.lineTo(x1, yS + 1 * s); c.closePath(); c.clip();
    let g = c.createLinearGradient(0, top, 0, yS);
    g.addColorStop(0, '#6a4058'); g.addColorStop(.6, '#4c2c48'); g.addColorStop(1, '#3a2240');
    c.fillStyle = g; c.fillRect(x0 - 60 * s, top - 4 * s, x1 - x0 + 70 * s, 16 * s);
    texFill(c, 'strand', .95, 40, 'multiply');
    // våd strandkant
    g = c.createLinearGradient(0, yS - 2.5 * s, 0, yS); g.addColorStop(0, 'rgba(30,15,40,0)'); g.addColorStop(1, 'rgba(30,15,40,.7)');
    c.fillStyle = g; c.fillRect(x0 - 60 * s, yS - 3 * s, x1 - x0 + 70 * s, 4 * s);
    for (let i = 0; i < 900; i++) {
      const x = lerp(x0, x1 - 10 * s, rnd()), y = lerp(top + 1 * s, yS, rnd());
      c.fillStyle = `rgba(${rnd() < .4 ? '230,180,160' : rnd() < .5 ? '90,60,80' : '25,12,30'},${.25 + rnd() * .45})`;
      c.beginPath(); c.ellipse(x, y, (.35 + rnd() * .9) * s, (.25 + rnd() * .45) * s, 0, 0, TAU); c.fill();
    }
    // tang og drivtømmer
    c.strokeStyle = 'rgba(20,30,20,.8)'; c.lineWidth = .8 * s;
    for (let i = 0; i < 40; i++) { const x = lerp(x0, x1, rnd()), y = yS - rnd() * 2.5 * s; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 3 * s, y - 1 * s, x + (4 + rnd() * 6) * s, y + .5 * s); c.stroke(); }
    c.restore();
    c.save(); c.translate(VW * .12, yS - 3.5 * s); c.rotate(-.05);
    c.fillStyle = '#2a1a22'; c.fillRect(-16 * s, -2 * s, 32 * s, 3.4 * s);
    c.strokeStyle = 'rgba(255,190,160,.25)'; c.lineWidth = .5 * s; c.beginPath(); c.moveTo(-16 * s, -1.6 * s); c.lineTo(16 * s, -1.8 * s); c.stroke();
    c.restore();
  }

  function rocksShore(c, x0, x1, rnd) {
    for (let i = 0; i < 22; i++) {
      const x = lerp(x0, x1, rnd()), w = (5 + rnd() * 16) * s, h = w * (.25 + rnd() * .3);
      if (G.right.yAt(x) > yS - 2 * s) continue;
      rockT(c, x, yS + 1 * s, w, h, rnd, mix('#3a2448', '#1a0f26', rnd()));
    }
  }

  function house(c, rnd) {
    const { x, y } = G.house, u = s;
    // have: hæk, stakit, bænk, lygtepæl
    for (let k = 0; k < 60; k++) { const hx = x - 70 * u + rnd() * 30 * u, hy = G.left.yAt(hx) + 1 * u; c.fillStyle = mix('#241433', '#120a1c', rnd()); c.beginPath(); c.arc(hx, hy - (2 + rnd() * 6) * u, (1.5 + rnd() * 2.5) * u, 0, TAU); c.fill(); }
    c.fillStyle = '#1e1029';
    for (let k = -9; k < 12; k++) { const fx = x + k * 4.2 * u, fy = G.left.yAt(fx) + 2.5 * u; c.fillRect(fx - .45 * u, fy - 6 * u, .9 * u, 6 * u); c.beginPath(); c.moveTo(fx - .45 * u, fy - 6 * u); c.lineTo(fx, fy - 7 * u); c.lineTo(fx + .45 * u, fy - 6 * u); c.fill(); }
    c.strokeStyle = '#1e1029'; c.lineWidth = .8 * u;
    for (const hh of [4.5, 1.8]) { c.beginPath(); for (let k = -9; k < 12; k++) { const fx = x + k * 4.2 * u; c.lineTo(fx, G.left.yAt(fx) + 2.5 * u - hh * u); } c.stroke(); }
    // Tårnet af kampesten
    const tx = G.tower.x, ty = G.tower.y, tw = 16 * u, th = 60 * u;
    c.save(); c.beginPath(); c.rect(tx - tw / 2, ty - th, tw, th + 2 * u); c.clip();
    c.fillStyle = '#2a1830'; c.fillRect(tx - tw / 2, ty - th, tw, th + 2 * u);
    if (TEX.murvaerk) { c.fillStyle = '#b08898'; c.fillRect(tx - tw / 2, ty - th, tw, th + 2 * u); texFill(c, 'murvaerk', 1, 48, 'multiply'); c.fillStyle = 'rgba(40,20,50,.35)'; c.fillRect(tx - tw / 2, ty - th, tw, th + 2 * u); }
    else for (let r = 0; r < 20; r++) for (let k = 0; k < 5; k++) {
      const bw = tw / 4, bx = tx - tw / 2 + k * bw - (r % 2) * bw * .5, by = ty - th + r * th / 20;
      const shade = .25 + .55 * (k / 4) + (rnd() - .5) * .25;
      c.fillStyle = mix('#1f1026', '#6a3a4a', clamp(shade, 0, 1)); c.fillRect(bx + .35 * u, by + .35 * u, bw - .7 * u, th / 20 - .7 * u);
    }
    const tg = c.createLinearGradient(tx - tw / 2, 0, tx + tw / 2, 0); tg.addColorStop(0, 'rgba(10,4,16,.6)'); tg.addColorStop(.6, 'rgba(10,4,16,0)'); tg.addColorStop(1, 'rgba(255,170,130,.18)');
    if (!MAT) { c.fillStyle = tg; c.fillRect(tx - tw / 2, ty - th, tw, th + 2 * u); }
    c.restore();
    c.fillStyle = '#2c1838';
    for (let k = 0; k < 5; k++) c.fillRect(tx - tw / 2 - 1.5 * u + k * (tw + 3 * u) / 4.6, ty - th - 5 * u, 2.6 * u, 5 * u);
    c.fillRect(tx - tw / 2 - 1.5 * u, ty - th - 1 * u, tw + 3 * u, 2.5 * u);
    c.fillStyle = '#20112b'; c.beginPath(); c.moveTo(tx - 4 * u, ty - th - 5 * u); c.lineTo(tx, ty - th - 13 * u); c.lineTo(tx + 4 * u, ty - th - 5 * u); c.fill();
    G.tower.top = [tx, ty - th - 16 * u];
    c.fillStyle = '#ffcf75'; c.fillRect(tx - .9 * u, ty - th * .62, 1.8 * u, 6 * u); c.fillRect(tx - .9 * u, ty - th * .3, 1.8 * u, 6 * u);
    // Huset: bindingsværk og stråtag
    const x0 = x - 26 * u, x1 = x + 36 * u, wh = 25 * u, topY = y - wh, ridgeY = topY - 21 * u;
    c.save(); c.beginPath(); c.rect(x0, topY, x1 - x0, wh + 2 * u); c.clip();
    let g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#4a2a3a'); g.addColorStop(.85, '#5e3444'); g.addColorStop(1, '#8a4a52');
    c.fillStyle = g; c.fillRect(x0, topY, x1 - x0, wh + 2 * u);
    texturize(c, .6, .25, 'overlay');
    c.fillStyle = 'rgba(30,14,22,.9)';
    for (let k = 0; k <= 8; k++) c.fillRect(x0 + k * (x1 - x0) / 8 - .7 * u, topY, 1.4 * u, wh + 2 * u);
    c.fillRect(x0, topY + wh * .45 - .7 * u, x1 - x0, 1.4 * u); c.fillRect(x0, y - 2 * u, x1 - x0, 2 * u);
    c.strokeStyle = 'rgba(30,14,22,.9)'; c.lineWidth = 1.1 * u;
    for (let k = 0; k < 8; k += 2) { const a = x0 + k * (x1 - x0) / 8, b = a + (x1 - x0) / 8; c.beginPath(); c.moveTo(a, topY + wh * .45); c.lineTo(b, topY); c.moveTo(a, y - 2 * u); c.lineTo(b, topY + wh * .45); c.stroke(); }
    // lys fra vinduerne på muren
    c.globalCompositeOperation = 'screen';
    glow(c, x0 + 14 * u, topY + 10 * u, 16 * u, '255,180,90', .25); glow(c, x + 20 * u, topY + 10 * u, 16 * u, '255,180,90', .25);
    c.restore();
    // stråtag
    c.save();
    c.beginPath(); c.moveTo(x0 - 7 * u, topY + 4 * u); c.lineTo(x0 + 12 * u, ridgeY); c.lineTo(x1 - 12 * u, ridgeY); c.lineTo(x1 + 7 * u, topY + 4 * u); c.closePath();
    g = c.createLinearGradient(0, ridgeY, 0, topY + 4 * u); g.addColorStop(0, '#3e2530'); g.addColorStop(1, '#22121e');
    c.fillStyle = g; c.fill(); c.clip();
    texFill(c, 'straa', 1, 40, 'multiply');
    c.lineWidth = .55 * u;
    for (let k = 0; k < (TEX.straa ? 300 : 900); k++) {
      const fx = lerp(x0 - 7 * u, x1 + 7 * u, rnd()), fy = lerp(ridgeY, topY + 4 * u, rnd()), L2 = (2 + rnd() * 3) * u;
      c.strokeStyle = rnd() < .5 ? 'rgba(10,4,10,.45)' : 'rgba(150,100,90,.22)';
      c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + (fx - x - 5 * u) * .02, fy + L2); c.stroke();
    }
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x0 - 8 * u, topY + 1 * u, x1 - x0 + 16 * u, 3 * u);
    c.restore();
    c.fillStyle = '#2a1520'; c.beginPath(); c.moveTo(x0 + 11 * u, ridgeY + 1 * u); c.lineTo(x0 + 12 * u, ridgeY - 1.6 * u); c.lineTo(x1 - 12 * u, ridgeY - 1.6 * u); c.lineTo(x1 - 11 * u, ridgeY + 1 * u); c.fill();
    for (let k = 0; k < 10; k++) { const fx = lerp(x0 + 13 * u, x1 - 13 * u, k / 9); c.fillStyle = '#2a1520'; c.fillRect(fx - .6 * u, ridgeY - 3.4 * u, 1.2 * u, 3 * u); c.fillRect(fx - 1.6 * u, ridgeY - 3 * u, 3.2 * u, .8 * u); }
    // skorsten af mursten
    const cx0 = x1 - 22 * u;
    c.fillStyle = '#4a2028'; c.fillRect(cx0, ridgeY - 10 * u, 6 * u, 13 * u);
    c.fillStyle = 'rgba(0,0,0,.35)'; for (let r = 0; r < 8; r++) c.fillRect(cx0, ridgeY - 10 * u + r * 1.6 * u, 6 * u, .3 * u);
    c.fillStyle = '#2a1018'; c.fillRect(cx0 - .6 * u, ridgeY - 11 * u, 7.2 * u, 1.4 * u);
    G.chimney = [cx0 + 3 * u, ridgeY - 11 * u];
    // vinduer med sprosser, gardiner og karme
    G.windows = [];
    const win = (wx, wy, w2, h2) => {
      c.fillStyle = '#1a0c14'; c.fillRect(wx - .8 * u, wy - .8 * u, w2 + 1.6 * u, h2 + 1.6 * u);
      const wg = c.createLinearGradient(wx, wy, wx, wy + h2); wg.addColorStop(0, '#ffe7a8'); wg.addColorStop(1, '#ffae48');
      c.fillStyle = wg; c.fillRect(wx, wy, w2, h2);
      c.fillStyle = 'rgba(120,40,40,.55)'; c.fillRect(wx, wy, w2 * .22, h2); c.fillRect(wx + w2 * .78, wy, w2 * .22, h2);
      c.fillStyle = 'rgba(60,20,20,.5)'; c.fillRect(wx + w2 * .55, wy + h2 * .5, w2 * .25, h2 * .5); // en potteplante
      c.fillStyle = '#ece0d0'; c.fillRect(wx + w2 / 2 - .4 * u, wy, .8 * u, h2); c.fillRect(wx, wy + h2 / 2 - .4 * u, w2, .8 * u);
      c.fillStyle = '#d8c8b4'; c.fillRect(wx - 1.2 * u, wy + h2 + .4 * u, w2 + 2.4 * u, 1 * u);
      G.windows.push([wx + w2 / 2, wy + h2 / 2, w2 / (7 * u)]);
    };
    win(x0 + 5 * u, topY + 6 * u, 7 * u, 8 * u); win(x0 + 17 * u, topY + 6 * u, 7 * u, 8 * u);
    win(x + 14 * u, topY + 6 * u, 7 * u, 8 * u); win(x + 26 * u, topY + 6 * u, 7 * u, 8 * u);
    // dør
    const dx = x + 3 * u;
    c.fillStyle = '#1a0c14'; c.fillRect(dx - 1 * u, topY + 4 * u, 9 * u, wh - 4 * u);
    c.fillStyle = '#3a6a5a'; c.fillRect(dx, topY + 5 * u, 7 * u, wh - 5 * u);
    c.fillStyle = '#ffd890'; c.fillRect(dx + 1.5 * u, topY + 6.5 * u, 4 * u, 3 * u);
    c.fillStyle = '#d9b070'; c.beginPath(); c.arc(dx + 5.6 * u, topY + 15 * u, .6 * u, 0, TAU); c.fill();
    G.windows.push([dx + 3.5 * u, topY + 8 * u, .7]);
    c.fillStyle = '#3a2a30'; c.fillRect(dx - 2 * u, y - .5 * u, 11 * u, 1.5 * u); // trappesten
    // kvist
    c.fillStyle = '#4a2a3a'; c.fillRect(x - 10 * u, ridgeY + 6 * u, 10 * u, 9 * u);
    win(x - 8.5 * u, ridgeY + 8 * u, 7 * u, 6 * u);
    c.fillStyle = '#2a141e'; c.beginPath(); c.moveTo(x - 12 * u, ridgeY + 7 * u); c.lineTo(x - 5 * u, ridgeY + 1 * u); c.lineTo(x + 2 * u, ridgeY + 7 * u); c.fill();
    // flagstang
    const fx = x1 + 14 * u, fy = G.left.yAt(fx) + 2 * u;
    c.strokeStyle = '#d8d0c8'; c.lineWidth = .9 * u; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx, fy - 46 * u); c.stroke();
    c.fillStyle = '#e8c060'; c.beginPath(); c.arc(fx, fy - 46.5 * u, 1.1 * u, 0, TAU); c.fill();
    G.flag = [fx, fy - 45 * u];
    // havebænk og lygtepæl
    const bx = x - 38 * u, by = G.left.yAt(bx) + 2 * u;
    c.fillStyle = '#1e1020'; c.fillRect(bx - 5 * u, by - 3.4 * u, 10 * u, 1 * u); c.fillRect(bx - 5 * u, by - 6 * u, 10 * u, .9 * u); c.fillRect(bx - 4.5 * u, by - 3.4 * u, .8 * u, 3.4 * u); c.fillRect(bx + 3.7 * u, by - 3.4 * u, .8 * u, 3.4 * u);
    const lx = x - 46 * u, ly = G.left.yAt(lx) + 2 * u;
    c.fillRect(lx - .5 * u, ly - 13 * u, 1 * u, 13 * u); c.fillStyle = '#ffd08a'; c.fillRect(lx - 1.4 * u, ly - 15.5 * u, 2.8 * u, 2.8 * u);
    G.gardenLamp = [lx, ly - 14 * u];
  }

  // Den hemmelige skovhule i Kurs-skoven: en badmintonhal gemt inde i bakken
  function caveMouth(c, Hl, grow = 0) {
    const { cx, fy, hw, Hh } = Hl;
    c.beginPath(); c.moveTo(cx - hw - grow, fy + 3 * s);
    for (let k = 0; k <= 28; k++) {
      const a = Math.PI - k / 28 * Math.PI, n = (hash(k, 71) - .5);
      const x = cx + Math.cos(a) * (hw + grow) * (1 + .05 * n), y = fy - Math.pow(Math.sin(a), .8) * (Hh + grow) * (1 + .09 * n);
      c.lineTo(x, y);
    }
    c.lineTo(cx + hw + grow, fy + 3 * s); c.closePath();
  }
  function hall(c, rnd) {
    const Hl = G.hall, { cx, fy, hw, Hh } = Hl, u = s;
    // varmt lys der falder ud på jorden foran hulen
    c.save(); c.globalCompositeOperation = 'screen'; glow(c, cx, fy + 4 * u, 120 * u, '255,180,100', .32); c.restore();
    // klippefremspring om åbningen: ujævn kant, store blokke og lys på oversiden
    const rockPath = () => { c.beginPath(); c.moveTo(cx - hw - 34 * u, fy + 3 * u);
      for (let k = 0; k <= 22; k++) { const a = Math.PI - k / 22 * Math.PI, r = 1 + .25 * hash(k, 91) + .12 * Math.sin(k * 1.7);
        c.lineTo(cx + Math.cos(a) * (hw + 22 * u) * (1 + .12 * (hash(k, 92) - .5)), fy - Math.pow(Math.sin(a), .75) * (Hh + 14 * u) * r); }
      c.lineTo(cx + hw + 38 * u, fy + 3 * u); c.closePath(); };
    c.save(); rockPath(); c.clip();
    let rg = c.createLinearGradient(0, fy - Hh * 1.4, 0, fy); rg.addColorStop(0, '#5a4658'); rg.addColorStop(1, '#2a1c2e');
    c.fillStyle = rg; c.fillRect(cx - hw - 60 * u, fy - Hh * 1.6, 2 * hw + 120 * u, Hh * 1.7);
    texFill(c, 'klippe', 1, 54, 'multiply', 0); texturize(c, .45, .9);
    c.strokeStyle = 'rgba(10,4,12,.55)'; c.lineWidth = .8 * u;
    for (let k = 0; k < 14; k++) { const a = Math.PI * (k + .5) / 14, x1 = cx + Math.cos(a) * (hw + 2 * u), y1 = fy - Math.sin(a) * (Hh + 2 * u);
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 + Math.cos(a) * 26 * u + (hash(k, 3) - .5) * 8 * u, y1 - Math.sin(a) * 20 * u); c.stroke(); }
    c.restore();
    rockPath(); c.strokeStyle = 'rgba(190,160,170,.28)'; c.lineWidth = 1.4 * u; c.stroke();
    // indersiden
    c.save(); caveMouth(c, Hl); c.clip();
    c.fillStyle = '#140c16'; c.fillRect(cx - hw - 5 * u, fy - Hh - 10 * u, 2 * hw + 10 * u, Hh + 16 * u);
    const bwL = cx - hw * .6, bwR = cx + hw * .6, bwT = fy - Hh * .82, bwB = fy - 24 * u, vp = [cx, fy - Hh * .5];
    Hl.wall = { bwL, bwR, bwT, bwB };
    // loft: klippe med tømmerbjælker
    c.fillStyle = '#2a1a22'; c.beginPath(); c.moveTo(cx - hw, fy - Hh * .55); c.lineTo(bwL, bwT); c.lineTo(bwR, bwT); c.lineTo(cx + hw, fy - Hh * .55); c.lineTo(cx + hw, fy - Hh - 10 * u); c.lineTo(cx - hw, fy - Hh - 10 * u); c.fill();
    c.save(); c.clip(); texFill(c, 'sten', .9, 30, 'multiply', 0); c.restore();
    // sidevægge af planker i perspektiv
    for (const sd of [-1, 1]) {
      const ox = cx + sd * hw * 1.05, ix = sd < 0 ? bwL : bwR;
      let g = c.createLinearGradient(ox, 0, ix, 0); g.addColorStop(0, '#3a2216'); g.addColorStop(1, '#6a4428');
      c.fillStyle = g; c.beginPath(); c.moveTo(ox, fy - Hh * 1.1); c.lineTo(ix, bwT); c.lineTo(ix, bwB); c.lineTo(ox, fy + 2 * u); c.closePath(); c.fill();
      c.save(); c.clip(); texFill(c, 'planker', .7, 26, 'multiply', 0); c.restore();
      c.strokeStyle = 'rgba(20,10,6,.5)'; c.lineWidth = .5 * u;
      for (let k = 1; k < 7; k++) { const f = k / 7; c.beginPath(); c.moveTo(lerp(ox, ix, 0), lerp(fy - Hh * 1.1, fy + 2 * u, f)); c.lineTo(ix, lerp(bwT, bwB, f)); c.stroke(); }
      // røde klubbannere på siderne
      const bx = lerp(ox, ix, .55), by = lerp(fy - Hh * 1.1, bwT, .55) + 6 * u;
      c.fillStyle = '#b3202e'; c.beginPath(); c.moveTo(bx - 3 * u, by); c.lineTo(bx + 3 * u, by); c.lineTo(bx + 3 * u, by + 12 * u); c.lineTo(bx, by + 9 * u); c.lineTo(bx - 3 * u, by + 12 * u); c.fill();
      c.fillStyle = '#f4f0e8'; c.fillRect(bx - 2 * u, by + 3 * u, 4 * u, .8 * u);
    }
    // bagvæg: lyse paneler, rød stribe og ribbe-vinduer højt oppe
    let g = c.createLinearGradient(0, bwT, 0, bwB); g.addColorStop(0, '#8a6440'); g.addColorStop(1, '#a87c50');
    c.fillStyle = g; c.fillRect(bwL, bwT, bwR - bwL, bwB - bwT);
    c.save(); c.beginPath(); c.rect(bwL, bwT, bwR - bwL, bwB - bwT); c.clip(); texFill(c, 'planker', .55, 22, 'multiply', 90); c.restore();
    c.fillStyle = '#b3202e'; c.fillRect(bwL, bwB - 9 * u, bwR - bwL, 2.2 * u);
    c.fillStyle = '#f4f0e8'; c.fillRect(bwL, bwB - 6.6 * u, bwR - bwL, .6 * u);
    for (let k = 0; k < 6; k++) { const wx = lerp(bwL, bwR, (k + .5) / 6); c.fillStyle = '#ffe9b8'; c.fillRect(wx - 3 * u, bwT + 3 * u, 6 * u, 3 * u); c.fillStyle = 'rgba(60,30,10,.6)'; c.fillRect(wx - .2 * u, bwT + 3 * u, .4 * u, 3 * u); }
    // trægulv i perspektiv
    g = c.createLinearGradient(0, bwB, 0, fy); g.addColorStop(0, '#8a5a30'); g.addColorStop(1, '#b07a44');
    c.fillStyle = g; c.beginPath(); c.moveTo(bwL, bwB); c.lineTo(bwR, bwB); c.lineTo(cx + hw * 1.05, fy + 3 * u); c.lineTo(cx - hw * 1.05, fy + 3 * u); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(60,30,10,.35)'; c.lineWidth = .4 * u;
    for (let k = -12; k <= 12; k++) { c.beginPath(); c.moveTo(cx + k * hw / 12 * 1.2, bwB); c.lineTo(cx + k * hw / 12 * 2.1, fy + 3 * u); c.stroke(); }
    // banen
    const C = G.court, x = C.x, back = bwB + 2.5 * u, front = fy - 2.5 * u, bw = (bwR - bwL) * .9, fw = hw * 1.62;
    C.bw = bw; C.fw = fw; C.back = back; C.front = front; C.y = back - 1 * u;
    const quad = (fb, ff, yb, yf) => { c.beginPath(); c.moveTo(x - fb / 2, yb); c.lineTo(x + fb / 2, yb); c.lineTo(x + ff / 2, yf); c.lineTo(x - ff / 2, yf); c.closePath(); };
    g = c.createLinearGradient(x - fw / 2, 0, x + fw / 2, 0); g.addColorStop(0, '#1c5c46'); g.addColorStop(.5, '#2c8a62'); g.addColorStop(1, '#1c5c46');
    c.save(); quad(bw, fw, back, front); c.fillStyle = g; c.fill(); c.clip(); texturize(c, .3, .3, 'overlay'); c.restore();
    c.strokeStyle = 'rgba(240,255,245,.9)'; c.lineWidth = .7 * u;
    quad(bw, fw, back, front); c.stroke(); quad(bw * .93, fw * .93, back + .9 * u, front - .9 * u); c.stroke();
    [.06, .35, .65, .94].forEach(f => { c.beginPath(); c.moveTo(x - bw / 2 + bw * f, back); c.lineTo(x - fw / 2 + fw * f, front); c.stroke(); });
    c.beginPath(); c.moveTo(x - (bw + fw) / 4, (back + front) / 2); c.lineTo(x - (bw + fw) * .5 * .35, (back + front) / 2); c.moveTo(x + (bw + fw) * .5 * .35, (back + front) / 2); c.lineTo(x + (bw + fw) / 4, (back + front) / 2); c.stroke();
    // bænk med tasker ved bagvæggen
    c.fillStyle = '#3a2416'; c.fillRect(bwL + 6 * u, bwB - 4 * u, 18 * u, 1.4 * u);
    c.fillStyle = '#2a4a8a'; c.fillRect(bwL + 8 * u, bwB - 7 * u, 6 * u, 3 * u); c.fillStyle = '#c8102e'; c.fillRect(bwL + 15 * u, bwB - 6.5 * u, 5 * u, 2.5 * u);
    // tømmerbjælker (som i en mine) og hængende lamper
    c.fillStyle = '#2a170c';
    for (const f of [.35, .7]) {
      const yy = lerp(fy - Hh * .98, bwT, f), xl = lerp(cx - hw, bwL, f), xr = lerp(cx + hw, bwR, f);
      c.fillRect(xl, yy - 2 * u, xr - xl, 3 * u * (1 - f * .4));
    }
    G.lamps = [];
    for (const sd of [-1, 1]) {
      const lx = cx + sd * hw * .32, ly = fy - Hh * .66;
      c.strokeStyle = '#1a0e08'; c.lineWidth = .5 * u; c.beginPath(); c.moveTo(lx, fy - Hh * .9); c.lineTo(lx, ly); c.stroke();
      c.fillStyle = '#20202a'; c.beginPath(); c.moveTo(lx - 5 * u, ly + 2.5 * u); c.lineTo(lx + 5 * u, ly + 2.5 * u); c.lineTo(lx + 2 * u, ly); c.lineTo(lx - 2 * u, ly); c.fill();
      c.fillStyle = '#fffbe8'; c.fillRect(lx - 4 * u, ly + 2.4 * u, 8 * u, 1 * u);
      G.lamps.push([lx, ly + 3 * u]);
    }
    // dybde: mørkere mod klippekanten
    g = c.createRadialGradient(cx, fy - Hh * .45, hw * .4, cx, fy - Hh * .45, hw * 1.15); g.addColorStop(0, 'rgba(10,4,10,0)'); g.addColorStop(1, 'rgba(10,4,10,.6)');
    c.fillStyle = g; c.fillRect(cx - hw - 5 * u, fy - Hh - 10 * u, 2 * hw + 10 * u, Hh + 16 * u);
    c.restore();
    // tømmerramme ved indgangen
    c.fillStyle = '#2e1a0e';
    for (const sd of [-1, 1]) c.fillRect(cx + sd * hw * .9 - 2 * u, fy - Hh * .62, 4 * u, Hh * .62 + 3 * u);
    c.fillRect(cx - hw * .95, fy - Hh * .66, hw * 1.9, 4.2 * u);
    c.save(); c.beginPath(); c.rect(cx - hw * .95, fy - Hh * .66, hw * 1.9, 4.2 * u); c.clip(); texFill(c, 'vragtrae', .8, 20, 'multiply', 90); c.restore();
    // klippekant, drypsten, mos og rødder der hænger ned
    caveMouth(c, Hl, 1.5 * u); c.strokeStyle = '#120a16'; c.lineWidth = 4 * u; c.stroke();
    c.save(); c.translate(0, -2 * u); caveMouth(c, Hl, 3 * u); c.strokeStyle = 'rgba(150,110,130,.35)'; c.lineWidth = 1.2 * u; c.stroke(); c.restore();
    for (let k = 3; k < 26; k++) {
      const a = Math.PI - k / 28 * Math.PI, x0 = cx + Math.cos(a) * hw, y0 = fy - Math.pow(Math.sin(a), .8) * Hh;
      if (rnd() < .55) { c.fillStyle = '#1a1020'; const L2 = (3 + rnd() * 8) * u; c.beginPath(); c.moveTo(x0 - 1.6 * u, y0); c.lineTo(x0 + 1.6 * u, y0); c.lineTo(x0 + (rnd() - .5) * u, y0 + L2); c.fill(); }
      if (rnd() < .7) { c.strokeStyle = rnd() < .5 ? '#1c3a2c' : '#2a1a14'; c.lineWidth = (.4 + rnd() * .6) * u; const L2 = (8 + rnd() * 26) * u, sw = (rnd() - .5) * 8 * u;
        c.beginPath(); c.moveTo(x0, y0 - 2 * u); c.bezierCurveTo(x0 + sw, y0 + L2 * .3, x0 - sw, y0 + L2 * .7, x0 + sw * .5, y0 + L2); c.stroke();
        c.fillStyle = '#244a34'; for (let j = 0; j < 2; j++) { const f = rnd(); c.beginPath(); c.ellipse(x0 + sw * (f - .5) * .6, y0 + L2 * f, 1.4 * u, .7 * u, rnd() * 3, 0, TAU); c.fill(); } }
      if (rnd() < .35) { c.fillStyle = rnd() < .5 ? '#22402e' : '#2e4a2a'; c.beginPath(); c.ellipse(x0 + (rnd() - .5) * 8 * u, y0 - (2 + rnd() * 5) * u, (2 + rnd() * 4) * u, (1 + rnd() * 1.6) * u, rnd() - .5, 0, TAU); c.fill(); }
    }
    // buske og bregner foran, så indgangen er halvt skjult
    for (const [fx, hh] of [[-1.02, 30], [-.86, 20], [.84, 24], [1.0, 34], [-.2, 9], [.35, 8]]) {
      const bx = cx + fx * hw, by = fy + 4 * u;
      broadleaf(c, bx, by, hh * u, mix('#2e2048', '#0e0818', .45), rnd);
    }
  }
  function court(c) {
    const { x, y } = G.court, u = s;
    const bw = 104 * u, fw = 118 * u, back = y + 1 * u, front = y + 12 * u;
    G.court.bw = bw; G.court.fw = fw; G.court.back = back; G.court.front = front;
    const quad = (fb, ff, yb, yf) => { c.beginPath(); c.moveTo(x - fb / 2, yb); c.lineTo(x + fb / 2, yb); c.lineTo(x + ff / 2, yf); c.lineTo(x - ff / 2, yf); c.closePath(); };
    c.fillStyle = '#16201e'; quad(bw + 14 * u, fw + 16 * u, back - 3 * u, front + 2.5 * u); c.fill();
    let g = c.createLinearGradient(x - fw / 2, 0, x + fw / 2, 0);
    g.addColorStop(0, '#1c4c3e'); g.addColorStop(.5, '#2c7a5a'); g.addColorStop(1, '#1c4c3e');
    c.save(); quad(bw, fw, back, front); c.fillStyle = g; c.fill(); c.clip(); texturize(c, .35, .3, 'overlay');
    g = c.createRadialGradient(x - bw * .4, back, 0, x - bw * .4, back, bw * .5); g.addColorStop(0, 'rgba(255,255,230,.25)'); g.addColorStop(1, 'rgba(255,255,230,0)'); c.fillStyle = g; c.fillRect(x - fw, back - 10 * u, fw * 2, 30 * u);
    g = c.createRadialGradient(x + bw * .4, back, 0, x + bw * .4, back, bw * .5); g.addColorStop(0, 'rgba(255,255,230,.25)'); g.addColorStop(1, 'rgba(255,255,230,0)'); c.fillStyle = g; c.fillRect(x - fw, back - 10 * u, fw * 2, 30 * u);
    c.restore();
    c.strokeStyle = 'rgba(240,255,245,.9)'; c.lineWidth = .7 * u;
    quad(bw, fw, back, front); c.stroke();
    quad(bw * .93, fw * .93, back + .9 * u, front - .9 * u); c.stroke();
    const line = f => { c.beginPath(); c.moveTo(x - bw / 2 + bw * f, back); c.lineTo(x - fw / 2 + fw * f, front); c.stroke(); };
    [.06, .35, .65, .94].forEach(line);
    c.beginPath(); c.moveTo(x - (bw + fw) / 4, (back + front) / 2); c.lineTo(x - (bw + fw) * .5 * .35, (back + front) / 2); c.moveTo(x + (bw + fw) * .5 * .35, (back + front) / 2); c.lineTo(x + (bw + fw) / 4, (back + front) / 2); c.stroke();
    // trådhegn bag banen
    const fh = 16 * u, fb = back - 3 * u;
    c.strokeStyle = 'rgba(20,14,26,.9)'; c.lineWidth = .9 * u;
    for (let k = 0; k <= 10; k++) { const fx = x - (bw + 14 * u) / 2 + k * (bw + 14 * u) / 10; c.beginPath(); c.moveTo(fx, fb); c.lineTo(fx, fb - fh); c.stroke(); }
    c.beginPath(); c.moveTo(x - (bw + 14 * u) / 2, fb - fh); c.lineTo(x + (bw + 14 * u) / 2, fb - fh); c.stroke();
    c.strokeStyle = 'rgba(200,190,200,.18)'; c.lineWidth = .35 * u; c.beginPath();
    for (let k = -30; k < 40; k++) { const fx = x - (bw + 14 * u) / 2 + k * 2.2 * u; c.moveTo(fx, fb); c.lineTo(fx + fh * .8, fb - fh); c.moveTo(fx + fh * .8, fb); c.lineTo(fx, fb - fh); }
    c.save(); c.beginPath(); c.rect(x - (bw + 14 * u) / 2, fb - fh, bw + 14 * u, fh); c.clip(); c.stroke(); c.restore();
    // bænk med taske
    c.fillStyle = '#1a1018'; c.fillRect(x - bw / 2 - 16 * u, front - 1 * u, 12 * u, 1.2 * u); c.fillRect(x - bw / 2 - 15 * u, front, .8 * u, 3 * u); c.fillRect(x - bw / 2 - 6 * u, front, .8 * u, 3 * u);
    c.fillStyle = '#2a4a8a'; c.fillRect(x - bw / 2 - 13 * u, front - 4 * u, 6 * u, 3 * u);
    // projektørmaster i gitter
    G.lamps = [];
    for (const side of [-1, 1]) {
      const lx = x + side * (bw / 2 + 4 * u), ly = back - 1 * u, lh = 52 * u;
      c.strokeStyle = '#140a1d'; c.lineWidth = 1.2 * u; c.beginPath(); c.moveTo(lx - 1.2 * u, ly); c.lineTo(lx - .4 * u, ly - lh); c.moveTo(lx + 1.2 * u, ly); c.lineTo(lx + .4 * u, ly - lh); c.stroke();
      c.lineWidth = .4 * u; c.beginPath(); for (let k = 0; k < 14; k++) { const yy = ly - k * lh / 14, w2 = 1.2 * u * (1 - k / 14 * .66); c.moveTo(lx - w2, yy); c.lineTo(lx + w2, yy - lh / 14); } c.stroke();
      c.fillStyle = '#1c1026'; c.fillRect(lx - 6 * u, ly - lh - 4 * u, 12 * u, 4.4 * u);
      c.fillStyle = '#fffbe8'; for (let k = 0; k < 3; k++) c.fillRect(lx - 5 * u + k * 3.6 * u, ly - lh - 1.4 * u, 2.6 * u, 1.4 * u);
      G.lamps.push([lx, ly - lh]);
    }
    const [vx, vy] = G.lamps[0];
    c.fillStyle = '#d23b4a'; c.beginPath(); c.moveTo(vx, vy + 8 * u); c.lineTo(vx - 13 * u, vy + 11 * u); c.lineTo(vx, vy + 14 * u); c.fill();
    c.fillStyle = 'rgba(255,255,255,.9)'; c.font = `700 ${3.2 * u}px "Avenir Next", system-ui, sans-serif`; c.textAlign = 'right'; c.fillText('NIF', vx - 1.5 * u, vy + 12.2 * u);
  }

  function reflection(l) {
    const c = l.c, band = yM - yS, sq = .42, step = 1.5 * s;
    c.save();
    c.beginPath(); c.rect(-l.m, yS, VW + 2 * l.m, band + 6 * s); c.clip();
    c.globalAlpha = .55;
    for (let y = yS; y < yM + 6 * s; y += step) {
      const f = (y - yS) / band, srcY = yS - (y - yS) / sq, sh = step / sq;
      const dx = Math.sin(y * .9 / s) * 2.4 * s * (.3 + f) + Math.sin(y * .23 / s) * 1.5 * s;
      c.drawImage(l.cv, 0, (srcY - sh - (l.y0 - l.m)) * ldpr, l.cv.width, sh * ldpr, l.x0 - l.m + dx, y, l.cv.width / ldpr, step + .6);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-atop';
    const g = c.createLinearGradient(0, yS, 0, yM);
    g.addColorStop(0, 'rgba(40,20,70,.15)'); g.addColorStop(1, 'rgba(30,18,60,.75)');
    c.fillStyle = g; c.fillRect(-l.m, yS, VW + 2 * l.m, band + 6 * s);
    c.restore();
  }

  // ---------- Havet under vandlinjen ----------
  function buildSea() {
    const top = yM - 14 * s;
    const l = L.sea = makeLayer(0, top, VW, H - top), c = l.c, m = l.m;
    const rnd = rng(1234);
    // Fjerne klippeformationer (forrevne, i flere lag)
    // hvert lag tegnes dækkende på et mellemlærred (så teksturen ikke ændrer gennemsigtigheden) og lægges så på i disen
    const tmp = document.createElement('canvas'); tmp.width = l.cv.width; tmp.height = l.cv.height; tmp.__mat = true;
    const tc = MAT ? matCtx(tmp.getContext('2d')) : tmp.getContext('2d');
    for (let layer = 0; layer < 3; layer++) {
      const c0 = c;
      { const c = tc; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, tmp.width, tmp.height); c.setTransform((c0.__raw || c0).getTransform());
      c.save();
      c.beginPath(); c.moveTo(-m, H + m);
      for (let x = -m; x <= VW + m; x += 3 * s) {
        const base = H * (.79 + layer * .035);
        const big = fbm(x / (170 * s), 60 + layer) , sp2 = Math.pow(Math.abs(Math.sin(x / VW * Math.PI * (2.4 + layer * .7) + layer * 1.3)), 2);
        c.lineTo(x, base - (big * 110 * s * (.35 + .65 * sp2)) - (fbm(x / (18 * s), 9 + layer) - .5) * 14 * s);
      }
      c.lineTo(VW + m, H + m); c.closePath();
      c.fillStyle = ['#2a5a78', '#1e4864', '#14344e'][layer]; c.fill();
      c.clip(); texFill(c, 'klippe', .75, 300 - layer * 70, 'multiply');
      c.restore(); }
      c0.save(); c0.setTransform(1, 0, 0, 1, 0, 0); c0.globalAlpha = [.26, .4, .58][layer]; c0.drawImage(tmp, 0, 0); c0.restore();
    }
    // en klippebue i disen
    c.save(); c.fillStyle = 'rgba(30,70,95,.24)';
    const ax = VW * .2, ay = H * .86;
    c.beginPath(); c.moveTo(ax - 70 * s, ay); c.bezierCurveTo(ax - 60 * s, ay - 120 * s, ax + 50 * s, ay - 130 * s, ax + 75 * s, ay);
    c.lineTo(ax + 48 * s, ay); c.bezierCurveTo(ax + 35 * s, ay - 80 * s, ax - 30 * s, ay - 80 * s, ax - 42 * s, ay); c.closePath(); c.fill();
    c.restore();
    // Havbund: sand
    const bedPath = () => { c.beginPath(); c.moveTo(-m, H + m); G.bed.pts.forEach(p => c.lineTo(p[0], p[1])); c.lineTo(VW + m, H + m); c.closePath(); };
    c.save(); bedPath(); c.clip();
    let g = c.createLinearGradient(0, H * .82, 0, H);
    g.addColorStop(0, '#a8a48e'); g.addColorStop(.3, '#7a7e70'); g.addColorStop(1, '#30364a');
    c.fillStyle = g; c.fillRect(-m, H * .8, VW + 2 * m, H * .2 + m);
    texFill(c, 'havbund', .9, 120, 'multiply'); texFill(c, 'strand', .4, 70, 'multiply'); texturize(c, .25, 1.6, 'multiply');
    // sandribber
    for (let i = 0; i < 520; i++) {
      const x = VW * rnd(), y = G.bed.yAt(x) + Math.pow(rnd(), 1.4) * 50 * s, w = (8 + rnd() * 20) * s, bend = (rnd() - .5) * 3 * s;
      c.strokeStyle = 'rgba(255,250,220,.16)'; c.lineWidth = .8 * s;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - 1.6 * s + bend, x + w, y); c.stroke();
      c.strokeStyle = 'rgba(20,24,30,.22)'; c.beginPath(); c.moveTo(x, y + 1.2 * s); c.quadraticCurveTo(x + w / 2, y - .4 * s + bend, x + w, y + 1.2 * s); c.stroke();
    }
    // småsten
    for (let i = 0; i < 1800; i++) {
      const x = VW * rnd(), y = G.bed.yAt(x) + Math.pow(rnd(), 1.2) * 60 * s, r = (.4 + Math.pow(rnd(), 3) * 3) * s;
      const sh = rnd(); c.fillStyle = mix('#3a4048', '#b8b4a4', sh, .9);
      c.beginPath(); c.ellipse(x, y, r * 1.3, r * .8, 0, 0, TAU); c.fill();
      if (r > 1.2 * s) { c.fillStyle = 'rgba(255,255,240,.3)'; c.beginPath(); c.ellipse(x - r * .3, y - r * .3, r * .5, r * .25, 0, 0, TAU); c.fill(); }
    }
    // muslingeskaller, søstjerner, søpindsvin
    for (let i = 0; i < 60; i++) {
      const x = VW * rnd(), y = G.bed.yAt(x) + (2 + rnd() * 30) * s, kind = rnd();
      if (kind < .45) { const r = (1.6 + rnd() * 2) * s; c.fillStyle = mix('#d8c8b0', '#806a60', rnd()); c.beginPath(); c.arc(x, y, r, Math.PI, TAU); c.fill(); c.strokeStyle = 'rgba(60,40,30,.5)'; c.lineWidth = .4 * s; for (let k = 1; k < 5; k++) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(Math.PI + k * Math.PI / 5) * r, y + Math.sin(Math.PI + k * Math.PI / 5) * r); c.stroke(); } }
      else if (kind < .7) { const r = (3 + rnd() * 3) * s, a0 = rnd(); c.fillStyle = mix('#e8784a', '#c04a5a', rnd()); c.beginPath(); for (let k = 0; k < 10; k++) { const a = a0 + k * Math.PI / 5, rr = k % 2 ? r * .38 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .45); } c.closePath(); c.fill(); }
      else { const r = (2 + rnd() * 2) * s; c.fillStyle = '#2a1a30'; c.beginPath(); c.arc(x, y, r, Math.PI, TAU); c.fill(); c.strokeStyle = '#3a2440'; c.lineWidth = .4 * s; c.beginPath(); for (let k = 0; k < 18; k++) { const a = Math.PI + k / 17 * Math.PI; c.moveTo(x + Math.cos(a) * r * .8, y + Math.sin(a) * r * .8); c.lineTo(x + Math.cos(a) * r * 1.8, y + Math.sin(a) * r * 1.8); } c.stroke(); }
    }
    c.restore();
    c.strokeStyle = 'rgba(200,230,210,.25)'; c.lineWidth = 1 * s;
    c.beginPath(); G.bed.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
    // Sten med tekstur
    for (let i = 0; i < 46; i++) {
      const x = VW * rnd(); if (Math.abs(x - VW * .325) < 100 * s || Math.abs(x - VW * .52) < 130 * s) continue;
      const y = G.bed.yAt(x) + 5 * s, w = (6 + rnd() * 30) * s, h = w * (.35 + rnd() * .35);
      rockT(c, x, y, w, h, rnd, mix('#4a5a62', '#22303e', rnd()));
      if (rnd() < .7) { c.strokeStyle = `rgba(${rnd() < .5 ? '80,130,70' : '150,80,110'},.7)`; c.lineWidth = .7 * s; c.beginPath(); for (let k = 0; k < 8; k++) { const ax2 = x + (rnd() - .5) * w * .7, ay2 = y - h * (.6 + rnd() * .3); c.moveTo(ax2, ay2); c.quadraticCurveTo(ax2 + 2 * s, ay2 - 3 * s, ax2 + (rnd() - .5) * 4 * s, ay2 - (3 + rnd() * 6) * s); } c.stroke(); }
    }
    eelgrass(c, rnd);
    ruins(c, rnd);
    wreck(c, rnd);
    anchor(c, rnd);
    coral(c, rnd);
  }

  function stone(c, x, y, w, h, rnd) {
    let g = c.createLinearGradient(0, y - h, 0, y);
    g.addColorStop(0, '#4e7480'); g.addColorStop(.35, '#2c4a5c'); g.addColorStop(1, '#14213a');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(x - w / 2, y);
    c.bezierCurveTo(x - w * .5, y - h * .8, x - w * .2, y - h * 1.05, x + w * .05, y - h);
    c.bezierCurveTo(x + w * .4, y - h * .95, x + w * .55, y - h * .4, x + w / 2, y); c.fill();
    c.strokeStyle = 'rgba(190,240,230,.25)'; c.lineWidth = .8 * s;
    c.beginPath(); c.moveTo(x - w * .4, y - h * .6); c.bezierCurveTo(x - w * .25, y - h * 1, x, y - h * 1.02, x + w * .25, y - h * .9); c.stroke();
    if (rnd() < .6) { // alger
      c.strokeStyle = `rgba(${rnd() < .5 ? '90,150,90' : '160,90,120'},.55)`; c.lineWidth = .8 * s;
      for (let k = 0; k < 5; k++) { const ax = x + (rnd() - .5) * w * .6, ay = y - h * (.7 + rnd() * .25); c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + (rnd() - .5) * 3 * s, ay - (2 + rnd() * 5) * s); c.stroke(); }
    }
  }

  function column(c, x, by, w, h, broken, rnd) {
    let g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    g.addColorStop(0, '#1d3448'); g.addColorStop(.45, '#5c8a8e'); g.addColorStop(.7, '#3f6a76'); g.addColorStop(1, '#1a2d40');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(x - w / 2, by);
    if (broken) { c.lineTo(x - w / 2, by - h * .92); c.lineTo(x - w * .1, by - h); c.lineTo(x + w * .12, by - h * .86); c.lineTo(x + w / 2, by - h * .95); }
    else { c.lineTo(x - w / 2, by - h); c.lineTo(x + w / 2, by - h); }
    c.lineTo(x + w / 2, by); c.fill();
    // Riller
    c.strokeStyle = 'rgba(10,25,40,.35)'; c.lineWidth = .7 * s;
    for (let k = 1; k < 5; k++) { const fx = x - w / 2 + k * w / 5; c.beginPath(); c.moveTo(fx, by - 2 * s); c.lineTo(fx, by - h * (broken ? .86 : .98)); c.stroke(); }
    // Fod og kapitæl
    c.fillStyle = '#4a767e'; c.fillRect(x - w * .7, by - 4 * s, w * 1.4, 4 * s);
    if (!broken) {
      c.fillStyle = '#5f8f92'; c.fillRect(x - w * .75, by - h - 5 * s, w * 1.5, 5 * s);
      c.fillStyle = 'rgba(200,250,240,.35)'; c.fillRect(x - w * .75, by - h - 5 * s, w * 1.5, 1 * s);
    }
    // Tang hængende
    c.strokeStyle = 'rgba(80,150,95,.6)'; c.lineWidth = 1 * s;
    for (let k = 0; k < 4; k++) { const fx = x + (rnd() - .5) * w, fy = by - h * (.3 + rnd() * .6); c.beginPath(); c.moveTo(fx, fy); c.quadraticCurveTo(fx + 3 * s, fy + 5 * s, fx + (rnd() - .5) * 4 * s, fy + (6 + rnd() * 8) * s); c.stroke(); }
  }

  function ruins(c, rnd) {
    const cx = VW * .325, by = G.bed.yAt(cx) + 2 * s, u = s;
    // Trappe af blokke
    for (let k = 0; k < 3; k++) {
      const w = (176 - k * 16) * u, y = by - (k + 1) * 5.5 * u;
      let xx = cx - w / 2;
      while (xx < cx + w / 2) { const bw = (10 + rnd() * 14) * u, ww = Math.min(bw, cx + w / 2 - xx);
        c.fillStyle = mix('#7c8a84', '#3a4a50', rnd() * .5 + k * .15); c.fillRect(xx + .3 * u, y, ww - .6 * u, 5.4 * u);
        c.fillStyle = 'rgba(230,240,220,.35)'; c.fillRect(xx + .3 * u, y, ww - .6 * u, .8 * u); xx += bw; }
    }
    c.save(); c.beginPath(); c.rect(cx - 90 * u, by - 17 * u, 180 * u, 17 * u); c.clip(); texFill(c, 'sten', 1, 45, 'multiply'); c.restore();
    const base = by - 16.5 * u;
    const col = (x, h, broken, w = 13 * u) => {
      c.save();
      c.beginPath(); c.moveTo(x - w / 2, base);
      if (broken) { c.lineTo(x - w / 2, base - h * .9); c.lineTo(x - w * .25, base - h * .97); c.lineTo(x - w * .1, base - h); c.lineTo(x + w * .05, base - h * .9); c.lineTo(x + w * .25, base - h * .96); c.lineTo(x + w / 2, base - h * .84); }
      else { c.lineTo(x - w / 2 + 1 * u, base - h); c.lineTo(x + w / 2 - 1 * u, base - h); }
      c.lineTo(x + w / 2, base); c.closePath();
      c.fillStyle = stoneFill(c, x - w / 2, 0, x + w / 2, 0); c.fill(); c.clip();
      texFill(c, 'sten', 1, 46, 'multiply');
      // tromler (sektioner) og riller
      c.strokeStyle = 'rgba(20,30,35,.28)'; c.lineWidth = .7 * u;
      for (let k = 1; k < 6; k++) { const fx = x - w / 2 + k * w / 6; c.beginPath(); c.moveTo(fx, base); c.lineTo(fx, base - h); c.stroke(); }
      c.strokeStyle = 'rgba(230,240,220,.18)'; for (let k = 1; k < 6; k++) { const fx = x - w / 2 + k * w / 6 + .8 * u; c.beginPath(); c.moveTo(fx, base); c.lineTo(fx, base - h); c.stroke(); }
      c.strokeStyle = 'rgba(15,20,25,.6)'; c.lineWidth = .9 * u;
      for (let k = 1; k < 5; k++) { const fy = base - k * h / 5 + (rnd() - .5) * 3 * u; c.beginPath(); c.moveTo(x - w / 2, fy); c.lineTo(x + w / 2, fy + (rnd() - .5) * u); c.stroke(); }
      // revner
      c.strokeStyle = 'rgba(10,15,20,.7)'; c.lineWidth = .5 * u;
      for (let k = 0; k < 3; k++) { let px2 = x + (rnd() - .5) * w * .6, py2 = base - rnd() * h; c.beginPath(); c.moveTo(px2, py2); for (let j = 0; j < 5; j++) { px2 += (rnd() - .5) * 3 * u; py2 += (1 + rnd() * 3) * u; c.lineTo(px2, py2); } c.stroke(); }
      // alger og rurer
      for (let k = 0; k < 14; k++) { c.fillStyle = rnd() < .6 ? `rgba(60,${110 + rnd() * 60 | 0},70,.55)` : 'rgba(230,225,210,.55)'; c.beginPath(); c.arc(x + (rnd() - .5) * w, base - rnd() * h, (.4 + rnd() * .9) * u, 0, TAU); c.fill(); }
      c.restore();
      c.fillStyle = '#6a7a76'; c.fillRect(x - w * .74, base - 4 * u, w * 1.48, 4 * u);
      if (!broken) { c.fillStyle = '#8a9a92'; c.fillRect(x - w * .82, base - h - 5 * u, w * 1.64, 5 * u); c.fillStyle = '#5a6a66'; c.fillRect(x - w * .68, base - h - 1.5 * u, w * 1.36, 2 * u);
        c.strokeStyle = 'rgba(20,30,35,.5)'; c.lineWidth = .6 * u; c.beginPath(); c.arc(x - w * .55, base - h - 2.6 * u, 1.8 * u, 0, TAU); c.arc(x + w * .55, base - h - 2.6 * u, 1.8 * u, 0, TAU); c.stroke(); }
      // hængende tang
      c.strokeStyle = 'rgba(70,130,80,.8)'; c.lineWidth = 1 * u;
      for (let k = 0; k < 5; k++) { const fx = x + (rnd() - .5) * w * .9, fy = base - h * (.15 + rnd() * .75); c.beginPath(); c.moveTo(fx, fy); c.quadraticCurveTo(fx + 3 * u, fy + 6 * u, fx + (rnd() - .5) * 5 * u, fy + (7 + rnd() * 12) * u); c.stroke(); }
    };
    const X = k => cx + k * 30 * u;
    col(X(-2.2), 98 * u, false); col(X(-1.2), 98 * u, false); col(X(-.2), 70 * u, true); col(X(.8), 30 * u, true);
    // Bjælke og fronton
    const ay = base - 103 * u;
    c.save(); c.translate(X(-1.7), ay); c.rotate(-.025);
    c.beginPath(); c.moveTo(-26 * u, 0); c.lineTo(-26 * u, -12 * u); c.lineTo(22 * u, -12 * u); c.lineTo(27 * u, -7 * u); c.lineTo(24 * u, -3 * u); c.lineTo(26 * u, 0); c.closePath();
    let g = c.createLinearGradient(0, -12 * u, 0, 2 * u); g.addColorStop(0, '#b0b8a8'); g.addColorStop(1, '#4a5a5e'); c.fillStyle = g; c.fill();
    c.save(); c.clip(); texFill(c, 'sten', 1, 46, 'multiply'); c.restore();
    c.strokeStyle = 'rgba(15,25,30,.5)'; c.lineWidth = .8 * u;
    for (let k = 0; k < 9; k++) { c.beginPath(); c.moveTo(-23 * u + k * 5.4 * u, -10 * u); c.lineTo(-23 * u + k * 5.4 * u, -4 * u); c.moveTo(-22 * u + k * 5.4 * u, -10 * u); c.lineTo(-22 * u + k * 5.4 * u, -4 * u); c.stroke(); }
    c.beginPath(); c.moveTo(-27 * u, -12 * u); c.lineTo(2 * u, -30 * u); c.lineTo(10 * u, -24 * u); c.lineTo(8 * u, -18 * u); c.lineTo(16 * u, -12 * u); c.closePath();
    c.fillStyle = '#a8b4aa'; c.fill(); c.save(); c.clip(); texFill(c, 'sten', 1, 46, 'multiply');
    c.strokeStyle = 'rgba(15,25,30,.45)'; c.lineWidth = .6 * u; c.beginPath(); c.moveTo(-14 * u, -14 * u); c.quadraticCurveTo(-8 * u, -22 * u, 0, -16 * u); c.quadraticCurveTo(4 * u, -13 * u, 8 * u, -14 * u); c.stroke(); // relief
    c.restore();
    c.fillStyle = 'rgba(255,210,110,.75)'; c.beginPath(); c.arc(-6 * u, -17 * u, 2.2 * u, 0, TAU); c.fill();
    c.restore();
    // Væltet søjle og løse blokke
    c.save(); c.translate(X(2.1), by - 4.5 * u); c.rotate(.05);
    c.beginPath(); c.rect(-34 * u, -9 * u, 64 * u, 13 * u);
    g = c.createLinearGradient(0, -9 * u, 0, 7 * u); g.addColorStop(0, '#a8b0a0'); g.addColorStop(1, '#2a3a44'); c.fillStyle = g; c.fill();
    c.save(); c.clip(); texFill(c, 'sten', 1, 46, 'multiply'); c.restore();
    c.strokeStyle = 'rgba(15,30,35,.4)'; c.lineWidth = .8 * u; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(-34 * u, -9 * u + k * 3.3 * u); c.lineTo(30 * u, -9 * u + k * 3.3 * u); c.stroke(); }
    c.fillStyle = '#4a5a5e'; c.beginPath(); c.ellipse(30 * u, -2.5 * u, 3.2 * u, 6.6 * u, 0, 0, TAU); c.fill();
    c.fillStyle = '#5a6a6a'; c.fillRect(-12 * u, -9 * u, 2 * u, 13 * u);
    c.restore();
    for (let k = 0; k < 7; k++) { const bx = X(-3) + rnd() * 200 * u, bw = (5 + rnd() * 9) * u; rockT(c, bx, G.bed.yAt(bx) + 4 * u, bw * 1.3, bw * .7, rnd, '#5a6a66'); }
    // Statuehoved på siden
    const hx = X(-3.2), hy = G.bed.yAt(hx) + 2 * u;
    c.save(); c.translate(hx, hy); c.rotate(-.35);
    c.beginPath(); c.moveTo(-10 * u, 0); c.quadraticCurveTo(-12 * u, -14 * u, 0, -17 * u); c.quadraticCurveTo(9 * u, -17 * u, 10 * u, -9 * u); c.lineTo(13 * u, -6 * u); c.lineTo(10 * u, -4 * u); c.lineTo(11 * u, -1 * u); c.quadraticCurveTo(6 * u, 2 * u, -10 * u, 0); c.closePath();
    g = c.createLinearGradient(-10 * u, -17 * u, 10 * u, 0); g.addColorStop(0, '#a8b0a0'); g.addColorStop(1, '#3a4a4e'); c.fillStyle = g; c.fill();
    c.save(); c.clip(); texFill(c, 'sten', 1, 40, 'multiply'); c.restore();
    c.strokeStyle = 'rgba(15,25,30,.6)'; c.lineWidth = .7 * u; c.beginPath(); c.moveTo(4 * u, -10 * u); c.quadraticCurveTo(6 * u, -11 * u, 7 * u, -10 * u); c.moveTo(6 * u, -5 * u); c.lineTo(9 * u, -5 * u); c.stroke();
    for (let k = 0; k < 7; k++) { c.strokeStyle = 'rgba(25,20,30,.6)'; c.beginPath(); c.arc(-4 * u + k * 1.5 * u, -14 * u + Math.sin(k) * 1.2 * u, 1.3 * u, 0, TAU); c.stroke(); } // krøller
    c.restore();
    // Skattekisten
    G.chest = { x: X(1.5), y: by - 1 * u };
    const { x, y } = G.chest, w = 20 * u, h = 12 * u;
    c.save(); c.beginPath(); c.rect(x - w / 2, y - h, w, h); c.fillStyle = '#4a2a14'; c.fill(); c.clip(); texFill(c, 'planker', .9, 22, 'multiply'); c.restore();
    c.fillStyle = 'rgba(20,10,4,.6)'; for (let k = 1; k < 4; k++) c.fillRect(x - w / 2, y - h + k * 3 * u, w, .5 * u);
    c.fillStyle = '#b8862a'; c.fillRect(x - w / 2, y - h, 1.6 * u, h); c.fillRect(x + w / 2 - 1.6 * u, y - h, 1.6 * u, h); c.fillRect(x - 1.6 * u, y - h * .7, 3.2 * u, 4 * u);
    c.fillStyle = '#3a200f'; c.beginPath(); c.moveTo(x - w / 2, y - h); c.lineTo(x - w / 2 - 4 * u, y - h - 10 * u); c.lineTo(x + w / 2 - 4 * u, y - h - 12 * u); c.lineTo(x + w / 2, y - h); c.fill();
    for (let k = 0; k < 26; k++) { c.fillStyle = k % 3 ? '#e8b84a' : '#fff0b0'; c.beginPath(); c.ellipse(x - w / 2 + 1 * u + rnd() * (w - 2 * u), y - h - rnd() * 3.5 * u, 1.8 * u, 1.2 * u, 0, 0, TAU); c.fill(); }
    for (let k = 0; k < 14; k++) { c.fillStyle = '#c8983a'; c.beginPath(); c.ellipse(x + w / 2 + rnd() * 24 * u, y - rnd() * 2 * u + 1 * u, 1.7 * u, .8 * u, 0, 0, TAU); c.fill(); }
    c.fillStyle = '#c0283a'; c.beginPath(); c.arc(x + 2 * u, y - h - 3 * u, 1.6 * u, 0, TAU); c.fill();
    G.xmark = [x - 30 * u, y - 2 * u];
  }

  function coral(c, rnd) {
    const cols = ['#c86a5c', '#cf8a52', '#b06090', '#c8a25e', '#8c70aa', '#5aa892'];
    const branch = (P, x, y, a, len, w, depth) => {
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      P.push([x, y, x2, y2, w]);
      if (depth > 0) { branch(P, x2, y2, a - .3 - rnd() * .35, len * .8, w * .74, depth - 1); branch(P, x2, y2, a + .3 + rnd() * .35, len * .8, w * .74, depth - 1); if (rnd() < .3) branch(P, x2, y2, a + (rnd() - .5) * .3, len * .7, w * .7, depth - 2); }
    };
    const items = [];
    for (let i = 0; i < 44; i++) items.push({ x: VW * (.63 + rnd() * .27), k: i % 6, col: cols[i % cols.length], z: rnd() });
    items.sort((a, b) => a.z - b.z).forEach(it => {
      const x = it.x, y = G.bed.yAt(x) + (3 + it.z * 12) * s, sz = .8 + it.z * .7, col = mix(it.col, '#24384c', .24 + (1 - it.z) * .25);
      if (it.k <= 1) {
        const P = []; branch(P, x, y, -Math.PI / 2 + (rnd() - .5) * .5, (11 + rnd() * 9) * s * sz, 3.6 * s * sz, 4);
        c.lineCap = 'round'; c.strokeStyle = col;
        P.forEach(([a, b, x2, y2, w]) => { c.lineWidth = w; c.beginPath(); c.moveTo(a, b); c.lineTo(x2, y2); c.stroke(); });
        c.fillStyle = mix(col, '#ffffff', .35, .8);
        P.forEach(([a, b, x2, y2, w]) => { for (let k = 0; k < 3; k++) { const f = rnd(); c.beginPath(); c.arc(lerp(a, x2, f) + (rnd() - .5) * w * .6, lerp(b, y2, f), w * .14, 0, TAU); c.fill(); } }); // polypper
      } else if (it.k === 2) {
        const r = (8 + rnd() * 9) * s * sz;
        const g = c.createRadialGradient(x - r * .3, y - r * .6, 1, x, y, r * 1.3); g.addColorStop(0, mix(col, '#ffffff', .2)); g.addColorStop(1, mix(col, '#0b1a33', .6));
        c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r * 1.3, r, 0, Math.PI, TAU); c.fill();
        c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = .7 * s;
        for (let k = 0; k < 14; k++) { c.beginPath(); let px2 = x + (rnd() - .5) * r * 2, py2 = y - rnd() * r * .9; c.moveTo(px2, py2); for (let j = 0; j < 6; j++) { px2 += (rnd() - .5) * 4 * s; py2 += (rnd() - .5) * 3 * s; c.lineTo(px2, Math.min(py2, y)); } c.stroke(); }
      } else if (it.k === 3) {
        const r = (18 + rnd() * 12) * s * sz;
        c.strokeStyle = col; c.lineWidth = .6 * s; c.globalAlpha = .85;
        c.beginPath();
        for (let k = 0; k < 26; k++) { const a = -Math.PI / 2 + (k / 25 - .5) * 1.7; c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .6, x + Math.cos(a) * r, y + Math.sin(a) * r); }
        for (let k = 1; k < 9; k++) { c.moveTo(x + Math.cos(-Math.PI / 2 - .85) * r * k / 9, y + Math.sin(-Math.PI / 2 - .85) * r * k / 9); c.arc(x, y, r * k / 9, -Math.PI / 2 - .85, -Math.PI / 2 + .85); }
        c.stroke(); c.globalAlpha = 1;
      } else if (it.k === 4) { // rørsvampe
        for (let k = 0; k < 4; k++) { const tx = x + (k - 1.5) * 4 * s * sz, th = (10 + rnd() * 16) * s * sz, tw = (2.6 + rnd()) * s * sz;
          const g = c.createLinearGradient(tx - tw, 0, tx + tw, 0); g.addColorStop(0, mix(col, '#000000', .5)); g.addColorStop(.5, col); g.addColorStop(1, mix(col, '#000000', .45));
          c.fillStyle = g; c.fillRect(tx - tw, y - th, tw * 2, th);
          c.fillStyle = mix(col, '#000000', .7); c.beginPath(); c.ellipse(tx, y - th, tw, tw * .4, 0, 0, TAU); c.fill(); }
      } else { // søanemone
        c.strokeStyle = mix(col, '#ffffff', .25); c.lineWidth = 1.1 * s * sz; c.lineCap = 'round'; c.beginPath();
        for (let k = 0; k < 18; k++) { const a = -Math.PI / 2 + (k / 17 - .5) * 1.7, L3 = (9 + rnd() * 6) * s * sz; c.moveTo(x, y - 3 * s * sz); c.quadraticCurveTo(x + Math.cos(a) * L3 * .6, y - 3 * s * sz + Math.sin(a) * L3 * .3 - L3 * .3, x + Math.cos(a) * L3, y - 3 * s * sz + Math.sin(a) * L3); }
        c.stroke();
        c.fillStyle = mix(col, '#000000', .3); c.fillRect(x - 3 * s * sz, y - 4 * s * sz, 6 * s * sz, 4 * s * sz);
      }
    });
  }

  // ---------- Kaustik og korn ----------
  function buildGrain() {
    if (!L.caustic) {
      const n = 160, c = document.createElement('canvas'); c.width = n; c.height = n;
      const x = c.getContext('2d'), img = x.createImageData(n, n), rnd = rng(9), P = [];
      for (let i = 0; i < 18; i++) P.push([rnd() * n, rnd() * n]);
      for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) {
        let d1 = 1e9, d2 = 1e9;
        for (const p of P) for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
          const d = Math.hypot(xx - p[0] - ox * n, yy - p[1] - oy * n);
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
        }
        const e = Math.pow(clamp(1 - (d2 - d1) / 11, 0, 1), 2.2) * .9;
        const i = (yy * n + xx) * 4; img.data[i] = 200; img.data[i + 1] = 255; img.data[i + 2] = 235; img.data[i + 3] = e * 255;
      }
      x.putImageData(img, 0, 0); L.caustic = c;
      const g = document.createElement('canvas'); g.width = g.height = 200;
      const gx = g.getContext('2d'), gi = gx.createImageData(200, 200);
      for (let i = 0; i < gi.data.length; i += 4) { const v = rnd() * 255; gi.data[i] = gi.data[i + 1] = gi.data[i + 2] = v; gi.data[i + 3] = 16; }
      gx.putImageData(gi, 0, 0); L.grain = g;
      const ov = document.querySelector('.hero-korn'); if (ov) ov.style.background = `radial-gradient(ellipse 85% 75% at 50% 45%, rgba(5,4,20,0) 55%, rgba(5,4,20,.42)), url(${g.toDataURL()})`;
    }
  }

  // ---------- Dynamik ----------
  function wave(x, t) { return yM + (2.6 * Math.sin(x * .011 / s + t * 1.1) + 1.6 * Math.sin(x * .027 / s - t * 1.7) + .8 * Math.sin(x * .061 / s + t * 2.6)) * s; }

  function drawStars(t) {
    const rnd = rng(3);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 360; i++) {
      const x = rnd() * VW, yf = Math.pow(rnd(), 1.6), y = yf * yH * .78, b = rnd(), ph = rnd() * TAU, sp = .6 + rnd() * 2.4;
      const fade = 1 - clamp((y / yH - .35) / .45, 0, 1);
      const tw = .55 + .45 * Math.sin(t * sp + ph);
      const a = (.25 + .75 * b * b) * fade * tw;
      if (a < .03) continue;
      const r = (.5 + b * 1.1) * s;
      ctx.globalAlpha = a; ctx.fillStyle = b > .93 ? '#ffe7c4' : b > .86 ? '#cfe0ff' : '#ffffff';
      ctx.fillRect(x - r / 2, y - r / 2, r, r);
      if (b > .9) glow(ctx, x, y, 6 * s, '200,210,255', a * .5);
    }
  }

  let auroraTex = null;
  function aurora(t) {
    if (!auroraTex) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 200;
      const x = c.getContext('2d');
      for (let i = 0; i < 512; i++) {
        const a = clamp(.18 + .9 * Math.pow(fbm(i / 22, 4), 1.6) + .18 * (hash(i, 2) - .5), 0, 1);
        const g = x.createLinearGradient(0, 200, 0, 0);
        g.addColorStop(0, 'rgba(120,255,190,0)'); g.addColorStop(.05, `rgba(150,255,200,${a * .35})`); g.addColorStop(.11, `rgba(200,255,220,${a * .9})`); g.addColorStop(.18, `rgba(110,255,190,${a * .8})`);
        g.addColorStop(.4, `rgba(60,220,170,${a * .45})`); g.addColorStop(.72, `rgba(140,100,255,${a * .22})`); g.addColorStop(1, 'rgba(190,80,255,0)');
        x.fillStyle = g; x.fillRect(i, 0, 1.4, 200);
      }
      auroraTex = c;
    }
    ctx.globalCompositeOperation = 'lighter';
    const slices = 90;
    for (let band = 0; band < 3; band++) {
      const x0 = VW * (-.04 + band * .07), x1 = VW * (.43 + band * .04), sw = (x1 - x0) / slices;
      const baseY = H * (.27 - band * .045), amp = H * (.045 + band * .01), hh = H * (.17 + band * .05);
      for (let i = 0; i < slices; i++) {
        const f = i / slices, x = x0 + f * (x1 - x0);
        const y = baseY + Math.sin(f * 4.4 + t * .19 + band * 2) * amp * .7 + Math.sin(f * 10.3 - t * .31 + band) * amp * .22 - Math.sin(f * Math.PI) * amp;
        const env = Math.pow(Math.sin(Math.PI * f), 1.2) * (.45 + .55 * fbm(f * 6 + t * .12 + band * 9, 2));
        const a = env * (.5 - band * .11);
        if (a < .01) continue;
        ctx.globalAlpha = a;
        const sx = ((i * 4 + band * 130 + t * 9) % 470 + 470) % 470;
        ctx.drawImage(auroraTex, sx, 0, 40, 200, x - sw * .5, y - hh, sw * 2, hh);
      }
    }
  }

  let tRect = null, tRectAt = -1;
  function titleRect() {
    const now = performance.now();
    if (now - tRectAt > 500) {
      tRectAt = now; const el = document.querySelector('.titel'); if (!el) return null;
      const c = cv.getBoundingClientRect(); let r = null;
      for (const k of el.children) { const b = k.getBoundingClientRect(); if (!b.width) continue;
        const span = k.firstChild && k.firstChild.nodeType === 3 ? (() => { const rg = document.createRange(); rg.selectNodeContents(k); return rg.getBoundingClientRect(); })() : b;
        r = r ? { left: Math.min(r.left, span.left), right: Math.max(r.right, span.right), top: Math.min(r.top, span.top), bottom: Math.max(r.bottom, span.bottom) } : { left: span.left, right: span.right, top: span.top, bottom: span.bottom }; }
      tRect = r && { left: r.left - c.left, right: r.right - c.left, top: r.top - c.top + scrollY * .35 * 0, bottom: r.bottom - c.top };
    }
    return tRect;
  }
  function constellation(t) {
    // MusikSpillet: sangkort på en tidslinje i himlen – ét kort vendes ad gangen og afslører årstallet
    const S = G.stars, per = 2.6, idx = Math.floor(t / per) % S.length, ph = fract(t / per);
    const cols = ['123,92,245', '31,191,170', '232,95,208', '255,200,61', '255,84,104', '255,154,60'];
    const tr = titleRect();
    const shade = p => { if (!tr) return 1; const sx2 = p.x - camX - px * .15 * 22 * s, sy2 = p.yy - py * .15 * 8 * s + scrollY * .2125;
      const dx = Math.max(tr.left - sx2, 0, sx2 - tr.right), dy = Math.max(tr.top - sy2, 0, sy2 - tr.bottom); return clamp(Math.hypot(dx, dy) / (30 * s), .12, 1); };
    const vis = .55 + .45 * (1 - DN.wd);
    // tidslinjen
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = .26 * vis; ctx.strokeStyle = DN.wd > .5 ? '#ffffff' : '#c9b8ff'; ctx.lineWidth = .8 * s;
    ctx.setLineDash([2 * s, 3 * s]); ctx.beginPath(); S.forEach((p, i) => i ? ctx.lineTo(p.x, p.yy) : ctx.moveTo(p.x, p.yy)); ctx.stroke(); ctx.setLineDash([]);
    // noder fra pladespilleren på broen op til kortet der vendes
    if (G.deck && G.o2 && G.o0) {
      const src = [G.deck[0] + G.o2[0] - G.o0[0], G.deck[1] - 4 * s + G.o2[1] - G.o0[1]], dst = S[idx];
      ctx.font = `${10 * s}px system-ui, sans-serif`; ctx.textAlign = 'center';
      for (let j = 0; j < 5; j++) {
        const e = ph * 1.25 - j * .09; if (e < 0 || e > 1) continue;
        const cx = lerp(src[0], dst.x, .35) - 40 * s, cy = Math.min(src[1], dst.yy) - H * .08;
        const a1 = (1 - e) * (1 - e), b1 = 2 * e * (1 - e), c1 = e * e;
        const x = a1 * src[0] + b1 * cx + c1 * dst.x + Math.sin(e * 12 + j) * 6 * s, y = a1 * src[1] + b1 * cy + c1 * dst.yy;
        const col = cols[idx % cols.length], al = Math.sin(Math.PI * e) * .9;
        glow(ctx, x, y, 8 * s, col, al * .5);
        ctx.globalAlpha = al; ctx.fillStyle = `rgb(${col})`; ctx.fillText(j % 2 ? '♫' : '♪', x, y + 3.5 * s);
      }
    }
    ctx.textAlign = 'center';
    S.forEach((p, i) => {
      const sh = shade(p) * vis, col = cols[i % cols.length];
      const hot = i === idx ? Math.sin(Math.PI * clamp(ph * 1.3, 0, 1)) : 0;
      const known = i < idx || (i === idx && ph > .45);
      // kortet vendes: skaleres vandret gennem nul
      const flip = i === idx ? Math.cos(clamp((ph - .25) / .4, 0, 1) * Math.PI) : (known ? -1 : 1);
      const w = 14 * s, h = 19 * s, tilt = (hash(i, 4) - .5) * .25, lift = hot * 4 * s;
      ctx.save(); ctx.translate(p.x, p.yy - lift); ctx.rotate(tilt); ctx.scale(Math.max(.04, Math.abs(flip)), 1);
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, (14 + 22 * hot) * s, col, (.18 + .5 * hot) * sh);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = (.8 + .2 * hot) * sh;
      const back = flip > 0;
      let g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      if (back) { g.addColorStop(0, `rgba(${col},.95)`); g.addColorStop(1, `rgba(${col.split(',').map(v => v * .55 | 0).join(',')},.95)`); }
      else { g.addColorStop(0, 'rgba(255,252,246,.96)'); g.addColorStop(1, 'rgba(230,226,236,.96)'); }
      ctx.fillStyle = g; rrect(-w / 2, -h / 2, w, h, 2 * s); ctx.fill();
      ctx.strokeStyle = `rgba(${col},.9)`; ctx.lineWidth = .6 * s; ctx.stroke();
      if (back) { // bagside: node og lydbølge
        ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = `${9 * s}px system-ui, sans-serif`; ctx.fillText('♪', 0, 0);
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = .5 * s; ctx.beginPath();
        for (let k = 0; k < 7; k++) { const xx = -4.2 * s + k * 1.4 * s, hh = (1 + 2.2 * Math.abs(Math.sin(t * 6 * (i === idx ? 1 : 0) + k * 1.7 + i))) * s; ctx.moveTo(xx, 6 * s - hh / 2); ctx.lineTo(xx, 6 * s + hh / 2); } ctx.stroke();
      } else { // forside: årstallet
        ctx.fillStyle = `rgb(${col.split(',').map(v => v * .7 | 0).join(',')})`; ctx.font = `800 ${5.4 * s}px "Avenir Next", system-ui, sans-serif`; ctx.fillText(p.y, 0, 1.6 * s);
        ctx.fillStyle = 'rgba(40,30,60,.5)'; ctx.fillRect(-4.5 * s, 4.4 * s, 9 * s, .55 * s); ctx.fillRect(-3.4 * s, 6 * s, 6.8 * s, .55 * s);
      }
      ctx.restore();
      // bonus-token når kortet lander rigtigt
      if (i === idx && ph > .5 && ph < .95) {
        const q = (ph - .5) / .45; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = (1 - q) * sh;
        ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(p.x + 8 * s, p.yy - 10 * s - q * 12 * s, 3 * s, 0, TAU); ctx.fill();
        ctx.fillStyle = '#7a5a00'; ctx.font = `800 ${3.4 * s}px "Avenir Next", system-ui, sans-serif`; ctx.fillText('+1', p.x + 8 * s, p.yy - 8.8 * s - q * 12 * s);
      }
    });
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  function turntable(t) {
    // Pladespilleren for enden af broen (MusikSpillet) med snurrende vinyl og tonearm
    if (!G.deck) return;
    const [x, y] = G.deck, u = s;
    say('musik', x, y - 6 * s, 14);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = hexMix(hexMix('#4a2a1a', '#8a5a34', DN.wd), '#241810', DN.wn); ctx.fillRect(x - 5.5 * u, y - 3 * u, 11 * u, 3 * u);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x - 5.5 * u, y - .8 * u, 11 * u, .8 * u);
    const a = t * 3.5;
    ctx.fillStyle = '#0c0c10'; ctx.beginPath(); ctx.ellipse(x - .6 * u, y - 3.4 * u, 4.4 * u, 1.1 * u, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = .25 * u;
    for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.ellipse(x - .6 * u, y - 3.4 * u, k * 1.25 * u, k * .31 * u, 0, a + k, a + k + 1.2); ctx.stroke(); }
    ctx.fillStyle = '#e85fd0'; ctx.beginPath(); ctx.ellipse(x - .6 * u, y - 3.4 * u, 1.1 * u, .3 * u, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#b8b8c0'; ctx.lineWidth = .4 * u; ctx.beginPath(); ctx.moveTo(x + 4.4 * u, y - 3.6 * u); ctx.lineTo(x + 4 * u, y - 5.2 * u); ctx.lineTo(x + .8 * u, y - 3.7 * u); ctx.stroke();
    // lille højttaler
    ctx.fillStyle = '#18181e'; ctx.fillRect(x + 6.5 * u, y - 5 * u, 3.2 * u, 5 * u);
    const pulse = .6 + .4 * Math.abs(Math.sin(t * 7.8));
    ctx.fillStyle = '#3a3a44'; ctx.beginPath(); ctx.arc(x + 8.1 * u, y - 2.2 * u, 1.1 * u * (.9 + .1 * pulse), 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
    for (let k = 0; k < 2; k++) { const e = fract(t * 1.3 + k * .5); ctx.globalAlpha = (1 - e) * .4; ctx.strokeStyle = '#e85fd0'; ctx.lineWidth = .4 * u; ctx.beginPath(); ctx.arc(x + 8.1 * u, y - 2.2 * u, (1.5 + e * 6) * u, -.8, .8); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }


  function timeArc(t) {
    // Tidsregistrering: arbejdsdagens 16 halvtimer (8–16) som solbue
    const now = new Date();
    const hrs = Q.has('hour') ? parseFloat(Q.get('hour')) : now.getHours() + now.getMinutes() / 60;
    const cur = (hrs >= 8 && hrs < 16) ? Math.floor((hrs - 8) * 2) : -1;
    const R = H * .19, cols = ['#7dd3fc', '#a7f3d0', '#fde68a', '#fca5a5', '#f0abfc', '#c4b5fd'];
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const a0 = Math.PI + (i + .14) / 16 * Math.PI, a1 = Math.PI + (i + .86) / 16 * Math.PI;
      const on = i === cur, breathe = .5 + .5 * Math.sin(t * 1.4 - i * .35);
      ctx.globalAlpha = on ? .9 : (i < cur ? .16 : .07) + .03 * breathe;
      ctx.strokeStyle = on ? '#ffe08a' : cols[i % cols.length]; ctx.lineWidth = (on ? 3.2 : 1.8) * s;
      ctx.beginPath(); ctx.arc(sunX, yH, R, a0, a1); ctx.stroke();
      const am = Math.PI + i / 16 * Math.PI; // halvtimestreg
      ctx.globalAlpha = .18; ctx.lineWidth = .8 * s; ctx.strokeStyle = '#ffe6c0';
      ctx.beginPath(); ctx.moveTo(sunX + Math.cos(am) * (R - 3 * s), yH + Math.sin(am) * (R - 3 * s)); ctx.lineTo(sunX + Math.cos(am) * (R + 3 * s), yH + Math.sin(am) * (R + 3 * s)); ctx.stroke();
      if (on) { const ac = (a0 + a1) / 2; glow(ctx, sunX + Math.cos(ac) * R, yH + Math.sin(ac) * R, 20 * s, '255,210,120', .55 + .25 * breathe); }
    }
    ctx.lineCap = 'butt';
  }

  // ---------- Fjerboldballonen: Coach Bang svæver over det hele ----------
  function balloon(t) {
    const u = s * 1.45, x = VW * (.5 + .31 * Math.sin(t * .012 + 1.2)), y = H * (.3 + .012 * Math.sin(t * .4)) + Math.sin(t * .9) * 1.5 * s;
    const sway = Math.sin(t * .5) * .035, nk = 1 - DN.wd, wn = DN.wn;
    const lx = Math.sign(sunX - x) || 1; // solsiden
    const burn = fract(t / 7.5) < .22 ? Math.sin(fract(t / 7.5) / .22 * Math.PI) : 0;
    G.balloon = [x, y];
    ctx.save(); ctx.translate(x, y); ctx.rotate(sway); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    // banner der blafrer bag kurven
    const dir = Math.cos(t * .012 + 1.2) >= 0 ? -1 : 1, bw = 60, bh = 9, by0 = 19;
    ctx.strokeStyle = hexMix('#6a5a48', '#2a2434', nk); ctx.lineWidth = .35 * u;
    ctx.beginPath(); ctx.moveTo(0, 14 * u); ctx.quadraticCurveTo(dir * 5 * u, (by0 - 1) * u, dir * 8 * u, (by0 + Math.sin(t * 3) * .6) * u); ctx.stroke();
    const wave = q => Math.sin(t * 3.2 - q * 5) * 1.6 * q;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) { const q = i / 20; ctx.lineTo(dir * (8 + q * bw) * u, (by0 + wave(q) - bh / 2) * u); }
    for (let i = 20; i >= 0; i--) { const q = i / 20; ctx.lineTo(dir * (8 + q * bw) * u, (by0 + wave(q) + bh / 2) * u); }
    ctx.closePath(); ctx.fillStyle = hexMix('#c8102e', '#4a1426', nk * .8); ctx.fill();
    ctx.fillStyle = hexMix('#ffffff', '#b8b0c8', nk * .7); ctx.font = `800 ${5.6 * u}px "Avenir Next", system-ui, sans-serif`; ctx.textAlign = 'center';
    const txt = 'COACH BANG · TRÆNER';
    for (let i = 0; i < txt.length; i++) { const q = (i + .5) / txt.length * .92 + .04; const cx = dir * (8 + q * bw) * u; ctx.fillText(dir < 0 ? txt[txt.length - 1 - i] : txt[i], cx, (by0 + wave(q) + 2) * u); }
    // reb mellem skørt og kurv + brænder
    ctx.strokeStyle = hexMix('#5a4a3a', '#221c28', nk); ctx.lineWidth = .3 * u;
    for (const sx of [-1, -.35, .35, 1]) { ctx.beginPath(); ctx.moveTo(sx * 6.5 * u, -9 * u); ctx.lineTo(sx * 7.6 * u, 3 * u); ctx.stroke(); }
    ctx.fillStyle = '#3a3a44'; ctx.fillRect(-2.2 * u, -7.6 * u, 4.4 * u, 2.2 * u);
    if (burn > 0) {
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, 0, -9 * u, 9 * u, '255,170,60', .8 * burn);
      ctx.fillStyle = `rgba(255,220,140,${.9 * burn})`; ctx.beginPath(); ctx.moveTo(-1.4 * u, -7.6 * u); ctx.quadraticCurveTo(0, -16 * u * burn - 8 * u, 1.4 * u, -7.6 * u); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    // skørtet af fjer (ballonhylstret)
    const top = -44, rim = 25, bot = -10, brad = 6.8, N = 16, spin = t * .03;
    const shade = (k) => { const g = ctx.createLinearGradient(-rim * u * lx, 0, rim * u * lx, 0); g.addColorStop(0, hexMix(hexMix('#d8d2c6', '#ffffff', k), '#3a3654', nk * .85)); g.addColorStop(.55, hexMix('#fbf8f0', '#5a5678', nk * .8)); g.addColorStop(1, hexMix('#9a958c', '#1c1a2c', nk * .9)); return g; };
    ctx.fillStyle = shade(0);
    ctx.beginPath(); ctx.moveTo(-rim * u, top * u); ctx.quadraticCurveTo(-rim * .78 * u, -24 * u, -brad * u, bot * u); ctx.lineTo(brad * u, bot * u); ctx.quadraticCurveTo(rim * .78 * u, -24 * u, rim * u, top * u);
    // takkede fjerspidser foroven
    for (let k = N / 2; k >= 0; k--) {
      const a = Math.PI * (k / (N / 2)), xx = -Math.cos(a) * rim, yy = top + Math.sin(a) * 3.2;
      const a2 = Math.PI * ((k - .5) / (N / 2)); if (k > 0) ctx.quadraticCurveTo(-Math.cos(a2) * rim * 1.04 * u, (top - 5 + Math.sin(a2) * 3.2) * u, xx * u, yy * u);
    }
    ctx.closePath(); ctx.fill();
    // fjerenes skafter og kanter
    for (let k = 0; k < N; k++) {
      const a = (k / N) * TAU + spin, sn = Math.sin(a), cs = Math.cos(a); if (cs < .05) continue;
      ctx.strokeStyle = hexMix('#8a847a', '#141224', nk); ctx.globalAlpha = .35 + .5 * cs; ctx.lineWidth = .35 * u;
      ctx.beginPath(); ctx.moveTo(sn * rim * u, (top + cs * 3) * u); ctx.quadraticCurveTo(sn * rim * .78 * u, -24 * u, sn * brad * u, bot * u); ctx.stroke();
      const a3 = a + Math.PI / N, s3 = Math.sin(a3); if (Math.cos(a3) > .05) {
        ctx.strokeStyle = hexMix('#e8e2d6', '#3a3654', nk); ctx.lineWidth = .7 * u; ctx.globalAlpha = .7 * Math.cos(a3);
        ctx.beginPath(); ctx.moveTo(s3 * rim * .97 * u, (top - 2) * u); ctx.quadraticCurveTo(s3 * rim * .76 * u, -24 * u, s3 * brad * u, bot * u); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // røde bindinger (klubfarven) om skørtets talje
    ctx.strokeStyle = hexMix('#c8102e', '#3a0e1e', nk * .8); ctx.lineWidth = 1.1 * u;
    for (const yy of [-15, -12.4]) { const w2 = brad + (yy - bot) / (top - bot) * (rim - brad) * .5; ctx.beginPath(); ctx.ellipse(0, yy * u, w2 * u, 1.4 * u, 0, 0, Math.PI); ctx.stroke(); }
    // brænderens glød inde i hylstret om natten
    if (burn > 0 || wn > 0) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -22 * u, 26 * u, '255,150,60', (.08 + .5 * burn) * (.25 + .75 * nk)); ctx.globalCompositeOperation = 'source-over'; }
    // korken er kurven – og Coach Bang står i den
    const cy0 = 3 * u;
    ctx.save(); ctx.translate(0, cy0);
    // træneren: rød jakke, kasket, fløjte, ketsjer der vinker
    const wv = Math.sin(t * 2.2);
    ctx.fillStyle = hexMix('#c8102e', '#3a0e1e', nk * .85); rrect(-3.2 * u, -7.5 * u, 6.4 * u, 8 * u, 2 * u); ctx.fill();
    ctx.fillStyle = hexMix('#e8b89a', '#5a4a58', nk * .85); ctx.beginPath(); ctx.arc(0, -10 * u, 2.6 * u, 0, TAU); ctx.fill();
    ctx.fillStyle = '#141420'; ctx.beginPath(); ctx.ellipse(.2 * u, -11.4 * u, 2.8 * u, 1.7 * u, 0, Math.PI, TAU); ctx.fill(); ctx.fillRect(.2 * u, -11.6 * u, 3.6 * u, .8 * u);
    ctx.strokeStyle = '#e8e0c0'; ctx.lineWidth = .3 * u; ctx.beginPath(); ctx.moveTo(-1.6 * u, -7.6 * u); ctx.lineTo(0, -4.8 * u); ctx.lineTo(1.6 * u, -7.6 * u); ctx.stroke();
    ctx.fillStyle = '#d8d8e0'; ctx.fillRect(-.5 * u, -5.2 * u, 1.3 * u, .9 * u); // fløjte
    const ax = 3 * u, ay = -6.5 * u, ang = -2.4 + wv * .35;
    ctx.strokeStyle = hexMix('#c8102e', '#3a0e1e', nk * .85); ctx.lineWidth = 1.5 * u; ctx.lineCap = 'round';
    const ex = ax + Math.sin(ang) * -4 * u, ey = ay + Math.cos(ang) * 4 * u; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = '#2a2a30'; ctx.lineWidth = .45 * u; const rx = ex + Math.sin(ang) * -4 * u, ry = ey + Math.cos(ang) * 4 * u; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(rx, ry); ctx.stroke();
    ctx.strokeStyle = hexMix('#f0f0f0', '#8a8aa0', nk); ctx.lineWidth = .4 * u; ctx.beginPath(); ctx.ellipse(rx + Math.sin(ang) * -2 * u, ry + Math.cos(ang) * 2 * u, 1.5 * u, 2.2 * u, -ang + Math.PI, 0, TAU); ctx.stroke();
    ctx.lineCap = 'butt';
    // korken: kuppel med læderbånd
    const cg = ctx.createLinearGradient(-8 * u * lx, 0, 8 * u * lx, 0);
    cg.addColorStop(0, hexMix('#f2ead8', '#4a4458', nk * .85)); cg.addColorStop(1, hexMix('#a89a80', '#1c1826', nk * .9));
    ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(-8 * u, 0); ctx.lineTo(8 * u, 0); ctx.ellipse(0, 0, 8 * u, 11 * u, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = hexMix('#c8102e', '#3a0e1e', nk * .8); ctx.fillRect(-8 * u, .2 * u, 16 * u, 2.2 * u);
    ctx.fillStyle = hexMix('#ffffff', '#8a8aa0', nk); ctx.font = `800 ${1.9 * u}px "Avenir Next", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.fillText('NIF', 0, 2 * u);
    ctx.restore();
    ctx.restore();
    say('ballon', x, y - 9 * s, 34);
  }

  // ---------- Udråb og easter eggs ----------
  const SAYS = {
    coach: ['Split-step!', 'Bøj knæene!', 'Én til – højere!', 'Fødderne først!', 'Sidste bold… måske.', 'Hvem har taget min fløjte?'],
    spiller: ['Puha!', 'Hvor mange er der tilbage?!', 'Er det pause snart?', 'Den var ude!'],
    ballon: ['Husk opvarmningen!', 'Jeg kan se jeres fodarbejde herfra!', 'Træning kl. 19 – kom til tiden!', 'Hvem har lånt min ketsjer?'],
    gry: ['Kom så, Hundebanden!', 'Følg efter mig!', 'Jeg bestemmer i dag!'],
    hund: ['Vov! Er der pølser?', 'Vov vov!', 'Jeg så et egern!'],
    slange: ['Ssssnart fremme?', 'Vent på mig-sss!'],
    laust: ['Ikke forbi mig!', 'Mor! Der er emojis i haven!', 'Byg flere tårne!'],
    monster: ['Grrr!', 'Vi vil ind i huset!', 'Er vi der snart?', 'Hvem har sat tårne op her?!'],
    'taarn:sej': ['For nemt.'], 'taarn:frys': ['Chill, mand.'], 'taarn:rig': ['Ka-ching!'], 'taarn:bang': ['BOOM!'],
    'taarn:kvalm': ['Undskyld, det var mig.'], 'taarn:hed': ['Er det varmt herinde?'], 'taarn:skor': ['Wiiiiii!'],
    ubaad: ['Hvem har ubåd 4?', 'Jeg melder mit kort!', 'Ilt på 20 %…', 'Mission klaret!'],
    musik: ['1987 – helt sikkert!', 'Det er da 90’erne!', 'Gæt årstallet!', 'Skru op!'],
    kurs: ['Bzz-bzz… til venstre!', 'Uret siger nord. Maven siger frokost.', 'Er vi gået forkert?'],
    havtaske: ['Lys? Jeg ER lyset.', 'Kom lidt nærmere…'],
    dennis: ['Rawr!', 'Undskyld… jeg nøs.']
  };
  const POOL = ['coach', 'coach', 'ballon', 'ballon', 'spiller', 'gry', 'hund', 'slange', 'laust', 'monster', 'monster', 'taarn:sej', 'taarn:rig', 'taarn:frys', 'taarn:kvalm', 'taarn:bang', 'ubaad', 'ubaad', 'musik', 'kurs', 'havtaske', 'dennis', 'dennis', 'dennis'];
  // Easter eggs: tryk på dem, der taler
  const EGG = {
    ballon: ['Godt slået! 🏸', '🏸', 10], coach: ['FLØJT! 20 armbøjninger!', '📣', 4], spiller: ['Hov, ikke kilde!', '💦', 6],
    gry: ['Se mig – vejrmøller!', '✨', 9], hund: ['VOV VOV!', '🦴', 5], slange: ['Sssssjovt!', '🐍', 3], laust: ['Laust redder dagen!', '⭐', 7],
    monster: ['Av! Okay, okay…', '💨', 6], ubaad: ['Opgave klaret!', '🏆', 6], musik: ['♪ Årets hit!', '🎵', 9], kurs: ['Bzz! Bzz! Du gik forkert.', '🧭', 4],
    havtaske: ['BØH!', '✨', 10], dennis: ['RAWR!', '🔥', 9], sol: ['Tidsrejse – et helt døgn!', '⏩', 3], maane: ['Godnat… og godmorgen!', '🌙', 3],
    'taarn:sej': ['Det var ingenting.', '😎', 8], 'taarn:bang': ['KA-BOOM!', '🤯', 8], 'taarn:frys': ['Brrr!', '❄️', 9], 'taarn:kvalm': ['Bvadr!', '🤢', 6],
    'taarn:hed': ['Hedebølge!', '🔥', 8], 'taarn:rig': ['Ka-ching ×10!', '💰', 10], 'taarn:skor': ['Nu drejer det!', '😵‍💫', 7]
  };
  let sayHere = {}, hitList = [], forced = null, eggs = [], timelapse = null;
  function say(key, x, y, r = 14) {
    const m = ctx.getTransform(); let k = dprQ, oy = 0;
    if (ctx === uwC) { k = uwK; oy = UWY; } else if (ctx === emC) { k = uwK * emCv.width / uwCv.width; oy = UWY; }
    const p = [(m.a * x + m.c * y + m.e) / k, (m.b * x + m.d * y + m.f) / k + oy, r * s];
    if (!sayHere[key]) sayHere[key] = p;
    hitList.push([key, p]);
  }
  function bubble(p, txt, e, dur, below) {
    const pop = e < .28 ? 1 + 2.4 * Math.pow(1 - e / .28, 2) * Math.sin(e / .28 * Math.PI) * .25 - (1 - e / .28) * .6 : 1;
    const a = clamp(e / .12, 0, 1) * clamp((dur - e) / .35, 0, 1); if (a <= 0) return;
    ctx.font = '650 13px "Avenir Next", system-ui, sans-serif';
    const w = ctx.measureText(txt).width + 18, h = 24;
    let bx = clamp(p[0], w / 2 + 6, W - w / 2 - 6), by = p[1] - 14 - h;
    if (below || by < 4) by = p[1] + 14;
    const up = by < p[1];
    ctx.save(); ctx.globalAlpha = a; ctx.translate(bx, by + h / 2); ctx.scale(pop, pop); ctx.translate(-bx, -(by + h / 2));
    ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
    ctx.fillStyle = 'rgba(255,253,246,.96)';
    rrect(bx - w / 2, by, w, h, 12); ctx.fill();
    const tx = clamp(p[0], bx - w / 2 + 12, bx + w / 2 - 12);
    ctx.beginPath(); if (up) { ctx.moveTo(tx - 5, by + h - 1); ctx.lineTo(tx + (p[0] - tx) * .5, by + h + 7); ctx.lineTo(tx + 5, by + h - 1); }
    else { ctx.moveTo(tx - 5, by + 1); ctx.lineTo(tx + (p[0] - tx) * .5, by - 7); ctx.lineTo(tx + 5, by + 1); } ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#2a1d30'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, bx, by + h / 2 + .5);
    ctx.textBaseline = 'alphabetic'; ctx.restore();
  }
  function speech(t) {
    ctx.setTransform(dprQ, 0, 0, dprQ, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    // effekter fra easter eggs
    eggs = eggs.filter(g => t - g.t < 3.2);
    for (const g of eggs) {
      const e = t - g.t, [ch, n] = [EGG[g.key][1], EGG[g.key][2]];
      for (let j = 0; j < n; j++) {
        const a = -Math.PI / 2 + (hash(j, g.seed) - .5) * 2.6, v = (50 + 90 * hash(j, g.seed + 1)) * s;
        const x = g.x + Math.cos(a) * v * e, y = g.y + Math.sin(a) * v * e + 60 * s * e * e;
        const al = clamp(1 - (e - 1.6) / 1.4, 0, 1) * clamp(e * 6, 0, 1); if (al <= 0) continue;
        ctx.globalAlpha = al; emoji(ch, x, y, (7 + 3 * hash(j, g.seed + 2)) * s, { rot: (hash(j, 5) - .5) * e * 3, a: al });
      }
      ctx.globalAlpha = 1;
    }
    const shown = [];
    if (forced && t - forced.t < 3 && sayHere[forced.key]) shown.push([sayHere[forced.key], forced.line, t - forced.t, 3]);
    else if (forced && forced.p && t - forced.t < 3) shown.push([forced.p, forced.line, t - forced.t, 3]);
    for (const [st, per, off] of [[0, 6.5, 0], [1, 6.5, 3.2]]) {
      const slot = Math.floor((t - off) / per), e = t - off - slot * per; if (e > 3.6) continue;
      const key = POOL[Math.floor(hash(slot, 71 + st) * POOL.length)];
      if (!sayHere[key] || (forced && forced.key === key && t - forced.t < 3)) continue;
      const L2 = SAYS[key]; shown.push([sayHere[key], L2[Math.floor(hash(slot, 75 + st) * L2.length)], e, 3.6]);
    }
    const ti = document.querySelector('.titel'), cr = cv.getBoundingClientRect(), tr = ti ? ti.getBoundingClientRect() : null;
    const inTitle = p => tr && p[1] - 40 < tr.bottom - cr.top + 4 && Math.abs(p[0] - (tr.left + tr.right) / 2 + cr.left) < 200;
    for (const [p, line, e, dur] of shown) {
      if (p[0] < -4 || p[0] > W + 4 || p[1] < 0 || p[1] > H) continue; // taleren er uden for billedet
      if (dur > 3.2 && inTitle(p)) continue;
      bubble(p, line, e, dur, inTitle(p));
    }
  }
  function eggAt(sx, sy, t) {
    let best = null, bd = 1e9;
    for (const [key, p] of hitList) { const d = Math.hypot(p[0] - sx, p[1] - sy); if (d < Math.max(p[2], 12) && d < bd && EGG[key]) { bd = d; best = [key, p]; } }
    if (!best) return false;
    const [key, p] = best;
    forced = { key, line: EGG[key][0], t, p };
    eggs.push({ key, t, x: p[0], y: p[1], seed: 90 + Math.floor(t * 10) % 50 });
    if ((key === 'sol' || key === 'maane') && !Q.has('hour')) timelapse = { t, h0: cphNow().hrs };
    return true;
  }


  function comet(t, P0, P1, P2, start, dur) {
    const k = (t - start) / dur; if (k < 0 || k > 1.25) return;
    const at = u => { u = clamp(u, 0, 1); const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c2 = u * u; return [a * P0[0] + b * P1[0] + c2 * P2[0], a * P0[1] + b * P1[1] + c2 * P2[1]]; };
    const ease = u => 1 - Math.pow(1 - clamp(u, 0, 1), 1.6);
    ctx.globalCompositeOperation = 'lighter';
    const head = ease(k), n = 48, fade = k > 1 ? clamp(1 - (k - 1) * 4, 0, 1) : 1;
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) for (let i = n; i > 0; i--) {
      const u0 = head - i * .008, u1 = head - (i - 1) * .008; if (u0 < 0) continue;
      const p0 = at(u0), p1 = at(u1), f = 1 - i / n;
      ctx.globalAlpha = f * f * fade * (pass ? .9 : .22);
      ctx.strokeStyle = pass ? (i < 10 ? '#fff6dc' : i < 26 ? '#ffc06a' : '#ff7aa8') : (i < 20 ? '#ffb060' : '#c060ff');
      ctx.lineWidth = (pass ? 1 + 3.2 * f : 6 + 16 * f) * s;
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
    }
    ctx.lineCap = 'butt';
    if (k > 1) return;
    const p = at(head), q = at(head - .01), ang = Math.atan2(p[1] - q[1], p[0] - q[0]);
    glow(ctx, p[0], p[1], 34 * s, '255,230,170', .8, 1);
    // Fjerbolden: kork forrest, fjerskørt bagud
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(ang); ctx.scale(1.7, 1.7); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = .6 * s;
    ctx.beginPath(); ctx.moveTo(-1 * s, -3 * s); ctx.lineTo(-13 * s, -7 * s); ctx.lineTo(-13 * s, 7 * s); ctx.lineTo(-1 * s, 3 * s); ctx.fill();
    ctx.strokeStyle = 'rgba(200,170,140,.8)';
    for (let k2 = -3; k2 <= 3; k2++) { ctx.beginPath(); ctx.moveTo(-1 * s, k2 * .8 * s); ctx.lineTo(-13 * s, k2 * 2.2 * s); ctx.stroke(); }
    ctx.fillStyle = '#ffcf6a'; ctx.beginPath(); ctx.arc(0, 0, 3.4 * s, -Math.PI / 2, Math.PI / 2); ctx.fill();
    ctx.restore();
    // Gnister
    for (let i = 0; i < 10; i++) {
      const u = head - hash(i, Math.floor(t * 8)) * .12, pp = at(u);
      glow(ctx, pp[0] + (hash(i, 3) - .5) * 20 * s, pp[1] + (hash(i, 7) - .5) * 20 * s + (head - u) * 300 * s, 3 * s, '255,220,150', .7 * (1 - (head - u) / .12), 1);
    }
  }

  function glitter(t) {
    ctx.globalCompositeOperation = 'lighter';
    const N = 260;
    for (let i = 0; i < N; i++) {
      const cyc = Math.floor(t * .7 + hash(i, 1) * 10);
      const f = Math.pow(hash(i, cyc), 1.5), y = yH + 1 * s + (yM - yH - 2 * s) * f;
      const spread = (12 + 220 * f) * s * (hash(i, cyc + 50) < .85 ? 1 : 2.6);
      const x = sunX + (hash(i, cyc + 9) - .5) * 2 * spread * (.4 + .6 * hash(i, cyc + 3));
      const life = fract(t * .7 + hash(i, 1) * 10), a = Math.sin(Math.PI * life) * (1 - Math.abs(x - sunX) / (spread * 1.1 + 1)) * (1 - f * .4);
      if (a < .03) continue;
      const len = (2 + 10 * f) * s * (.5 + hash(i, cyc + 5));
      ctx.globalAlpha = clamp(a, 0, 1) * .9; ctx.fillStyle = f < .3 ? '#fff4d6' : '#ffc89a';
      ctx.fillRect(x - len / 2, y, len, (.6 + f * .9) * s);
    }
  }

  function landLife(t) {
    // Vinduer, spejlinger og lyskegler
    ctx.globalCompositeOperation = 'lighter';
    G.windows.forEach(([x, y, k], i) => {
      const fl = .85 + .1 * Math.sin(t * 7 + i * 3) + .05 * Math.sin(t * 13 + i);
      glow(ctx, x, y, 16 * s * k, '255,190,100', .55 * fl * DN.lamp);
      // spejling i vandet
      const ry = yS + (yS - y) * .42;
      ctx.globalAlpha = .25 * fl * DN.lamp; ctx.fillStyle = '#ffc070';
      for (let j = 0; j < 4; j++) ctx.fillRect(x - (2 + Math.sin(t * 3 + j + i) * 1.5) * s, ry + j * 2.2 * s - 3 * s, (4 + Math.sin(t * 2 + j) * 2) * s, .8 * s);
    });
    glow(ctx, G.house.x + 4 * s, G.house.y, 60 * s, '255,170,90', .16 * DN.lamp);
    // Røg fra skorstenen
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 9; i++) {
      const life = fract(t * .09 + i / 9), x = G.chimney[0] + life * 26 * s + Math.sin(life * 6 + i) * 3 * s, y = G.chimney[1] - life * 46 * s;
      const r = (2 + life * 9) * s; ctx.globalAlpha = .22 * Math.sin(Math.PI * life);
      ctx.fillStyle = DN.wd > .5 ? '#e4e6ea' : DN.wn > .5 ? '#5a6078' : '#d9a3b8'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    // Flag
    const [fx, fy] = G.flag;
    ctx.globalAlpha = 1; ctx.fillStyle = '#c8102e';
    ctx.beginPath(); ctx.moveTo(fx, fy);
    for (let k = 0; k <= 8; k++) ctx.lineTo(fx + k * 2 * s, fy + Math.sin(t * 4 - k * .7) * k * .25 * s);
    for (let k = 8; k >= 0; k--) ctx.lineTo(fx + k * 2 * s, fy + 11 * s + Math.sin(t * 4 - k * .7) * k * .25 * s);
    ctx.fill();
    ctx.fillStyle = '#fff';
    const fyk = k => Math.sin(t * 4 - k * .7) * k * .25 * s;
    ctx.beginPath(); ctx.moveTo(fx + 5 * s, fy + fyk(2.5)); ctx.lineTo(fx + 7 * s, fy + fyk(3.5)); ctx.lineTo(fx + 7 * s, fy + 11 * s + fyk(3.5)); ctx.lineTo(fx + 5 * s, fy + 11 * s + fyk(2.5)); ctx.fill();
    ctx.beginPath(); ctx.moveTo(fx, fy + 4.5 * s); for (let k = 0; k <= 8; k++) ctx.lineTo(fx + k * 2 * s, fy + 4.5 * s + fyk(k)); for (let k = 8; k >= 0; k--) ctx.lineTo(fx + k * 2 * s, fy + 6.5 * s + fyk(k)); ctx.fill();

    defense(t);
    courtLife(t);
    nifSign(t);
    turntable(t);
    pack(t);
    trail(t);
    fireflies(t);
  }

  // ---------- Defend Munkemaen: emojis i scenens stil ----------
  // Hver emoji tegnes én gang som et lille "fysisk" objekt: lys oppefra, skygge nedefra, glimt og en natudgave.
  const EMO = {};
  const EMOFONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  function emoSprite(ch, night) {
    const key = ch + (night ? 'n' : '');
    if (EMO[key]) return EMO[key];
    const n = 112, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d');
    x.font = `${Math.round(n * .74)}px ${EMOFONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(ch, n / 2, n / 2 + n * .045);
    x.globalCompositeOperation = 'source-atop';
    let g = x.createRadialGradient(n * .38, n * .3, 0, n * .46, n * .42, n * .6);
    g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(.3, 'rgba(255,255,255,.05)'); g.addColorStop(.62, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(8,4,26,.55)');
    x.fillStyle = g; x.fillRect(0, 0, n, n);
    g = x.createLinearGradient(0, n * .45, 0, n * .95); g.addColorStop(0, 'rgba(12,6,30,0)'); g.addColorStop(1, 'rgba(12,6,30,.38)');
    x.fillStyle = g; x.fillRect(0, 0, n, n);
    x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.ellipse(n * .35, n * .25, n * .085, n * .045, -.6, 0, TAU); x.fill();
    if (night) { x.fillStyle = 'rgba(20,28,70,.34)'; x.fillRect(0, 0, n, n); }
    EMO[key] = c; return c;
  }
  function emoji(ch, x, y, r, o = {}) {
    const a = o.a === undefined ? 1 : o.a;
    if (o.ground !== undefined) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .38 * a; ctx.fillStyle = '#05030a'; ctx.beginPath(); ctx.ellipse(x, o.ground, r * .62, r * .16, 0, 0, TAU); ctx.fill(); }
    if (o.aura) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 2.4, o.aura, (o.auraA || .3) * a); }
    ctx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot); ctx.scale((o.sx || 1) * (o.flip ? -1 : 1), o.sy || 1);
    ctx.globalAlpha = a; ctx.drawImage(emoSprite(ch, false), -r, -r, 2 * r, 2 * r);
    if (DN.wn > .02) { ctx.globalAlpha = a * DN.wn; ctx.drawImage(emoSprite(ch, true), -r, -r, 2 * r, 2 * r); }
    ctx.restore();
    if (o.round !== false) { // kantlys fra solsiden
      const sd = x < sunX ? 0 : Math.PI;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * (.18 + .4 * DN.hor) * (1 - .6 * DN.wn);
      ctx.strokeStyle = DN.wd > .5 ? '#fff8e8' : '#ffc89a'; ctx.lineWidth = r * .1; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, y + r * .02, r * .72, sd - 1.05, sd + .55); ctx.stroke(); ctx.lineCap = 'butt';
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }

  // Tårnene fra spillet (navn, emoji, soklens farve, rækkevidde, skudtakt)
  const TOWERS = [
    { k: 'sej', ch: '😎', col: '#c98b45', R: 62, P: .55 }, { k: 'bang', ch: '🤯', col: '#8b8fa3', R: 58, P: 1.6 },
    { k: 'frys', ch: '🥶', col: '#5ec8f2', R: 58, P: .9 }, { k: 'kvalm', ch: '🤢', col: '#7ac74f', R: 56, P: 1.1 },
    { k: 'hed', ch: '🥵', col: '#ff7a3c', R: 34, P: 1.25 }, { k: 'rig', ch: '🤑', col: '#ffd23f', R: 58, P: .8 },
    { k: 'skor', ch: '🤪', col: '#b37aff', R: 58, P: .9 }];
  const MONSTERS = ['😡', '🤬', '💩', '😡', '🤡', '👻', '🥱', '😈', '🤓', '😡', '🧟', '🤥', '😱', '😤', '🤐'];
  function defenseGeo() {
    const r = G.route[2], len = r.L[r.L.length - 1], C = G.court;
    let d0 = 0; while (d0 < len) { const [x, y] = atLen(r.p, r.L, d0); if (x < VW * .36 && y < yS - 4 * s) break; d0 += 2 * s; }
    const d1 = len - 22 * s;
    const fr = [.13, .26, .38, .5, .62, .74, .86];
    G.def = { r, d0, d1, towers: TOWERS.map((T, i) => {
      const d = lerp(d0, d1, fr[i]), [x, y] = atLen(r.p, r.L, d), [x2, y2] = atLen(r.p, r.L, d + 4 * s);
      const nx = -(y2 - y), ny = x2 - x, nl = Math.hypot(nx, ny) || 1, side = i % 2 ? 1 : -1;
      const tx = x + nx / nl * 17 * s * side, ty = y + ny / nl * 17 * s * side + 3 * s;
      return { ...T, x: tx, y: ty, top: [tx, ty - 25 * s], R: T.R * s };
    }) };
  }
  // Monster k: emoji, start, fart og hvor langt det når (de fleste stoppes, nogle slipper ind)
  const GAP = 1.9;
  function mon(k) {
    const D = G.def, ch = k % 23 === 7 ? '📧' : MONSTERS[Math.floor(hash(k, 1) * MONSTERS.length)];
    const v = (ch === '😤' || ch === '🤬' ? 30 : ch === '💩' || ch === '🥱' ? 14 : 20 + 6 * hash(k, 2)) * s;
    const reach = hash(k, 3) < .12 ? 1.05 : .3 + .62 * hash(k, 4);
    const night = hash(k, 9) < .3 + .7 * Math.max(DN.wn, 1 - DN.wd);
    return { k, ch, t0: k * GAP, v, dd: lerp(D.d0, D.d1, reach), on: night, big: ch === '💩' ? 1.25 : ch === '📧' ? .8 : 1 };
  }
  function monAt(m, tt) {
    if (tt < m.t0 || !m.on) return null;
    const d = G.def.d0 + (tt - m.t0) * m.v; if (d > m.dd) return null;
    const [x, y] = atLen(G.def.r.p, G.def.r.L, Math.min(d, G.def.d1));
    return [x, y, d];
  }
  const hexMix = (a, b, t) => { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16), f = sh => Math.round(lerp((x >> sh) & 255, (y >> sh) & 255, clamp(t, 0, 1)));
    return '#' + ((1 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)).toString(16).slice(1); };
  function pedestal(T, t) {
    const { x, y } = T, u = s, w = 7.5 * u, h = 14 * u;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .4; ctx.fillStyle = '#05030a';
    ctx.beginPath(); ctx.ellipse(x + 2 * u, y + .5 * u, w * 1.5, 1.8 * u, 0, 0, TAU); ctx.fill();
    // sokkel: kampesten med farvet bånd
    const day = DN.wd, nt = DN.wn;
    const stoneL = hexMix(hexMix('#9a8490', '#c8c0b4', day), '#565a70', nt), stoneD = hexMix(hexMix('#3a2a3c', '#6e665e', day), '#1e1e2c', nt);
    let g = ctx.createLinearGradient(x - w, 0, x + w, 0);
    const lit = x < sunX ? [stoneD, stoneL] : [stoneL, stoneD];
    g.addColorStop(0, lit[0]); g.addColorStop(.7, lit[1]); g.addColorStop(1, hexMix(lit[1], '#000000', .3));
    ctx.globalAlpha = 1; ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x - w * .82, y - h); ctx.lineTo(x + w * .82, y - h); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = .35 * u;
    for (let k = 1; k < 5; k++) { const yy = y - k * h / 5; ctx.beginPath(); ctx.moveTo(x - w * (1 - k * .035), yy); ctx.lineTo(x + w * (1 - k * .035), yy); ctx.stroke();
      for (let j = 0; j < 3; j++) { const xx = x - w * .7 + ((j + (k % 2) * .5) / 2.5) * w * 1.4; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + h / 5); ctx.stroke(); } }
    // farvebånd og tinder
    ctx.fillStyle = T.col; ctx.globalAlpha = .92 - .35 * nt; ctx.fillRect(x - w * .86, y - h * .62, w * 1.72, 2.2 * u);
    ctx.globalAlpha = 1; ctx.fillStyle = lit[1];
    ctx.fillRect(x - w, y - h - 1.6 * u, w * 2, 1.8 * u);
    for (let j = 0; j < 3; j++) ctx.fillRect(x - w + j * w * .8, y - h - 3.6 * u, w * .42, 2.2 * u);
    if (nt > .1) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y - h * .55, 10 * u, T.col.replace('#', '').match(/../g).map(v => parseInt(v, 16)).join(','), .18 * nt); }
  }
  function defense(t) {
    if (!G.def) defenseGeo();
    const D = G.def;
    // Krystallen i det store tårn
    const [cx, cy] = G.tower.top;
    const pulse = .7 + .3 * Math.sin(t * 2.2);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, cx, cy, 30 * s, '140,200,255', .55 * pulse);
    glow(ctx, cx, cy, 7 * s, '220,240,255', .9, 1);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1; ctx.fillStyle = '#bfe6ff';
    ctx.beginPath(); ctx.moveTo(cx, cy - 5 * s); ctx.lineTo(cx + 3 * s, cy); ctx.lineTo(cx, cy + 5 * s); ctx.lineTo(cx - 3 * s, cy); ctx.fill();
    // Levende monstre lige nu
    const kNow = Math.floor(t / GAP), alive = [];
    for (let k = Math.max(0, kNow - 40); k <= kNow; k++) {
      const m = mon(k), p = monAt(m, t);
      if (p) alive.push({ m, p });
    }
    // Tårnene og deres skud
    const er = 9.5 * s;
    const fx = [];
    D.towers.forEach((T, i) => {
      pedestal(T, t);
      const [tx, ty] = T.top;
      // find mål ved skudtidspunkt
      const ph = hash(i, 17) * T.P;
      for (let n = 0; n < 2; n++) {
        const ts = (Math.floor((t - ph) / T.P) - n) * T.P + ph; if (ts < 0) continue;
        const ft = T.k === 'bang' ? .55 : T.k === 'kvalm' ? .5 : T.k === 'hed' ? 0 : .3;
        let best = null;
        for (let k = Math.max(0, Math.floor(ts / GAP) - 40); k <= Math.floor(ts / GAP); k++) {
          const m = mon(k), p = monAt(m, ts + ft);
          if (!p || Math.hypot(p[0] - tx, p[1] - ty) > T.R) continue;
          if (!best || p[2] > best.p[2]) best = { m, p };
        }
        if (!best && T.k !== 'hed') continue;
        fx.push({ T, ts, ft, tgt: best, n });
      }
      // tomgang: små tegn på hvert tårns evne
      const bob = Math.sin(t * 2 + i) * .8 * s;
      let aura = null;
      if (T.k === 'frys') aura = '150,220,255'; else if (T.k === 'hed') aura = '255,140,60'; else if (T.k === 'kvalm') aura = '140,230,90'; else if (T.k === 'skor') aura = '190,140,255'; else if (T.k === 'rig') aura = '255,215,90';
      emoji(T.ch, tx, ty + bob, er, { aura: aura || '255,230,180', auraA: .12 + .3 * DN.wn });
      say('taarn:' + T.k, tx, ty + bob - er, 11);
      ctx.globalCompositeOperation = 'lighter';
      if (T.k === 'sej' && fract(t * .23 + i * .3) < .08) { const e = fract(t * .23 + i * .3) / .08; glow(ctx, tx - 2.6 * s, ty - 1.4 * s + bob, (2 + 4 * Math.sin(Math.PI * e)) * s, '255,255,255', .9, 1); }
      if (T.k === 'frys') for (let j = 0; j < 5; j++) { const a = t * .8 + j * 1.26, rr = 10 * s; glow(ctx, tx + Math.cos(a) * rr, ty + Math.sin(a) * rr * .45 + bob, 1.6 * s, '220,245,255', .7, 1); }
      if (T.k === 'kvalm') for (let j = 0; j < 4; j++) { const e = fract(t * .5 + j / 4); ctx.globalAlpha = (1 - e) * .7; ctx.strokeStyle = '#9be86a'; ctx.lineWidth = .5 * s; ctx.beginPath(); ctx.arc(tx + Math.sin(j * 2 + t) * 4 * s, ty - er - e * 12 * s, (.8 + e * 1.4) * s, 0, TAU); ctx.stroke(); }
      if (T.k === 'bang') for (let j = 0; j < 3; j++) { const e = fract(t * .35 + j / 3); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = (1 - e) * .3; ctx.fillStyle = '#c8c4d0'; ctx.beginPath(); ctx.arc(tx + e * 6 * s, ty - er - e * 14 * s, (1.5 + e * 3) * s, 0, TAU); ctx.fill(); }
      if (T.k === 'skor') for (let j = 0; j < 3; j++) { const a = t * 3 + j * 2.1; ctx.globalCompositeOperation = 'lighter'; glow(ctx, tx + Math.cos(a) * 9 * s, ty - er * .9 + Math.sin(a) * 2.5 * s, 1.8 * s, '255,230,120', .85, 1); }
      if (T.k === 'rig') { const e = fract(t / 4.5 + .3); if (e < .35) { const q = e / .35; ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1 - q; ctx.fillStyle = '#ffd23f'; ctx.font = `700 ${6 * s}px "Avenir Next", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.fillText('+40', tx, ty - er - 4 * s - q * 12 * s); } }
      if (T.k === 'hed') for (let j = 0; j < 6; j++) { const e = fract(t * 1.6 + j / 6), xx = tx + (hash(j, 3) - .5) * 9 * s; ctx.globalCompositeOperation = 'lighter'; glow(ctx, xx, T.y - 2 * s - e * 7 * s, (2.2 - e * 1.6) * s, e < .5 ? '255,200,90' : '255,90,40', (1 - e) * .8, 1); }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    });
    // Monstrene (bagfra og frem)
    alive.sort((a, b) => a.p[1] - b.p[1]).forEach(({ m, p }) => {
      const [x, y] = p, hop = Math.abs(Math.sin((t - m.t0) * 7 + m.k)) * 2.4 * s, r = 8 * s * m.big;
      let rot = Math.sin((t - m.t0) * 7 + m.k) * .12, aura = null, a = 1;
      let frozen = false, burn = false, sick = false, dizzy = false;
      D.towers.forEach(T => { const dd = Math.hypot(T.top[0] - x, T.top[1] - y); if (dd < T.R) { if (T.k === 'frys') frozen = true; if (T.k === 'hed' && dd < T.R) burn = true; if (T.k === 'kvalm') sick = true; if (T.k === 'skor') dizzy = true; } });
      if (m.ch === '👻') { a = .72 + .2 * Math.sin(t * 3 + m.k); aura = '200,220,255'; }
      if (dizzy) rot += Math.sin(t * 9 + m.k) * .35;
      const yy = y - r - hop * (frozen ? .3 : 1) - (m.ch === '👻' ? 4 * s + Math.sin(t * 2 + m.k) * 2 * s : 0);
      emoji(m.ch, x, yy, r, { ground: y + .5 * s, rot, a, aura: aura || (DN.wn > .3 ? '255,190,120' : null), auraA: .18, round: m.ch !== '💩' && m.ch !== '👻' && m.ch !== '📧' && m.ch !== '🤡', flip: G.house.x < x });
      say('monster', x, yy - r, 10);
      ctx.globalCompositeOperation = 'lighter';
      if (frozen) { glow(ctx, x, yy, r * 1.4, '160,220,255', .3); for (let j = 0; j < 3; j++) glow(ctx, x + (hash(j, m.k) - .5) * r * 2, yy + (hash(j + 3, m.k) - .5) * r * 2, 1.2 * s, '230,250,255', .9, 1); }
      if (burn) for (let j = 0; j < 4; j++) { const e = fract(t * 2 + j / 4 + m.k * .1); glow(ctx, x + (hash(j, m.k + 5) - .5) * r * 1.4, yy + r * .6 - e * r * 1.6, (2 - e * 1.4) * s, e < .5 ? '255,200,90' : '255,80,40', (1 - e) * .8, 1); }
      if (sick) for (let j = 0; j < 2; j++) { const e = fract(t * .9 + j / 2 + m.k * .2); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = (1 - e) * .8; ctx.strokeStyle = '#8fe060'; ctx.lineWidth = .45 * s; ctx.beginPath(); ctx.arc(x + (j - .5) * r, yy - r - e * 8 * s, (.6 + e) * s, 0, TAU); ctx.stroke(); }
      if (dizzy) for (let j = 0; j < 3; j++) { const ang = t * 5 + j * 2.1; ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + Math.cos(ang) * r * 1.1, yy - r * 1.05 + Math.sin(ang) * r * .25, 1.5 * s, '255,235,140', .9, 1); }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    });
    // Skud og træffere
    fx.forEach(({ T, ts, ft, tgt }) => {
      const [tx, ty] = T.top, e = (t - ts) / Math.max(ft, .001);
      if (T.k === 'hed') { // ildring der pulserer ud
        const q = (t - ts) / .7; if (q < 0 || q > 1) return;
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - q) * .55; ctx.strokeStyle = '#ff8a3c'; ctx.lineWidth = (2.5 - q * 2) * s;
        ctx.beginPath(); ctx.ellipse(tx, T.y - 2 * s, T.R * q, T.R * q * .38, 0, 0, TAU); ctx.stroke(); return;
      }
      if (!tgt) return;
      const [hx, hy] = [tgt.p[0], tgt.p[1] - 8 * s * tgt.m.big];
      ctx.globalCompositeOperation = 'lighter';
      if (e >= 0 && e < 1) {
        const arc = T.k === 'bang' || T.k === 'kvalm' ? Math.sin(Math.PI * e) * 22 * s : Math.sin(Math.PI * e) * 4 * s;
        const bx = lerp(tx, hx, e), by = lerp(ty, hy, e) - arc;
        if (T.k === 'sej') { ctx.globalAlpha = .9; ctx.strokeStyle = '#ffe7b0'; ctx.lineWidth = .9 * s; const bx0 = lerp(tx, hx, Math.max(0, e - .18)), by0 = lerp(ty, hy, Math.max(0, e - .18)) - Math.sin(Math.PI * Math.max(0, e - .18)) * 4 * s; ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.lineTo(bx, by); ctx.stroke(); }
        else if (T.k === 'bang') { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = '#1a1a20'; ctx.beginPath(); ctx.arc(bx, by, 1.8 * s, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, bx - 1.5 * s, by, 4 * s, '255,170,80', .5, 1); }
        else if (T.k === 'frys') { glow(ctx, bx, by, 4 * s, '170,230,255', .9, 1); glow(ctx, lerp(tx, hx, e - .1), lerp(ty, hy, e - .1), 2.5 * s, '170,230,255', .4, 1); }
        else if (T.k === 'kvalm') { glow(ctx, bx, by, 4.5 * s, '150,235,90', .8, 1); }
        else if (T.k === 'rig') { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = '#ffcf3a'; ctx.beginPath(); ctx.ellipse(bx, by, 1.8 * s * Math.abs(Math.cos(t * 14)) + .3 * s, 1.8 * s, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, bx, by, 4 * s, '255,215,90', .5, 1); }
        else if (T.k === 'skor') { for (let j = 0; j < 3; j++) glow(ctx, bx + Math.cos(e * 14 + j * 2.1) * 2.5 * s, by + Math.sin(e * 14 + j * 2.1) * 2.5 * s, 1.6 * s, '210,160,255', .9, 1); }
      } else if (e >= 1 && t - ts - ft < .45) {
        const q = (t - ts - ft) / .45;
        if (T.k === 'bang') { glow(ctx, hx, hy, (8 + 18 * q) * s, '255,170,80', (1 - q) * .8); glow(ctx, hx, hy, 6 * s, '255,240,200', (1 - q), 1);
          ctx.globalCompositeOperation = 'source-over'; for (let j = 0; j < 5; j++) { const a = j * 1.26 + ts; ctx.globalAlpha = (1 - q) * .45; ctx.fillStyle = '#6a6470'; ctx.beginPath(); ctx.arc(hx + Math.cos(a) * q * 12 * s, hy + Math.sin(a) * q * 6 * s - q * 6 * s, (1.5 + q * 3) * s, 0, TAU); ctx.fill(); } }
        else if (T.k === 'kvalm') { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = (1 - q) * .35; ctx.fillStyle = '#7ac74f'; ctx.beginPath(); ctx.ellipse(hx, hy + 3 * s, (6 + 10 * q) * s, (3 + 4 * q) * s, 0, 0, TAU); ctx.fill(); }
        else glow(ctx, hx, hy, (4 + 8 * q) * s, T.k === 'frys' ? '190,240,255' : T.k === 'rig' ? '255,220,110' : T.k === 'skor' ? '210,160,255' : '255,235,190', (1 - q) * .8);
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    });
    // Monstre der netop er stoppet: stjernestøv og guld – eller slap ind ved døren
    for (let k = Math.max(0, kNow - 40); k <= kNow; k++) {
      const m = mon(k); if (!m.on) continue;
      const tDie = m.t0 + (m.dd - D.d0) / m.v, age = t - tDie; if (age < 0 || age > 1.3) continue;
      const [x, y] = atLen(D.r.p, D.r.L, Math.min(m.dd, D.d1)), yy = y - 8 * s;
      const e = age / 1.3;
      ctx.globalCompositeOperation = 'lighter';
      if (m.dd >= D.d1) { glow(ctx, x, yy, 14 * s, '255,120,90', (1 - e) * .6); continue; }
      for (let j = 0; j < 14; j++) {
        const a = hash(j, k) * TAU, sp = (8 + hash(j, k + 1) * 16) * s;
        glow(ctx, x + Math.cos(a) * sp * Math.sqrt(e), yy + Math.sin(a) * sp * Math.sqrt(e) + e * e * 10 * s, 2.6 * s, j % 3 ? '255,210,90' : '255,140,90', (1 - e) * .9, 1);
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = (1 - e); ctx.fillStyle = '#ffd23f';
      ctx.font = `700 ${5.5 * s}px "Avenir Next", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.fillText('+5', x, yy - 6 * s - e * 10 * s);
    }
    ctx.globalAlpha = 1;
    laust(t, alive);
  }
  function laust(t, alive) {
    // Laust (dreng med kappe og kasket) står vagt ved døren og hepper
    const x = G.house.x + 36 * s, y = G.left.yAt(G.house.x + 36 * s) + 2 * s, u = s * .85;
    const near = alive.some(a => a.p[2] > G.def.d1 - 70 * s);
    ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1);
    // kappe bag kroppen
    const fl = Math.sin(t * 3) * 1.2 * u;
    ctx.fillStyle = '#b3202e'; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath(); ctx.moveTo(-1.5 * u, -18.4 * u); ctx.quadraticCurveTo(-5 * u + fl, -10 * u, -6.5 * u + fl * 1.5, -6 * u); ctx.lineTo(-1 * u, -8 * u); ctx.closePath(); ctx.fill();
    person(0, 0, u, { jacket: '#2f6f3a', pants: '#2a3048', hair: '#6b4320', walk: 0, stride: 0,
      armA: near ? [-2.9 + Math.sin(t * 9) * .3, .2] : [-2.5, .6 + Math.sin(t * 2.5) * .3], armB: [.3, -.4] });
    // kasket
    ctx.fillStyle = '#2a5fb0'; const hy = -23 * u * .8 - 23 * u / 7.5 * .75;
    ctx.beginPath(); ctx.ellipse(0, hy - 1.4 * u, 1.75 * u, 1.05 * u, 0, Math.PI, TAU); ctx.fill(); ctx.fillRect(0, hy - 1.5 * u, 2.4 * u, .55 * u);
    ctx.restore();
    say('laust', x, y - 24 * s, 11);
  }
  // Dennis, dragen fra spillet, flyver forbi engang imellem
  function dennis(t) {
    const per = 70, k = Math.floor(t / per), e = (t - k * per - 20) / 16; if (e < 0 || e > 1) return;
    const x = lerp(VW * 1.08, -VW * .08, e), y = H * (.16 + .06 * hash(k, 3)) + Math.sin(e * 9) * 10 * s, r = 15 * s;
    const flap = Math.sin(t * 6);
    emoji('🐲', x, y, r, { sy: 1 + flap * .08, rot: Math.sin(t * 3) * .08, round: false, a: .95 }); say('dennis', x, y - r, 18);
    if (fract(t * .5) < .25) { const q = fract(t * .5) / .25; ctx.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 6; j++) glow(ctx, x - r * .9 - q * 22 * s - j * 3 * s, y + r * .2 + j * .8 * s, (3 + j) * s, j < 2 ? '255,230,140' : '255,110,50', (1 - q) * .7 * (1 - j / 7)); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  function courtLife(t) {
    const C = G.court, u = s;
    // Hallen inde i bakken: varmt indelys der altid er tændt, og lodrette lyskegler fra loftslamperne
    const Hl = G.hall;
    ctx.save(); caveMouth(ctx, Hl); ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, Hl.cx, Hl.fy - Hl.Hh * .45, Hl.hw * 1.3, '255,200,130', .12 + .3 * (1 - DN.wd) + .25 * DN.wn);
    if (DN.wn > .05) { ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = .2 * DN.wn; ctx.fillStyle = '#a86a34'; ctx.fillRect(Hl.cx - Hl.hw, Hl.fy - Hl.Hh, Hl.hw * 2, Hl.Hh + 4 * u); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter'; }
    G.lamps.forEach(([lx, ly], i) => {
      const g = ctx.createLinearGradient(0, ly, 0, C.front);
      g.addColorStop(0, 'rgba(255,248,220,.34)'); g.addColorStop(1, 'rgba(255,248,220,0)');
      ctx.globalAlpha = .75 + .05 * Math.sin(t * 40 + i);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(lx - 4 * u, ly); ctx.lineTo(lx + 4 * u, ly); ctx.lineTo(lx + 26 * u, C.front + 2 * u); ctx.lineTo(lx - 26 * u, C.front + 2 * u); ctx.closePath(); ctx.fill();
      glow(ctx, lx, ly, 18 * u, '255,245,210', .85, 1);
      for (let j = 0; j < 10; j++) {
        const f = fract(hash(j, i) + t * .05 * (1 + hash(j, 4))), mx = lx + (hash(j, 6) - .5) * 40 * u * f + Math.sin(t + j) * 3 * u, my = lerp(ly, C.front, f);
        glow(ctx, mx, my, 2 * u, '255,245,210', .5 * Math.sin(Math.PI * f), 1);
      }
    });
    ctx.restore(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, Hl.cx, Hl.fy + 2 * u, Hl.hw * 1.5, '255,190,110', .12 * (1 - DN.wd));
    // NIF Badminton-appen på storskærmen: øvelsesur, ringe og antal slag
    if (Hl.wall) {
      const { bwT, bwB } = Hl.wall, sw = 30 * u, sh2 = 15 * u, sx0 = Hl.cx - sw / 2, sy0 = bwT + 8.5 * u;
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.fillStyle = '#0c0c12'; rrect(sx0 - 1 * u, sy0 - 1 * u, sw + 2 * u, sh2 + 2 * u, 1.5 * u); ctx.fill();
      ctx.fillStyle = '#10261c'; ctx.fillRect(sx0, sy0, sw, sh2);
      const cyc = 40, q = fract(t / cyc), secs = Math.floor((1 - q) * cyc);
      const rc = [sx0 + 7 * u, sy0 + sh2 / 2];
      [['#c8102e', 5.2, q], ['#3ad07a', 3.8, fract(t / 90)], ['#ffd23f', 2.4, fract(t / 23)]].forEach(([col, rr, f]) => {
        ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1 * u; ctx.beginPath(); ctx.arc(rc[0], rc[1], rr * u, 0, TAU); ctx.stroke();
        ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(rc[0], rc[1], rr * u, -Math.PI / 2, -Math.PI / 2 + f * TAU); ctx.stroke();
      });
      ctx.fillStyle = '#e8fff0'; ctx.textAlign = 'left';
      ctx.font = `800 ${3 * u}px "Avenir Next", system-ui, sans-serif`; ctx.fillText('NIF · MULTIFEED', sx0 + 14 * u, sy0 + 4.4 * u);
      ctx.font = `800 ${5.6 * u}px "Avenir Next", system-ui, sans-serif`; ctx.fillText(`0:${String(secs).padStart(2, '0')}`, sx0 + 14 * u, sy0 + 10.4 * u);
      ctx.font = `600 ${2.6 * u}px "Avenir Next", system-ui, sans-serif`; ctx.fillStyle = '#9ad8b0'; ctx.fillText(`${Math.floor(t / 1.15) % 100} slag`, sx0 + 14 * u, sy0 + 13.6 * u);
      ctx.globalCompositeOperation = 'lighter'; glow(ctx, Hl.cx, sy0 + sh2 / 2, 28 * u, '120,255,170', .14);
    }
    // Coach Bang træner: fødeøvelse (multifeed) – træneren slår bolde fra kurven, spilleren slår igen
    const pA = [C.x - C.fw * .3, C.y + 9 * u], pB = [C.x + C.fw * .2, C.y + 7 * u];
    const per = 1.15, kf = Math.floor(t / per), ph = fract(t / per);
    const fly = .5, ret = .32;
    ctx.globalCompositeOperation = 'source-over';
    // bolde på gulvet bag træneren (de sidste 16 slag) og kurven
    for (let j = 1; j <= 16; j++) {
      const k = kf - j; if (k < 0) break;
      const lx = C.x + C.fw * (.12 + .3 * hash(k, 21)), ly = lerp(C.back, C.front, .15 + .8 * hash(k, 22));
      const landT = k * per + fly + ret; if (t < landT) continue;
      ctx.globalAlpha = .9; ctx.fillStyle = '#f4f2ec';
      ctx.save(); ctx.translate(lx, ly); ctx.rotate(hash(k, 23) * TAU);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(2.2 * u, -.9 * u); ctx.lineTo(2.2 * u, .9 * u); ctx.fill(); ctx.restore();
    }
    const bxk = pB[0] + 7 * u, byk = pB[1] - .5 * u;
    ctx.globalAlpha = 1; ctx.fillStyle = '#2a2a34'; ctx.beginPath(); ctx.moveTo(bxk - 3 * u, byk - 4 * u); ctx.lineTo(bxk + 3 * u, byk - 4 * u); ctx.lineTo(bxk + 2.4 * u, byk); ctx.lineTo(bxk - 2.4 * u, byk); ctx.fill();
    ctx.fillStyle = '#f6f4ee'; for (let j = 0; j < 9; j++) { ctx.beginPath(); ctx.arc(bxk - 2.4 * u + (j % 5) * 1.2 * u, byk - 4.2 * u - Math.floor(j / 5) * .9 * u, .75 * u, 0, TAU); ctx.fill(); }
    // rør med bolde og vandflaske ved bænken
    ctx.fillStyle = '#1f4fa0'; ctx.fillRect(C.x - C.bw / 2 - 2 * u, C.front - 1.2 * u, 1.2 * u, -5.5 * u); ctx.fillRect(C.x - C.bw / 2 - .4 * u, C.front - 1.2 * u, 1.2 * u, -5.5 * u);
    // kegler til fodarbejde på spillerens side
    for (const [fx, fy] of [[-.42, .25], [-.18, .25], [-.42, .85], [-.18, .85]]) {
      const cx2 = C.x + C.fw * fx, cy2 = lerp(C.back, C.front, fy);
      ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.moveTo(cx2 - 1.1 * u, cy2); ctx.lineTo(cx2 + 1.1 * u, cy2); ctx.lineTo(cx2, cy2 - 2.4 * u); ctx.fill();
    }
    // taktiktavle på stativ ved siden af banen
    const wbx = C.x + C.fw * .47, wby = C.back + 5 * u;
    ctx.strokeStyle = '#2a2a30'; ctx.lineWidth = .7 * u; ctx.beginPath(); ctx.moveTo(wbx - 5 * u, wby); ctx.lineTo(wbx - 3 * u, wby - 9 * u); ctx.moveTo(wbx + 5 * u, wby); ctx.lineTo(wbx + 3 * u, wby - 9 * u); ctx.stroke();
    ctx.fillStyle = hexMix(hexMix('#c8ccd0', '#f4f6f6', DN.wd), '#505870', DN.wn); ctx.fillRect(wbx - 7 * u, wby - 17 * u, 14 * u, 9 * u);
    ctx.strokeStyle = '#3a6ad0'; ctx.lineWidth = .35 * u; ctx.strokeRect(wbx - 5.5 * u, wby - 16 * u, 11 * u, 7 * u); ctx.beginPath(); ctx.moveTo(wbx, wby - 16 * u); ctx.lineTo(wbx, wby - 9 * u); ctx.stroke();
    ctx.strokeStyle = '#d23b4a'; ctx.beginPath(); ctx.moveTo(wbx - 4 * u, wby - 10 * u); ctx.quadraticCurveTo(wbx - 2 * u, wby - 15 * u, wbx + 3 * u, wby - 14 * u); ctx.stroke();
    ctx.fillStyle = '#d23b4a'; ctx.font = `700 ${2.6 * u}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.fillText('x', wbx + 3.4 * u, wby - 12.6 * u); ctx.fillText('o', wbx - 3.2 * u, wby - 10.6 * u);
    // spilleren og træneren (Coach Bang med kasket)
    const swingA = fract((t - fly) / per), swingB = ph;
    player(pA[0], pA[1], 1, swingA, t, { jacket: '#e8e6ea' }); say('spiller', pA[0], pA[1] - 26 * s, 11);
    player(pB[0], pB[1], -1, swingB < .16 ? swingB * .7 : 1, t + .5, { jacket: '#c8102e', hair: '#2a1a10', cap: '#141420', low: 1 }); say('coach', pB[0], pB[1] - 26 * s, 11);
    // Net
    ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = .7 * u;
    const nb = [C.x, C.back], nf = [C.x, C.front], nh = 10 * u;
    ctx.beginPath(); ctx.moveTo(nb[0], nb[1] - nh); ctx.lineTo(nf[0], nf[1] - nh); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = .4 * u;
    for (let k = 0; k <= 4; k++) { ctx.beginPath(); ctx.moveTo(C.x, lerp(nb[1], nf[1], k / 4) - nh); ctx.lineTo(C.x, lerp(nb[1], nf[1], k / 4) - nh * .45); ctx.stroke(); }
    ctx.strokeStyle = '#0e0716'; ctx.lineWidth = 1.2 * u;
    ctx.beginPath(); ctx.moveTo(nb[0], nb[1]); ctx.lineTo(nb[0], nb[1] - nh); ctx.moveTo(nf[0], nf[1]); ctx.lineTo(nf[0], nf[1] - nh); ctx.stroke();
    // Bolden: fødning (høj bue) og hjemslag (flad og hurtig) mod gulvet bag træneren
    const tt = t - kf * per;
    let from, to, e, hgt;
    const land = [C.x + C.fw * (.12 + .3 * hash(kf, 21)), lerp(C.back, C.front, .15 + .8 * hash(kf, 22))];
    if (tt < fly) { from = [pB[0] - 5 * u, pB[1] - 14 * u]; to = [pA[0] + 6 * u, pA[1] - 22 * u]; e = tt / fly; hgt = 26 * u; }
    else if (tt < fly + ret) { from = [pA[0] + 6 * u, pA[1] - 22 * u]; to = [land[0], land[1] - .5 * u]; e = (tt - fly) / ret; hgt = 4 * u; }
    else { from = null; }
    if (from) {
      const pos = ee => [lerp(from[0], to[0], ee), lerp(from[1], to[1], ee) - Math.sin(Math.PI * ee) * hgt];
      ctx.globalCompositeOperation = 'lighter';
      for (let j = 1; j < 8; j++) { const ee = e - j * .03; if (ee < 0) break; const q = pos(ee); glow(ctx, q[0], q[1], 3 * u, '255,255,240', .25 * (1 - j / 8)); }
      const q = pos(e); glow(ctx, q[0], q[1], 6 * u, '255,255,240', .9, 1);
    }
  }
  function nifSign(t) {
    // Oplyst klubskilt over hegnet: NÆSBY IF · BADMINTON med fjerbold
    const C = G.court, u = s, x = G.hall.cx, y = G.hall.fy - G.hall.Hh - 12 * u, w = 64 * u, h = 13 * u;
    const night = 1 - DN.wd, glowK = .25 + .75 * DN.lamp;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.strokeStyle = '#1a1a22'; ctx.lineWidth = 1 * u;
    ctx.beginPath(); ctx.moveTo(x - w * .38, y - h / 2); ctx.lineTo(x - w * .42, y - h / 2 - 9 * u); ctx.moveTo(x + w * .38, y - h / 2); ctx.lineTo(x + w * .42, y - h / 2 - 9 * u); ctx.stroke(); // hænger i rødder
    let g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    g.addColorStop(0, hexMix('#b8202e', '#5a1018', DN.wn)); g.addColorStop(1, hexMix('#7a1018', '#300810', DN.wn));
    ctx.fillStyle = g; rrect(x - w / 2, y - h / 2, w, h, 2 * u); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = .5 * u; rrect(x - w / 2 + 1 * u, y - h / 2 + 1 * u, w - 2 * u, h - 2 * u, 1.5 * u); ctx.stroke();
    // fjerbold-logo
    const lx = x - w / 2 + 8 * u, ly = y;
    ctx.save(); ctx.translate(lx + 1 * u, ly + 2.2 * u); ctx.rotate(-.75);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-1.1 * u, 1 * u); ctx.lineTo(-2.8 * u, 7 * u);
    for (let k = 0; k <= 4; k++) ctx.quadraticCurveTo(-2.8 * u + (k + .5) * 1.4 * u, 6.2 * u, -2.8 * u + (k + 1) * 1.4 * u, 7 * u);
    ctx.lineTo(1.1 * u, 1 * u); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(160,30,40,.7)'; ctx.lineWidth = .3 * u;
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(k * .4 * u, 1.2 * u); ctx.lineTo(k * 1.25 * u, 6.6 * u); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-2 * u, 4 * u); ctx.lineTo(2 * u, 4 * u); ctx.stroke();
    ctx.fillStyle = '#f2e6c8'; ctx.beginPath(); ctx.arc(0, .6 * u, 1.35 * u, Math.PI, TAU); ctx.lineTo(1.35 * u, 1.2 * u); ctx.lineTo(-1.35 * u, 1.2 * u); ctx.fill();
    ctx.restore();
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${5.4 * u}px "Avenir Next", system-ui, sans-serif`; ctx.fillText('NÆSBY IF', lx + 8 * u, y + .4 * u);
    ctx.font = `600 ${3.3 * u}px "Avenir Next", system-ui, sans-serif`; ctx.fillStyle = 'rgba(255,240,220,.92)'; ctx.fillText('BADMINTON · COACH BANG', lx + 8 * u, y + 4.6 * u);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, 50 * u, '255,90,90', .16 * night * glowK);
    ctx.globalAlpha = .25 * night * glowK; ctx.fillStyle = '#ff9a9a'; rrect(x - w / 2, y - h / 2, w, h, 2 * u); ctx.fill();
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  function player(x, y, dir, swing, t, o = {}) {
    // Badmintonspiller: lav, bred stilling; slaget starter med ketsjeren bag hovedet og slutter foran kroppen
    const u = s * .98, e = swing < .16 ? swing / .16 : 1;
    const wind = swing < .16 ? Math.sin(e * Math.PI) : 0;
    const a1 = lerp(-2.7, -5.45, smooth(e)) + wind * .3, a2 = lerp(-1.3, -.2, smooth(e)); // bag hovedet → over toppen → frem mod nettet
    const shuffle = Math.sin(t * 5) * .15;
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const low = o.low ? 1 : 0;
    person(0, 0, u, { stride: .18, walk: t * 5, legSpread: .32, knee: .45, crouch: .8, jacket: o.jacket || (dir > 0 ? '#e8e6ea' : '#2c5aa0'), pants: '#141420', hair: o.hair || (dir > 0 ? '#3a2412' : '#1a1210'),
      armA: low ? [lerp(.6, 1.9, smooth(e)), -.4] : [a1 + shuffle * .2, a2], armB: low ? [.5, -1.4] : [.9, -.9], racket: true, racketA: low ? lerp(-.4, .4, e) : lerp(.6, 0, e) });
    if (o.cap) { const H8 = 23 * u, head = H8 / 7.5, hy = -H8 * .8 - head * .75 + .8 * u; ctx.fillStyle = o.cap; ctx.beginPath(); ctx.ellipse(.15 * u, hy - head * .28, head * .47, head * .3, 0, Math.PI, TAU); ctx.fill(); ctx.fillRect(.1 * u, hy - head * .32, head * .75, head * .12); }
    ctx.restore();
  }

  function pack(t) {
    // Hundebanden: Gry (7 år) går forrest, Buller og ungerne følger (ræv, kanin, mus, slange).
    // På vej tilbage går de i et forreste spor, så de ikke klumper sammen, når de vender.
    const X = tt => VW * lerp(.045, .335, .5 - .5 * Math.cos(tt * .085));
    const V = tt => Math.sin(tt * .085);
    const crew = [['girl', 0], ['dog', 1.1], ['fox', 2.1], ['rabbit', 2.9], ['mouse', 3.6], ['snake', 4.2]];
    const lane = tt => smooth(clamp(.5 - V(tt) * 4, 0, 1)); // 0 = bagerste spor (mod højre), 1 = forreste
    // Pote-aftryk i sandet
    ctx.globalCompositeOperation = 'source-over';
    for (let j = 0; j < 16; j++) {
      const tt = t - .5 * j - .3, x = X(tt), y = yS - 3.5 * s + lane(tt) * 4 * s; const a = (1 - j / 16) * .4;
      ctx.globalAlpha = a; ctx.fillStyle = '#2a1636';
      ctx.beginPath(); ctx.ellipse(x, y + 1.6 * s + (j % 2) * 1 * s, 1.2 * s, .5 * s, 0, 0, TAU); ctx.fill();
    }
    const order = crew.map(([kind, delay]) => { const tt = t - delay * 1.6; return { kind, tt, ln: lane(tt) }; }).sort((a, b) => a.ln - b.ln);
    for (const c of order) {
      const x = X(c.tt), v = V(c.tt), sx = clamp(v * 6, -1, 1) || 1;
      critter(c.kind, x, yS - 3.5 * s + c.ln * 4 * s, sx, c.tt, Math.abs(v));
      const sk = { girl: ['gry', 20], dog: ['hund', 13], snake: ['slange', 6] }[c.kind]; if (sk) say(sk[0], x, yS - sk[1] * s, 10);
    }
  }

  function critter(kind, x, y, sx, t, sp) {
    const u = s * 1.45, run = t * (6 + 8 * sp);
    ctx.save(); ctx.translate(x, y); ctx.scale(sx, 1); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (kind === 'dog') { // Buller – en brun labrador i trav
      const b = Math.abs(Math.sin(run)) * .7 * u, col = '#2e1d14';
      ctx.strokeStyle = '#24160f'; legs4(u, run, [5.5 * u, -7 * u - b], [-6.5 * u, -7.6 * u - b], 7.4 * u, 1.35 * u, .55);
      ctx.fillStyle = col;
      // hale
      const wag = Math.sin(t * 14) * 1.6 * u;
      ctx.strokeStyle = col; ctx.lineWidth = 1.3 * u;
      ctx.beginPath(); ctx.moveTo(-8.6 * u, -9.4 * u - b); ctx.quadraticCurveTo(-12 * u, -10 * u - b + wag * .3, -13.5 * u, -12.5 * u - b + wag); ctx.stroke();
      // krop: ryg, bryst, bug og lår
      ctx.beginPath(); ctx.moveTo(-9 * u, -9.6 * u - b);
      ctx.bezierCurveTo(-6 * u, -11 * u - b, 2 * u, -11 * u - b, 5.5 * u, -10.8 * u - b);
      ctx.bezierCurveTo(7 * u, -11.5 * u - b, 7.8 * u, -13 * u - b, 8.6 * u, -14.4 * u - b); // nakke
      ctx.lineTo(10.6 * u, -12.6 * u - b);
      ctx.bezierCurveTo(10 * u, -9.5 * u - b, 9 * u, -7 * u - b, 7.6 * u, -6.4 * u - b);  // bryst
      ctx.bezierCurveTo(5 * u, -5.4 * u - b, 2 * u, -5.8 * u - b, -1 * u, -6.6 * u - b); // bug
      ctx.bezierCurveTo(-3.5 * u, -7.2 * u - b, -5 * u, -6.6 * u - b, -6.8 * u, -6 * u - b); // lår
      ctx.bezierCurveTo(-9.4 * u, -6.2 * u - b, -10 * u, -8.4 * u - b, -9 * u, -9.6 * u - b);
      ctx.fill();
      // hoved med snude og hængeøre
      ctx.beginPath(); ctx.ellipse(10.4 * u, -14.6 * u - b, 2.6 * u, 2.2 * u, .15, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(11.8 * u, -15.6 * u - b); ctx.quadraticCurveTo(14 * u, -15.3 * u - b, 14.8 * u, -14 * u - b); ctx.quadraticCurveTo(14.6 * u, -12.8 * u - b, 13.2 * u, -12.8 * u - b); ctx.lineTo(11 * u, -12.8 * u - b); ctx.fill();
      ctx.fillStyle = '#0d0806'; ctx.beginPath(); ctx.arc(14.6 * u, -14.4 * u - b, .55 * u, 0, TAU); ctx.fill();
      const flop = Math.sin(run + .8) * .25;
      ctx.fillStyle = '#20130c'; ctx.save(); ctx.translate(9.4 * u, -16 * u - b); ctx.rotate(.5 + flop);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-1.6 * u, 1.5 * u, -.6 * u, 3.6 * u); ctx.quadraticCurveTo(.8 * u, 3 * u, 1.2 * u, .4 * u); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#b01a2a'; ctx.beginPath(); ctx.ellipse(8.4 * u, -12.6 * u - b, .7 * u, 1.7 * u, .5, 0, TAU); ctx.fill(); // halsbånd
      rimStroke(.6 * u, () => { ctx.beginPath(); ctx.moveTo(-8.5 * u, -9.9 * u - b); ctx.bezierCurveTo(-6 * u, -11.1 * u - b, 2 * u, -11.1 * u - b, 5.5 * u, -10.9 * u - b); ctx.bezierCurveTo(7 * u, -11.6 * u - b, 7.8 * u, -13.1 * u - b, 8.6 * u, -14.5 * u - b); ctx.stroke();
        ctx.beginPath(); ctx.arc(10.4 * u, -14.6 * u - b, 2.6 * u, -2.4, -.6); ctx.stroke(); });
    } else if (kind === 'fox') {
      const b = Math.abs(Math.sin(run * 1.1)) * .5 * u, col = '#9a3e16';
      ctx.strokeStyle = '#140805'; legs4(u, run * 1.1, [3.2 * u, -4.4 * u - b], [-3.6 * u, -4.8 * u - b], 4.6 * u, .75 * u, .6);
      // busket hale
      const sw = Math.sin(t * 3) * .6 * u;
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-4.8 * u, -6.2 * u - b);
      ctx.bezierCurveTo(-8 * u, -7.4 * u - b, -11 * u, -6.6 * u - b + sw, -12.4 * u, -5 * u - b + sw);
      ctx.bezierCurveTo(-11 * u, -3.8 * u - b + sw, -8 * u, -4.2 * u - b, -4.6 * u, -5 * u - b); ctx.fill();
      ctx.fillStyle = '#efe2d2'; ctx.beginPath(); ctx.ellipse(-11.8 * u, -5 * u - b + sw, 1.1 * u, .8 * u, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-5 * u, -6.4 * u - b);
      ctx.bezierCurveTo(-2 * u, -7.3 * u - b, 2 * u, -7.2 * u - b, 4 * u, -6.8 * u - b);
      ctx.lineTo(5.6 * u, -8.4 * u - b); ctx.lineTo(6.4 * u, -6.6 * u - b);
      ctx.bezierCurveTo(5.4 * u, -4.4 * u - b, 2 * u, -3.8 * u - b, -1 * u, -4.2 * u - b);
      ctx.bezierCurveTo(-3.4 * u, -4.4 * u - b, -5.4 * u, -4.6 * u - b, -5 * u, -6.4 * u - b); ctx.fill();
      // hoved: spids snude og store ører
      ctx.beginPath(); ctx.moveTo(5 * u, -9 * u - b); ctx.lineTo(9.6 * u, -7.6 * u - b); ctx.lineTo(6.6 * u, -6.4 * u - b); ctx.lineTo(4.8 * u, -7 * u - b); ctx.fill();
      ctx.beginPath(); ctx.moveTo(5.2 * u, -8.6 * u - b); ctx.lineTo(5.4 * u, -11.6 * u - b); ctx.lineTo(6.6 * u, -8.8 * u - b); ctx.fill();
      ctx.beginPath(); ctx.moveTo(6.2 * u, -8.5 * u - b); ctx.lineTo(7.2 * u, -11.2 * u - b); ctx.lineTo(7.6 * u, -8.3 * u - b); ctx.fill();
      ctx.fillStyle = '#efe2d2'; ctx.beginPath(); ctx.moveTo(6.4 * u, -6.6 * u - b); ctx.lineTo(9.2 * u, -7.5 * u - b); ctx.lineTo(5.4 * u, -5.6 * u - b); ctx.fill();
      ctx.fillStyle = '#0a0505'; ctx.beginPath(); ctx.arc(9.5 * u, -7.7 * u - b, .35 * u, 0, TAU); ctx.fill();
      rimStroke(.5 * u, () => { ctx.beginPath(); ctx.moveTo(-4.6 * u, -6.6 * u - b); ctx.bezierCurveTo(-2 * u, -7.4 * u - b, 2 * u, -7.3 * u - b, 4 * u, -6.9 * u - b); ctx.lineTo(5.4 * u, -11.6 * u - b); ctx.stroke(); });
    } else if (kind === 'rabbit') {
      const ph = run * .8, hop = Math.max(0, Math.sin(ph)), up = hop * 3.6 * u, str = hop; // strakt i luften, sammenkrøbet på jorden
      const col = '#6e6268';
      ctx.fillStyle = col; ctx.strokeStyle = '#3a3036';
      // bagben
      ctx.lineWidth = 1.1 * u; ctx.beginPath(); ctx.moveTo(-2 * u, -3 * u - up); ctx.lineTo(-3.4 * u - str * 2 * u, -.4 * u - up * .3 + (1 - str) * .2 * u); ctx.lineTo(-1.2 * u - str * 3 * u, 0 - up * .2); ctx.stroke();
      ctx.lineWidth = .7 * u; ctx.beginPath(); ctx.moveTo(2.4 * u, -3 * u - up); ctx.lineTo(3 * u + str * 1.6 * u, -.2 * u - up * .4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3.6 * u, -4.4 * u - up);
      ctx.bezierCurveTo(-4.4 * u, -7.4 * u - up - str * u, 1 * u, -7.6 * u - up, 3 * u, -5.4 * u - up);
      ctx.bezierCurveTo(3.6 * u, -3.4 * u - up, 1 * u, -2.2 * u - up, -1.4 * u, -2.4 * u - up);
      ctx.bezierCurveTo(-3.4 * u, -2.6 * u - up, -3.4 * u, -3.2 * u - up, -3.6 * u, -4.4 * u - up); ctx.fill();
      ctx.beginPath(); ctx.ellipse(3.6 * u, -6.6 * u - up, 1.8 * u, 1.4 * u, .3, 0, TAU); ctx.fill();
      const ear = -.35 - str * .4;
      for (const [ox, a] of [[2.8, ear], [3.6, ear + .25]]) { ctx.save(); ctx.translate(ox * u, -7.6 * u - up); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, -2.6 * u, .75 * u, 2.7 * u, 0, 0, TAU); ctx.fill(); ctx.restore(); }
      ctx.fillStyle = '#e8e2e0'; ctx.beginPath(); ctx.arc(-3.8 * u, -4.6 * u - up, 1 * u, 0, TAU); ctx.fill();
      rimStroke(.45 * u, () => { ctx.beginPath(); ctx.moveTo(-3.6 * u, -4.6 * u - up); ctx.bezierCurveTo(-4.4 * u, -7.5 * u - up - str * u, 1 * u, -7.7 * u - up, 3 * u, -5.6 * u - up); ctx.stroke(); });
    } else if (kind === 'mouse') {
      const b = Math.abs(Math.sin(run * 1.6)) * .35 * u, col = '#5e5258';
      ctx.fillStyle = col; ctx.strokeStyle = col;
      ctx.beginPath(); ctx.moveTo(-2.6 * u, -1.2 * u - b); ctx.bezierCurveTo(-2.4 * u, -3.4 * u - b, 1.6 * u, -3.6 * u - b, 2.6 * u, -2 * u - b); ctx.lineTo(3.8 * u, -1.5 * u - b); ctx.lineTo(2.4 * u, -.6 * u - b); ctx.bezierCurveTo(.5 * u, -.2 * u - b, -2 * u, -.2 * u - b, -2.6 * u, -1.2 * u - b); ctx.fill();
      ctx.beginPath(); ctx.arc(1.6 * u, -3.1 * u - b, .8 * u, 0, TAU); ctx.fill();
      ctx.lineWidth = .35 * u; ctx.beginPath(); ctx.moveTo(-2.5 * u, -1.2 * u - b); ctx.bezierCurveTo(-4.5 * u, -1 * u, -5 * u, -2.6 * u + Math.sin(t * 9) * .6 * u, -7 * u, -1.8 * u + Math.sin(t * 9) * u); ctx.stroke();
      ctx.lineWidth = .4 * u; for (let k = 0; k < 2; k++) { const a = Math.sin(run * 1.6 + k * Math.PI) * .6; ctx.beginPath(); ctx.moveTo((k ? 1.4 : -1.4) * u, -.8 * u - b); ctx.lineTo((k ? 1.4 : -1.4) * u + Math.sin(a) * u, 0); ctx.stroke(); }
    } else if (kind === 'snake') {
      // tilspidset krop i S-bølger
      const pts = [];
      for (let k = 0; k <= 18; k++) pts.push([-k * .85 * u, -1 * u + Math.sin(run * .9 - k * .55) * 1.3 * u * Math.min(1, k / 3)]);
      for (let k = 0; k < 18; k++) { ctx.strokeStyle = mix('#3d6a2c', '#1f3a18', k / 18); ctx.lineWidth = (1.5 - k * .065) * u; ctx.beginPath(); ctx.moveTo(pts[k][0], pts[k][1]); ctx.lineTo(pts[k + 1][0], pts[k + 1][1]); ctx.stroke(); }
      ctx.fillStyle = '#3d6a2c'; ctx.beginPath(); ctx.ellipse(.9 * u, pts[0][1] - .2 * u, 1.4 * u, .9 * u, -.1, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#c8364a'; ctx.lineWidth = .25 * u; if (Math.sin(t * 6) > .3) { ctx.beginPath(); ctx.moveTo(2.2 * u, pts[0][1]); ctx.lineTo(3.4 * u, pts[0][1] - .3 * u); ctx.stroke(); }
    } else if (kind === 'girl') { // Gry vinker – og slår vejrmøller, når man trykker på hende
      const cw = forced && forced.key === 'gry' ? lastT - forced.t : -1, dur = 2.1;
      const look = { jacket: '#f08cbc', pants: '#e8c0a0', hair: '#f0d27a', child: 1, pony: 1, dress: '#f39ac6', glitter: t };
      if (cw >= 0 && cw < dur) {
        const q = cw / dur, ang = TAU * 2 * (q < .5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q)) * .999;
        const hipH = 23 * u * .74 * .47, lift = Math.abs(Math.sin(ang)) * 1.2 * u;
        ctx.save(); ctx.translate(0, -hipH - lift); ctx.rotate(ang); ctx.translate(0, hipH);
        person(0, 0, u * .74, { ...look, stride: 0, legSpread: .55, armA: [-2.55, .1], armB: [2.55, -.1] });
        ctx.restore();
      } else person(0, 0, u * .74, { ...look, walk: run * .85, stride: .5, wave: t });
    }
    ctx.restore();
  }

  // Menneske med rigtige proportioner (ca. 7½ hoved høj), knæ og albuer

  function trail(t) {
    // Den gyldne rute med en lysende puls der rejser hele vejen
    const total = G.route.reduce((a, r) => a + r.L[r.L.length - 1], 0);
    const head = fract(t / 38) * total;
    let off = 0;
    ctx.globalCompositeOperation = 'lighter';
    for (const r of G.route) {
      if (r.sea) { off += r.L[r.L.length - 1]; continue; }
      dots(r, off, head, t);
      off += r.L[r.L.length - 1];
    }
    // Kurs: rygsækkens lys, waypoint-ruder og vibrationsringe (Find-stil: to korte, pause)
    const F = G.forestTrail, len = F.L[F.L.length - 1], wk = (.5 - .5 * Math.cos(t * .05)) * len;
    const [wx, wy] = atLen(F.p, F.L, wk);
    [.3, .62, .86].forEach((f, i) => {
      const [px2, py2] = atLen(F.p, F.L, f * len);
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, px2, py2 - 6 * s, 9 * s, '120,230,255', .5 + .2 * Math.sin(t * 2 + i));
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .95; ctx.fillStyle = '#9feaff';
      ctx.beginPath(); ctx.moveTo(px2, py2 - 10 * s); ctx.lineTo(px2 + 2.6 * s, py2 - 6 * s); ctx.lineTo(px2, py2 - 2 * s); ctx.lineTo(px2 - 2.6 * s, py2 - 6 * s); ctx.fill();
    });
    const [wx2] = atLen(F.p, F.L, Math.min(len, wk + 3 * s)), dirW = Math.sin(t * .05) >= 0 ? (wx2 >= wx ? 1 : -1) : (wx2 >= wx ? -1 : 1);
    const uW = s * .82;
    ctx.save(); ctx.translate(wx, wy + 1 * s); ctx.scale(dirW, 1);
    ctx.fillStyle = '#3a4a2a'; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    rrect(-4.6 * uW, -18.5 * uW, 3.6 * uW, 7 * uW, 1 * uW); ctx.fill(); // rygsæk
    person(0, 0, uW, { walk: t * 3.2, stride: .45, jacket: '#2a5a8a', pants: '#2a2a30', hair: '#3a2818', armA: [.9, -1.6], armB: [-Math.sin(t * 3.2) * .4, -.3] });
    ctx.restore();
    const wristX = wx + dirW * 3.2 * uW, wristY = wy - 14.5 * uW; say('kurs', wx, wy - 20 * uW, 11);
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, wristX, wristY, 7 * s, '160,240,255', .9, 1);
    glow(ctx, wx + dirW * 6 * s, wy - 6 * s, 18 * s, '255,250,220', .12 * (1 - DN.wd)); // pandelampe-skær
    const hp = fract(t / 3.2);
    [0, .11].forEach(o => {
      const e = (hp - o) / .5; if (e < 0 || e > 1) return;
      ctx.globalAlpha = (1 - e) * .85; ctx.strokeStyle = '#a8f0ff'; ctx.lineWidth = 1.2 * s;
      ctx.beginPath(); ctx.ellipse(wristX, wristY, (3 + e * 18) * s, (3 + e * 18) * s * .82, 0, 0, TAU); ctx.stroke();
    });
    // Lille kompas ved stiens start
    const [cx, cy] = [F.p[0][0] + 14 * s, F.p[0][1] - 24 * s];
    ctx.globalAlpha = .7; ctx.strokeStyle = '#a8f0ff'; ctx.lineWidth = .8 * s;
    ctx.beginPath(); ctx.arc(cx, cy, 8 * s, 0, TAU); ctx.stroke();
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 6.5 * s, cy + Math.sin(a) * 6.5 * s); ctx.lineTo(cx + Math.cos(a) * 8 * s, cy + Math.sin(a) * 8 * s); ctx.stroke(); }
    const na = -Math.PI / 2 + Math.sin(t * .7) * .25;
    ctx.fillStyle = '#ff6b6b'; ctx.globalAlpha = .95;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(na) * 6 * s, cy + Math.sin(na) * 6 * s); ctx.lineTo(cx + Math.cos(na + 1.57) * 1.6 * s, cy + Math.sin(na + 1.57) * 1.6 * s); ctx.lineTo(cx + Math.cos(na - 1.57) * 1.6 * s, cy + Math.sin(na - 1.57) * 1.6 * s); ctx.fill();
    ctx.fillStyle = '#e8f6ff';
    ctx.beginPath(); ctx.moveTo(cx - Math.cos(na) * 6 * s, cy - Math.sin(na) * 6 * s); ctx.lineTo(cx + Math.cos(na + 1.57) * 1.6 * s, cy + Math.sin(na + 1.57) * 1.6 * s); ctx.lineTo(cx + Math.cos(na - 1.57) * 1.6 * s, cy + Math.sin(na - 1.57) * 1.6 * s); ctx.fill();
    glow(ctx, cx, cy, 14 * s, '160,240,255', .25);
  }

  function dots(r, off, head, t) {
    const len = r.L[r.L.length - 1], step = 8 * s, total = G.route.reduce((a, q) => a + q.L[q.L.length - 1], 0);
    for (let d = step * .5; d < len; d += step) {
      const [x, y] = atLen(r.p, r.L, d);
      let dd = head - (off + d); if (dd < 0) dd += total;
      const near = dd < 160 * s ? Math.pow(1 - dd / (160 * s), 2) : 0;
      ctx.globalAlpha = .45 + .55 * near; ctx.fillStyle = near > .3 ? '#fff2c0' : '#ffd54a';
      const rr = (1.1 + 1.2 * near) * s;
      ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill();
      if (near > .05) glow(ctx, x, y, 10 * s * near + 3 * s, '255,213,74', near * .7);
    }
    // Hovedet
    let hd = head - off;
    if (hd >= 0 && hd <= len) { const [x, y] = atLen(r.p, r.L, hd); glow(ctx, x, y, 26 * s, '255,220,120', .9, 1); }
  }

  function fireflies(t) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) {
      const zone = i % 3; // 0 eng, 1 skovbryn, 2 have
      const bx = zone === 0 ? VW * (.25 + hash(i) * .2) : zone === 1 ? VW * (.64 + hash(i) * .3) : VW * (.08 + hash(i) * .18);
      const prof = zone === 1 ? G.right : G.left;
      const by = Math.min(prof.yAt(bx) + (zone === 1 ? 20 : 8) * s + hash(i, 2) * 30 * s, yS - 6 * s);
      const x = bx + (noise1(t * .3 + i * 7, 1) - .5) * 40 * s, y = by + (noise1(t * .25 + i * 3, 2) - .5) * 22 * s;
      const blink = Math.pow(Math.max(0, Math.sin(t * (.8 + hash(i, 3)) + i * 2)), 6);
      glow(ctx, x, y, 7 * s, '210,255,120', blink * .9 * DN.lamp, 1);
    }
  }

  // ---------- Under vandet ----------
  function underwater(t, ox, oy) {
    jelly(t, VW * .56, yM + H * .13, 0);
    jelly(t + 3, VW * .87, yM + H * .09, 1);
    ray(t);
    fishSchool(t);
    turtle(t);
    // Rute under vandet (havkortets prikkede sti) og X
    let off = G.route[0].L[G.route[0].L.length - 1];
    const total = G.route.reduce((a, r) => a + r.L[r.L.length - 1], 0), head = fract(t / 38) * total;
    em();
    dots(G.route[1], off, head, t);
    const [xx, xy] = G.xmark;
    ctx.globalAlpha = .85; ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 1.8 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(xx - 4 * s, xy - 4 * s); ctx.lineTo(xx + 4 * s, xy + 4 * s); ctx.moveTo(xx + 4 * s, xy - 4 * s); ctx.lineTo(xx - 4 * s, xy + 4 * s); ctx.stroke(); ctx.lineCap = 'butt';
    // Skattens glød
    const { x: chx, y: chy } = G.chest;
    glow(ctx, chx, chy - 12 * s, 40 * s, '255,200,90', .45 + .15 * Math.sin(t * 2));
    for (let i = 0; i < 7; i++) {
      const ph = fract(t * .5 + hash(i, 9)), gx = chx + (hash(i, 2) - .5) * 30 * s, gy = chy - 10 * s - hash(i, 3) * 8 * s;
      const a = Math.pow(Math.sin(Math.PI * ph), 8);
      if (a > .02) { ctx.globalAlpha = a; ctx.strokeStyle = '#fff3c0'; ctx.lineWidth = .7 * s; const r = 5 * s * a; ctx.beginPath(); ctx.moveTo(gx - r, gy); ctx.lineTo(gx + r, gy); ctx.moveTo(gx, gy - r); ctx.lineTo(gx, gy + r); ctx.stroke(); glow(ctx, gx, gy, 6 * s, '255,240,180', a); }
    }
    uw();
    submarine(t);
    crewMission(t);
    pingFx(t);
    angler(t, VW * .935, H * .87);
    kelp(t);
    bubbles(t);
  }

  // Tryk i vandet: trykbølge (brydes i shaderen), lysende plankton, boblesky og fisk der flygter
  function flee(x, y, t) {
    let ax = 0, ay = 0, k = 0;
    for (const c of clicks) {
      if (c.kind !== 'ping') continue; const age = t - c.t; if (age < 0 || age > 6) continue;
      const dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy) + 1, reach = 150 * s;
      if (d > reach * 1.4) continue;
      const push = Math.min(1, age * 3) * Math.exp(-age * .55) * (1 - d / (reach * 1.4)) * 70 * s;
      ax += dx / d * push; ay += dy / d * push * .6; k = Math.max(k, push / (70 * s));
    }
    return k ? [ax, ay, k] : null;
  }
  function pingFx(t) {
    for (const c of clicks) {
      if (c.kind !== 'ping') continue; const age = t - c.t; if (age < 0 || age > 5) continue;
      const front = age * 170 * s, fade = Math.exp(-age * .9);
      // lysende plankton tænder i bølgefronten
      em(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, c.x, c.y, (30 + 40 * age) * s, '140,240,255', Math.max(0, .55 - age * .5));
      for (let j = 0; j < 110; j++) {
        const a = hash(j, 61) * TAU, rr = front * (.82 + .3 * hash(j, 62)), tw = .5 + .5 * Math.sin(t * 9 + j);
        const x = c.x + Math.cos(a) * rr, y = c.y + Math.sin(a) * rr * .8; if (y < yM + 2 * s) continue;
        glow(ctx, x, y, (5 + hash(j, 63) * 7) * s, j % 4 ? '120,240,255' : '200,160,255', Math.min(1, fade * tw * 1.6)); glow(ctx, x, y, 1.6 * s, '230,255,255', fade * tw, 1);
      }
      ctx.globalAlpha = fade * .5; ctx.strokeStyle = 'rgba(120,230,255,.5)'; ctx.lineWidth = 9 * s;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, front, front * .8, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      // ringe (svage, nu kun som kant på bølgen)
      uw(); ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = fade * .35; ctx.strokeStyle = '#bff6ff'; ctx.lineWidth = (1 + age) * s;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, front, front * .8, 0, 0, TAU); ctx.stroke();
      // boblesky der vrikker op mod overfladen
      for (let j = 0; j < 46; j++) {
        const st = hash(j, 64) * .5, e = age - st; if (e < 0) continue;
        const sp = (40 + 70 * hash(j, 65)) * s, r = (.8 + 2.8 * hash(j, 66)) * s * (1 + e * .15);
        const x = c.x + (hash(j, 67) - .5) * 40 * s + Math.sin(e * 6 + j) * 3 * s + (hash(j, 68) - .5) * e * 20 * s;
        const y = c.y - e * sp; if (y < yM + 1 * s) { // springer ved overfladen
          const pe = (yM - (c.y - e * sp)) / sp; if (pe > .5) continue;
          const q = pe / .5; ctx.globalAlpha = (1 - q) * .7; ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = .6 * s;
          ctx.beginPath(); ctx.ellipse(x, yM, r * (1 + q * 5), r * (1 + q * 5) * .25, 0, 0, TAU); ctx.stroke();
          ctx.fillStyle = '#e8fbff'; for (let d = 0; d < 3; d++) { ctx.beginPath(); ctx.arc(x + (d - 1) * r * 2 * q, yM - Math.sin(Math.PI * q) * (4 + d * 2) * s, .6 * s, 0, TAU); ctx.fill(); }
          continue;
        }
        ctx.globalAlpha = .65 * Math.min(1, e * 4); ctx.strokeStyle = '#dff8ff'; ctx.lineWidth = .55 * s;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(x - r * .35, y - r * .35, r * .28, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
  // Ekspeditionen: missionskort i vandet, som sonaren finder, og nummererede etaper langs ruten
  function crewMission(t) {
    const S = G.sub; if (!S) return;
    uw(); say('ubaad', S.x, S.y - 22 * s, 36);
    const suits = [['#e8559a', '#fbd0e4'], ['#3a7ad8', '#cfe0fb'], ['#3aa85a', '#d2f0d8'], ['#e8b830', '#fbefc8'], ['#20242c', '#9aa4b4']];
    const per = 5.5, ph = fract(t / per), R = 10 * s + ph * H * .42;
    for (let i = 0; i < 6; i++) {
      const cx = VW * (.48 + .4 * (i + hash(i, 41) * .6) / 6) + Math.sin(t * .11 + i * 2) * 26 * s, cy = yM + H * (.045 + .1 * hash(i, 42)) + Math.sin(t * .17 + i) * 8 * s;
      const su = suits[i % 5], num = i % 5 === 4 ? 1 + (i % 4) : 1 + Math.floor(hash(i, 43) * 9);
      const d = Math.hypot(cx - S.x, cy - S.y), hit = Math.max(0, 1 - Math.abs(d - R) / (26 * s)) * (ph < .9 ? 1 : 0);
      const seen = clamp(1 - (ph * H * .42 + 10 * s - d) / (H * .25), 0, 1) * (R > d ? 1 : 0);
      const rot = Math.sin(t * .3 + i * 1.7) * .45, w = 11 * s, h = 15.5 * s;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(Math.cos(t * .4 + i) * .3 + .7, 1);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .82;
      ctx.fillStyle = '#f4efe2'; rrect(-w / 2, -h / 2, w, h, 1.3 * s); ctx.fill();
      ctx.fillStyle = su[0]; rrect(-w / 2 + .8 * s, -h / 2 + .8 * s, w - 1.6 * s, h - 1.6 * s, 1 * s); ctx.fill();
      ctx.fillStyle = su[1]; ctx.font = `800 ${7.4 * s}px "Avenir Next", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.fillText(num, 0, 2.6 * s);
      if (i % 5 === 4) { ctx.fillStyle = su[1]; ctx.beginPath(); ctx.ellipse(0, -4.6 * s, 2.8 * s, 1.1 * s, 0, 0, TAU); ctx.fill(); } // ubådskort (trumf)
      ctx.restore();
      if (hit > .02 || seen > .02) {
        em(); const k = Math.max(hit, seen * .5);
        glow(ctx, cx, cy, 16 * s, '160,240,255', k * .7);
        // opgavebrik ved kortet
        uw(); ctx.globalAlpha = k; ctx.fillStyle = '#e8f6ff'; ctx.beginPath(); ctx.arc(cx + 6 * s, cy - 7 * s, 2.8 * s, 0, TAU); ctx.fill();
        ctx.fillStyle = '#1a3a5a'; ctx.font = `800 ${3.4 * s}px "Avenir Next", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.fillText(['1', '2', '3', 'Ω', '>', '>>'][i], cx + 6 * s, cy - 5.8 * s);
        ctx.globalAlpha = 1;
      }
    }
    // etaper langs dykkeruten: bøjer med numre, guld på dem der er klaret
    const r = G.route[1], len = r.L[r.L.length - 1], done = Math.floor(t / 9) % 7;
    for (let k = 1; k <= 6; k++) {
      const [bx, by] = atLen(r.p, r.L, len * k / 7);
      uw(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .9;
      ctx.fillStyle = k <= done ? '#ffd23f' : '#d8e8f0'; ctx.beginPath(); ctx.arc(bx, by, 5 * s, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(20,40,60,.7)'; ctx.lineWidth = .6 * s; ctx.stroke();
      ctx.fillStyle = '#1a2a3a'; ctx.font = `800 ${5.6 * s}px "Avenir Next", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.fillText(k, bx, by + 2 * s);
      if (k === done + 1) { em(); glow(ctx, bx, by, 12 * s, '255,220,120', .5 + .3 * Math.sin(t * 3)); }
    }
    uw(); ctx.globalAlpha = 1;
  }
  function jelly(t, x, y, k) {
    x += Math.sin(t * .13 + k) * 30 * s; y += Math.sin(t * .21 + k * 2) * 16 * s - fract(t * .02 + k * .5) * 0;
    const p = Math.sin(t * 1.6 + k), r = 9 * s * (1 + .08 * p), col = k ? '255,140,220' : '170,150,255';
    em();
    glow(ctx, x, y, r * 4, col, .3);
    ctx.globalAlpha = .55; ctx.fillStyle = `rgba(${col},.55)`;
    ctx.beginPath(); ctx.ellipse(x, y, r * (1 - .1 * p), r * .75 * (1 + .1 * p), 0, Math.PI, TAU); ctx.quadraticCurveTo(x, y + r * .25, x - r * (1 - .1 * p), y); ctx.fill();
    ctx.strokeStyle = `rgba(${col},.45)`; ctx.lineWidth = .7 * s;
    for (let j = 0; j < 6; j++) { const sx = x - r * .7 + j * r * .28; ctx.beginPath(); ctx.moveTo(sx, y); for (let q = 1; q <= 6; q++) ctx.lineTo(sx + Math.sin(t * 2 + j + q * .8) * 2 * s, y + q * 4 * s); ctx.stroke(); }
    uw();
  }

  function fishSchool(t) {
    const T = tt => [VW * (.47 + .2 * Math.sin(tt * .09)), yM + H * (.13 + .05 * Math.sin(tt * .23))];
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 34; i++) {
      const lag = i * .045 + hash(i, 1) * .3, tt = t - lag, [cx, cy] = T(tt), [nx] = T(tt + .1);
      const ox = (hash(i, 2) - .5) * 70 * s + Math.sin(t * .8 + i) * 5 * s, oy = (hash(i, 3) - .5) * 30 * s + Math.cos(t * .9 + i) * 3 * s;
      let x = cx + ox, y = cy + oy, dir = Math.sign(nx - cx) || 1;
      const fl = flee(x, y, t); if (fl) { x += fl[0]; y += fl[1]; if (fl[2] > .3) dir = Math.sign(fl[0]) || dir; }
      const L2 = (4 + hash(i, 4) * 2.5) * s;
      ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
      ctx.globalAlpha = .9;
      const g = ctx.createLinearGradient(0, -L2 * .4, 0, L2 * .4);
      g.addColorStop(0, '#d9f3ff'); g.addColorStop(.5, '#7fb4cc'); g.addColorStop(1, '#3a6680');
      ctx.fillStyle = g;
      const wag = Math.sin(t * 12 + i) * .3 * L2;
      ctx.beginPath(); ctx.moveTo(L2, 0);
      ctx.bezierCurveTo(L2 * .7, -L2 * .36, -L2 * .3, -L2 * .34, -L2 * .85, -L2 * .08 + wag * .3);
      ctx.lineTo(-L2 * 1.35, -L2 * .4 + wag); ctx.lineTo(-L2 * 1.15, wag * .9); ctx.lineTo(-L2 * 1.35, L2 * .36 + wag);
      ctx.lineTo(-L2 * .85, L2 * .08 + wag * .3);
      ctx.bezierCurveTo(-L2 * .3, L2 * .3, L2 * .7, L2 * .3, L2, 0); ctx.fill();
      ctx.fillStyle = 'rgba(30,60,80,.75)'; ctx.beginPath(); ctx.moveTo(L2 * .9, -L2 * .08); ctx.bezierCurveTo(L2 * .5, -L2 * .34, -L2 * .4, -L2 * .3, -L2 * .9, -L2 * .05 + wag * .3); ctx.bezierCurveTo(-L2 * .3, -L2 * .16, L2 * .4, -L2 * .16, L2 * .9, -L2 * .08); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-L2 * .05, -L2 * .3); ctx.lineTo(-L2 * .3, -L2 * .5); ctx.lineTo(-L2 * .4, -L2 * .26); ctx.fill();
      ctx.fillStyle = '#0a1016'; ctx.beginPath(); ctx.arc(L2 * .7, -L2 * .05, L2 * .07, 0, TAU); ctx.fill();
      ctx.restore();
      if (hash(i, Math.floor(t * 2)) > .8) { em(); glow(ctx, x, y - L2 * .1, L2 * 1.6, '220,250,255', .5); uw(); }
    }
  }

  function submarine(t) {
    const w = .044, x = VW * (.55 + .2 * Math.sin(t * w)), dirv = Math.cos(t * w), sx = clamp(dirv * 5, -1, 1);
    const y = yM + H * .175 + Math.sin(t * .7) * 5 * s, sc = 92 * s / 150;
    // Sonar: svag, spredt puls i vandet
    em();
    const per = 5.5, ph = fract(t / per);
    for (const o of [0, .12]) {
      const e = ph - o; if (e < 0) continue;
      ctx.globalAlpha = Math.pow(1 - e, 3) * .16; ctx.strokeStyle = '#bfe8ff'; ctx.lineWidth = (1 + e * 5) * s;
      ctx.beginPath(); ctx.arc(x, y, 10 * s + e * H * .42, 0, TAU); ctx.stroke();
    }

    // Lygtekegle med partikler i lyset
    const hx = x + sx * 78 * sc;
    const BL = 260 * s, g = ctx.createRadialGradient(hx, y, 0, hx, y, BL);
    g.addColorStop(0, 'rgba(255,250,225,.30)'); g.addColorStop(.3, 'rgba(230,245,230,.11)'); g.addColorStop(.65, 'rgba(200,235,230,.03)'); g.addColorStop(1, 'rgba(200,235,230,0)');
    ctx.fillStyle = g;
    for (const [a0, a1, al] of [[-.12, .18, 1], [-.2, .28, .5], [-.3, .4, .25]]) {
      ctx.globalAlpha = al; ctx.beginPath(); ctx.moveTo(hx, y + 1 * s);
      for (let k = 0; k <= 8; k++) { const a = lerp(a0, a1, k / 8); ctx.lineTo(hx + sx * Math.cos(a) * BL, y + Math.sin(a) * BL); }
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(255,255,240,.7)';
    for (let k = 0; k < 60; k++) { const d = fract(hash(k, 3) + t * .02 * (.5 + hash(k, 4))), a = lerp(-.12, .2, hash(k, 5)), r = d * BL * .8;
      const pxp = hx + sx * Math.cos(a) * r, pyp = y + Math.sin(a) * r + Math.sin(t + k) * 2 * s; ctx.globalAlpha = (1 - d) * .6; ctx.fillRect(pxp, pyp, .9 * s, .9 * s); }
    glow(ctx, hx, y + 1 * s, 12 * s, '255,250,225', .9, 1);
    // Skroget
    uw();
    ctx.save(); ctx.translate(x, y); ctx.scale(sc * sx, sc); ctx.rotate(.04 * Math.sin(t * 1.1));
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    // skrue med kappe
    const ang = t * 9;
    ctx.fillStyle = '#3a3a3e'; ctx.fillRect(-88, -3, 14, 6);
    for (let k = 0; k < 4; k++) { const a = ang + k * Math.PI / 2, bl = Math.sin(a) * 15; ctx.fillStyle = Math.cos(a) > 0 ? '#9a8a60' : '#5a5040'; ctx.beginPath(); ctx.ellipse(-90, bl / 2, 2.6, Math.abs(bl) / 2 + .5, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#4a4a50'; ctx.beginPath(); ctx.ellipse(-90, 0, 3, 3, 0, 0, TAU); ctx.fill();
    // ror og finner
    let hg = ctx.createLinearGradient(0, -26, 0, 26); hg.addColorStop(0, '#d8a030'); hg.addColorStop(1, '#6a4410');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.moveTo(-62, -6); ctx.lineTo(-80, -24); ctx.lineTo(-84, -22); ctx.lineTo(-78, 0); ctx.lineTo(-84, 22); ctx.lineTo(-80, 24); ctx.lineTo(-62, 8); ctx.fill();
    // periskop
    ctx.strokeStyle = '#4a4a4e'; ctx.lineWidth = 3.4; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(8, -42); ctx.lineTo(8, -63); ctx.lineTo(20, -63); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(7, -42); ctx.lineTo(7, -62); ctx.stroke();
    ctx.fillStyle = '#9ad0e0'; ctx.fillRect(19, -65.5, 2.4, 5);
    // tårn
    hg = ctx.createLinearGradient(0, -48, 0, -20); hg.addColorStop(0, '#f4c440'); hg.addColorStop(.6, '#c88a18'); hg.addColorStop(1, '#7a4c0c');
    ctx.fillStyle = hg; rrect(-26, -47, 48, 27, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(60,36,6,.6)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#6a4a14'; ctx.beginPath(); ctx.ellipse(-2, -47, 12, 2.6, 0, 0, TAU); ctx.fill(); // luge
    ctx.strokeStyle = '#7a5418'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-6, -50); ctx.lineTo(2, -50); ctx.stroke();
    // skrog: cylinder-skygge
    hg = ctx.createLinearGradient(0, -28, 0, 28);
    hg.addColorStop(0, '#fbe28a'); hg.addColorStop(.18, '#f2be3a'); hg.addColorStop(.5, '#cf8e1a'); hg.addColorStop(.8, '#7a4a0c'); hg.addColorStop(1, '#3e2606');
    ctx.fillStyle = hg; rrect(-72, -28, 150, 56, 28); ctx.fill();
    ctx.save(); rrect(-72, -28, 150, 56, 28); ctx.clip();
    // pladesømme og nitter
    ctx.strokeStyle = 'rgba(70,40,6,.55)'; ctx.lineWidth = .9;
    for (const sx2 of [-44, -14, 18, 48]) { ctx.beginPath(); ctx.moveTo(sx2, -28); ctx.quadraticCurveTo(sx2 + 4, 0, sx2, 28); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-72, 10); ctx.lineTo(78, 10); ctx.stroke();
    ctx.fillStyle = 'rgba(255,240,180,.55)';
    for (const sx2 of [-44, -14, 18, 48]) for (let k = -5; k <= 5; k++) { ctx.beginPath(); ctx.arc(sx2 + 3 - Math.abs(k) * .4 + 1.5, k * 4.8, .8, 0, TAU); ctx.fill(); }
    // slid, rust og begroning
    for (let k = 0; k < 70; k++) { const rx = -70 + hash(k, 11) * 146, ry = -26 + hash(k, 12) * 52, rr2 = .6 + hash(k, 13) * 2.4;
      ctx.fillStyle = hash(k, 14) < .55 ? 'rgba(110,50,10,.35)' : 'rgba(40,70,40,.35)'; ctx.beginPath(); ctx.ellipse(rx, ry, rr2 * 1.6, rr2, 0, 0, TAU); ctx.fill(); }
    // rindende rust under koøjerne
    ctx.strokeStyle = 'rgba(100,50,10,.4)'; ctx.lineWidth = 1.4;
    for (let k = 0; k < 4; k++) { const px2 = -44 + k * 27; ctx.beginPath(); ctx.moveTo(px2 - 2, 12); ctx.lineTo(px2 - 2.5, 24); ctx.moveTo(px2 + 3, 12); ctx.lineTo(px2 + 3, 20); ctx.stroke(); }
    // refleks fra overfladen
    ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createLinearGradient(0, -28, 0, -10); rg.addColorStop(0, 'rgba(160,230,240,.35)'); rg.addColorStop(1, 'rgba(160,230,240,0)');
    ctx.fillStyle = rg; ctx.fillRect(-72, -28, 150, 18);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    // næse-lygte og koøjer
    ctx.fillStyle = '#3a2a10'; ctx.beginPath(); ctx.ellipse(76, 0, 3, 7, 0, 0, TAU); ctx.fill();
    // fire koøjer – én til hver i besætningen (Ekspeditionen spilles af fire)
    const crewCol = ['#3a2410', '#2a1a2e', '#3a2a14', '#1e2430'];
    for (let k = 0; k < 4; k++) {
      const px2 = -44 + k * 27;
      ctx.fillStyle = '#5a4a3a'; ctx.beginPath(); ctx.arc(px2, -3, 11, 0, TAU); ctx.fill();
      ctx.fillStyle = '#a89878'; ctx.beginPath(); ctx.arc(px2, -3, 9.6, 0, TAU); ctx.fill();
      ctx.fillStyle = '#3a3026'; for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4; ctx.beginPath(); ctx.arc(px2 + Math.cos(a) * 10.2, -3 + Math.sin(a) * 10.2, .6, 0, TAU); ctx.fill(); }
      const pg = ctx.createRadialGradient(px2 - 2, -5, 1, px2, -3, 7.6); pg.addColorStop(0, '#fff2c0'); pg.addColorStop(.55, '#f8c050'); pg.addColorStop(1, '#8a5010');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px2, -3, 7.5, 0, TAU); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(px2, -3, 7.5, 0, TAU); ctx.clip();
      const bob = Math.sin(t * 1.3 + k * 2) * .8, hx2 = px2 + Math.sin(t * .5 + k) * 1.2;
      ctx.fillStyle = crewCol[k]; ctx.globalAlpha = .82;
      ctx.beginPath(); ctx.ellipse(hx2, 5.5 + bob, 6.5, 4.5, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(hx2, -2.5 + bob, 3.3, 0, TAU); ctx.fill();
      if (k === 1) { ctx.strokeStyle = crewCol[k]; ctx.lineWidth = .9; ctx.beginPath(); ctx.arc(hx2, -2.8 + bob, 4.3, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); } // hovedtelefoner
      if (k === 3) { ctx.fillRect(hx2 - 3.8, -5.6 + bob, 7.6, 1.4); } // kasket
      ctx.globalAlpha = 1; ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(px2 - 3, -6.5, 2.6, 1.3, -.6, 0, TAU); ctx.fill();
    }
    // CREW malet på skroget (læses altid den rigtige vej)
    ctx.save(); ctx.translate(-4, 17); ctx.scale(sx < 0 ? -1 : 1, 1);
    ctx.font = '800 11px "Avenir Next", system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(60,30,4,.7)'; ctx.fillText('CREW', .6, .8); ctx.fillStyle = 'rgba(255,248,225,.9)'; ctx.fillText('CREW', 0, 0);
    ctx.restore();
    ctx.restore();
    em();
    for (let k = 0; k < 4; k++) glow(ctx, x + sx * (-44 + k * 27) * sc, y - 3 * sc, 10 * s, '255,200,110', .3);
    // bobler fra skruen
    uw(); ctx.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 14; k++) { const e = fract(t * .6 + k / 14), bx = x - sx * (92 + e * 60) * sc + Math.sin(k * 3 + t * 3) * 3 * s, by = y + Math.sin(k * 7) * 6 * s - e * 18 * s;
      ctx.globalAlpha = (1 - e) * .5; ctx.strokeStyle = '#dff6ff'; ctx.lineWidth = .6 * s; ctx.beginPath(); ctx.arc(bx, by, (.8 + hash(k, 2) * 1.6) * s, 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = 1;
    G.sub = { x, y, sx, sc };
  }

  function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  function angler(t, x, y) {
    const sz = 30 * s;
    x += Math.sin(t * .2) * 10 * s; y += Math.sin(t * .33) * 5 * s; say('havtaske', x, y - sz * .5, 22);
    const tip = [x - sz * .65, y - sz * .55 + Math.sin(t * 1.5) * 3 * s];
    em();
    const pulse = .7 + .3 * Math.sin(t * 3);
    glow(ctx, tip[0], tip[1], 50 * s, '90,240,255', .35 * pulse);
    uw(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = '#0a0b1c';
    ctx.beginPath(); ctx.moveTo(x - sz * .5, y - sz * .05);
    ctx.bezierCurveTo(x - sz * .45, y - sz * .42, x + sz * .1, y - sz * .45, x + sz * .4, y - sz * .12);
    ctx.lineTo(x + sz * .8, y - sz * .28); ctx.lineTo(x + sz * .74, y + sz * .02); ctx.lineTo(x + sz * .8, y + sz * .26); ctx.lineTo(x + sz * .4, y + sz * .1);
    ctx.bezierCurveTo(x + sz * .1, y + sz * .38, x - sz * .4, y + sz * .4, x - sz * .56, y + sz * .14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#12142a'; ctx.beginPath(); ctx.moveTo(x - sz * .05, y + sz * .12); ctx.quadraticCurveTo(x + sz * .05, y + sz * .42, x + sz * .2, y + sz * .3); ctx.lineTo(x + sz * .1, y + sz * .08); ctx.fill();
    ctx.strokeStyle = 'rgba(160,250,255,.35)'; ctx.lineWidth = .8 * s;
    ctx.beginPath(); ctx.ellipse(x, y, sz / 2, sz / 3, 0, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = .7 * s; ctx.beginPath();
    for (let k = 0; k < 5; k++) { const tx = x - sz * .18 - k * sz * .06; ctx.moveTo(tx, y + sz * .05); ctx.lineTo(tx - sz * .03, y + sz * .14); ctx.lineTo(tx - sz * .06, y + sz * .05); } ctx.stroke();
    ctx.strokeStyle = '#2a2e44'; ctx.lineWidth = 1 * s;
    ctx.beginPath(); ctx.moveTo(x - sz * .1, y - sz * .3); ctx.quadraticCurveTo(x - sz * .4, y - sz * .8, tip[0], tip[1]); ctx.stroke();
    em();
    glow(ctx, tip[0], tip[1], 8 * s, '200,255,255', 1, 1);
    glow(ctx, x - sz * .27, y - sz * .1, 3 * s, '90,240,255', .9, 1);
    uw();
  }

  function kelp(t) {
    // Kæmpetang: en stilk med lange, bølgende blade der hænger i strømmen, og små flydeblærer
    const strands = G.kelp || (G.kelp = (() => {
      const r = rng(55), a = [];
      for (let i = 0; i < 24; i++) a.push({ x: VW * (.012 + r() * .2), h: .5 + r() * .46, ph: r() * TAU, w: 1.6 + r() * 1.2, hue: r(), fg: false, z: r() });
      for (let i = 0; i < 12; i++) a.push({ x: VW * (.88 + r() * .12), h: .45 + r() * .5, ph: r() * TAU, w: 1.6 + r() * 1.2, hue: r(), fg: false, z: r() });
      a.sort((p, q) => (p.z || 0) - (q.z || 0));
      for (let i = 0; i < 5; i++) { const f = i < 3 ? -.01 + i * .03 : .97 + (i - 3) * .03; a.push({ x: VW * f, h: .78 + r() * .2, ph: r() * TAU, w: 6 + r() * 3, hue: r(), fg: true }); }
      return a; })());
    for (const k of strands) {
      ctx.save();
      if (k.fg) ctx.translate(-px * .35 * 22 * s, H * .03);
      const by = (k.fg ? H : G.bed.yAt(k.x) + 4 * s), top = lerp(by, yM + 8 * s, k.h), n = k.fg ? 20 : 34, pts = [];
      for (let i = 0; i <= n; i++) {
        const f = i / n, y = lerp(by, top, f);
        const sway = (Math.sin(t * .55 + k.ph + f * 2.4) * 20 + Math.sin(t * 1.15 + k.ph * 2 + f * 5) * 5) * s * f * f + f * 10 * s;
        pts.push([k.x + sway, y]);
      }
      const g = ctx.createLinearGradient(0, by, 0, top);
      if (k.fg) { g.addColorStop(0, '#02060c'); g.addColorStop(1, '#0a1a1c'); }
      else { const fog = '#1a3a48', d = .25 + (1 - k.z) * .45; g.addColorStop(0, mix(mix('#141a10', '#1c1a0c', k.hue), fog, d)); g.addColorStop(.55, mix(mix('#4a4a20', '#5a4618', k.hue), fog, d)); g.addColorStop(1, mix(mix('#8a7a32', '#9a7a2a', k.hue), fog, d * .8)); }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.strokeStyle = g; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.lineWidth = k.w * s * .6; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
      ctx.fillStyle = g;
      for (let i = 3; i <= n; i++) {
        const [x, y] = pts[i], f = i / n, side = i % 2 ? 1 : -1;
        const cur = Math.sin(t * .55 + k.ph + f * 2.4);
        const ang = -Math.PI / 2 + side * .5 + .55 + cur * .3 + Math.sin(t * 1.3 + k.ph + i * .8) * .1;
        const len = (k.fg ? 46 : 18 + 16 * hash(i, k.x)) * s * (1.1 - f * .35), wid = (k.fg ? 5.5 : 2.1) * s;
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        ctx.globalAlpha = k.fg ? 1 : .62 + .25 * k.z;
        const w1 = Math.sin(t * 1.6 + i * .9 + k.ph) * wid * .9, w2 = Math.sin(t * 1.6 + i * .9 + k.ph + 1.4) * wid;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.bezierCurveTo(len * .3, -wid + w1, len * .65, -wid * .8 + w2, len, w2 * .6);
        ctx.bezierCurveTo(len * .65, wid * .5 + w2, len * .3, wid * .7 + w1, 0, 0); ctx.fill();
        if (!k.fg) { ctx.strokeStyle = 'rgba(30,24,8,.35)'; ctx.lineWidth = .4 * s; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * .5, (w1 + w2) * .3, len * .95, w2 * .55); ctx.stroke();
          if (i % 3 === 0) { ctx.globalAlpha = .75; ctx.fillStyle = mix('#8a7a3a', '#a08a40', k.hue); ctx.beginPath(); ctx.ellipse(1.2 * s, 0, 1.3 * s, 1 * s, 0, 0, TAU); ctx.fill(); } ctx.fillStyle = g; }
        ctx.restore();
      }
      if (!k.fg) { // lys der skinner gennem de øverste blade
        em();
        for (let i = n - 6; i <= n; i += 2) glow(ctx, pts[i][0] + 10 * s, pts[i][1], 14 * s, '240,220,130', .08);
        uw();
      }
      ctx.restore();
    }
  }

  function bubbles(t) {
    em();
    const src = [];
    if (G.sub) src.push([G.sub.x - G.sub.sx * 90 * G.sub.sc, G.sub.y, .5, 9]);
    src.push([G.chest.x + 2 * s, G.chest.y - 12 * s, .18, 6], [VW * .79, G.bed.yAt(VW * .79), .14, 7], [VW * .5, G.bed.yAt(VW * .5), .1, 4]);
    src.forEach(([sx, sy, rate, n], j) => {
      for (let i = 0; i < n; i++) {
        const v = .6 + .8 * hash(i, j + 11), life = fract(t * rate * v + hash(i, j));
        const y = lerp(sy, yM + 6 * s, Math.pow(life, .85)); if (y < yM + 4 * s) continue;
        const x = sx + Math.sin(life * (10 + 8 * hash(i, j + 3)) + i) * 5 * s * life + (hash(i, j + 7) - .5) * 26 * s * life;
        const r = (.8 + Math.pow(hash(i, j + 4), 2) * 3.2) * s * (1 + life * .5);
        ctx.globalAlpha = .5 * (1 - life * .4) * Math.min(1, life * 12); ctx.strokeStyle = '#d9fbff'; ctx.lineWidth = .6 * s;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
        ctx.globalAlpha *= 1.4; ctx.fillStyle = '#ffffff'; ctx.fillRect(x - r * .5, y - r * .55, .8 * s, .8 * s);
      }
    });
    uw();
  }

  function meniscus(t) {
    const step = 6 * s;
    const pts = [];
    for (let x = -10; x <= VW + 10; x += step) pts.push([x, wave(x, t)]);
    // Undersiden af overfladen – total refleksion
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, yM - 4 * s, 0, yM + 26 * s);
    g.addColorStop(0, 'rgba(180,240,240,.4)'); g.addColorStop(1, 'rgba(120,200,220,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = g;
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.lineTo(VW + 10, yM + 30 * s); ctx.lineTo(-10, yM + 30 * s); ctx.fill();
    // Brydningsstriber lige under overfladen
    for (let k = 0; k < 3; k++) {
      ctx.globalAlpha = .18 - k * .04; ctx.strokeStyle = '#d8fff8'; ctx.lineWidth = 1 * s;
      ctx.beginPath();
      for (let x = -10; x <= VW + 10; x += step) { const y = wave(x, t - .2 * k) + (5 + k * 6) * s + Math.sin(x * .05 / s + t * 2 + k) * 1.5 * s; x <= -10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
      ctx.stroke();
    }
    // Selve vandlinjen
    ctx.globalAlpha = .25; ctx.strokeStyle = '#fff1dc'; ctx.lineWidth = 5 * s;
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
    ctx.globalAlpha = .9; ctx.lineWidth = 1.2 * s;
    ctx.stroke();
    // Gnister hvor solen rammer
    for (let i = 0; i < 30; i++) {
      const x = sunX + (hash(i, Math.floor(t * 1.5)) - .5) * VW * .35, y = wave(x, t);
      const a = Math.pow(Math.sin(Math.PI * fract(t * 1.5 + hash(i, 4))), 4) * (1 - Math.abs(x - sunX) / (VW * .18)) * (.25 + .75 * DN.hor) * (1 - DN.wn);
      glow(ctx, x, y, 6 * s, '255,245,220', a, 1);
    }
  }

  function atmosphere(t) {
    // Anamorf solstråle og dis langs kysten
    ctx.globalCompositeOperation = 'lighter';
    ctx.save(); ctx.translate(sunX, yH - sunR * .1); ctx.scale(14, .32);
    glow(ctx, 0, 0, sunR * 1.1, '255,200,150', (.35 + .05 * Math.sin(t * .9)) * DN.hor);
    ctx.restore();
    ctx.save(); ctx.translate(sunX, yH - sunR * .1); ctx.scale(5, .12);
    glow(ctx, 0, 0, sunR * 1.6, '255,235,200', .5 * DN.hor);
    ctx.restore();
    for (let i = 0; i < 14; i++) {
      const x = ((hash(i, 2) * VW * 1.2 + t * (4 + 3 * hash(i, 4)) * s) % (VW * 1.2)) - VW * .1;
      const near = 1 - clamp(Math.abs(x - sunX) / (VW * .6), 0, 1);
      ctx.save(); ctx.translate(x, yS - 4 * s - hash(i, 7) * 6 * s); ctx.scale(6, 1);
      glow(ctx, 0, 0, 14 * s, DN.wd > .5 ? '235,240,250' : near > .5 ? '255,180,150' : '200,140,200', (.05 + .07 * near) * (.6 + .4 * Math.sin(t * .3 + i)) * (1 - .4 * DN.wd));
      ctx.restore();
    }
  }

  function boat(t) {
    // En lille sejlbåd med lanterne krydser bugten
    const per = 140, ph = fract((t + 40) / per), x = lerp(-VW * .05, VW * 1.05, ph), y = yS + (yM - yS) * .45 + Math.sin(t * 1.2) * .8 * s;
    const u = s * 1.15, near = 1 - clamp(Math.abs(x - sunX) / (VW * .5), 0, 1);
    G.boat = { x, y: y + 2 * u, u }; // kølvand og lanternens spejling tegnes i shaderen
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 1.2) * .04);
    ctx.fillStyle = '#1a0e22';
    ctx.beginPath(); ctx.moveTo(-11 * u, -2 * u); ctx.lineTo(12 * u, -2 * u); ctx.lineTo(8 * u, 2 * u); ctx.lineTo(-8 * u, 2 * u); ctx.fill();
    ctx.strokeStyle = '#1a0e22'; ctx.lineWidth = .9 * u; ctx.beginPath(); ctx.moveTo(0, -2 * u); ctx.lineTo(0, -24 * u); ctx.stroke();
    let g = ctx.createLinearGradient(-9 * u, 0, 9 * u, 0);
    g.addColorStop(0, mix('#c98aa0', '#ffd2b0', near)); g.addColorStop(1, mix('#7a4a78', '#e89a90', near));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-.8 * u, -23 * u); ctx.quadraticCurveTo(-8 * u, -12 * u, -10 * u, -4 * u); ctx.lineTo(-.8 * u, -4 * u); ctx.fill();
    ctx.beginPath(); ctx.moveTo(.8 * u, -21 * u); ctx.quadraticCurveTo(6 * u, -12 * u, 8 * u, -4.5 * u); ctx.lineTo(.8 * u, -4.5 * u); ctx.fill();
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x + 6 * u, y - 4 * u, 12 * u, '255,190,100', .8 * DN.lamp, 1);
  }

  function shootingStars(t) {
    const per = 13, k = Math.floor(t / per), e = (t - k * per) / 1.1;
    if (e < 0 || e > 1 || DN.star < .02) return;
    const x0 = VW * (.15 + hash(k, 1) * .7), y0 = H * (.04 + hash(k, 2) * .14), ang = .35 + hash(k, 3) * .4, len = H * (.12 + hash(k, 4) * .1);
    const hx = x0 + Math.cos(ang) * len * e, hy = y0 + Math.sin(ang) * len * e;
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(hx, hy, hx - Math.cos(ang) * len * .5, hy - Math.sin(ang) * len * .5);
    const a = Math.sin(Math.PI * e) * Math.min(1, DN.star);
    g.addColorStop(0, `rgba(255,250,235,${a})`); g.addColorStop(1, 'rgba(255,220,255,0)');
    ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 1.3 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - Math.cos(ang) * len * .5, hy - Math.sin(ang) * len * .5); ctx.stroke(); ctx.lineCap = 'butt';
    glow(ctx, hx, hy, 5 * s, '255,250,235', a * DN.star, 1);
  }

  function slopeDetail(c, pr, x0, x1, rnd) {
    // Små blomster, sten og buske på bakken – fanget af modlyset
    for (let i = 0; i < 220; i++) {
      const x = lerp(x0, x1, rnd()), top = pr.yAt(x); if (top > yS - 10 * s) continue;
      const y = lerp(top + 4 * s, yS - 10 * s, Math.pow(rnd(), 1.3));
      const k = rnd();
      if (k < .55) { c.fillStyle = rnd() < .5 ? 'rgba(255,190,200,.55)' : rnd() < .5 ? 'rgba(255,230,150,.5)' : 'rgba(200,170,255,.5)'; c.globalAlpha = .55; c.beginPath(); c.arc(x, y, (.35 + rnd() * .45) * s, 0, TAU); c.fill(); c.globalAlpha = 1; }
      else if (k < .9) { c.fillStyle = 'rgba(30,16,42,.4)'; c.beginPath(); c.ellipse(x, y, (1.5 + rnd() * 2.5) * s, (1 + rnd()) * s, 0, Math.PI, TAU); c.fill(); c.strokeStyle = rimColor(x, .35); c.lineWidth = .6 * s; c.beginPath(); c.ellipse(x, y, (1.5 + rnd() * 2) * s, (1 + rnd()) * s, 0, Math.PI * 1.1, Math.PI * 1.6); c.stroke(); }
      else { if (rnd() < .6) continue; const r = (2.5 + rnd() * 3.5) * s; c.fillStyle = mix('#33204a', '#24163a', rnd()); for (let j = 0; j < 3; j++) { c.beginPath(); c.arc(x + (j - 1) * r * .6, y - r * .3 - (j === 1 ? r * .3 : 0), r * .7, 0, TAU); c.fill(); } c.strokeStyle = rimColor(x, .4); c.lineWidth = .7 * s; c.beginPath(); c.arc(x, y - r * .6, r * .7, -Math.PI * .9, -Math.PI * .3); c.stroke(); }
    }
  }

  // ---------- WebGL: realistisk miljø ----------
  const GLSL_COMMON = `#version 300 es
precision highp float;
uniform vec4 uGeo;   // yH, yS, yM, H
uniform vec4 uSunV;  // sunX, sunR, s, VW
uniform float uT;
uniform vec4 uDN;    // mod dag, mod nat, solhøjde, horisontglød
uniform vec4 uMoon;  // x, y, fase, synlighed
uniform float uSunY;
float h11(float x){ return fract(sin(x*127.1)*43758.5453); }
float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(h12(i),h12(i+vec2(1,0)),u.x), mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),u.x), u.y); }
float n1(float x){ float i=floor(x), f=fract(x); return mix(h11(i),h11(i+1.), f*f*(3.-2.*f)); }
const mat2 RM = mat2(1.6,1.2,-1.2,1.6);
float fbm(vec2 p){ float a=.5, r=0.; for(int i=0;i<6;i++){ r+=a*vn(p); p=RM*p; a*=.5; } return r; }
float fbm4(vec2 p){ float a=.5, r=0.; for(int i=0;i<4;i++){ r+=a*vn(p); p=RM*p; a*=.5; } return r; }
float mwBand(vec2 q){
  float VW=uSunV.w, H=uGeo.w;
  vec2 A=vec2(.80*VW,-.06*H), B=vec2(.10*VW,.40*H), d=B-A;
  float k=clamp(dot(q-A,d)/dot(d,d),0.,1.); float dist=length(q-(A+d*k))/H;
  return exp(-dist*dist/(.085*.085)) * smoothstep(.0,.25,k) * (1.-smoothstep(.75,1.,k));
}
`;
  const VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

  const FS_SKY = GLSL_COMMON + `
uniform vec4 uR; uniform vec2 uTex;
uniform sampler2D uRock; uniform float uRockOn;
out vec4 o;
float cloudField(vec2 q){
  float s=uSunV.z, H=uGeo.w, yH=uGeo.x;
  float e=(yH-q.y)/H;
  vec2 p=vec2(q.x/(s*150.), q.y/(s*48.));
  vec2 w=vec2(fbm4(p*.5+3.1), fbm4(p*.5+7.7));
  float n=fbm(p+w*1.6);
  float cell=vn(p*vec2(3.2,2.4)+w*2.);
  float band=smoothstep(.05,.12,e)*(1.-smoothstep(.24,.36,e));
  float d1=smoothstep(.55,.78,n*.82+cell*.22)*band;
  vec2 p2=vec2(q.x/(s*620.), q.y/(s*7.5));
  float n2=fbm4(p2+vec2(fbm4(p2*.3)*2.,2.));
  float band2=smoothstep(.008,.025,e)*(1.-smoothstep(.085,.13,e));
  float d2=smoothstep(.5,.72,n2)*band2;
  vec2 p3=vec2(q.x/(s*480.)+q.y/(s*700.), q.y/(s*22.));
  float d3=smoothstep(.58,.86,fbm4(p3+11.))*smoothstep(.24,.36,e)*(1.-smoothstep(.55,.72,e))*.55;
  return max(max(d1,d2),d3);
}
float rn2(vec2 p){ return 1.-abs(vn(p)*2.-1.); }
float ridged2(vec2 p){ float a=.5,r=0.,w=1.; for(int i=0;i<5;i++){ float v=rn2(p); v*=v; r+=a*v*w; w=clamp(v*1.6,0.,1.); p=RM*p+1.7; a*=.5; } return r; }
float rid(float x){ return 1.-abs(n1(x)*2.-1.); }
float rfbm(float x){ float a=.5,r=0.; for(int i=0;i<5;i++){ float v=rid(x); r+=a*v*v; x=x*2.07+.31; a*=.48; } return r; }
float mtnH(float x, float x0, float x1, float amp, float seed, float side){
  float f=(x-x0)/(x1-x0); if(f<=0.||f>=1.) return 0.;
  float env = side>.5 ? pow(sin(3.14159*min(f*1.05,1.)),.7)*(1.-f*.5) : (side < -.5 ? pow(sin(3.14159*f),.5) : pow(sin(3.14159*f),.9));
  return amp*env*(.28+1.0*rfbm(x/(uSunV.z*230.)+seed)+.04*n1(x/(uSunV.z*9.)+seed));
}
vec3 skyCol(vec2 q){
  float VW=uSunV.w, H=uGeo.w, yH=uGeo.x, sunX=uSunV.x;
  float e=clamp((yH-q.y)/H,0.,1.);
  float dx=(q.x-sunX)/VW;
  float sd=length(vec2(dx*1.15,(yH-q.y)/H*1.7));
  float near=exp(-abs(dx)*3.2);
  vec3 hor=mix(vec3(.98,.50,.46), vec3(1.,.80,.52), near);
  vec3 low=mix(vec3(.72,.27,.42), vec3(1.,.52,.32), near);
  vec3 mid=mix(vec3(.24,.11,.36), vec3(.36,.15,.36), near);
  vec3 hi=vec3(.075,.05,.20), zen=vec3(.012,.012,.05);
  vec3 c=mix(hor,low,smoothstep(0.,.05,e));
  c=mix(c,mid,smoothstep(.04,.20,e));
  c=mix(c,hi,smoothstep(.16,.42,e));
  c=mix(c,zen,smoothstep(.36,.95,e));
  c+=vec3(1.,.62,.32)*.55*exp(-sd*10.)+vec3(1.,.42,.36)*.22*exp(-sd*3.2);
  float wd=uDN.x, wn=uDN.y;
  if(wd>0.){
    // dagshimmel: lys dis i horisonten, dybblå zenit, hvid glorie om solen
    float sdd=length(vec2(dx*1.05,(uSunY-q.y)/H*1.25));
    vec3 d=mix(vec3(.66,.79,.92), vec3(.13,.32,.68), pow(smoothstep(0.,.8,e),.75));
    d=mix(d, vec3(.86,.87,.86), exp(-e*30.)*.65);
    d+=vec3(1.,.95,.84)*(.42*exp(-sdd*20.)+.12*exp(-sdd*4.5));
    d=mix(d, d*vec3(1.1,.95,.8), (1.-smoothstep(3.,22.,uDN.z))*exp(-e*7.)*.9); // lav vintersol farver horisonten
    c=mix(c,d,wd);
  }
  if(wn>0.){
    vec3 n=mix(vec3(.028,.038,.085), vec3(.004,.006,.018), smoothstep(0.,.6,e));
    n+=vec3(.06,.045,.07)*exp(-abs(dx)*4.)*exp(-e*12.)*(1.-wn);
    float md=length((q-uMoon.xy)/H);
    n+=(vec3(.09,.11,.17)*exp(-md*7.)+vec3(.035,.045,.07)*exp(-md*2.2))*uMoon.w*(.3+.7*(.5-.5*cos(uMoon.z*6.28318)));
    c=mix(c,n,wn);
  }
  return c;
}
vec3 mountains(vec2 q, vec3 sky, out float m){
  float VW=uSunV.w, H=uGeo.w, yH=uGeo.x, s=uSunV.z, sunX=uSunV.x;
  m=0.; vec3 col=sky;
  // tre kæder: fjern dis-kæde, venstre isbjerge, højre kæde
  for(int k=0;k<3;k++){
    float x0 = k==0 ? -.05*VW : (k==1 ? -.07*VW : .57*VW);
    float x1 = k==0 ? 1.05*VW : (k==1 ? .50*VW : 1.07*VW);
    float amp = k==0 ? .085*H : (k==1 ? .26*H : .15*H);
    float seed = k==0 ? 71. : (k==1 ? 31. : 47.);
    float side = k==0 ? -1. : (k==1 ? 1. : 0.);
    float h=mtnH(q.x,x0,x1,amp,seed,side);
    float top=yH-h;
    if(h<=0.||q.y<top) continue;
    float rel=clamp((yH-q.y)/max(h,1.),0.,1.);
    float ep=1.5*s;
    float dh=(mtnH(q.x+ep,x0,x1,amp,seed,side)-mtnH(q.x-ep,x0,x1,amp,seed,side))/(2.*ep);
    vec2 rp=vec2(q.x/(s*44.), q.y/(s*34.))+seed;
    rp+=vec2(fbm4(rp*.5),fbm4(rp*.5+4.))*.8;
    float R=ridged2(rp), Rx=ridged2(rp+vec2(.03,0.)), Ry=ridged2(rp+vec2(0.,.03));
    float G=fbm4(q/(s*5.)+seed);
    vec3 n=normalize(vec3(-(Rx-R)*16.+dh*1.8, -(Ry-R)*16.+.1, 1.));
    float toSun=sign(sunX-q.x);
    float wd=uDN.x, wn=uDN.y;
    vec3 L=normalize(vec3(toSun*mix(.95,.6,wd), mix(.05,.55,wd), mix(.38,.6,wd)));
    float dif=clamp(dot(n,L),0.,1.);
    float face=clamp(-toSun*dh*1.6,0.,1.);
    float lit=clamp(dif*.85+face*.45,0.,1.)*(1.-clamp(abs(q.x-sunX)/(VW*.75),0.,1.)*.45*(1.-wd));
    float snow=smoothstep(.46,.6,rel+(R-.45)*.45-(1.-n.z)*.55+(G-.5)*.15) * (k==0?.6:1.);
    vec3 rockS=mix(mix(vec3(.13,.08,.19),vec3(.2,.21,.26),wd),vec3(.018,.02,.04),wn);
    vec3 rockL=mix(mix(vec3(.72,.36,.38),vec3(.56,.53,.5),wd),vec3(.06,.065,.1),wn);
    vec3 snowS=mix(mix(vec3(.30,.28,.50),vec3(.6,.68,.82),wd),vec3(.08,.1,.17),wn);
    vec3 snowL=mix(mix(vec3(1.,.78,.74),vec3(1.,1.,.97),wd),vec3(.22,.26,.36),wn);
    vec3 c=mix(mix(rockS,rockL,lit), mix(snowS,snowL,lit), snow);
    c*= .82+.36*G;
    if(uRockOn>.5){
      // fotoscannet klippe: lagdelt struktur skrået ned ad fjeldsiden
      vec2 tu=vec2(q.x+q.y*.35, q.y)/(s*(k==0?150.:110.))+seed*.37;
      vec3 rt=texture(uRock,tu).rgb, rt2=texture(uRock,tu*.37+.5).rgb;
      float lr=dot(rt*.6+rt2*.4,vec3(.3,.55,.15));
      c*=mix(1., clamp(1.+(lr-.75)*3.,.35,1.7), 1.-snow*.6);
    }
    // kant mod himlen fanger lyset
    float rim=exp(-(q.y-top)/(1.2*s))*(.4+.8*face);
    c+=vec3(1.,.75,.65)*rim*.6*(1.-.8*wd)*(1.-.85*wn);
    // dis
    vec3 hz=skyCol(vec2(q.x,yH-2.));
    float haze=(k==0 ? .6 : .2) + .5*pow(1.-rel,2.4);
    c=mix(c,hz,clamp(haze,0.,.92));
    col=c; m=1.;
  }
  return col;
}
void main(){
  vec2 uv=gl_FragCoord.xy/uTex;
  vec2 q=uR.xy+uv*uR.zw;
  float VW=uSunV.w, H=uGeo.w, yH=uGeo.x, s=uSunV.z, sunX=uSunV.x, sunR=uSunV.y;
  float e=(yH-q.y)/H;
  vec3 c=skyCol(q);
  // Mælkevejen (svag i tusmørket)
  float mw=mwBand(q);
  if(mw>.01){
    float st=fbm(q/(s*55.)+2.), dust=smoothstep(.42,.68,fbm(q/(s*21.)+9.));
    c+=vec3(.55,.58,.82)*mw*(.35+st)*.13*(1.-dust*.85)*smoothstep(.26,.55,e)*pow(1.-uDN.x,3.)*(1.+uDN.y*1.2);
  }
  // skyer
  float d=cloudField(q);
  float vis=1.-d;
  if(d>.003){
    vec2 ld=normalize(vec2(sunX-q.x, (uSunY-q.y)*2.2+1.));
    float dl=cloudField(q+ld*7.*s);
    float lit=clamp(.5+(d-dl)*2.6,0.,1.);
    float prox=exp(-abs(q.x-sunX)/(VW*.33));
    vec3 lc=mix(vec3(.95,.36,.46), vec3(1.,.74,.46), prox)*pow(clamp(1.-e*2.2,0.,1.),1.3)*1.25;
    vec3 sc=mix(vec3(.30,.14,.30), vec3(.07,.05,.14), smoothstep(.06,.3,e));
    float under=clamp(1.-e*3.,0.,1.);
    vec3 cc=mix(sc,lc,lit*lit*(.35+.65*prox)*(.35+.65*under));
    cc+=vec3(1.,.72,.5)*pow(lit,6.)*prox*.55*under;
    vec3 ccD=mix(vec3(.6,.65,.74), vec3(1.02,1.01,.98), smoothstep(.15,.85,lit))*(.92+.1*prox);
    ccD=mix(ccD, ccD*vec3(1.06,.95,.85), (1.-smoothstep(3.,22.,uDN.z))*.6);
    cc=mix(cc,ccD,uDN.x);
    vec3 ccN=mix(vec3(.018,.022,.045), vec3(.1,.11,.16)*(.35+.65*uMoon.w), lit*lit);
    cc=mix(cc,ccN,uDN.y);
    c=mix(c,cc,clamp(d*1.05,0.,.96));
  }
  // solen (delvis under horisonten)
  vec2 sc2=vec2(sunX, uSunY);
  float sd=length(q-sc2);
  if(uDN.z>-4. && sd<sunR*1.02){
    float limb=1.-pow(sd/sunR,2.);
    vec3 sunc=mix(vec3(1.,.55,.26), vec3(1.,.97,.86), pow(clamp(limb,0.,1.),.45));
    sunc=mix(sunc, vec3(1.,.99,.95), uDN.x);
    c=mix(c,sunc,smoothstep(sunR*1.02,sunR*.97,sd));
    vis=0.;
  }
  if(uMoon.w>.01){
    float mr=sunR*.6; vec2 mq=(q-uMoon.xy)/mr; float md=length(mq);
    float ph=uMoon.z, k=cos(ph*6.28318), frac=.5-.5*k;
    if(md<1.04){
      float zx=sqrt(max(1.-mq.y*mq.y,.0001)), tm=mq.x/zx;
      float litm=ph<.5 ? smoothstep(k-.07,k+.07,tm) : smoothstep(k-.07,k+.07,-tm);
      float maria=smoothstep(.5,.72,fbm4(mq*1.7+8.))*.28+(vn(mq*9.)-.5)*.12;
      vec3 mc=vec3(.95,.94,.88)*(1.-maria)*(.62+.38*sqrt(max(0.,1.-md*md)));
      vec3 mm=mix(vec3(.03,.035,.055), mc, litm);
      float a=smoothstep(1.02,.97,md)*uMoon.w;
      c=mix(c,mm,a); vis*=1.-a;
    }
    c+=vec3(.55,.6,.75)*exp(-max(md-1.,0.)*1.8)*.1*uMoon.w*frac;
  }
  float m; c=mountains(q,c,m);
  if(m>.5) vis=0.;
  o=vec4(c, vis*smoothstep(.03,.2,e));
}`;

  const FS_MAIN = GLSL_COMMON + `
uniform sampler2D uSky; uniform vec4 uSkyR;
uniform sampler2D uLand; uniform vec4 uLandR;
uniform sampler2D uSea; uniform vec4 uSeaR;
uniform sampler2D uLandN; uniform sampler2D uSeaN; uniform float uNOn;
uniform sampler2D uUW; uniform sampler2D uEM; uniform float uUWY; uniform float uUWH;
uniform vec4 uLp[16]; uniform vec4 uLc[16]; uniform int uNL; uniform vec3 uBoat; uniform float uMist;
uniform sampler2D uLandD; uniform float uDayOn; uniform float uLampK; uniform vec4 uPing;
uniform vec2 uView; uniform float uDpr; uniform float uCam;
uniform vec2 uO0; uniform vec2 uO2; uniform vec2 uO3;
out vec4 o;
vec4 tx(sampler2D t, vec4 R, vec2 p){ vec2 uv=(p-R.xy)/R.zw; if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) return vec4(0.); return texture(t,uv); }
float wave(float x){ float s=uSunV.z; return uGeo.z+(2.6*sin(x*.011/s+uT*1.1)+1.6*sin(x*.027/s-uT*1.7)+.8*sin(x*.061/s+uT*2.6))*s; }
float seaH(vec2 w){
  return vn(w+vec2(uT*.12,-uT*.55))*.55 + vn(w*vec2(2.3,2.1)+vec2(-uT*.2,-uT*1.05))*.3 + vn(w*vec2(5.1,4.7)+vec2(uT*.3,-uT*1.6))*.15;
}
vec3 aurora(vec2 q){
  float VW=uSunV.w, H=uGeo.w, s=uSunV.z;
  float x=q.x/VW; vec3 acc=vec3(0.);
  for(int b=0;b<3;b++){
    float fb=float(b);
    float x0=-.05+fb*.07, x1=.45+fb*.04;
    float f=(x-x0)/(x1-x0); if(f<0.||f>1.) continue;
    float base=.27-fb*.045 + sin(f*4.4+uT*.19+fb*2.)*(.045+fb*.01)*.7 + sin(f*10.3-uT*.31+fb)*.012 - sin(f*3.14159)*(.045+fb*.01);
    float hh=.17+fb*.05;
    float v=(base*H-q.y)/(hh*H);
    if(v<-.06||v>1.) continue;
    float prof=smoothstep(-.06,.05,v)*pow(1.-clamp(v,0.,1.),1.5);
    float rays=.25+.75*pow(vn(vec2(q.x/(s*5.5)+uT*.5+fb*40., fb*7.+v*1.5)),1.6);
    rays*=.45+.55*vn(vec2(q.x/(s*38.)-uT*.13, fb*3.));
    float env=pow(sin(3.14159*f),1.2)*(.4+.6*vn(vec2(f*6.+uT*.12+fb*9.,2.)));
    vec3 c=mix(vec3(.2,1.,.55), vec3(.62,.28,1.), smoothstep(.22,.8,v));
    c=mix(vec3(.8,1.,.82), c, smoothstep(.0,.1,v));
    acc+=c*prof*rays*env*(.5-fb*.11);
  }
  return acc;
}
float caustic(vec2 uv){
  vec2 p=mod(uv*6.28318,6.28318)-250.;
  vec2 i=p; float c=1., inten=.005;
  for(int n=0;n<4;n++){
    float t=uT*.35*(1.-(3.5/float(n+1)));
    i=p+vec2(cos(t-i.x)+sin(t+i.y), sin(t-i.y)+cos(t+i.x));
    c+=1./length(vec2(p.x/(sin(i.x+t)/inten), p.y/(cos(i.y+t)/inten)));
  }
  c/=4.; c=1.17-pow(c,1.4);
  return pow(abs(c),8.);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x/uDpr, uView.y-gl_FragCoord.y/uDpr);
  vec2 sp=p+vec2(uCam,0.);
  float s=uSunV.z, VW=uSunV.w, H=uGeo.w, yH=uGeo.x, yS=uGeo.y, yM=uGeo.z, sunX=uSunV.x;
  float wy=wave(sp.x);
  vec3 col;
  vec2 q0=sp-uO0, q2=sp-uO2;
  if(sp.y<wy){
    if(q0.y<yH){
      vec4 sk=tx(uSky,uSkyR,q0); col=sk.rgb;
      float e=(yH-q0.y)/H;
      // stjerner
      vec2 g=q0/2.7; vec2 id=floor(g); float h=h12(id);
      float mw=mwBand(q0);
      if(h<.012+.10*mw*smoothstep(.3,.6,e)){
        vec2 cc=id+.2+.6*vec2(h12(id+3.1),h12(id+7.7));
        float dd=length(g-cc)*2.7, mag=pow(h12(id+1.3),5.);
        float tw=.7+.3*sin(uT*(1.+3.*h12(id+9.))+h*80.);
        float b=exp(-dd*dd/(.22+mag*1.2))*(.12+1.6*mag)*tw;
        vec3 tint=mix(vec3(1.,.86,.7), vec3(.75,.85,1.), h12(id+5.));
        col+=tint*b*sk.a*smoothstep(.16,.42,e)*pow(1.-uDN.x,3.)*(1.+uDN.y*.5);
      }
      col+=aurora(q0)*sk.a*.62*pow(1.-uDN.x,3.)*(.7+.5*uDN.y);
      // fjern landsby: lave huse i disen ved horisonten og deres vinduer
      if(q0.y>yH-6.*s && q0.x>VW*.398 && q0.x<VW*.472){
        float cw=3.2*s, id=floor(q0.x/cw), fx=fract(q0.x/cw);
        float hh=(.7+1.*h12(vec2(id,4.)))*s*step(.45,h12(vec2(id,9.)));
        float roof=hh+(.5-abs(fx-.5))*1.4*s*step(hh*.1,.3*s);
        float edgeV=smoothstep(VW*.398,VW*.41,q0.x)*(1.-smoothstep(VW*.46,VW*.472,q0.x));
        if(yH-q0.y<roof && fx>.08 && fx<.92) col=mix(col, col*mix(.42,.8,uDN.x)+vec3(.05,.025,.06)*(1.-uDN.x), .8*edgeV);
      }
      for(int i=0;i<16;i++){
        if(i>=uNL) break;
        if(uLc[i].w<.5) continue;
        vec2 dd=(q0-uLp[i].xy)/s;
        col+=uLc[i].rgb*exp(-dot(dd,dd)/.18)*uLp[i].w*2.2;
      }
    } else {
      // havoverfladen
      float z=clamp((q0.y-yH)/(yM-yH),.002,1.15);
      vec2 w=vec2(q0.x/(s*(10.+80.*z)), .95/(z+.025));
      float hc=seaH(w), hx=seaH(w+vec2(.05,0.)), hy=seaH(w+vec2(0.,.05));
      vec2 gr=vec2(hx-hc,hy-hc)*20.;
      float ry=yH-(q0.y-yH)*1.25-gr.y*s*(6.+26.*z);
      float rx=q0.x+gr.x*s*(5.+30.*z);
      vec3 refl=tx(uSky,uSkyR,vec2(rx,min(ry,yH-1.))).rgb;
      if(q2.y>yS-3.){
        vec2 lr=vec2(q2.x+gr.x*s*16.*z, yS-(q2.y-yS)-abs(gr.y)*s*10.*z);
        vec4 a=tx(uLand,uLandR,lr), b=tx(uLand,uLandR,lr+vec2(0.,-3.*s)), c3=tx(uLand,uLandR,lr+vec2(0.,-6.*s));
        vec4 Lr=(a*.45+b*.35+c3*.2);
        if(uDayOn>.5 && uDN.x>.001){
          vec4 ad=tx(uLandD,uLandR,lr), bd=tx(uLandD,uLandR,lr+vec2(0.,-3.*s)), cd=tx(uLandD,uLandR,lr+vec2(0.,-6.*s));
          Lr=mix(Lr, ad*.45+bd*.35+cd*.2, min(1.,uDN.x*1.35));
        }
        Lr.rgb*=mix(vec3(1.),vec3(.36,.41,.6),uDN.y);
        refl=refl*(1.-Lr.a*.82)+Lr.rgb*.62;
      }
      float F=mix(.94,.5,pow(z,.75));
      col=mix(mix(mix(vec3(.035,.03,.10),vec3(.04,.15,.22),uDN.x),vec3(.004,.006,.016),uDN.y),refl,F);
      float colm=exp(-pow((q0.x-sunX)/(VW*(.01+.09*z)*(1.+1.6*uDN.x)+1.),2.))*(1.-uDN.y)*(uDN.z>-4.?1.:0.);
      float spec=pow(clamp(hc*1.3-.15,0.,1.),9.)+pow(clamp(vn(w*vec2(9.,8.)+uT*vec2(.4,-2.)),0.,1.),22.)*.7;
      col+=mix(vec3(1.,.82,.56),vec3(1.,.98,.92),uDN.x)*spec*colm*(2.4-z)*1.5;
      col+=vec3(1.,.8,.55)*.35*exp(-abs(q0.y-yH)/(1.5*s))*exp(-abs(q0.x-sunX)/(VW*.12))*uDN.w;
      // månens lysvej
      if(uMoon.w>.01){
        float mcol=exp(-pow((q0.x-uMoon.x)/(VW*(.004+.05*z)+1.),2.));
        col+=vec3(.75,.8,.92)*spec*mcol*(2.4-z)*1.1*uMoon.w*(.5-.5*cos(uMoon.z*6.28318));
      }
      // lys fra land spejles som lange, dirrende striber
      for(int i=0;i<16;i++){
        if(i>=uNL) break;
        vec4 P=uLp[i], C=uLc[i];
        vec2 qq=C.w>.5 ? q0 : q2;
        float wl=P.z; if(qq.y<wl) continue;
        float my=wl+(wl-P.y)*.45;
        float v=(qq.y-wl)/max(my-wl,2.*s);
        float dx=qq.x-P.x-gr.x*s*(4.+18.*z);
        float wd=(.9+(qq.y-wl)*.07)*s;
        float sh=smoothstep(.3,.75,vn(vec2(dx/(s*2.5), qq.y/(s*1.1)-uT*1.8)));
        float I=exp(-dx*dx/(wd*wd))*smoothstep(0.,.1,v)*(1.-smoothstep(.85,1.6,v))*(.3+.95*sh);
        col+=C.rgb*I*P.w*1.5;
      }
      // skum langs strandkanten og bådens kølvand
      if(q2.y>yS-1.){
        float d=q2.y-yS;
        vec3 amb=mix(tx(uSky,uSkyR,vec2(q0.x,yH-25.*s)).rgb, tx(uSky,uSkyR,vec2(q0.x,yH-4.*s)).rgb, .5);
        float shore=tx(uLand,uLandR,vec2(q2.x,yS-2.*s)).a;
        float wash=.5+.5*sin(uT*1.1+q2.x/(s*55.));
        float fw=(1.6+3.4*wash)*s;
        float fn=vn(vec2(q2.x/(s*5.)+uT*.2, d/(s*1.2)-uT*.9))*.6+vn(vec2(q2.x/(s*1.8), d/(s*.6)+uT*.5))*.4;
        float foam=shore*exp(-d/fw)*smoothstep(.38,.78,fn)*(.6+.4*wash);
        col+=(amb*2.3+vec3(.09,.085,.1))*foam*1.15;
        if(uBoat.z>.5){
          vec2 r=q2-uBoat.xy; float al=-r.x;
          if(al>-3.*s){
            float alp=max(al,0.), sp=alp*.15;
            float arms=exp(-pow((abs(r.y)-sp*.5)/(.8*s),2.))+exp(-pow(r.y/(1.1*s),2.))*.7*exp(-alp/(30.*s));
            float wk=arms*exp(-alp/(75.*s))*smoothstep(-3.*s,2.*s,al)*smoothstep(.3,.8,vn(vec2(alp/(s*2.),r.y/(s*.7)-uT*1.5)));
            col+=(amb*2.4+vec3(.08))*wk*1.3;
          }
        }
      }
    }
    vec4 Ln=tx(uLand,uLandR,q2), L=Ln;
    float wdl=min(1.,uDN.x*1.35);
    if(uDayOn>.5 && uDN.x>.001) L=mix(Ln, tx(uLandD,uLandR,q2), wdl);
    if(L.a>.004){
      vec2 toS=vec2(sunX-q2.x, uSunY-q2.y); float dS=length(toS); toS/=max(dS,1.);
      float a1=tx(uLand,uLandR,q2+toS*.9*s).a, a2=tx(uLand,uLandR,q2+toS*2.2*s).a;
      float edge=clamp(L.a-(a1*.55+a2*.45),0.,1.)*(.3+.7*tx(uLand,uLandR,q2-toS*2.5*s).a);
      float prox=exp(-dS/(VW*.36));
      vec3 rimC=mix(mix(vec3(1.,.42,.42), vec3(1.,.8,.52), prox), vec3(1.,.96,.88), uDN.x);
      float thin=clamp(L.a*(1.-L.a)*4.,0.,1.);
      vec3 add=rimC*(edge*.8+thin*.06)*(.1+1.25*prox)*(1.-.5*clamp(dot(L.rgb/max(L.a,.01),vec3(.33)),0.,1.))*(1.-.7*uDN.x)*(1.-.85*uDN.y);
      // let dis over de højeste dele af landet
      float hz=clamp((yS-q2.y)/(yS-yH*.62),0.,1.);
      vec3 hzc=tx(uSky,uSkyR,vec2(q0.x,yH-3.)).rgb;
      vec3 Lc=L.rgb;
      if(uNOn>.5){
        vec3 nl=normalize(tx(uLandN,uLandR,q2).rgb*2.-1.);
        vec3 Ls=normalize(vec3(sign(sunX-q2.x)*mix(.85,.45,uDN.x), mix(.3,.75,uDN.x), .45));
        float rel=dot(nl,Ls)-Ls.z;
        Lc*=clamp(1.+rel*(.9+1.6*prox*(1.-.6*uDN.x)+.5*uDN.x),.45,2.);
        Lc+=rimC*max(rel,0.)*prox*.5*L.a;
      }
      Lc=mix(Lc, vec3(dot(Lc,vec3(.3,.55,.15)))*vec3(.85,.95,1.2), .55*uDN.y);
      Lc*=mix(vec3(1.), vec3(.5,.56,.74), uDN.y);
      vec3 Lu=Ln.rgb/max(Ln.a,.01);
      float lamp=smoothstep(.78,.97,max(Lu.r,max(Lu.g,Lu.b)))*smoothstep(.25,.5,Lu.r-Lu.b+.3*(Lu.g-.5))*uLampK;
      Lc+=Ln.rgb*lamp*(1.6+.6*uDN.y);
      col=col*(1.-L.a)+mix(Lc, hzc*L.a, hz*hz*.22)+add*L.a;
      // drivende tåge i lave bånd
      float b1=exp(-pow((q2.y-(yS-.045*H))/(.035*H),2.)), b2=exp(-pow((q2.y-(yS-.12*H))/(.03*H),2.))*.6;
      float mn=vn(vec2(q2.x/(s*130.)+uT*.012, q2.y/(s*26.)))*.6+vn(vec2(q2.x/(s*48.)-uT*.021, q2.y/(s*12.)+3.))*.4;
      float mist=smoothstep(.42,.86,mn)*(b1+b2)*uMist;
      vec3 mc=hzc*.85+vec3(.03,.025,.05);
      col=mix(col, mc, clamp(mist*L.a*.42,0.,.6));
    }
    // menisk-film lige over vandlinjen
    float dm=wy-sp.y;
    col+=vec3(.9,.95,1.)*exp(-dm/(1.6*s))*.25;
  } else {
    float dz=sp.y-yM, f=clamp(dz/(H-yM),0.,1.);
    vec2 q3=sp-uO3;
    vec2 rw=vec2(vn(sp/(s*38.)+vec2(uT*.4,0.))-.5, vn(sp/(s*38.)+vec2(5.,uT*.35))-.5)*s*4.5;
    float pg=0.;
    if(uPing.w>.5){
      float pa=uT-uPing.z;
      if(pa>0. && pa<4.){
        vec2 dv=sp-uPing.xy; dv.y*=1.25; float d=length(dv)+.001, front=pa*170.*s;
        pg=exp(-pow((d-front)/(22.*s),2.))*exp(-pa*.85);
        rw+=dv/d*sin((d-front)/(6.*s))*pg*15.*s;
        pg+=exp(-d/(40.*s))*max(0.,.6-pa*.6);
      }
    }
    vec4 S=tx(uSea,uSeaR,q3+rw);
    vec3 top=vec3(.045,.22,.33), mid=vec3(.02,.11,.22), bot=vec3(.012,.042,.09);
    vec3 wc=mix(top,mid,smoothstep(0.,.45,f)); wc=mix(wc,bot,smoothstep(.35,1.,f));
    float sunC=exp(-abs(sp.x-sunX)/(VW*.26));
    wc+=vec3(.32,.30,.18)*sunC*pow(1.-f,2.4)*.6;
    float dk=mix(1.,1.75,uDN.x)*mix(1.,.28,uDN.y);
    wc*=dk*mix(vec3(1.),vec3(.85,1.05,1.),uDN.x);
    float light=exp(-f*1.2)*dk;
    float ca=caustic(q3/(s*95.));
    vec3 obj=S.rgb;
    vec3 lit;
    if(uNOn>.5 && S.a>.01){
      vec3 nn=normalize(tx(uSeaN,uSeaR,q3+rw).rgb*2.-1.);
      vec3 Ld=normalize(vec3((sunX-sp.x)/VW*.7, .9, .5));
      float ndl=dot(nn,Ld), rel=ndl-Ld.z;
      // kaustikken brydes af relieffet og samler sig på flader der vender opad
      float ca2=caustic((q3+nn.xy*vec2(1.,-1.)*s*7.)/(s*95.));
      float up=clamp(1.+rel*1.6,.3,2.);
      float spec=pow(clamp(dot(reflect(-Ld,nn),vec3(0.,0.,1.)),0.,1.),18.);
      lit=obj*(.66+.9*light)*clamp(1.+rel*.95,.55,1.6)+obj*ca2*1.5*light*up+vec3(.7,.95,.9)*spec*ca2*light*.18*S.a;
    } else lit=obj*(.7+.9*light)+obj*ca*1.4*light;
    float au=tx(uSea,uSeaR,q3+rw-vec2(0.,2.5*s)).a;
    float topE=clamp(S.a-au,0.,1.);
    lit+=vec3(.55,.85,.8)*topE*light*(.35+ca*1.8)*S.a;
    lit*=exp(-vec3(1.1,.35,.2)*f*.8);
    float fog=.04+.2*f;
    col=wc*(1.-S.a)+mix(lit,wc*S.a,fog);
    col+=vec3(.6,.9,.85)*ca*.05*light*(1.-S.a)*smoothstep(.5,.9,f);
    // det levende (tang, ubåd, fisk …) får samme lys som havbunden
    vec2 ouv=vec2(p.x/uView.x, (p.y-uUWY)/uUWH)+rw*vec2(1./uView.x,1./uUWH)*.6;
    vec4 O=texture(uUW,ouv);
    if(O.a>.003){
      float oa=texture(uUW,ouv-vec2(0.,2.2*s/uUWH)).a;
      vec3 lo=O.rgb*(.6+.85*light)+O.rgb*ca*1.25*light;
      lo+=vec3(.55,.85,.8)*clamp(O.a-oa,0.,1.)*light*(.3+ca*1.6)*O.a;
      lo*=exp(-vec3(1.1,.35,.2)*f*.8);
      col=col*(1.-O.a)+mix(lo,wc*O.a,fog);
    }
    col+=vec3(.45,.9,1.)*pg*.3*(1.-f*.4);
    // lysstråler
    vec2 src=vec2(sunX, yM-.62*H), d=sp-src;
    float ang=atan(d.x,d.y);
    float r=vn(vec2(ang*36.,uT*.12))*.6+vn(vec2(ang*95.,uT*.2+3.))*.4;
    r=pow(r,3.2);
    col+=vec3(.55,.78,.66)*r*exp(-dz/(.3*H))*exp(-abs(sp.x-sunX)/(VW*.42))*.6*mix(1.,1.5,uDN.x)*(1.-.85*uDN.y);
    // havsne
    vec2 gg=(sp+vec2(uT*1.5*s, -uT*7.*s))/(13.*s); vec2 gid=floor(gg); float gh=h12(gid);
    if(gh>.82){ vec2 c2=gid+.5+.35*vec2(sin(uT*.7+gh*20.),cos(uT*.6+gh*30.)); float dd=length(gg-c2)*13.; col+=vec3(.7,.9,.9)*exp(-dd*dd/(.6*s*s))*.25*(1.-f*.5); }
    // undersiden af overfladen (total refleksion)
    float du=sp.y-wy;
    float ub=exp(-du/(8.*s));
    float rip=vn(vec2(sp.x/(s*8.),uT*1.4))*.6+vn(vec2(sp.x/(s*3.),uT*2.3))*.4;
    col+=texture(uEM,ouv).rgb*(1.-.3*f)*1.45;
    col=mix(col,vec3(.36,.66,.70)*mix(1.,1.35,uDN.x)*mix(1.,.3,uDN.y),ub*(.25+.35*rip));
    col+=vec3(1.,.97,.9)*exp(-du/(1.6*s))*.5;
  }
  // blomstring om solen spreder sig over alt
  vec2 sv=(sp-vec2(sunX,uSunY))/H;
  float sdist=length(sv*vec2(.8,1.4));
  col+=mix(vec3(1.,.66,.4),vec3(1.,.96,.88),uDN.x)*(.28*exp(-sdist*22.)+.08*exp(-sdist*5.))*(1.-.55*uDN.x)*(1.-uDN.y)*(uDN.z>-5.?1.:0.);
  o=vec4(col,1.);
}`;

  const FS_POST = `#version 300 es
precision highp float;
uniform sampler2D uA; uniform vec2 uPx; out vec4 o;
`;
  // lyse dele trækkes ud og skaleres ned
  const FS_BRIGHT = FS_POST + `uniform float uThr;
void main(){ vec2 uv=gl_FragCoord.xy*uPx, d=uPx*.25;
  vec3 c=(texture(uA,uv-d).rgb+texture(uA,uv+d).rgb+texture(uA,uv+vec2(d.x,-d.y)).rgb+texture(uA,uv+vec2(-d.x,d.y)).rgb)*.25;
  float l=max(c.r,max(c.g,c.b));
  o=vec4(c*smoothstep(uThr,uThr+.7,l),1.); }`;
  const FS_BLUR = FS_POST + `uniform vec2 uDir;
void main(){ vec2 uv=gl_FragCoord.xy*uPx;
  vec3 c=texture(uA,uv).rgb*.2270;
  c+=(texture(uA,uv+uDir*1.3846).rgb+texture(uA,uv-uDir*1.3846).rgb)*.3162;
  c+=(texture(uA,uv+uDir*3.2308).rgb+texture(uA,uv-uDir*3.2308).rgb)*.0703;
  o=vec4(c,1.); }`;
  const FS_COMP = FS_POST + `uniform sampler2D uB1; uniform sampler2D uB2; uniform float uBloom; uniform float uT;
float hh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec2 uv=gl_FragCoord.xy*uPx;
  vec3 c=texture(uA,uv).rgb;
  c+=(texture(uB1,uv).rgb*.32+texture(uB2,uv).rgb*.42)*uBloom;
  // filmisk tone
  c=c/(1.+c*.12)*1.06;
  // let gradering: kølige skygger, varme højlys
  float l=dot(c,vec3(.3,.55,.15));
  c=mix(c*vec3(.97,.99,1.04), c*vec3(1.035,1.,.96), smoothstep(.15,.8,l));
  c+=(hh(gl_FragCoord.xy+fract(uT))-.5)/255.;
  o=vec4(c,1.); }`;
  let progBright = null, progBlur = null, progComp = null, POST = null, bloomOn = !Q.has('nobloom'), texUW = null, texEM = null;
  function rtex(w, h) {
    const hf = POST && POST.hf, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, hf ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, hf ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t, f, w, h };
  }
  function postResize() {
    const w = GLC.width, h = GLC.height;
    if (POST && POST.w === w && POST.h === h) return;
    if (POST) for (const k of ['scene', 'a1', 'b1', 'a2', 'b2']) { gl.deleteTexture(POST[k].t); gl.deleteFramebuffer(POST[k].f); }
    const hf = POST ? POST.hf : !!gl.getExtension('EXT_color_buffer_float');
    POST = { hf, w, h };
    const w1 = Math.max(2, w >> 2), h1 = Math.max(2, h >> 2), w2 = Math.max(2, w >> 3), h2 = Math.max(2, h >> 3);
    Object.assign(POST, { scene: rtex(w, h), a1: rtex(w1, h1), b1: rtex(w1, h1), a2: rtex(w2, h2), b2: rtex(w2, h2) });
  }
  function pass(p, src, dst, set) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null);
    const w = dst ? dst.w : GLC.width, h = dst ? dst.h : GLC.height;
    gl.viewport(0, 0, w, h); gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform1i(U(p, 'uA'), 0);
    gl.uniform2f(U(p, 'uPx'), 1 / w, 1 / h);
    if (set) set(p);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function uploadCv(tex, c) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (tex.w === c.width && tex.h === c.height) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c);
    else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); tex.w = c.width; tex.h = c.height; }
  }
  let gl = null, GLC = null, progSky = null, progMain = null, vao = null, texSky = null, fbo = null, texLand = null, texSea = null, texRock = null, texN = {}, glScale = 1;
  const RECT = {};
  function shader(type, src) { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.log('SHADERFEJL ' + gl.getShaderInfoLog(sh)); return null; } return sh; }
  function program(fs) { const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.log('LINKFEJL ' + gl.getProgramInfoLog(p)); return null; } p.u = {}; return p; }
  function U(p, n) { return p.u[n] !== undefined ? p.u[n] : (p.u[n] = gl.getUniformLocation(p, n)); }
  function initGL() {
    GLC = document.createElement('canvas'); GLC.className = 'ruten-gl'; GLC.setAttribute('aria-hidden', 'true');
    cv.parentNode.insertBefore(GLC, cv);
    gl = GLC.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: FREEZE, powerPreference: 'high-performance' });
    if (!gl) { GLC.remove(); return false; }
    progSky = program(FS_SKY); progMain = program(FS_MAIN);
    progBright = program(FS_BRIGHT); progBlur = program(FS_BLUR); progComp = program(FS_COMP);
    if (!progSky || !progMain || !progBright || !progBlur || !progComp) { GLC.remove(); gl = null; return false; }
    texUW = mkTex(); texEM = mkTex();
    vao = gl.createVertexArray();
    GLC.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); });
    GLC.addEventListener('webglcontextrestored', () => { location.reload(); });
    return true;
  }
  function mkTex() { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  function setGeo(p) {
    gl.uniform4f(U(p, 'uGeo'), yH, yS, yM, H); gl.uniform4f(U(p, 'uSunV'), sunX, sunR, s, VW);
    gl.uniform4f(U(p, 'uDN'), DN.wd, DN.wn, DN.el, DN.hor); gl.uniform4f(U(p, 'uMoon'), ...DN.moon); gl.uniform1f(U(p, 'uSunY'), DN.sunY);
  }
  function glResize() {
    if (!gl) return;
    glScale = dpr > 1.5 ? .78 : 1;
    GLC.width = Math.max(2, Math.round(W * dpr * quality * glScale)); GLC.height = Math.max(2, Math.round(H * dpr * quality * glScale));
    UWY = yM - 16 * s; uwK = GLC.width / W;
    uwCv.width = GLC.width; uwCv.height = Math.max(2, Math.ceil((H - UWY) * uwK));
    emCv.width = Math.max(2, uwCv.width >> 1); emCv.height = Math.max(2, uwCv.height >> 1);
    postResize();
  }
  function glBuild() {
    if (!gl) return;
    glResize();
    glSky();
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    for (const [key, l] of [['land', L.land], ['sea', L.sea]]) {
      const old = key === 'land' ? texLand : texSea; if (old) gl.deleteTexture(old);
      const t2 = mkTex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, l.cv);
      RECT[key] = [l.x0 - l.m, l.y0 - l.m, l.cv.width / ldpr, l.cv.height / ldpr];
      if (key === 'land') texLand = t2; else texSea = t2;
    }
    glUploadDay();
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    for (const [key, l] of [['landN', L.landN], ['seaN', L.seaN]]) {
      if (texN[key]) { gl.deleteTexture(texN[key]); texN[key] = null; }
      if (!l || l.cv.width !== (key === 'landN' ? L.land : L.sea).cv.width) continue;
      texN[key] = mkTex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, l.cv);
    }
  }
  let texLandD = null;
  function glUploadDay() {
    if (texLandD) { gl.deleteTexture(texLandD); texLandD = null; }
    if (!L.landDay || L.landDay.cv.width !== L.land.cv.width) return;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    texLandD = mkTex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, L.landDay.cv);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
  function glSky() {
    if (!gl || !progSky) return;
    // himmel + bjerge ind i en tekstur (genbygges når døgnet har flyttet sig)
    const m = 40 * s, sq = Math.min(dpr, 1.5);
    RECT.sky = [-m, -m, VW + 2 * m, yH + m + 2];
    const tw = Math.min(4096, Math.ceil(RECT.sky[2] * sq)), th = Math.min(4096, Math.ceil(RECT.sky[3] * sq));
    if (texSky) gl.deleteTexture(texSky);
    texSky = mkTex(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    if (!fbo) fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texSky, 0);
    gl.viewport(0, 0, tw, th); gl.useProgram(progSky); gl.bindVertexArray(vao);
    if (TEX.klippe && !texRock) {
      texRock = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texRock);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, TEX.klippe); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texRock);
    gl.uniform1i(U(progSky, 'uRock'), 0); gl.uniform1f(U(progSky, 'uRockOn'), texRock ? 1 : 0);
    setGeo(progSky); gl.uniform4f(U(progSky, 'uR'), ...RECT.sky); gl.uniform2f(U(progSky, 'uTex'), tw, th); gl.uniform1f(U(progSky, 'uT'), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  // Lys, der spejles i vandet: [x, y, vandlinje, styrke, r, g, b, lag (0 = land, 1 = fjern kyst)]
  const LP = new Float32Array(64), LC = new Float32Array(64);
  function lightList() {
    const a = [];
    if (G.lamps) for (const [x, y] of G.lamps) a.push([x, G.hall.fy - 4 * s, yS, .55 / Math.max(DN.lamp, .3), 1, .86, .6, 0]);
    if (G.jettyLamp) a.push([G.jettyLamp[0], G.jettyLamp[1], yS, .85, 1, .78, .45, 0]);
    if (G.boat) a.push([G.boat.x + 6 * G.boat.u, G.boat.y - 6 * G.boat.u, G.boat.y, .9, 1, .72, .38, 0]);
    if (G.village) for (const [x, y, k] of G.village) {
      const on = hash(k, Math.floor(lastT / 9 + hash(k, 5) * 9)) > .25 ? 1 : 0;
      if (on) a.push([x, y, yH + .6 * s, .55 + .3 * hash(k, 2), 1, .78 + .1 * hash(k, 3), .45, 1]);
    }
    const n = DN.lamp < .02 ? 0 : Math.min(16, a.length);
    for (let i = 0; i < n; i++) { const v = a[i]; LP.set([v[0], v[1], v[2], v[3] * DN.lamp], i * 4); LC.set([v[4], v[5], v[6], v[7]], i * 4); }
    return n;
  }
  function glFrame(t, o0, o2, o3) {
    if (!gl) return;
    gl.bindVertexArray(vao);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.activeTexture(gl.TEXTURE5); uploadCv(texUW, uwCv);
    gl.activeTexture(gl.TEXTURE6); uploadCv(texEM, emCv);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, POST.scene.f);
    gl.viewport(0, 0, GLC.width, GLC.height);
    gl.useProgram(progMain);
    gl.uniform1i(U(progMain, 'uUW'), 5); gl.uniform1i(U(progMain, 'uEM'), 6);
    gl.uniform1i(U(progMain, 'uNL'), lightList()); gl.uniform4fv(U(progMain, 'uLp[0]'), LP); gl.uniform4fv(U(progMain, 'uLc[0]'), LC);
    const lp = clicks.filter(c => c.kind === 'ping').pop();
    gl.uniform4f(U(progMain, 'uPing'), lp ? lp.x : 0, lp ? lp.y : 0, lp ? lp.t : 0, lp ? 1 : 0);
    gl.uniform1f(U(progMain, 'uMist'), DN.mist); gl.uniform1f(U(progMain, 'uLampK'), DN.lamp);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, texLandD || texLand); gl.uniform1i(U(progMain, 'uLandD'), 7);
    gl.uniform1f(U(progMain, 'uDayOn'), texLandD ? 1 : 0);
    gl.uniform3f(U(progMain, 'uBoat'), G.boat ? G.boat.x : 0, G.boat ? G.boat.y : 0, G.boat ? 1 : 0);
    gl.uniform1f(U(progMain, 'uUWY'), UWY); gl.uniform1f(U(progMain, 'uUWH'), uwCv.height / uwK);
    setGeo(progMain); gl.uniform1f(U(progMain, 'uT'), t);
    gl.uniform2f(U(progMain, 'uView'), W, H); gl.uniform1f(U(progMain, 'uDpr'), GLC.width / W); gl.uniform1f(U(progMain, 'uCam'), camX);
    gl.uniform2f(U(progMain, 'uO0'), o0[0], o0[1]); gl.uniform2f(U(progMain, 'uO2'), o2[0], o2[1]); gl.uniform2f(U(progMain, 'uO3'), o3[0], o3[1]);
    const nOn = texN.landN && texN.seaN ? 1 : 0;
    gl.uniform1f(U(progMain, 'uNOn'), nOn);
    [['uLandN', texN.landN || texLand], ['uSeaN', texN.seaN || texSea]].forEach(([n, tex], i) => { gl.activeTexture(gl.TEXTURE3 + i); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U(progMain, n), 3 + i); });
    [['uSky', texSky, 'uSkyR', RECT.sky], ['uLand', texLand, 'uLandR', RECT.land], ['uSea', texSea, 'uSeaR', RECT.sea]].forEach(([n, tex, rn, r], i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U(progMain, n), i); gl.uniform4f(U(progMain, rn), ...r);
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Bloom: lyse dele sløres i to størrelser og lægges oven i
    if (bloomOn) {
      pass(progBright, POST.scene, POST.a1, p => gl.uniform1f(U(p, 'uThr'), 1.02));
      pass(progBlur, POST.a1, POST.b1, p => gl.uniform2f(U(p, 'uDir'), 1 / POST.a1.w, 0));
      pass(progBlur, POST.b1, POST.a1, p => gl.uniform2f(U(p, 'uDir'), 0, 1 / POST.a1.h));
      pass(progBright, POST.a1, POST.a2, p => gl.uniform1f(U(p, 'uThr'), -10));
      pass(progBlur, POST.a2, POST.b2, p => gl.uniform2f(U(p, 'uDir'), 1.6 / POST.a2.w, 0));
      pass(progBlur, POST.b2, POST.a2, p => gl.uniform2f(U(p, 'uDir'), 0, 1.6 / POST.a2.h));
    }
    pass(progComp, POST.scene, null, p => {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, POST.a1.t); gl.uniform1i(U(p, 'uB1'), 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, POST.a2.t); gl.uniform1i(U(p, 'uB2'), 2);
      gl.uniform1f(U(p, 'uBloom'), bloomOn ? 1 : 0); gl.uniform1f(U(p, 'uT'), t);
    });
  }

  let NOISE = null;
  function noiseTex() {
    if (NOISE) return NOISE;
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
    const x = c.getContext('2d'), img = x.createImageData(n, n), r = rng(31);
    const grid = (sz) => { const g = []; for (let i = 0; i < sz * sz; i++) g.push(r()); return (u, v) => { u *= sz / n; v *= sz / n; const i0 = Math.floor(u), j0 = Math.floor(v), fu = smooth(u - i0), fv = smooth(v - j0);
      const at = (i, j) => g[((j % sz + sz) % sz) * sz + ((i % sz + sz) % sz)]; return lerp(lerp(at(i0, j0), at(i0 + 1, j0), fu), lerp(at(i0, j0 + 1), at(i0 + 1, j0 + 1), fu), fv); }; };
    const oct = [grid(8), grid(16), grid(32), grid(64), grid(128)], wts = [.35, .25, .18, .12, .1];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = 0; oct.forEach((o, k) => v += o(i, j) * wts[k]); const p = (j * n + i) * 4; img.data[p] = img.data[p + 1] = img.data[p + 2] = v * 255; img.data[p + 3] = 255; }
    x.putImageData(img, 0, 0); NOISE = c; return c;
  }

  // Fotoscannede CC0-teksturer fra ambientCG (relief bagt ind i farven), se /grafik/tex/LICENSER.md
  const TEXN = ['sten', 'klippe', 'strand', 'havbund', 'murvaerk', 'vragtrae', 'planker', 'straa'];
  const TEX = {};
  // Materialepas: samme tegning en gang til, hvor alle farver er en neutral normal (vender mod beskueren)
  // og teksturerne er deres normal-kort. Giver normal-lag, som shaderen lyser med.
  let MAT = false;
  const FLATN = 'rgb(128,128,255)';
  function matCtx(g) {
    return new Proxy(g, {
      get(t, k) {
        if (k === '__raw') return t;
        if (k === 'drawImage') return (im, ...a) => { if (im && im.__mat) t.drawImage(im, ...a); };
        const v = t[k]; return typeof v === 'function' ? v.bind(t) : v;
      },
      set(t, k, v) {
        if (k === 'fillStyle' || k === 'strokeStyle') {
          // svage toninger og skygger skal ikke slette relieffet under sig
          const m = typeof v === 'string' && /^rgba\([^)]*,\s*([\d.]+)\)$/.exec(v);
          v = m && +m[1] < .5 ? 'rgba(0,0,0,0)' : FLATN;
        }
        else if (k === 'globalCompositeOperation') v = 'source-over';
        t[k] = v; return true;
      }
    });
  }
  // Dagspas: samme tegning, men natpalettens lilla/blå toner lægges om til dagsfarver efter tone og mætning
  let DAY = false;
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const sat = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, sat, l];
  }
  function hsl2rgb(h, sa, l) {
    h = ((h % 360) + 360) % 360 / 360;
    const q = l < .5 ? l * (1 + sa) : l + sa - l * sa, p = 2 * l - q;
    const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(v => Math.round(clamp(v, 0, 1) * 255));
  }
  function dayMap(r, g, b) {
    const [h, sa, l] = rgb2hsl(r, g, b);
    if (sa > .6 && l > .55 && h >= 15 && h <= 62) return null;           // lampelys
    if (sa > .42 && l > .27) return [r, g, b];                             // klare egenfarver: flag, dør, bane
    if (l > .66) return [r, g, b];                                         // sand, kalk, sne
    let nh, ns, nl = Math.min(.8, .07 + l * 1.75);
    if (h >= 195 || h < 12) {                                              // natpalettens lilla/blå
      if (sa >= .3) { nh = clamp(96 + (h - 268) * .3, 72, 128); ns = .26 + .14 * clamp((l - .05) * 4, 0, 1); nl = Math.min(.62, .09 + l * 1.45); }
      else { nh = 30 + (h >= 195 ? (h - 300) * .12 : h * .4); ns = sa * .5 + .05; nl = Math.min(.7, .1 + l * 1.6); }
    } else if (h < 72) { nh = h; ns = Math.max(sa, .2) * .8; }
    else { nh = h; ns = Math.max(sa, .28); }
    return hsl2rgb(nh, ns, nl);
  }
  function dayCol(v) {
    if (typeof v !== 'string') return v;
    let r, g, b, a = 1, m;
    if ((m = /^#([0-9a-f]{6})$/i.exec(v))) { const n = parseInt(m[1], 16); r = n >> 16; g = (n >> 8) & 255; b = n & 255; }
    else if ((m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(v))) { r = +m[1]; g = +m[2]; b = +m[3]; a = m[4] !== undefined ? +m[4] : 1; }
    else return v;
    const o = dayMap(r, g, b);
    if (!o) return `rgba(62,70,80,${a * .9})`;                             // slukket rude
    return `rgba(${o[0]},${o[1]},${o[2]},${a})`;
  }
  function dayRGB(rgb) {
    const [r, g, b] = rgb.split(',').map(Number), o = dayMap(r, g, b);
    return o ? o.join(',') : null;
  }
  function dayCtx(g) {
    const wrapG = gr => { const add = gr.addColorStop.bind(gr); gr.addColorStop = (o, c) => add(o, dayCol(c)); return gr; };
    return new Proxy(g, {
      get(t, k) {
        if (k === '__raw') return t;
        if (k === 'createLinearGradient' || k === 'createRadialGradient') return (...a) => wrapG(t[k](...a));
        const v = t[k]; return typeof v === 'function' ? v.bind(t) : v;
      },
      set(t, k, v) { if (k === 'fillStyle' || k === 'strokeStyle') v = dayCol(v); t[k] = v; return true; }
    });
  }
  function buildDay() {
    const keep = L.land, t0 = performance.now();
    DAY = true;
    try { buildLand(); L.landDay = L.land; }
    finally { DAY = false; L.land = keep; }
    if (Q.has('bench')) console.log('DAY ms', (performance.now() - t0).toFixed(0));
  }
  function buildMat() {
    const keep = { land: L.land, sea: L.sea };
    MAT = true;
    const t0 = performance.now();
    try { buildLand(); buildSea(); L.landN = L.land; L.seaN = L.sea; }
    finally { MAT = false; L.land = keep.land; L.sea = keep.sea; }
    if (Q.has('bench')) console.log('MAT ms', (performance.now() - t0).toFixed(0));
  }
  function loadTex() {
    return Promise.all(TEXN.flatMap(n => [n, n + '_n']).map(n => new Promise(res => {
      const im = new Image(); im.decoding = 'async';
      im.onload = () => { (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { TEX[n] = im; res(); }); };
      im.onerror = () => res(); im.src = '/grafik/tex/' + n + '.webp';
    })));
  }
  // tile = flisens bredde i scene-px (ved s=1)
  function texFill(c, name, alpha, tile, op = 'overlay', rot = 0) {
    const im = TEX[MAT ? name + '_n' : name];
    if (MAT) { if (!im) return; c = c.__raw || c; op = 'source-over'; }
    if (!im) return texturize(c, alpha * .8, tile / 180, op === 'multiply' ? 'multiply' : 'overlay');
    c.save(); c.globalCompositeOperation = op; c.globalAlpha = alpha;
    const pat = c.createPattern(im, 'repeat'), k = tile * s / im.width;
    pat.setTransform(new DOMMatrix().rotate(rot).scale(k));
    c.fillStyle = pat; c.fillRect(-1e4, -1e4, 2e4, 2e4); c.restore();
  }
  function texturize(c, alpha, scale = 1, op = 'soft-light') {
    if (MAT) return;
    c.save(); c.globalCompositeOperation = op; c.globalAlpha = alpha;
    const pat = c.createPattern(noiseTex(), 'repeat'); pat.setTransform && pat.setTransform(new DOMMatrix().scale(scale * s));
    c.fillStyle = pat; c.fillRect(-1e4, -1e4, 2e4, 2e4); c.restore();
  }

  function spruce(c, x, y, h, col, rnd) {
    const n = Math.max(6, Math.round(h / (2.6 * s))), detail = h > 14 * s;
    c.fillStyle = col; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round';
    c.lineWidth = Math.max(.7 * s, h * .026); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h * .98); c.stroke();
    // tæt kerne
    c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + h * .1, y - h * .22); c.lineTo(x - h * .1, y - h * .22); c.fill();
    const tw = new Path2D();
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const f = i / n, yy = y - h * .96 + h * .86 * f + (rnd() - .5) * h * .015;
      const len = h * (.05 + .3 * Math.pow(f, .85)) * (.75 + .5 * rnd());
      for (const sd of [-1, 1]) {
        const l2 = len * (.8 + .4 * rnd()), ex = x + sd * l2, ey = yy + l2 * (.15 + .35 * f), th = Math.max(1.1 * s, l2 * .2);
        // grenen som fyldt, hængende kile
        c.moveTo(x, yy - th * .6);
        c.quadraticCurveTo(x + sd * l2 * .55, yy - th * .4, ex, ey);
        c.quadraticCurveTo(x + sd * l2 * .45, yy + th * 1.1, x, yy + th * 1.3);
        if (detail) {
          const k2 = Math.max(2, Math.round(l2 / (1.4 * s)));
          for (let k = 1; k <= k2; k++) { const u = k / k2, bx = x + sd * l2 * u, by = yy + (ey - yy) * u * u + th * (1 - u) * .5, tl = (1.2 + 1.8 * rnd()) * s * (1.05 - u * .4);
            tw.moveTo(bx, by); tw.lineTo(bx + sd * tl * .3, by + tl); tw.moveTo(bx, by - th * .3 * (1 - u)); tw.lineTo(bx + sd * tl * .6, by - tl * .6); }
        }
      }
    }
    c.fill();
    if (detail) { c.lineWidth = Math.max(.5 * s, h * .009); c.stroke(tw); }
  }

  function broadleaf(c, x, y, h, col, rnd) {
    c.strokeStyle = col; c.fillStyle = col; c.lineCap = 'round';
    c.lineWidth = h * .05; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + h * .02, y - h * .3, x, y - h * .5); c.stroke();
    c.lineWidth = h * .02; c.beginPath();
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (rnd() - .5) * 2.4, l = h * (.18 + .2 * rnd()); c.moveTo(x, y - h * (.4 + .12 * rnd())); c.lineTo(x + Math.cos(a) * l, y - h * .5 + Math.sin(a) * l * .9); }
    c.stroke();
    const cx = x, cy = y - h * .64, rx = h * .36, ry = h * .3;
    // massen
    c.beginPath(); c.ellipse(cx, cy + ry * .1, rx * .82, ry * .78, 0, 0, TAU); c.fill();
    // bladklaser i kanten
    c.beginPath();
    for (let k = 0; k < 420; k++) {
      const a = rnd() * TAU, rr = .7 + .35 * Math.sqrt(rnd());
      const lx = cx + Math.cos(a) * rx * rr, ly = cy + Math.sin(a) * ry * rr * (Math.sin(a) > 0 ? .8 : 1);
      const r = h * (.008 + .016 * rnd()); c.moveTo(lx + r, ly); c.arc(lx, ly, r, 0, TAU);
    }
    c.fill();
  }

  function grassField(c, pr, x0, x1, rnd, crestOnly) {
    c.save(); c.lineCap = 'round';
    const dark = new Path2D(), mid = new Path2D(), lite = new Path2D();
    for (let x = x0; x < x1; x += .9 * s) {
      const top = pr.yAt(x); if (top > yS - 3 * s) continue;
      const rows = crestOnly ? 1 : Math.ceil((yS - top) / (5 * s));
      for (let r = 0; r < rows; r++) {
        const y = r === 0 ? top + 1 * s : lerp(top + 2 * s, yS - 2 * s, rnd());
        if (r > 0 && rnd() < .55) continue;
        const h = (r === 0 ? 3 + rnd() * 7 : 1.5 + rnd() * 4) * s, lean = (rnd() - .45) * h * .5;
        const P = r === 0 ? (rnd() < .5 ? lite : dark) : (rnd() < .7 ? dark : mid);
        P.moveTo(x, y + 1 * s); P.quadraticCurveTo(x + lean * .2, y - h * .6, x + lean, y - h);
      }
    }
    c.lineWidth = .7 * s;
    c.strokeStyle = 'rgba(22,12,30,.85)'; c.stroke(dark);
    c.strokeStyle = 'rgba(70,45,80,.6)'; c.stroke(mid);
    c.strokeStyle = 'rgba(120,80,90,.7)'; c.stroke(lite);
    c.restore();
  }

  function lanterns(c, r) {
    // Lanterner langs stien: små pæle med varmt lys, som gløder (HDR) og lyser jorden op
    const len = r.L[r.L.length - 1];
    G.lanterns = [];
    for (let d = 40 * s; d < len - 20 * s; d += 46 * s) {
      const [x, y] = atLen(r.p, r.L, d); if (y > yS - 3 * s) continue;
      const side = (G.lanterns.length % 2 ? 1 : -1) * 4 * s, lx = x + side, ly = y + 1.5 * s;
      c.save(); c.globalCompositeOperation = 'screen'; glow(c, lx, ly - 6 * s, 16 * s, '255,170,90', .35); c.restore();
      c.fillStyle = '#140a18'; c.fillRect(lx - .45 * s, ly - 7 * s, .9 * s, 7 * s);
      c.fillRect(lx - 1.4 * s, ly - 9.2 * s, 2.8 * s, .6 * s);
      c.fillStyle = '#ffd890'; c.fillRect(lx - .9 * s, ly - 8.6 * s, 1.8 * s, 1.8 * s);
      G.lanterns.push([lx, ly - 7.7 * s]);
    }
  }
  function footpath(c, pts, w) {
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = 'rgba(120,80,95,.45)'; c.lineWidth = w;
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1] + 2 * s) : c.moveTo(p[0], p[1] + 2 * s)); c.stroke();
    c.strokeStyle = 'rgba(190,130,130,.25)'; c.lineWidth = w * .45;
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1] + 1.5 * s) : c.moveTo(p[0], p[1] + 1.5 * s)); c.stroke();
    c.restore();
  }

  function rockT(c, x, y, w, h, rnd, base = '#2a1a36') {
    c.save();
    c.beginPath(); c.moveTo(x - w / 2, y);
    const pts = 9; for (let k = 0; k <= pts; k++) { const a = Math.PI + k / pts * Math.PI, rr = 1 + (rnd() - .5) * .25; c.lineTo(x + Math.cos(a) * w / 2 * rr, y + Math.sin(a) * h * rr); }
    c.closePath();
    const g = c.createLinearGradient(x - w / 2, y - h, x + w / 2, y);
    g.addColorStop(0, mix(base, '#000000', .1)); g.addColorStop(1, mix(base, '#000000', .45));
    c.fillStyle = g; c.fill(); c.clip(); texFill(c, 'sten', 1, Math.max(30, w / s * 1.4), 'multiply');
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = .6 * s;
    for (let k = 0; k < 3; k++) { c.beginPath(); const sx = x + (rnd() - .5) * w * .6; c.moveTo(sx, y - h * (.2 + rnd() * .6)); c.lineTo(sx + (rnd() - .5) * w * .3, y); c.stroke(); }
    c.restore();
  }

  function jetty(c, rnd) {
    // Badebro med pæle ud i vandet og en fortøjet robåd
    const x0 = VW * .455, yb = yS - 2 * s, len = 70 * s, u = s;
    c.save();
    c.fillStyle = '#20121e';
    for (let k = 0; k <= 6; k++) { const x = x0 + k * len / 6; c.fillRect(x - .9 * u, yb, 1.8 * u, (yM - yb) + 4 * u); }
    c.fillStyle = '#3a2430'; c.fillRect(x0 - 2 * u, yb - 2.2 * u, len + 4 * u, 2.4 * u);
    c.save(); c.beginPath(); c.rect(x0 - 2 * u, yb - 2.2 * u, len + 4 * u, 2.4 * u); c.clip(); texFill(c, 'planker', .8, 18, 'multiply', 90); c.restore();
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = .4 * u;
    for (let k = 0; k < 40; k++) { const x = x0 + k * len / 40; c.beginPath(); c.moveTo(x, yb - 2.2 * u); c.lineTo(x, yb); c.stroke(); }
    c.strokeStyle = 'rgba(255,190,150,.4)'; c.lineWidth = .5 * u; c.beginPath(); c.moveTo(x0 - 2 * u, yb - 2.2 * u); c.lineTo(x0 + len + 2 * u, yb - 2.2 * u); c.stroke();
    // gelænder og lygte for enden
    c.strokeStyle = '#1a0e18'; c.lineWidth = .8 * u;
    c.beginPath(); c.moveTo(x0 + len, yb - 2 * u); c.lineTo(x0 + len, yb - 16 * u); c.stroke();
    c.fillStyle = '#ffd08a'; c.fillRect(x0 + len - 1.4 * u, yb - 19 * u, 2.8 * u, 3.4 * u);
    G.jettyLamp = [x0 + len, yb - 17.5 * u]; G.deck = [x0 + len * .72, yb - 2.2 * u];
    // robåd
    const bx = x0 + len * .55, by = yb + 5 * u;
    c.fillStyle = '#5a2a2a'; c.beginPath(); c.moveTo(bx - 13 * u, by - 2 * u); c.quadraticCurveTo(bx, by + 4 * u, bx + 14 * u, by - 2.5 * u); c.lineTo(bx + 12 * u, by - 3.5 * u); c.lineTo(bx - 11 * u, by - 3.2 * u); c.fill();
    c.fillStyle = '#e6d6c0'; c.fillRect(bx - 11 * u, by - 3.6 * u, 23 * u, .8 * u);
    c.strokeStyle = '#2a1a1a'; c.lineWidth = .7 * u; c.beginPath(); c.moveTo(bx - 4 * u, by - 3 * u); c.lineTo(bx - 14 * u, by + 1 * u); c.moveTo(bx - 12 * u, by - 3 * u); c.lineTo(x0 + len * .3, yb); c.stroke();
    c.restore();
  }

  function eelgrass(c, rnd) {
    // Ålegræs-eng: lange, smalle blade der bøjer i strømmen
    const P = [new Path2D(), new Path2D(), new Path2D()];
    for (let i = 0; i < 2600; i++) {
      const x = VW * (rnd() < .55 ? .02 + rnd() * .26 : .4 + rnd() * .2), y = G.bed.yAt(x) + (2 + rnd() * 16) * s;
      const h = (8 + Math.pow(rnd(), 1.5) * 30) * s, lean = (.3 + rnd() * .5) * h;
      const p = P[Math.floor(rnd() * 3)];
      p.moveTo(x, y); p.bezierCurveTo(x + lean * .1, y - h * .5, x + lean * .6, y - h * .8, x + lean, y - h);
    }
    c.save(); c.lineCap = 'round';
    c.lineWidth = .9 * s; c.strokeStyle = 'rgba(30,60,40,.9)'; c.stroke(P[0]);
    c.strokeStyle = 'rgba(60,100,50,.85)'; c.stroke(P[1]);
    c.lineWidth = .7 * s; c.strokeStyle = 'rgba(110,140,70,.8)'; c.stroke(P[2]);
    c.restore();
  }

  function stoneFill(c, x0, y0, x1, y1) {
    const g = c.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, '#5a6a6c'); g.addColorStop(.35, '#d8dccc'); g.addColorStop(.6, '#aab2a8'); g.addColorStop(1, '#46565e');
    return g;
  }

  function wreck(c, rnd) {
    // Vraget af Havørnen – halvt begravet i sandet
    const cx = VW * .52, by = G.bed.yAt(cx) + 8 * s, u = s * 1.55, L2 = 150 * u;
    c.save(); c.translate(cx, by); c.rotate(-.09);
    // skrog
    c.beginPath(); c.moveTo(-L2 * .5, -6 * u);
    c.bezierCurveTo(-L2 * .52, -22 * u, -L2 * .4, -30 * u, -L2 * .2, -31 * u);
    c.lineTo(L2 * .3, -33 * u); c.quadraticCurveTo(L2 * .48, -34 * u, L2 * .56, -48 * u); // stævn
    c.lineTo(L2 * .5, -6 * u); c.closePath();
    let g = c.createLinearGradient(0, -48 * u, 0, 0); g.addColorStop(0, '#b09070'); g.addColorStop(1, '#4a4040');
    c.fillStyle = g; c.fill();
    c.save(); c.clip(); texFill(c, 'vragtrae', 1, 64 * u / s, 'multiply', -5);
    c.strokeStyle = 'rgba(10,8,8,.25)'; c.lineWidth = .7 * u;
    for (let k = 0; k < 9; k++) { c.beginPath(); c.moveTo(-L2 * .55, -8 * u - k * 3.4 * u); c.bezierCurveTo(-L2 * .2, -10 * u - k * 3.4 * u, L2 * .2, -11 * u - k * 3.6 * u, L2 * .6, -12 * u - k * 4.2 * u); c.stroke(); }
    c.strokeStyle = 'rgba(220,200,170,.07)'; for (let k = 0; k < 9; k++) { c.beginPath(); c.moveTo(-L2 * .55, -9 * u - k * 3.4 * u); c.bezierCurveTo(-L2 * .2, -11 * u - k * 3.4 * u, L2 * .2, -12 * u - k * 3.6 * u, L2 * .6, -13 * u - k * 4.2 * u); c.stroke(); }
    // hul i skroget med blottede spanter
    c.fillStyle = '#0c0a10'; c.beginPath(); c.moveTo(-L2 * .25, -6 * u); c.lineTo(-L2 * .22, -24 * u); c.lineTo(-L2 * .05, -27 * u); c.lineTo(L2 * .02, -16 * u); c.lineTo(-L2 * .02, -6 * u); c.fill();
    c.strokeStyle = '#4a3a30'; c.lineWidth = 1.6 * u;
    for (let k = 0; k < 5; k++) { const fx = -L2 * .23 + k * L2 * .055; c.beginPath(); c.moveTo(fx, -6 * u); c.quadraticCurveTo(fx - 2 * u, -18 * u, fx + 1 * u, -26 * u + k * 1.5 * u); c.stroke(); }
    // koøjer
    for (let k = 0; k < 4; k++) { const px2 = L2 * (.08 + k * .1); c.fillStyle = '#3a3430'; c.beginPath(); c.arc(px2, -22 * u, 2.6 * u, 0, TAU); c.fill(); c.fillStyle = '#0a0a10'; c.beginPath(); c.arc(px2, -22 * u, 1.7 * u, 0, TAU); c.fill(); }
    // rurer og alger
    for (let k = 0; k < 80; k++) { c.fillStyle = rnd() < .5 ? 'rgba(220,215,200,.5)' : `rgba(70,${120 + rnd() * 50 | 0},70,.5)`; c.beginPath(); c.arc((rnd() - .5) * L2, -rnd() * 40 * u, (.4 + rnd()) * u, 0, TAU); c.fill(); }
    c.restore();
    // ræling
    c.strokeStyle = '#3a2e28'; c.lineWidth = 1.6 * u; c.beginPath(); c.moveTo(-L2 * .2, -31 * u); c.lineTo(L2 * .3, -33 * u); c.quadraticCurveTo(L2 * .48, -34 * u, L2 * .56, -48 * u); c.stroke();
    // navn på stævnen
    c.save(); c.translate(L2 * .36, -27 * u); c.rotate(-.12);
    c.fillStyle = 'rgba(230,210,160,.55)'; c.font = `600 ${4.2 * u}px Georgia, serif`; c.textAlign = 'center'; c.fillText('HAVØRNEN', 0, 0);
    c.restore();
    // knækket mast med rester af rigning
    c.save(); c.translate(-L2 * .02, -31 * u); c.rotate(-.55);
    c.fillStyle = '#3a2e26'; c.fillRect(-1.6 * u, -62 * u, 3.2 * u, 62 * u);
    c.fillRect(-14 * u, -46 * u, 28 * u, 2 * u);
    c.restore();
    c.strokeStyle = 'rgba(60,50,40,.7)'; c.lineWidth = .5 * u; c.beginPath(); c.moveTo(L2 * .45, -40 * u); c.quadraticCurveTo(L2 * .2, -50 * u, -L2 * .02 + 30 * u, -31 * u - 48 * u); c.moveTo(-L2 * .4, -26 * u); c.quadraticCurveTo(-L2 * .3, -45 * u, -L2 * .02 + 25 * u, -31 * u - 40 * u); c.stroke();
    // sand op ad skroget
    g = c.createLinearGradient(0, -12 * u, 0, 0); g.addColorStop(0, 'rgba(110,110,100,0)'); g.addColorStop(1, 'rgba(110,110,100,.95)');
    c.fillStyle = g; c.beginPath(); c.moveTo(-L2 * .6, 2 * u); c.quadraticCurveTo(-L2 * .2, -14 * u, L2 * .2, -9 * u); c.quadraticCurveTo(L2 * .5, -6 * u, L2 * .65, 2 * u); c.fill();
    c.restore();
  }

  function anchor(c, rnd) {
    const ax = VW * .45, ay = G.bed.yAt(ax) + 3 * s, u = s;
    c.save(); c.translate(ax, ay); c.rotate(.5);
    c.strokeStyle = '#3a3238'; c.lineWidth = 2.6 * u; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -26 * u); c.lineTo(0, 0); c.moveTo(-7 * u, -20 * u); c.lineTo(7 * u, -20 * u); c.stroke();
    c.beginPath(); c.arc(0, -10 * u, 10 * u, .2 * Math.PI, .8 * Math.PI); c.stroke();
    c.beginPath(); c.arc(0, -29 * u, 2.6 * u, 0, TAU); c.stroke();
    c.fillStyle = '#3a3238'; for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(sd * 8 * u, -6 * u); c.lineTo(sd * 12 * u, -9 * u); c.lineTo(sd * 9 * u, -2 * u); c.fill(); }
    c.strokeStyle = 'rgba(160,90,50,.5)'; c.lineWidth = 1 * u; c.beginPath(); c.moveTo(0, -20 * u); c.lineTo(0, -4 * u); c.stroke(); // rust
    c.restore();
    // kæde
    c.strokeStyle = '#2a2428'; c.lineWidth = .9 * s;
    for (let k = 0; k < 22; k++) { const x = ax - 14 * s - k * 3.4 * s, y = G.bed.yAt(x) + 3 * s + Math.sin(k * .7) * 1.5 * s; c.beginPath(); c.ellipse(x, y, 1.9 * s, k % 2 ? 1.1 * s : .5 * s, 0, 0, TAU); c.stroke(); }
  }

  function turtle(t) {
    const per = 70, e = fract(t / per + .3), x = lerp(-VW * .08, VW * 1.08, e), y = yM + H * .12 + Math.sin(t * .25) * 14 * s, sz = 26 * s;
    const fl = Math.sin(t * 1.6);
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * .25 + 1) * .05);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = .92;
    ctx.fillStyle = '#3a4a34';
    // svømmefødder
    ctx.save(); ctx.translate(sz * .15, -sz * .25); ctx.rotate(-.6 + fl * .55); ctx.beginPath(); ctx.ellipse(sz * .35, 0, sz * .5, sz * .12, .2, 0, TAU); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(sz * .15, sz * .22); ctx.rotate(.6 - fl * .55); ctx.beginPath(); ctx.ellipse(sz * .32, 0, sz * .46, sz * .11, -.2, 0, TAU); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(-sz * .35, sz * .16); ctx.rotate(.4 + fl * .2); ctx.beginPath(); ctx.ellipse(-sz * .12, 0, sz * .18, sz * .08, 0, 0, TAU); ctx.fill(); ctx.restore();
    // hoved
    ctx.beginPath(); ctx.ellipse(sz * .62, -sz * .02, sz * .17, sz * .12, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#0a0a0a'; ctx.beginPath(); ctx.arc(sz * .68, -sz * .06, sz * .025, 0, TAU); ctx.fill();
    // skjold
    const g = ctx.createRadialGradient(-sz * .05, -sz * .15, 1, 0, 0, sz * .5); g.addColorStop(0, '#8a7a4a'); g.addColorStop(.7, '#4a4026'); g.addColorStop(1, '#2a2416');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, sz * .48, sz * .3, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(20,16,8,.6)'; ctx.lineWidth = .7 * s;
    ctx.beginPath(); for (let k = -1; k <= 1; k++) { ctx.moveTo(k * sz * .17, -sz * .28); ctx.lineTo(k * sz * .2, sz * .28); } ctx.moveTo(-sz * .45, -sz * .05); ctx.lineTo(sz * .45, -sz * .05); ctx.stroke();
    ctx.restore();
  }

  function ray(t) {
    const per = 95, e = fract(t / per + .62), x = lerp(VW * 1.1, -VW * .1, e), y = yM + H * .26 + Math.sin(t * .18) * 10 * s, sz = 46 * s;
    const fl = Math.sin(t * 1.1);
    ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1);
    ctx.globalAlpha = .55; ctx.fillStyle = '#14242e';
    ctx.beginPath(); ctx.moveTo(sz * .5, 0);
    ctx.bezierCurveTo(sz * .3, -sz * .1, sz * .05, -sz * (.45 + fl * .12), -sz * .1, -sz * (.5 + fl * .18));
    ctx.bezierCurveTo(-sz * .15, -sz * .2, -sz * .3, -sz * .05, -sz * .35, 0);
    ctx.bezierCurveTo(-sz * .3, sz * .05, -sz * .15, sz * .1, -sz * .1, sz * (.12 - fl * .05));
    ctx.bezierCurveTo(sz * .05, sz * .08, sz * .3, sz * .06, sz * .5, 0); ctx.fill();
    ctx.strokeStyle = '#14242e'; ctx.lineWidth = 1 * s; ctx.beginPath(); ctx.moveTo(-sz * .33, 0); ctx.quadraticCurveTo(-sz * .7, sz * .03 * fl, -sz * 1.05, sz * .02); ctx.stroke();
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function gulls(t) {
    ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = 'rgba(30,18,40,.85)'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < 5; i++) {
      const sp = .012 + hash(i, 1) * .01, e = fract(t * sp + hash(i, 2)), x = lerp(-VW * .05, VW * 1.05, e) + Math.sin(t * .3 + i) * 20 * s;
      const y = H * (.3 + hash(i, 3) * .12) + Math.sin(t * .5 + i * 2) * 8 * s, w = (5 + hash(i, 4) * 4) * s, f = Math.sin(t * (4 + hash(i, 5) * 2) + i * 3);
      ctx.lineWidth = .9 * s; ctx.beginPath(); ctx.moveTo(x - w, y - f * w * .5); ctx.quadraticCurveTo(x - w * .4, y - w * .35 - f * w * .1, x, y); ctx.quadraticCurveTo(x + w * .4, y - w * .35 - f * w * .1, x + w, y - f * w * .5); ctx.stroke();
    }
    ctx.restore();
  }

  function limb(x, y, a1, l1, a2, l2, w1, w2) {
    const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1;
    const fx = kx + Math.sin(a1 + a2) * l2, fy = ky + Math.cos(a1 + a2) * l2;
    ctx.lineWidth = w1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.lineWidth = w2; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    return [kx, ky, fx, fy];
  }
  const RIM = 'rgba(255,196,150,.8)';

  function legs4(u, p, hipF, hipH, len, wid, amp) {
    const L1 = len * .52, L2 = len * .5;
    for (const [hx, hy, ph, front] of [[hipF[0], hipF[1], 0, 1], [hipH[0], hipH[1], Math.PI, 0], [hipF[0] - .9 * u, hipF[1], Math.PI, 1], [hipH[0] + .9 * u, hipH[1], 0, 0]]) {
      const sw = Math.sin(p + ph), lift = Math.max(0, Math.cos(p + ph));
      const a1 = sw * amp + (front ? .05 : .25), a2 = front ? -lift * 1.25 : -.55 - lift * .6 + sw * .2;
      limb(hx, hy, a1, L1, a2, L2 * (1 - lift * .12), wid, wid * .7);
    }
  }

  function person(x, y, u, o) {
    const H8 = 23 * u, head = H8 / (o.child ? 5.6 : 7.5), hip = -H8 * (o.child ? .47 : .52), sh = -H8 * (o.child ? .74 : .8);
    const ph = o.walk || 0, st = o.stride || 0, bob = Math.abs(Math.sin(ph)) * .4 * u * (st > 0 ? 1 : 0) + (o.crouch || 0) * u;
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const skin = o.skin || '#c89070';
    // ben
    const leg = (phase, back) => {
      const sw = Math.sin(phase) * st, lift = Math.max(0, Math.cos(phase)) * st;
      const a1 = sw + (o.legSpread || 0) * (back ? -1 : 1), a2 = -lift * 1.4 - (o.knee || 0);
      ctx.strokeStyle = back ? mix(o.pants, '#000000', .35) : o.pants;
      const [kx, ky, fx, fy] = limb(0, hip + bob, a1, -hip * .52, a2, -hip * .5, 1.9 * u, 1.45 * u);
      ctx.strokeStyle = '#0c0a10'; ctx.lineWidth = 1.3 * u; ctx.beginPath(); ctx.moveTo(fx - .3 * u, fy); ctx.lineTo(fx + 1.3 * u, fy + .1 * u); ctx.stroke(); // sko
    };
    leg(ph + Math.PI, 1);
    // bagerste arm
    const arm = (a1, a2, back, racket) => {
      ctx.strokeStyle = back ? mix(o.jacket, '#000000', .35) : o.jacket;
      const [ex, ey, hx, hy] = limb(.2 * u, sh + 1 * u + bob, a1, H8 * .17, a2, H8 * .15, 1.35 * u, 1.05 * u);
      ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hx, hy, .65 * u, 0, TAU); ctx.fill();
      if (racket) {
        const ra = a1 + a2 + (o.racketA || 0), rx = hx + Math.sin(ra) * 4.6 * u, ry = hy + Math.cos(ra) * 4.6 * u;
        ctx.strokeStyle = '#1a1a22'; ctx.lineWidth = .55 * u; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(rx, ry); ctx.stroke();
        ctx.strokeStyle = 'rgba(230,235,240,.9)'; ctx.lineWidth = .5 * u; ctx.beginPath(); ctx.ellipse(rx + Math.sin(ra) * 2.2 * u, ry + Math.cos(ra) * 2.2 * u, 1.5 * u, 2.3 * u, -ra, 0, TAU); ctx.stroke();
      }
    };
    if (o.armB) arm(o.armB[0], o.armB[1], 1, false); else arm(-Math.sin(ph) * st * .9, -.3, 1, false);
    // krop: hofter, talje, skuldre
    ctx.fillStyle = o.pants; ctx.beginPath(); ctx.ellipse(0, hip + bob, 1.9 * u, 1.3 * u, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = o.jacket;
    ctx.beginPath(); ctx.moveTo(-1.8 * u, hip + bob - .2 * u); ctx.lineTo(-2.1 * u, sh + 1.4 * u + bob); ctx.quadraticCurveTo(-1.8 * u, sh + bob, 0, sh - .2 * u + bob); ctx.quadraticCurveTo(1.9 * u, sh + bob, 2.1 * u, sh + 1.4 * u + bob); ctx.lineTo(1.9 * u, hip + bob - .2 * u); ctx.closePath(); ctx.fill();
    leg(ph, 0);
    if (o.dress) { // kjole med skørt der svinger og glimter
      const sw = Math.sin(ph) * st * .9 * u, wy0 = hip + bob - 1.2 * u, wy1 = hip + bob + H8 * .2;
      ctx.fillStyle = o.dress; ctx.beginPath(); ctx.moveTo(-1.9 * u, wy0); ctx.lineTo(1.9 * u, wy0);
      ctx.quadraticCurveTo(3.4 * u + sw, wy1 - 1 * u, 3.8 * u + sw, wy1); ctx.quadraticCurveTo(sw * .5, wy1 + 1.2 * u, -3.6 * u + sw, wy1);
      ctx.quadraticCurveTo(-3.2 * u + sw, wy1 - 1 * u, -1.9 * u, wy0); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-1.9 * u, wy0 - .2 * u, 3.8 * u, .7 * u);
      if (o.glitter !== undefined) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let j = 0; j < 9; j++) {
          const gx = (hash(j, 81) - .5) * 6 * u + sw * hash(j, 83), gy = lerp(sh + 1.5 * u + bob, wy1 - .4 * u, hash(j, 82));
          const tw = Math.pow(Math.max(0, Math.sin(o.glitter * (3 + hash(j, 84) * 4) + j * 2)), 6);
          if (tw > .05) glow(ctx, gx, gy, (1.2 + tw * 1.8) * u, '255,240,250', .9 * tw, 1);
        }
        ctx.restore();
      }
    }
    // hals og hoved
    ctx.fillStyle = skin; ctx.fillRect(-.5 * u, sh - 1.6 * u + bob, 1 * u, 1.8 * u);
    const hy = sh - head * .75 + bob;
    ctx.beginPath(); ctx.ellipse(.15 * u, hy, head * .42, head * .5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = o.hair || '#2a1a10';
    ctx.beginPath(); ctx.ellipse(-.15 * u, hy - head * .14, head * .46, head * .4, 0, Math.PI * .95, Math.PI * 2.08); ctx.fill();
    if (o.pony) { const pb = Math.sin(ph * 2) * .25; ctx.beginPath(); ctx.ellipse(-head * .55, hy + head * .1, .8 * u, 2.2 * u, .5 + pb, 0, TAU); ctx.fill(); }
    // forreste arm (vinker, slår eller svinger)
    if (o.armA) arm(o.armA[0], o.armA[1], 0, !!o.racket);
    else if (o.wave !== undefined) arm(-2.7, .5 + Math.sin(o.wave * 6) * .45, 0, false);
    else arm(Math.sin(ph) * st * .9, -.35, 0, false);
    // kantlys fra solen
    rimStroke(.5 * u, () => { ctx.beginPath(); ctx.arc(.15 * u, hy, head * .46, -1.6, .2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(.2 * u, sh - .2 * u + bob); ctx.quadraticCurveTo(1.9 * u, sh + bob, 2.1 * u, sh + 1.4 * u + bob); ctx.stroke(); });
    ctx.restore();
  }

  // ---------- Hovedløkken ----------
  // Sænk den interne opløsning, hvis enheden ikke kan følge med (og hæv den igen, hvis der er luft)
  let quality = 1, fpsAcc = 0, fpsN = 0, lastNow = 0, adaptT = 0;
  function adapt(now) {
    if (lastNow) { const dt = now - lastNow; if (dt < 200) { fpsAcc += dt; fpsN++; } }
    lastNow = now;
    if (now - adaptT < 2500 || fpsN < 60) return;
    const avg = fpsAcc / fpsN; fpsAcc = 0; fpsN = 0; adaptT = now;
    const old = quality;
    if (avg > 26 && quality <= .5 && bloomOn) bloomOn = false;
    if (avg > 26 && quality > .5) quality = Math.max(.5, quality - .2);
    else if (avg < 17.5 && quality < 1) quality = Math.min(1, quality + .1);
    if (quality !== old) { cv.width = Math.round(W * dpr * quality); cv.height = Math.round(H * dpr * quality); dprQ = dpr * quality; glResize(); }
  }
  let dprQ = 1;
  let benchT = null;
  function frameAt(tt) { benchT = tt; const r = running; running = false; frame(performance.now()); running = r; benchT = null; }
  function frame(now) {
    if (!W) return;
    const t = benchT !== null ? benchT : FREEZE ? (FIX || 0) : (now - t0) / 1000 + (FIX !== null ? FIX : reduceMQ.matches ? 33.6 : 0);
    lastT = t;
    sayHere = {}; hitList = [];
    if (Q.has('tl') && !timelapse && !Q.has('hour')) timelapse = { t: t - +Q.get('tl'), h0: cphNow().hrs };
    if (timelapse) { DN.at = 0; if (t - timelapse.t > 9 || t < timelapse.t) { timelapse = null; } }
    if (now - DN.at > (timelapse ? 0 : 5000)) {
      DN.at = now;
      if (dayState() && gl) { if (DN.wd > .001 && !L.landDay) { buildDay(); glUploadDay(); } glSky(); }
    }
    // Kamera: på smalle skærme glider panoramaet langsomt fra side til side
    const range = Math.max(0, VW - W);
    if (range > 0) {
      const auto = range * (.5 - .5 * Math.cos(t * .045 + 3.4));
      let target = auto;
      if (userCam !== null) { const since = (now - userCamT) / 1000; target = since < 6 ? userCam : lerp(userCam, auto, smooth(clamp((since - 6) / 4, 0, 1))); if (since > 10) userCam = null; }
      camX = dragging ? camX : target;
      camX = clamp(camX, 0, range);
    } else camX = 0;
    px += (ptx - px) * .05; py += (pty - py) * .05;
    const P = d => [-px * d * 22 * s, -py * d * 8 * s + scrollY * (1 - d) * .25];
    const o0 = P(.15), o2 = P(.45), o3 = P(.8);
    G.o0 = o0; G.o2 = o2;
    // Under vandet: eget lærred, som shaderen lyser med kaustik, dis og farvetab
    for (const c of [uwC, emC]) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, c.canvas.width, c.canvas.height); }
    uwC.setTransform(uwK, 0, 0, uwK, (-camX + o3[0]) * uwK, (o3[1] - UWY) * uwK);
    const k2 = uwK * emCv.width / uwCv.width;
    emC.setTransform(k2, 0, 0, k2, (-camX + o3[0]) * k2, (o3[1] - UWY) * k2);
    ctx = uwC; underwater(t, o3[0], o3[1]); ctx = ctx0;
    glFrame(t, o0, o2, o3);
    ctx.setTransform(dprQ, 0, 0, dprQ, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    const at = (o) => ctx.setTransform(dprQ, 0, 0, dprQ, (-camX + o[0]) * dprQ, o[1] * dprQ);
    at(o0); shootingStars(t); constellation(t); timeArc(t);
    if (DN.wd > .15) say('sol', sunX, DN.sunY, 34); if (DN.moon[3] > .3) say('maane', DN.moon[0], DN.moon[1], 26);
    at(o2); atmosphere(t);
    at(P(.3)); dennis(t); gulls(t); balloon(t);
    at(o2); boat(t); landLife(t);
    const C = G.court, k = Math.floor((t - 6) / 14);
    for (let j = k - 1; j <= k; j++) if (j >= 0) comet(t, [C.x + 10 * s, C.y - 30 * s], [VW * (.5 + hash(j) * .2), -H * .15], [VW * 1.08, H * (.08 + hash(j, 3) * .2)], 6 + j * 14, 4.2);
    clicks.forEach(c => { if (c.kind === 'comet') comet(t, c.p0, c.p1, c.p2, c.t, 2.8); });
    if (Q.has('hover')) hover = spots()[+Q.get('hover')] || null;
    if (Q.has('ping') && !clicks.length) { const [a, b, c2] = Q.get('ping').split(',').map(Number); clicks.push({ kind: 'ping', t: t - (c2 || 1), x: VW * a, y: H * b }); }
    if (Q.has('egg') && !forced) { const k = Q.get('egg'), q = hitList.find(h => h[0] === k); if (q) eggAt(q[1][0], q[1][1], t - (+Q.get('egge') || .8)); }
    speech(t);
    if (hover) label(hover, t);
    if (running && !FREEZE && benchT === null) { adapt(now); requestAnimationFrame(frame); }
  }

  // ---------- Klikbare steder ----------
  const spots = () => [
    { name: 'Defend Munkemaen', sub: 'Forsvar huset', href: '/defend-munkemaen/', x: G.house.x - 8 * s, y: G.house.y - 30 * s, r: 52 * s, d: .45 },
    { name: 'Coach Bangs trænerkartotek', sub: 'Næsby IF Badminton', href: '/badminton-kartotek/', x: G.court.x, y: G.court.y - 10 * s, r: 58 * s, d: .45 },
    ...(G.balloon ? [{ name: 'Coach Bang · badmintontræner i Næsby IF', sub: 'tryk på ballonen 🏸', href: null, x: G.balloon[0], y: G.balloon[1] - 20 * s, r: 40 * s, d: .3 }] : []),
    ...(G.forestTrail ? [{ name: 'Kurs · Apple Watch-app til skoven', sub: '', href: null, x: G.forestTrail.p[0][0] + 14 * s, y: G.forestTrail.p[0][1] - 24 * s, r: 30 * s, d: .45 }] : []),
    ...(G.sub ? [{ name: 'Ekspeditionen · The Crew-logbog', sub: 'iPhone-app', href: null, x: G.sub.x, y: G.sub.y, r: 50 * s, d: .8 }] : []),
    { name: 'Gry og Hundebanden', sub: 'Red dyrenes unger', href: '/hundebanden/', x: VW * lerp(.045, .335, .5 - .5 * Math.cos((lastT - 3.7) * .085)), y: yS - 14 * s, r: 64 * s, d: .45 },
  ];
  function label(h, t) {
    const o = [-px * h.d * 22 * s, -py * h.d * 8 * s];
    ctx.setTransform(dprQ, 0, 0, dprQ, (-camX + o[0]) * dprQ, o[1] * dprQ);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.font = `700 ${14 * Math.max(s, .8)}px "Avenir Next", system-ui, sans-serif`;
    const tw = ctx.measureText(h.name).width, pad = 10, bx = h.x - tw / 2 - pad, by = h.y - h.r - 26;
    ctx.fillStyle = 'rgba(20,14,45,.82)'; ctx.strokeStyle = 'rgba(255,213,74,.9)'; ctx.lineWidth = 1.2;
    rrect(bx, by, tw + pad * 2, 26, 13); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd54a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(h.name, h.x, by + 13.5); ctx.textBaseline = 'alphabetic';
    ctx.strokeStyle = 'rgba(255,213,74,.6)'; ctx.beginPath(); ctx.moveTo(h.x, by + 26); ctx.lineTo(h.x, h.y - h.r * .5); ctx.stroke();
  }
  function sceneXY(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left + camX + px * .45 * 22 * s, e.clientY - r.top + py * .45 * 8 * s]; }
  function hit(e) { const [x, y] = sceneXY(e); return spots().find(h => Math.hypot(h.x - x, h.y - y) < h.r) || null; }

  // ---------- Start, størrelse og input ----------
  function start() {
    if (running) return;
    if (reduceMQ.matches || FREEZE) { running = false; requestAnimationFrame(frame); return; }
    running = true; requestAnimationFrame(frame);
  }
  function stop() { running = false; }
  let rt = 0;
  function resize() { clearTimeout(rt); rt = setTimeout(() => { const r = cv.getBoundingClientRect(); if (Math.abs(r.width - W) < 1 && Math.abs(r.height - H) < 1 && Math.min(window.devicePixelRatio || 1, 2) === dpr) return; layout(); if (!running) requestAnimationFrame(frame); }, 150); }

  if (!initGL()) { const sc = document.createElement('script'); sc.src = '/ruten-klassisk.js'; document.body.appendChild(sc); return; }
  layout();
  loadTex().then(() => { if (!Object.keys(TEX).length) return; buildLand(); buildSea(); if (TEX.sten_n) buildMat(); L.landDay = null; if (DN.wd > .001) buildDay(); glBuild(); if (!running) requestAnimationFrame(frame); });
  if (Q.has('bench')) { const a = performance.now(); for (let i = 0; i < 120; i++) { frameAt(10 + i / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); } console.log('BENCH ms/billede', ((performance.now() - a) / 120).toFixed(2), 'W', W, 'H', H, 'VW', VW | 0, 'dpr', dpr, 'ldpr', ldpr.toFixed(2)); }
  window.addEventListener('resize', resize);
  new ResizeObserver(resize).observe(cv);
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : (visible && start()); });
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; visible && !document.hidden ? start() : stop(); }).observe(cv);
  reduceMQ.addEventListener?.('change', () => { stop(); start(); });
  const titel = document.querySelector('.titel');
  window.addEventListener('scroll', () => {
    scrollY = Math.min(window.scrollY, H);
    if (titel) { titel.style.transform = `translateY(${scrollY * .35}px)`; titel.style.opacity = String(1 - clamp(scrollY / (H * .5), 0, 1)); }
    if (!running) requestAnimationFrame(frame);
  }, { passive: true });

  cv.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect();
    if (e.pointerType === 'mouse') { ptx = (e.clientX - r.left) / r.width * 2 - 1; pty = (e.clientY - r.top) / r.height * 2 - 1; }
    if (dragging) { const dx = e.clientX - dragX; if (Math.abs(dx) > 4) dragMoved = true; camX = clamp(dragCam - dx, 0, Math.max(0, VW - W)); userCam = camX; userCamT = performance.now(); }
    const h = hit(e); hover = h; cv.style.cursor = h && h.href ? 'pointer' : 'default';
    if (!running) requestAnimationFrame(frame);
  });
  cv.addEventListener('pointerleave', () => { ptx = pty = 0; hover = null; });
  let dragMoved = false;
  cv.addEventListener('pointerdown', e => { dragging = true; dragMoved = false; dragX = e.clientX; dragCam = camX; });
  window.addEventListener('pointerup', () => { dragging = false; });
  cv.addEventListener('click', e => {
    if (dragMoved) return;
    const r0 = cv.getBoundingClientRect();
    if (eggAt(e.clientX - r0.left, e.clientY - r0.top, lastT)) return;
    const h = hit(e);
    if (h && h.href) { if (e.pointerType !== 'mouse' && hover !== h) { hover = h; return; } location.href = h.href; return; }
    const [x, y] = sceneXY(e), t = lastT;
    if (y < yM) {
      const C = G.court;
      clicks.push({ kind: 'comet', t, p0: [C.x + 10 * s, C.y - 30 * s], p1: [(C.x + x) / 2, Math.min(y, C.y) - H * .25], p2: [x + (x - C.x) * .6, y - H * .1] });
    } else clicks.push({ kind: 'ping', t, x, y });
    while (clicks.length > 8) clicks.shift();
  });
})();
