/* Mira Ming. Scroll scenes, image sequences, small physics, light. Pages stay readable without it. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = t => t * t * t * (t * (6 * t - 15) + 10), out = t => 1 - (1 - t) ** 3, hasard = (a, b) => a + Math.random() * (b - a);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, ecran = { l: innerWidth, h: innerHeight }, small = () => ecran.l < 540 || ecran.l <= 760 && ecran.h > 420, debout = () => ecran.l > 760 && ecran.h > ecran.l, root = document.documentElement; addEventListener('resize', () => { ecran.l = innerWidth; ecran.h = innerHeight; });
const main = { x: -1e4, y: -1e4 }; addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { main.x = e.clientX; main.y = e.clientY; } }, { passive: true });
for (const t of ['touchstart', 'touchmove']) addEventListener(t, e => { const f = e.touches[0]; main.x = f.clientX; main.y = f.clientY; }, { passive: true }); for (const t of ['touchend', 'touchcancel']) addEventListener(t, () => { main.x = main.y = -1e4; }, { passive: true });

/* the strength of the light: 15 % above its first level, and now and then it comes slowly back down to it */
const souffle = t => { if (calm) return 1.15; const v = .5 + .5 * Math.sin(t * .24 + .7 * Math.sin(t * .073)); return 1.15 - .15 * v * v * v; };
/* on the home page all that is not on the first screen waits until the butterfly has come (class tot, put there by the first line of the page) */
const libere = () => root.classList.remove('tot');
/* the speed of this connection, in KB a second, seen on the files that brought the page. Files kept from an earlier visit count as fast */
const debit = () => { const L = performance.getEntriesByType('resource').filter(r => r.transferSize > 3e3); return L.length < 2 ? 1e4 : L.reduce((n, r) => n + r.transferSize, 0) / Math.max(1, Math.max(...L.map(r => r.responseEnd)) - Math.min(...L.map(r => r.responseStart))); };
let remue = -1e4; addEventListener('scroll', () => { remue = performance.now(); }, { passive: true });   // when the page last moved

/* smooth wheel on computers, native scroll on phones */
let lenis = null;
if (window.Lenis && !calm && matchMedia('(pointer: fine)').matches) lenis = new Lenis({ lerp: .105, wheelMultiplier: .9, anchors: true });

/* the lighter picture format when this browser reads it with its transparency, asked once on a clear picture of eight points */
const leger = (async () => { try { const i = await createImageBitmap(await fetch('data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAAGGbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAACxpbG9jAAAAAEQAAAIAAQAAAAEAAAHCAAAAIAACAAAAAQAAAa4AAAAUAAAAQmlpbmYAAAAAAAIAAAAaaW5mZQIAAAAAAQAAYXYwMUNvbG9yAAAAABppbmZlAgAAAAACAABhdjAxQWxwaGEAAAAAGmlyZWYAAAAAAAAADmF1eGwAAgABAAEAAADDaXBycAAAAJ1pcGNvAAAAFGlzcGUAAAAAAAAACAAAAAgAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAAA5waXhpAAAAAAEIAAAADGF2MUOBABwAAAAAOGF1eEMAAAAAdXJuOm1wZWc6bXBlZ0I6Y2ljcDpzeXN0ZW1zOmF1eGlsaWFyeTphbHBoYQAAAAAeaXBtYQAAAAAAAAACAAEEAQKDBAACBAEFhgcAAAA8bWRhdBIACgUYCL/lUDIJHIAAAQACIR5IEgAKCBgIv2yAhoNCMhIdh4eFncAALAAAAJA1jjx+k8A=').then(r => r.blob())), k = document.createElement('canvas'); k.width = k.height = 8; const c = k.getContext('2d'); c.drawImage(i, 0, 0); return i.width === 8 && c.getImageData(4, 4, 1, 1).data[3] < 9 ? '.avif' : '.webp'; } catch { return '.webp'; } })();

/* ---- image sequences: the files are kept compressed; the images around the one on screen are decoded ahead, off the main thread, and the others are given back */
class Suite {
  constructor(name, n, nom) { this.n = n; this.nom = nom ?? (i => String(i).padStart(3, '0')); this.dir = `${root.dataset.base}seq/${name}/${small() || ecran.h < 480 ? 'p' : 'g'}/`; this.wait = []; this.zero(); }
  zero() { this.src = Array(this.n); this.img = Array(this.n); this.ok = Array(this.n).fill(false); this.busy = new Set(); this.done = 0; this.at = 0; this.sens = 1; this.started = false; this.tous = false; this.but = this.n; }
  load(q = .25, order = null) {
    const ready = new Promise(go => this.wait.push([Math.ceil(q * this.n), go])); this.check(); if (this.started) return ready; this.started = true; this.t0 = performance.now(); if (!order) { this.tous = true; order = this.large(); } this.but = order.filter(i => i >= 0).length; this.demande = new Set(order); this.va(order); return ready;
  }
  /* far apart first, then closer and closer */
  large() { const seen = new Set(), order = []; for (const s of [16, 8, 4, 2, 1]) for (let i = 0; i < this.n; i += s) if (!seen.has(i)) seen.add(i), order.push(i); order.splice(1, 0, ...order.splice(order.indexOf(this.n - 1), 1)); return order; }
  /* the pictures left aside at first, when somebody needs them */
  reste() { if (!this.started || this.tous) return; this.tous = true; const order = this.large().filter(i => !this.demande.has(i)); this.but += order.length; this.va(order); }
  va(order) {
    const src = this.src; let k = 0;
    const next = async () => { while (typeof order[k] === 'function') order[k++](); if (k >= order.length || src !== this.src) return; const i = order[k++], url = `${this.dir}${this.nom(i)}${await leger}`;
      try { src[i] = await fetch(url).then(r => r.blob()); } catch { const im = new Image(); im.src = url; await im.decode().then(() => { this.img[i] = im; this.ok[i] = true; }).catch(() => {}); }
      if (src !== this.src) return; this.done++; if (this.done === 12 && this.vol && (order.length - 12) * (performance.now() - this.t0) / 12 > 4500) { const l = order.splice(k).filter(j => !(j >= 0) || !((j - order[0]) % 2) || j === this.n - 1); order.push(...l); this.but = order.filter(i => i >= 0).length; } this.ahead(); this.check(); next(); }; for (let j = 0; j < (this.vol ? 16 : 8); j++) next();
  }
  /* in play order between two images; the rest (and what else must be there at the end) is known to come in time when it arrives faster than it is shown */
  suivi(a, b) { const r = []; for (let i = a; i <= b; i += 8) r.push(i); for (let i = a; i <= b; i++) if ((i - a) % 8) r.push(i); return r; }
  assez(s, plus = 0) { const r = this.but - this.done + plus; return r <= 0 || (this.done > 14 && r * (performance.now() - this.t0) / this.done < s * 800); }
  check() { this.wait = this.wait.filter(([n, go]) => this.done < n || (go(this), false)); }
  ahead() {
    const all = this.tout, src = this.src, [av, ar] = this.vol ? [22, 3] : [12, 5], here = j => all || ((j - this.at) * this.sens <= av && (j - this.at) * this.sens >= -ar);
    for (let q = 0; q < this.n; q++) { const j = (this.at + q * this.sens + this.n) % this.n;
      if (!here(j)) { if (src[j] && this.ok[j]) { this.img[j].close?.(); this.img[j] = undefined; this.ok[j] = false; } }
      else if (src[j] && !this.ok[j] && !this.busy.has(j) && this.busy.size < 6) { this.busy.add(j); createImageBitmap(src[j]).then(b => { if (src !== this.src) return b.close(); this.busy.delete(j); this.img[j] = b; this.ok[j] = true; this.ahead(); }).catch(() => { src[j] = undefined; this.busy.delete(j); }); }
    }
  }
  /* released when nobody has looked at it for a while */
  oublie() { for (const b of this.img) b?.close?.(); this.zero(); }
  near(i) { this.vu = performance.now(); if (!this.started) this.load(); i = clamp(Math.round(i), 0, this.n - 1); if (i !== this.at) { this.sens = i > this.at ? 1 : -1; this.at = i; this.ahead(); } for (let d = 0; d < this.n; d++) { if (this.ok[i - d]) return i - d; if (this.ok[i + d]) return i + d; } return -1; }
}
const suites = {}, suite = (name, n, nom) => suites[name] ??= new Suite(name, n, nom);
setInterval(() => { for (const s of Object.values(suites)) if (s.started && s.done >= s.but && performance.now() - (s.vu ?? performance.now()) > 14e3) s.oublie(); }, 4e3);
/* the butterfly: its images are cut close to the piece (boite, in twentieths of the frame) and its shadow lies apart in one sheet, one for two images */
/* decoded once, off the main thread, and kept: an <img> would be decoded again in the middle of a movement */
const garde = async src => { const get = u => fetch(u).then(r => r.blob()).then(b => createImageBitmap(b)); try { return await get(src.replace('.webp', await leger)); } catch { return get(src).catch(() => { const i = new Image(); i.src = src; return i.decode().then(() => i); }); } };
const planches = {}, papillon = (part, n, boite, feuille, de, m) => { const s = suite('papillon-' + part, n); if (s.ombre) return s; s.boite = boite; s.ombre = { de, m }; s.vol = part !== 'pause'; s.tout = !s.vol; const url = `${root.dataset.base}seq/papillon-ombre-${feuille}`;
  (planches[feuille] ??= garde(url + '.webp')).then(i => { s.ombre.img = i; }).catch(() => { s.ombre.img = null; }); return s; };
/* draws image x of a sequence, x may fall between two images: both are then added up, each for its share (laid over each other, the shadow would count twice) */
const peintre = cv => { const c = cv.getContext('2d'), forme = cv.height / cv.width, plus = cv.width; let W = cv.width, H = cv.height, y0 = (H - W) / 2, was = '', duo = null, moi;
  const ombre = (c, o, i) => { if (!o.img) return; const part = j => { const q = o.de + Math.min(j, o.m - 1); c.drawImage(o.img, q % 14 * 160, Math.floor(q / 14) * 160, 160, 160, 0, y0, W, W); }; c.imageSmoothingQuality = faible > 1 ? 'low' : 'high'; if (i % 2) { c.globalAlpha = .5; part((i - 1) / 2); c.globalCompositeOperation = 'lighter'; part((i + 1) / 2); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; } else part(i / 2); };
  const one = (c, s, i) => { const im = i === 0 && s.tout && moi.fixe || s.img[i]; if (s.ombre && im !== moi.fixe) { ombre(c, s.ombre, i); const b = s.boite[i]?.length ? s.boite[i] : s.boite, u = W / 20; c.drawImage(im, b[0] * u, y0 + b[1] * u, b[2] * u, b[3] * u); } else { const h = W * (im.naturalHeight || im.height) / (im.naturalWidth || im.width); c.drawImage(im, 0, (H - h) / 2, W, h); } };
  /* two whole images, each on its shadow, kept from one frame to the next */
  const plein = (s, i) => { duo ??= [0, 1].map(() => { const k = document.createElement('canvas'); k.width = W; k.height = H; return { k, c: k.getContext('2d') }; }); const d = duo[i % 2], cle = `${s.dir}${i}${i ? '' : !!moi.fixe}${!!s.ombre.img}`; if (d.cle !== cle) { d.cle = cle; d.c.clearRect(0, 0, W, H); one(d.c, s, i); } return d.k; };
  /* the feather: one whole picture, the nearest, tilted by the little that separates it from the exact moment (s.penche: from each picture to the next). Never two pictures at once */
  const incline = (s, x) => { const i = s.near(Math.round(x)); if (i < 0) return false; let d = x - i; if (Math.abs(d) > 1 || Math.abs(d) < .01) d = 0; const k = `${s.dir}${i}.${Math.round(d * 160)}`; if (k === was) return true; was = k; c.clearRect(0, 0, W, H);
    if (d) { const A = s.penche[d > 0 ? i : i - 1], f = d > 0 ? d : 1 + d, u = W / 1200, m = new DOMMatrix([1 + (A[0] - 1) * f, A[1] * f, A[2] * f, 1 + (A[3] - 1) * f, A[4] * f, A[5] * f]); if (d < 0) m.multiplySelf(new DOMMatrix(A).invertSelf()); c.setTransform(m.a, m.b, m.c, m.d, m.e * u, m.f * u); }
    one(c, s, i); c.setTransform(1, 0, 0, 1, 0, 0); return true; };
  /* as many points as the screen shows (wide: its width on the page at its largest), never more than the drawing was made for */
  return moi = { fixe: null, taille(wide) { const w = Math.min(plus, Math.max(240, Math.ceil(wide * Math.min(devicePixelRatio || 1, faible > 1 ? 1 : 3) / 40) * 40)); if (Math.abs(w - W) < W * .06) return false; W = cv.width = w; H = cv.height = Math.round(w * forme); y0 = (H - W) / 2; was = ''; duo = null; return true; }, put(s, x, soft) { if (s.penche) return incline(s, x); if (Math.abs(x - Math.round(x)) < .02) x = Math.round(x); const i = s.near(soft ? Math.floor(x) : x); if (i < 0) return false; const f = soft && s.ok[i + 1] ? clamp(x - i) : 0, k = `${s.dir}${i}.${Math.round(f * 24)}`; if (k !== was) { was = k; c.clearRect(0, 0, W, H);
      if (f > .02) { const add = j => s.ombre ? c.drawImage(plein(s, j), 0, 0) : one(c, s, j); c.globalAlpha = 1 - f; add(i); c.globalCompositeOperation = 'lighter'; c.globalAlpha = f; add(i + 1); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; } else one(c, s, i); } return true; },
    vide() { if (was) { was = ''; c.clearRect(0, 0, W, H); } } }; };

/* ---- the wings of a butterfly at rest: slow, irregular, attentive to what comes near. Angle in degrees, 0 = open flat */
const ailes = (force = 1) => ({ a: 0, v: 0, beat: null, next: performance.now() + 2200, peur: 0,
  bat(t, a, d) { this.beat = { t, a, d, voulu: true }; },   // one beat asked for, even while the page moves
  step(now, dt, still, near = 0) {
    if (!this.beat && now > this.next && !still) this.beat = { t: now, a: hasard(13, 40) * force, d: hasard(1500, 3100) };
    if (this.beat && now > this.beat.t + this.beat.d) { this.beat = null; this.next = now + (Math.random() < .3 ? 120 : hasard(1300, 4600)); }
    this.peur += ((still ? 0 : near) - this.peur) * Math.min(1, dt * 5); const b = this.beat && (!still || this.beat.voulu) ? this.beat.a * Math.sin(Math.PI * clamp((now - this.beat.t) / this.beat.d)) ** 2 : 0; let aim = Math.min(50, b + this.peur * 24 * force); if (!b) aim = Math.round(aim);   // held still, they stop on a whole picture: never two at once
    this.v += ((aim - this.a) * 90 - this.v * 14.5) * dt; this.a = clamp(this.a + this.v * dt, 0, 52); if (this.a === 0 && this.v < 0) this.v *= -.18; return this.a; } });
const NP = 53, voisin = (el, r = .34) => { if (main.x < -9e3) return 0; const b = el.getBoundingClientRect(); return 1 - seg(Math.hypot(main.x - b.left - b.width / 2, main.y - b.top - b.height / 2) / b.width, r * .55, r); };

/* where the ink of a line of title really starts and stops, from the top of its scene, movements set aside */
const encre = (e, scene) => { const f = getComputedStyle(e), pt = parseFloat(f.paddingTop), pb = parseFloat(f.paddingBottom); let y = pt + (e.offsetHeight - pt - pb) / 2; for (let q = e; q && q !== scene; q = q.offsetParent) y += q.offsetTop; const k = encre.k ??= document.createElement('canvas').getContext('2d'); k.font = `${f.fontWeight} ${f.fontSize} ${f.fontFamily}`; const m = k.measureText(e.textContent.trim()), b = y + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2; let x = parseFloat(f.paddingLeft); for (let q = e; q && q !== scene; q = q.offsetParent) x += q.offsetLeft; return [x - m.actualBoundingBoxLeft, b - m.actualBoundingBoxAscent, x + m.actualBoundingBoxRight, b + m.actualBoundingBoxDescent]; };
const bloc = (e, scene) => { let x = 0, y = 0; for (let q = e; q && q !== scene; q = q.offsetParent) { x += q.offsetLeft; y += q.offsetTop; } return [x, y, x + e.offsetWidth, y + e.offsetHeight]; };
/* the largest size at which a jewel fits between the words. T: its outline, from its middle, in shares of its width; mots: boxes of the words; [l, t, r, b]: the room; g: pixels kept free around each word; vers: where it would like to be */
const loger = (T, mots, [l, t, r, b], g, vers) => {
  const M = mots.map(m => [m[0] - g, m[1] - g, m[2] + g, m[3] + g]), dans = (u, x, a, z) => u ? [(a - x) / u, (z - x) / u].sort((p, q) => p - q) : a < x && x < z ? [-1e9, 1e9] : [1e9, -1e9]; let best = { s: 0, x: (l + r) / 2, y: (t + b) / 2 }, note = -1e9;
  const essai = (x, y) => { if (x <= l || x >= r || y <= t || y >= b || M.some(m => x > m[0] && x < m[2] && y > m[1] && y < m[3])) return; let s = 1e5;
    for (const [u, v] of T) { s = Math.min(s, u ? ((u > 0 ? r : l) - x) / u : 1e5, v ? ((v > 0 ? b : t) - y) / v : 1e5); for (const m of M) { const [a, c] = dans(u, x, m[0], m[2]), [d, e] = dans(v, y, m[1], m[3]), p = Math.max(a, d), q = Math.min(c, e); if (p <= q && q > 0) s = Math.min(s, Math.max(0, p)); } }
    const n = s - Math.hypot(x - vers[0], y - vers[1]) * .5; if (n > note) { note = n; best = { s, x, y }; } };
  let dx = (r - l) / 32, dy = (b - t) / 24; for (let i = 1; i < 32; i++) for (let j = 1; j < 24; j++) essai(l + dx * i, t + dy * j);
  for (let k = 0; k < 3; k++) { const { x, y } = best; dx /= 3; dy /= 3; for (let i = -3; i < 4; i++) for (let j = -3; j < 4; j++) essai(x + i * dx, y + j * dy); }   // then closer and closer around the best place
  return best; };

/* ---- letters that feel the air of what flies past them */
class Vent {
  constructor(l, unit = 1) { this.unit = unit; this.l = l.map(e => ({ e, r: 0, v: 0, y: 0, w: 0 })); this.place(); }
  place() { for (const a of this.l) { const b = a.e.getBoundingClientRect(); a.x = b.left + b.width / 2; } }
  souffle(x, force, width = 340) { for (const a of this.l) { const d = a.x - x, k = Math.exp(-(d * d) / (width * width)); a.v += force * k * Math.sign(d || 1); a.w -= Math.abs(force) * k * .55; } this.live = true; }
  step() { if (!this.live) return; let e = 0; for (const a of this.l) { a.v += -a.r * .045 - a.v * .075; a.r += a.v; a.w += -a.y * .05 - a.w * .085; a.y += a.w; e += Math.abs(a.v) + Math.abs(a.w) + Math.abs(a.r) + Math.abs(a.y); a.e.style.transform = `translateY(${(a.y * this.unit).toFixed(2)}px) rotate(${a.r.toFixed(3)}deg)`; } if (e < .02) { this.live = false; this.l.forEach(a => a.e.style.transform = ''); } }
}

/* a second thread that paints what it is told (picture, place, opacity), always the latest list */
const APART = `let v, c, d, q; const I = {}, paint = () => { q = 0; if (!d) return; if (v.width !== d.w || v.height !== d.h) { v.width = d.w; v.height = d.h; c.imageSmoothingQuality = 'medium'; } c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, d.w, d.h); for (const [n, m, a, x, y, w, h] of d.l) if (I[n]) { c.setTransform(...m); c.globalAlpha = a; c.drawImage(I[n], x, y, w, h); } }; onmessage = e => { const m = e.data; if (m.v) { v = m.v; c = v.getContext('2d'); return; } if (m.i) I[m.n] = m.i; else d = m; q ||= setTimeout(paint); };`;

/* ---- a thread of light between a point of the jewel and the word that names it: fine strands that twist like an aurora, close together at both ends. Drawn on a canvas no larger than itself */
class Fil {
  constructor(boite, teintes, sens) { this.cv = boite.appendChild(document.createElement('canvas')); this.c = this.cv.getContext('2d'); this.t = teintes; this.sens = sens; this.u = 0; this.w = this.h = 0; this.g = Math.random() * 40; this.was = ''; }
  /* vu: is it wanted? a: the point, b: the word, in the box of the jewel */
  trace(now, dt, vu, a, b) {
    /* without a graphics card it is drawn once, whole, and only its opacity changes */
    if (faible > 1) { if (vu !== this.vu) { this.vu = vu; this.cv.style.transition = 'opacity ' + (vu ? '.9s .1s' : '.16s'); this.cv.style.opacity = vu ? 1 : 0; } if (!vu) return; this.u = 1; }
    const u = this.u = faible > 1 ? 1 : clamp(this.u + (vu ? dt / .95 : -dt / .22)); if (!u) { if (this.was) { this.was = ''; this.c.setTransform(1, 0, 0, 1, 0, 0); this.c.clearRect(0, 0, this.w, this.h); } return; }
    const fige = calm || faible > 1, t = fige ? 3 : now / 1000 + this.g, cle = `${a[0].toFixed(1)} ${a[1].toFixed(1)} ${b[0]} ${b[1]} ${u.toFixed(3)}`; if (fige && cle === this.was) return; this.was = cle;
    const M = 30, x0 = Math.min(a[0], b[0]) - M, y0 = Math.min(a[1], b[1]) - M, R = Math.min(devicePixelRatio || 1, [2, 1.5, 1][faible]), w = Math.ceil((Math.abs(a[0] - b[0]) + 2 * M) / 60) * 60 * R, h = Math.ceil((Math.abs(a[1] - b[1]) + 2 * M) / 60) * 60 * R, c = this.c;
    if (w > this.w || h > this.h) { this.w = this.cv.width = Math.max(w, this.w); this.h = this.cv.height = Math.max(h, this.h); this.cv.style.width = this.w / R + 'px'; this.cv.style.height = this.h / R + 'px'; } else { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.w, this.h); }
    this.cv.style.transform = `translate(${x0.toFixed(1)}px, ${y0.toFixed(1)}px)`; c.setTransform(R, 0, 0, R, -x0 * R, -y0 * R);
    const dx = b[0] - a[0], dy = b[1] - a[1], long = Math.hypot(dx, dy), bas = this.sens === 'v', p1 = bas ? [a[0], a[1] + dy * .62] : [a[0] + dx * .42, a[1] - 10], p2 = bas ? [b[0], b[1] - dy * .5] : [b[0] - dx * .46, b[1]];
    const N = 15, K = 30, bout = out(u), amp = bas ? Math.min(15, long * .085) : Math.min(21, long * .1), P = [];
    for (let i = 0; i <= K; i++) { const q = i / K * bout, r = 1 - q, X = r * r * r * a[0] + 3 * r * r * q * p1[0] + 3 * r * q * q * p2[0] + q * q * q * b[0], Y = r * r * r * a[1] + 3 * r * r * q * p1[1] + 3 * r * q * q * p2[1] + q * q * q * b[1], tx = 3 * r * r * (p1[0] - a[0]) + 6 * r * q * (p2[0] - p1[0]) + 3 * q * q * (b[0] - p2[0]), ty = 3 * r * r * (p1[1] - a[1]) + 6 * r * q * (p2[1] - p1[1]) + 3 * q * q * (b[1] - p2[1]), n = Math.hypot(tx, ty) || 1; P.push([X, Y, -ty / n, tx / n, Math.sin(Math.PI * q) ** .7, q]); }
    const fin = P[K], [l1, , l3, l4] = this.t, ton = (o, k) => { const g = c.createLinearGradient(a[0], a[1], a[0] + (fin[0] - a[0]) + .01, a[1] + (fin[1] - a[1]) + .01); for (const [q, col, f] of [[0, '#ffffff', .95], [.16, l3, .95], [.46, l1, 1], [.74, l4, .95], [1, l4, 0]]) g.addColorStop(q, col + Math.round(255 * f * o * k).toString(16).padStart(2, '0')); return g; };
    c.lineCap = c.lineJoin = 'round'; const ligne = d => { c.beginPath(); for (let i = 0; i <= K; i++) { const [X, Y, nx, ny, e, q] = P[i], o = d(e, q); i ? c.lineTo(X + nx * o, Y + ny * o) : c.moveTo(X + nx * o, Y + ny * o); } c.stroke(); };
    const tord = k => (e, q) => amp * e * (Math.cos(q * 5.2 - t * .9 + k * 1.75) * .62 + Math.sin(q * 3.1 + t * .53 - k * 1.1) * .38);
    for (const [l, o] of [[13, .05], [7, .08], [3, .10]]) { c.lineWidth = l; c.strokeStyle = ton(o, 1); ligne(tord(.5)); }   // its glow
    for (let k = 0; k < N; k++) { const f = k / (N - 1); c.lineWidth = k % 5 ? .7 : 1.15; c.strokeStyle = ton(k % 5 ? .42 : .8, .75 + .25 * Math.sin(t * 1.3 + k * 1.9)); ligne(tord(f)); }
    const eclat = .8 + .2 * Math.sin(t * 2.4), g = c.createRadialGradient(a[0], a[1], 0, a[0], a[1], 11); g.addColorStop(0, '#fff'); g.addColorStop(.2, '#fffffff0'); g.addColorStop(.36, l3 + '88'); g.addColorStop(1, l3 + '00'); c.globalAlpha = Math.min(1, u * 5) * eclat; c.fillStyle = g; c.fillRect(a[0] - 11, a[1] - 11, 22, 22); c.globalAlpha = 1;   // the point of the jewel, lit
  }
}
/* the jewel presented as in a hand: posture = [zoom, lean in the plane, turn (right side back), nod (top back), right, down], degrees and shares of its frame. place() says where a point of the picture is then */
const PROF = 1500, tourne = (b, [z, c, h, v, x, y], K) => { const plat = !c && !h && !v && !x && !y, q = `${plat} ${z.toFixed(4)}`; if (plat && b.pli === q) return; b.pli = q; b.style.transform = plat ? `scale(${z.toFixed(4)})` : `perspective(${PROF}px) translate(${(x * K).toFixed(2)}px, ${(y * K).toFixed(2)}px) rotateX(${v.toFixed(3)}deg) rotateY(${h.toFixed(3)}deg) rotateZ(${c.toFixed(3)}deg) scale(${z.toFixed(4)})`; };
const place = ([px, py], [z, c, h, v, x, y], K) => { const r = Math.PI / 180, X = (px - .5) * K * z, Y = (py - .5) * K * z, a = X * Math.cos(c * r) - Y * Math.sin(c * r), b = X * Math.sin(c * r) + Y * Math.cos(c * r), e = a * Math.cos(h * r), f = -a * Math.sin(h * r), g = b * Math.cos(v * r) - f * Math.sin(v * r), d = b * Math.sin(v * r) + f * Math.cos(v * r), w = PROF / (PROF - d); return [.5 * K + (e + x * K) * w, .625 * K + (g + y * K) * w]; };
const entre = (T, p) => { let i = 0; while (i < T.length - 2 && p > T[i + 1][0]) i++; const [a, A] = T[i], [b, B] = T[i + 1], k = seg(p, a, b), e = k * k * (3 - 2 * k); return A.map((v, j) => mix(v, B[j], e)); };

/* ---- scenes: each gets its progress p, 0 to 1 */
const ACTES = {
  /* the butterfly is a character: it comes by itself, lives, turns towards each of its four parts while it is named, then leaves by itself; when the page goes back up it returns the way it left */
  envol(el) {
    const NA = 175, ND = 103, V = JSON.parse($('#vol').textContent), cv = $('canvas', el), toile = peintre(cv), box = $('.papillon', el), net = $('.net', el), nom = $('.nom', el), [g, d] = $$('.mot', nom), leg = $$('.legende', el), li = $$('.couches li', el), bijou = $('.bijou', el), fils = li.map(() => new Fil($('.fils', el), el.dataset.lum.split(','), small() || debout() ? 'v' : 'h'));
    const A = papillon('arrive', NA, V.boites.arrive, 'vol', 0, 88), D = papillon('pars', ND, V.boites.pars, 'vol', 88, 52), P = papillon('pause', NP, V.boites.pause, 'pause', 0, 27), w = ailes(), air = new Vent($$('.l', nom));
    /* how low the leaving butterfly still hangs from each image on, and where the sentence that follows stands: it flies faster when the sentence comes faster */
    const phrase = $('.parole p'), sous = V.pars.map((t, i) => t[1] + (V.boites.pars[i][1] + V.boites.pars[i][3]) / 20); for (let i = ND - 2; i >= 0; i--) sous[i] = Math.max(sous[i], sous[i + 1]); let dessous = 1e9;
    const pousse = () => { const lim = (dessous - scrollY - (small() ? 30 : 52) - box.offsetTop) / box.clientWidth - .125; let i = Math.ceil(x); while (i < ND - 1 && sous[i] > lim) i++; return i - x; };
    /* the still butterfly, prepared once at the size of the canvas: first image of the resting film */
    const venu = new Promise(go => net.complete && net.naturalWidth ? go() : net.addEventListener('load', go, { once: true })).then(() => net.decode().catch(() => {})); let la_ = false; venu.then(() => { la_ = true; });
    const fixe = async () => { await venu; toile.fixe = await fetch(net.currentSrc).then(r => r.blob()).then(b => createImageBitmap(b, { resizeWidth: cv.width, resizeQuality: 'high' })); }; let large = 0; const mesure = () => { if (phrase) dessous = phrase.getBoundingClientRect().top + scrollY; const B = box.getBoundingClientRect(), S = small() || debout(), pris = box.style.transform; if (!pris) mots = li.map(l => { const b = $('b', l).getBoundingClientRect(), f = parseFloat(getComputedStyle($('b', l)).fontSize), d = l.classList.contains('d'); l.pt = S ? [parseFloat(l.style.getPropertyValue('--mpx')), parseFloat(l.style.getPropertyValue('--mpy'))] : [parseFloat(l.style.getPropertyValue('--px')), parseFloat(l.style.getPropertyValue('--py'))]; return S ? [b.left - B.left + f * .55, b.top - B.top + f * .1 - 8] : [d ? b.left - B.left - 12 : b.right - B.left + 12, b.top - B.top + f * .52]; }); fils.forEach(f => { f.sens = S ? 'v' : 'h'; }); const k = box.clientWidth * (small() || debout() ? 1.06 : 1.16); if (k === large) return; large = k; if (toile.taille(k) || !toile.fixe) fixe().catch(() => {}); };
    let etat = 'loin', t0 = performance.now(), from = 0, x = 0, vite = 1, last = performance.now(), gust = 0, tour = 0, haut = false, pw = 0, dit = -1, ici = null, mots = [];
    /* its postures along the scene: small, so that nothing it says is ever covered */
    const GRAND = [[0, [1, 0, 0, 0, 0, 0]], [.15, [1.13, -1, -6, -2, 0, 0]], [.23, [1.16, -3, -15, -6, .004, 0]], [.31, [1.17, 2.5, -17, 5, .004, 0]], [.39, [1.17, 3.5, 13, 8, -.004, 0]], [.48, [1.17, -3, 16, -7, -.004, 0]], [.62, [1.16, 0, 0, 0, 0, 0]], [1, [1.16, 0, 0, 0, 0, 0]]];
    const PETIT = [[0, [1, 0, 0, 0, 0, 0]], [.12, [1.05, -2, 4, 0, 0, -.01]], [.21, [1.1, -6, 13, -7, .035, -.035]], [.337, [1.12, 7, 17, 4, -.0135, -.04]], [.464, [1.09, -9, 7, -13, .041, -.05]], [.59, [1.1, 8, -15, -6, -.036, -.035]], [.66, [1.06, 0, 0, 0, 0, 0]], [1, [1.06, 0, 0, 0, 0, 0]]]; const hide = v => net.classList.toggle('non', v);
    /* is image i of a path on this screen? what is never seen is neither waited for nor loaded */
    const la = (T, B, i) => { const k = box.clientWidth, X = innerWidth / 2 - k / 2 + T[i][0] * k + B[i][0] * k / 20, Y = box.offsetTop + k * .125 + T[i][1] * k + B[i][1] * k / 20; return X < innerWidth && X + B[i][2] * k / 20 > 0 && Y < innerHeight && Y + B[i][3] * k / 20 > 0; };
    const debut = () => { let i = 0; while (i < NA - 90 && !la(V.arrive, V.boites.arrive, i)) i++; return Math.max(0, i - 3); }, fin = () => { let i = ND - 1; while (i > 60 && !la(V.pars, V.boites.pars, i)) i--; return Math.min(ND - 1, i + 2); };
    const suit = T => { const i = Math.min(T.length - 1, Math.floor(x)), j = Math.min(T.length - 1, i + 1), f = x - i, k = box.clientWidth, X = mix(T[i][0], T[j][0], f) * k; box.style.transform = `translate3d(${X.toFixed(2)}px, ${(mix(T[i][1], T[j][1], f) * k).toFixed(2)}px, 0)`; return innerWidth / 2 + X; };
    /* it lands with the speed its wings had in the air */
    const pose = (a = 48) => { etat = 'pose'; box.style.transform = ''; box.style.opacity = ''; w.a = a; w.v = a ? -250 : 0; w.beat = null; if (!mots.length) mesure(); w.next = performance.now() + 2400; montre(); setTimeout(libere, 420); };
    const montre = () => { net.style.display = 'block'; };   // the still one is asked for
    const descend = () => { const r = [48, 40, 32, 24, 16, 8, 0]; return [...r, montre, ...P.large().filter(i => !r.includes(i))]; }, quitte = () => { if (!D.started && !econome) D.load(.25, D.suivi(0, fin())); };
    /* the flight that suits the connection: whole; one image out of two, its shadow first; or none, and the still butterfly at once. The letters always come before it */
    let part_ = false; const lancer = async () => {
      part_ = true; await Promise.race([document.fonts?.ready, new Promise(r => setTimeout(r, 1200))]); const v = debit(); if (v < 110) { econome = true; montre(); return; } if (v < 500) await planches.vol.catch(() => {});
      let L = A.suivi(from, NA - 1); if (L.length * (/p\/$/.test(A.dir) ? 10.5 : 17.6) / v > 4) L = L.filter(i => !((i - from) % 2) || i === NA - 1);
      A.load(.25, [...L, () => { if (!P.started) P.load(.25, descend()); }]); part_ = false;
    };
    if (calm || scrollY > innerHeight * 2.5) { etat = 'pose'; w.next = 1e12; } else hide(true); if (calm || econome || scrollY > 9) libere();
    const run = (p, now) => {
      const dt = Math.min(.05, (now - last) / 1000), S = small() || debout(); last = now; if (Math.abs(p - pw) > .0012) { haut = p < pw; pw = p; }
      const but = run.but, n = li.length, part = but === (S ? n : 1) + 1;   // where a firm step takes the page: the name (0), a material (from 1) or the sentence, for which the butterfly leaves at once
      const dehors = but !== null ? part || haut && dessous - scrollY < innerHeight * .8 : p > (S ? haut ? .785 : .665 : haut ? .765 : .695);   // on the way back up it returns as soon as the sentence has left its place
      if (p > .004 && root.classList.contains('tot')) { montre(); libere(); }
      if (part && etat === 'pose' && w.beat) { w.beat = null; w.next = now + 9e3; }
      if (etat === 'loin' && tour) {   // gone once already: it comes back along the same way, its pictures are there. If they were given back, it is simply there
        hide(true); if (haut && !D.started && !econome) D.load(.25, D.suivi(0, fin())); if (!dehors) { if (D.ok.some(Boolean) && faible < 2) { etat = 'revient'; x = Math.min(ND, D.but) - 1; D.at = x; D.sens = -1; D.ahead(); } else { pose(0); box.animate([{ opacity: 0 }, { opacity: 1 }], 380); } }
      } else if (etat === 'loin') { hide(true); if (dehors) t0 = now; else { if (!A.started && !part_ && !econome) { from = tour ? Math.max(60, debut()) : debut(); lancer(); } const s = (NA - from) / 60; if (A.started) A.near(from); if (A.ombre.img !== undefined && P.ombre.img !== undefined && A.assez(s, 2 * Math.max(0, 7 - P.done)) && A.ok[from] && A.ok[from + 6]) { etat = 'arrive'; x = gust = from; vite = 1; } else if (now - t0 > (p > .1 ? 1200 : 6500) || econome && la_) { pose(); w.a = w.v = 0; w.next = now + 9e3; if (econome) box.animate([{ opacity: 0 }, { opacity: 1 }], 600); } } }
      if (etat === 'arrive') { vite += ((p > .05 ? 2 : 1) - vite) * Math.min(1, dt * 5); x += dt * 60 * vite; if (x >= NA - 1) { pose(); air.souffle(innerWidth / 2, 1.5, 420); quitte(); } else { const X = suit(V.arrive); box.style.opacity = tour ? seg(x - from, 0, 10) : ''; toile.put(A, x); if (x - gust > 10) { gust = x; if (X > 0 && X < innerWidth) air.souffle(X, .42, 230); } } }
      if (etat === 'pose') {
        D.vu = P.vu = now; if (p > .004) quitte(); const a = calm || econome && !P.done ? 0 : w.step(now, dt, p > .03, voisin(box)); if (a > .25 && toile.put(P, a / 52 * (NP - 1), true)) hide(true); else if (la_) { hide(false); toile.vide(); } else if (!econome) toile.put(P, 0);   // until the still one is there, the last picture of the film stays
        if (dehors && a < .6 && !calm && !econome) { if (D.near(0) >= 0) { etat = 'pars'; x = 0; hide(true); } }
      }
      if (etat === 'pars' && !dehors && haut) etat = 'revient';
      if (etat === 'revient') { if (dehors) etat = 'pars'; else { x -= dt * 60 * 1.7; if (x <= 0) { pose(0); toile.vide(); hide(false); } else { suit(V.pars); toile.put(D, x); } } }
      if (etat === 'pars') { x += Math.max(dt * 60, Math.min(5, pousse() * .3)); if (x >= Math.min(ND - 1, D.but)) { etat = 'loin'; t0 = now; tour = 1; toile.vide(); } else { suit(V.pars); toile.put(D, x); } }
      const o = ease(seg(p, .015, .2)); g.style.transform = `translateX(${(-o * (S ? 104 : 50)).toFixed(2)}vw)`; d.style.transform = `translateX(${(o * (S ? 104 : 50)).toFixed(2)}vw)`; leg.forEach(l => l.style.opacity = 1 - seg(p, .01, .07)); 
      const vise = calm || faible > 1 ? [mix(1, S ? 1.06 : 1.16, ease(seg(p, .04, .24))), 0, 0, 0, 0, 0] : entre(S ? PETIT : GRAND, p), doux = 1 - Math.exp(-dt * 8); ici = ici ? ici.map((v, i) => Math.abs(vise[i] - v) < 1e-4 ? vise[i] : v + (vise[i] - v) * doux) : vise; const large2 = box.clientWidth; tourne(bijou, ici, large2);
      /* one material at a time on a phone, the four one after the other on a computer; during a step, the one it goes to is named at once */
      const ou = run.lequel(p), depuis = now - run.parti; let der = -1; li.forEach((l, i) => { const la = etat === 'pose' && (but !== null ? S ? but === i + 1 && depuis > run.attend : but === 1 && depuis > 460 + i * 210 : S ? ou === i + 1 : p > .18 + i * .08 && p < .685 - (3 - i) * .006); if (la) der = i; l.classList.toggle('la', la); if (mots[i]) fils[i].trace(now, dt, la && (faible < 2 || but === null), place(l.pt, ici, large2), mots[i]); });
      if (S ? der !== run.dit : (der === n - 1) !== (run.dit === n - 1)) run.lu = now; run.dit = der;
      if (der !== dit) { dit = der; if (der >= 0 && !calm && faible < 2 && etat === 'pose' && w.a < 2) w.bat(now, S ? 17 : 13, 1150); }   // a soft beat of the wings each time another part is named
      air.step();
    };
    /* where the page holds along the scene, and which stop a position belongs to: 0 the name, then the materials, then the sentence */
    run.but = null; run.attend = 90; run.parti = run.lu = 0; run.dit = -1; run.arrets = () => small() || debout() ? [.21, .337, .464, .59] : [.56];
    run.lequel = p => { const A = run.arrets(), seul = A.length < 2; if (p < (seul ? .17 : .13)) return 0; if (p > (seul ? .695 : .665)) return A.length + 1; let k = 0; A.forEach((a, i) => { if (Math.abs(a - p) < Math.abs(A[k] - p)) k = i; }); return k + 1; };
    run.mesure = mesure; mesure(); return run;
  },
  analyse(el) {
    const bijou = $('.bijou', el), box = $('.papillon', el), li = $$('.couches li', el), fils = li.map(() => new Fil($('.fils', el), el.closest('[data-lum]').dataset.lum.split(','), 'h')); let haut = 0, h = 1, K = 1, mots = [], ici = null, last = performance.now(), traits = false;
    const run = (p, now) => { const dt = Math.min(.05, (now - last) / 1000); last = now; const q = clamp((scrollY + ecran.h - haut) / (ecran.h + h)), k = calm || faible > 1 ? 0 : 1, vise = [traits ? 1.16 : 1, 3 * k * Math.sin((q - .5) * 5), 15 * k * Math.cos(q * Math.PI), -9 * k * (q - .5) * 2, 0, 0]; ici = ici ? ici.map((v, i) => v + (vise[i] - v) * (1 - Math.exp(-dt * 8))) : vise; tourne(bijou, ici, K); if (traits) li.forEach((l, i) => fils[i].trace(now, dt, l.classList.contains('la'), place(l.pt, ici, K), mots[i])); };
    run.mesure = () => { const b = el.getBoundingClientRect(), B = box.getBoundingClientRect(); haut = b.top + scrollY; h = b.height; K = box.clientWidth; traits = getComputedStyle($('.fils', el)).display !== 'none'; if (traits) mots = li.map(l => { const r = $('b', l).getBoundingClientRect(), f = parseFloat(getComputedStyle($('b', l)).fontSize); l.pt = [parseFloat(l.style.getPropertyValue('--px')), parseFloat(l.style.getPropertyValue('--py'))]; return [l.classList.contains('d') ? r.left - B.left - 12 : r.right - B.left + 12, r.top - B.top + f * .52]; }); };
    run.mesure(); return run;
  },
  parole(el) { const m = $$('.m', el), t = $('p', el); let y0 = 0, h = 1, vus = -1; const run = () => { const q = clamp((ecran.h * .97 - y0 + scrollY) / (h * (small() ? 1 : .93))), k = m.filter((x, i) => q > .05 + i / m.length * .9).length; if (k !== vus) { vus = k; m.forEach((x, i) => x.classList.toggle('la', i < k)); } }; run.mesure = () => { const b = t.getBoundingClientRect(); y0 = b.top + scrollY; h = b.height; }; run.mesure(); return run; },
  chute(el) {
    const N = 72, sc = $('.scene', el), cv = $('canvas', el), toile = peintre(cv), img = $('.gants img', el), box = $('.gants', el), txt = $('.cote', el), poem = $('.poeme', el), h = $('.geant', el), air = new Vent($$('.l', h)), s = suite('plume', N), m = JSON.parse(cv.dataset.pose); s.penche = JSON.parse(cv.dataset.penche); let cur = 0, side = 0, k1 = -1, r1 = -1, u = 1, vw = 1, vh = 1, L = null;
    new IntersectionObserver((e, o) => e[0].isIntersecting && (s.load(), o.disconnect()), { rootMargin: '200% 0px' }).observe(el);
    const run = q => {
      const p = Math.min(1, .05 + q * 1.2);   // everything comes a little sooner than the scroll, and stays longer at the end
      s.vu = performance.now(); const f = seg(p, 0, .64); cur += (f - cur) * .22; if (Math.abs(f - cur) < .0004) cur = f; toile.put(s, cur * (N - 1));
      const S = L.S, T = L.T, k = 1 - cur, sw = Math.sin(2 * Math.PI * 1.75 * k ** .85) * Math.min(1, k * 2.2), x = (S ? -4 : -30) * out(k) + sw * (S ? 13 : 9), y = -(74 * k ** 1.1 + 34 * k ** 9), z = mix(1, 1.16, k), pris = seg(cur, .985, 1), r = ease(Math.min(seg(p, .63, .88), pris)) * 190;
      cv.style.transform = `translate(${(u * m.x + x * vw).toFixed(1)}px, ${(u * m.y + y * vh).toFixed(1)}px) scale(${z.toFixed(4)})`; if (r !== r1) { r1 = r; img.style.setProperty('--r', r.toFixed(1) + '%'); } cv.style.opacity = 1 - seg(p, .80, .88) * pris;
      if (S || T) { poem.classList.add('la'); poem.classList.toggle('parti', p > .34); }
      if (S) txt.classList.toggle('la', p > .6 && cur > .97);
      else { const g = ease(seg(p, .42, .62)); if (g !== k1) { k1 = g; h.style.transform = `translate(${(L.x * g).toFixed(1)}px, ${mix(-L.h / 2, L.y, g).toFixed(1)}px) scale(${mix(1, L.e, g).toFixed(4)})`; } txt.classList.toggle('la', p > .68); if (!T) poem.classList.toggle('la', p > .69); }
      const now = cur > .56 ? 1 : 0; if (now !== side) { side = now; if (p > .14) { air.place(); air.souffle(innerWidth * .42, S ? 1.2 : 1.5, 620); } } air.step();
    };
    run.mesure = () => { const S = small(), T = debout(); el.classList.remove('serre'); box.style.bottom = '';
      if (S) {   /* a phone: the glove and the feather start under the text, whatever its length; if there is no room for that, the first sentence gives way */
        const vu = h.offsetTop / .09, B = box.offsetHeight, y0 = box.offsetTop, b0 = parseFloat(getComputedStyle(box).bottom), place = vu - 8 - .815 * B - y0, manque = () => txt.offsetTop + txt.offsetHeight + 14 - .205 * B - y0; if (manque() > place) el.classList.add('serre'); const d = Math.max(0, manque()); if (d) box.style.bottom = (b0 - d).toFixed(1) + 'px'; }
      vh = sc.offsetHeight / 100; vw = innerWidth / 100; u = box.clientWidth; cv.style.width = u * m.w + 'px'; toile.taille(u * m.w * 1.16); const hh = h.offsetHeight, e = S || T ? .34 : clamp((txt.offsetTop - vh * 1.2 - poem.offsetTop - poem.offsetHeight - 28) / (h.offsetTop + hh - encre(h, sc)[1]), .18, .34);   /* the giant word ends as large as the room between the poem and the text */
      L = { S, T, e, h: hh, x: vw * 3.4 - e * h.firstElementChild.offsetLeft, y: (T ? vh * 10 : txt.offsetTop - vh * 1.2 - e * hh) - vh * 50 }; k1 = -1; if (S) h.style.transform = ''; };
    run.mesure(); return run;
  },
  /* three pictures of the same rose laid on each other to the pixel, each one closer: the zoom goes from one to the next and stays sharp */
  baiser(el) {
    let cv = $('canvas', el), c = cv.getContext('2d'), cw = 0, ch = 0, apart = null; const D = cv.dataset, A = JSON.parse(D.vers), V = JSON.parse(D.vues), W = +D.w, H = +D.h, coeur = JSON.parse(D.coeur), bas = $('.cote', el), sc = $('.scene', el), T = JSON.parse(D.tour), t1 = $('.titre-rose', el), t2 = $('.bas-r', el), bague = $('.en-bague', el); let tel = small(), p_ = tel ? '-p' : '', R = 1, rose, milieu, loupe, libre = null, cle = '', la = -1;
    new IntersectionObserver((e, o) => { if (!e[0].isIntersecting) return; o.disconnect(); (async () => { if (faible > 1) { tel = true; p_ = '-p'; } const l = await garde(D.rose.replace('.webp', p_ + '.webp')), n = await garde(D.milieu.replace('.webp', p_ + '.webp')); if (faible > 1) aCote(l, n); milieu = n; rose = l; if (faible < 2 && !econome && reseau?.effectiveType !== '3g') loupe = await garde(D.loupe.replace('.webp', p_ + '.webp')); })(); }, { rootMargin: '170% 0px' }).observe(el);
    let was = '', voile = null;
    const aCote = (l, n) => { if (!cv.transferControlToOffscreen || !(l instanceof ImageBitmap) || !(n instanceof ImageBitmap)) return; const k = cv.cloneNode(), o = k.transferControlToOffscreen(), t = new Worker(URL.createObjectURL(new Blob([APART], { type: 'text/javascript' }))); t.postMessage({ v: o }, [o]); t.postMessage({ n: 'rose', i: l }); t.postMessage({ n: 'milieu', i: n }); cv.replaceWith(k); cv = k; apart = t; was = ''; };
    /* the part of each close view that nothing shows through, in shares of it: when it fills the screen, what lies under it is not drawn */
    const PLEIN = { 'rose-milieu': [.062, .09, .938, .91], 'rose-milieu-p': [.09, .083, .91, .919], 'rose-coeur': [.069, .091, .931, .909], 'rose-coeur-p': [.092, .075, .908, .925] }, VERS = new DOMMatrix([A[0][0], A[1][0], A[0][1], A[1][1], A[0][2], A[1][2]]);
    const couvre = (M, n, w, h) => { const I = M.inverse(), [x, y, a, b] = V[n], [l, t, r, d] = PLEIN[n]; return [[0, 0], [w, 0], [0, h], [w, h]].every(([i, j]) => { const X = I.a * i + I.c * j + I.e, Y = I.b * i + I.d * j + I.f; return X > x + a * l && X < x + a * r && Y > y + b * t && Y < y + b * d; }); };
    const ombre = z1 => { const cle = `${z1} ${R}`; if (voile?.cle !== cle) { const f = clamp(z1 * W / 860, .42, 1), g = 170 * f / z1, s = z1 * R / 8, k = document.createElement('canvas'), x = k.getContext('2d'); k.width = Math.ceil((W + 2 * g) * s); k.height = Math.ceil((H + 2 * g) * s); x.shadowColor = 'rgb(70,4,14)'; x.shadowBlur = 60 * f * R / 8; x.shadowOffsetX = 14 * f * R / 8 + 9e3; x.shadowOffsetY = 30 * f * R / 8; x.drawImage(rose, g * s - 9e3, g * s, W * s, H * s); voile = { cle, k, g }; if (apart) createImageBitmap(k).then(i => apart.postMessage({ n: 'ombre', i })); } return [voile.k, voile.g]; };
    const size = () => { const a = cv.clientWidth, b = cv.clientHeight; R = Math.min(devicePixelRatio || 1, [tel ? 3 : 2, 2, 1.25][faible], 2560 / a); if (cw !== Math.floor(a * R) || ch !== Math.floor(b * R)) { cw = Math.floor(a * R); ch = Math.floor(b * R); was = ''; if (!apart) { cv.width = cw; cv.height = ch; c.imageSmoothingQuality = 'medium'; } } const s = small(), clef = () => `${a} ${b} ${t1.offsetWidth} ${t2.offsetTop} ${bas.offsetHeight} ${bague.offsetHeight}`; if (clef() !== cle) { const mots = () => [t1, t2].map(e => encre(e.firstElementChild, sc)); bague.style.width = ''; if (s && bague.offsetWidth) { const [L, H] = [0, 1].map(i => Math.max(...T.map(t => t[i])) - Math.min(...T.map(t => t[i]))), faut = a * .984 / L * H + 52; for (let i = 0; i < 3; i++) { const m = mots(); bague.style.width = clamp(bague.offsetWidth + (m[1][1] - m[0][3] - faut) / .8, a * .22, a * .41).toFixed(1) + 'px'; } } cle = clef(); const M = mots(); libre = loger(T, M.concat([bas, bague].filter(e => e.offsetWidth).map(e => bloc(e, sc))), [a * .008, 0, a * .992, b], s ? 24 : clamp(a * .019, 22, 36), [a / 2, s ? (M[0][3] + M[1][1]) / 2 : b * .48]); } };
    const run = p => {
      if (!rose || !milieu) return; const key = `${p.toFixed(5)} ${cw} ${ch} ${!!loupe} ${cle}`; if (key === was) return; was = key; const w = cw, h = ch, vw = w / R, vh = h / R, s = small(), k = seg(p, .03, .64), e = k * k * (3 - 2 * k), u = 2291 / W * Math.max(1, vw / 1440), z0 = (s ? 1.75 : 3.7) * u, z1 = libre.s / W, z = z0 * (z1 / z0) ** e, rot = mix(-32.8, 0, ease(k));
      const fx = mix(coeur[0], W / 2, ease(seg(e, .35, 1))), fy = mix(coeur[1], H / 2, ease(seg(e, .35, 1))), cy = mix(.5, libre.y / vh, ease(seg(e, .5, 1))), cx = mix(.5, libre.x / vw, ease(seg(e, .5, 1)));
      const B = new DOMMatrix().translateSelf(w * cx, h * cy).rotateSelf(rot).scaleSelf(z * R).translateSelf(-fx, -fy), F = B.multiply(VERS), L = [];
      const q = z / u, a = ease(tel ? seg(q, .42, .8) : seg(q, .6, 1.15)), b = loupe ? ease(tel ? seg(q, 1.05, 1.45) : seg(q, 1.7, 2.6)) : 0;
      const cache2 = b === 1 && couvre(F, 'rose-coeur' + p_, w, h), cache1 = cache2 || a === 1 && couvre(F, 'rose-milieu' + p_, w, h);
      if (k > .9) { const [o, g] = ombre(z1); L.push(['ombre', o, B, .34 * seg(k, .9, 1), -g, -g, W + 2 * g, H + 2 * g]); } if (!cache1) L.push(['rose', rose, B, 1, 0, 0, W, H]);
      if (a > 0 && !cache2) L.push(['milieu', milieu, F, a, ...V['rose-milieu' + p_]]); if (a > 0 && b > 0) L.push(['coeur', loupe, F, b, ...V['rose-coeur' + p_]]);
      if (apart) apart.postMessage({ w, h, l: L.map(([n, i, M, ...r]) => [n, [M.a, M.b, M.c, M.d, M.e, M.f], ...r]) });
      else { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); for (const [n, i, M, o, ...r] of L) { c.setTransform(M); c.globalAlpha = o; c.drawImage(i, ...r); } c.globalAlpha = 1; }
      const v = k > .975 ? 1 : 0; if (v !== la) { la = v; bas.classList.toggle('la', !!v); el.classList.toggle('fini', !!v); el.classList.toggle('fin', !!v); } el.classList.toggle('plein', q > 1.37);
    };
    run.mesure = size; size(); return run;
  },
  aurore(el) {
    const sc = $('.scene', el), box = $('.ailes', el), T = JSON.parse(box.dataset.tour), [g, d] = $$('.ailes img', el), t = $$('.titre-aurore span', el), bas = $('.cote', el);
    const run = (p, now) => { const k = ease(seg(p, 0, .5)), q = out(seg(p, .43, .61)), f = calm ? 0 : Math.sin(now / 1000 * 1.7) * mix(16, 6, k) + mix(30, 2, k); g.style.transform = `translate3d(${mix(-19, 0, k)}vw, ${mix(18, 0, k)}vh, 0) rotate(${mix(-34, 0, k)}deg) rotateY(${f}deg)`; d.style.transform = `translate3d(${mix(19, 0, k)}vw, ${mix(-14, 0, k)}vh, 0) rotate(${mix(38, 0, k)}deg) rotateY(${-f}deg)`; t.forEach((s, i) => { s.style.transform = `translate3d(${((1 - q) * (i === 2 ? 34 : -34)).toFixed(2)}vw, 0, 0)`; s.style.opacity = q; }); bas.classList.toggle('la', p > .46); };
    let cle = ''; run.mesure = () => { const a = innerWidth, b = sc.offsetHeight, S = small(), k = `${a} ${b} ${t[1].offsetWidth} ${t[2].offsetTop} ${bas.offsetHeight}`; if (k === cle) return; cle = k; const M = t.map(e => encre(e, sc)), B = bloc(bas, sc), q = loger(T, M.concat([B]), [a * (S ? .028 : .012), b * .02, a * (S ? .972 : .988), b * .98], S ? 20 : clamp(a * .019, 22, 36), [a * (S ? .5 : .6), S ? (Math.max(...M.map(m => m[3])) + B[1]) / 2 : b * .45]); box.style.width = q.s.toFixed(1) + 'px'; box.style.left = q.x.toFixed(1) + 'px'; box.style.top = q.y.toFixed(1) + 'px'; }; run.mesure(); return run;
  },
  fil(el) {
    const v = $$('.vue-fil', el), li = $$('.liste li', el), n = v.length; let was = -1; li.forEach((l, i) => $('h2, h3', l).addEventListener('click', () => { const y = el.getBoundingClientRect().top + scrollY + (el.offsetHeight - $('.scene', el).offsetHeight) * (i + .5) / n; lenis ? lenis.scrollTo(y) : scrollTo({ top: y, behavior: 'smooth' }); }));
    return p => { v.forEach((x, i) => { if (i) x.style.setProperty('--o', ease(seg(p * n, i - .24, i + .24)).toFixed(4)); }); const i = Math.min(n - 1, Math.floor(p * n)); if (i !== was) { was = i; li.forEach((l, j) => l.classList.toggle('la', j === i)); } };
  },
};

/* what this machine can do, measured on the light: 0 all of it, 1 a small graphics card, 2 none; and a visitor who saves data or is on a very slow line gets the still butterfly at once */
let faible = 0; const reseau = navigator.connection; let econome = !!reseau && (reseau.saveData || /2g/.test(reseau.effectiveType));   // no film for who counts every byte, or waits for it

/* ---- the light of the page: a cut stone, close up, turning slowly. Rays enter by a facet, bend, bounce inside and leave towards four soft coloured lights. Mixed in OKLab, laid on white. */
const lumiere = (() => {
  const cv = $('.lumiere'); if (!cv) return null;
  /* without a graphics card, or when it is taken away: the four soft colours of site.css, still, changed with the section */
  const doux = { set: hex => hex.forEach((c, i) => doux.cv.style.setProperty('--l' + (i + 1), c)), o: 0, cv,
    /* it breathes too, by steps too small to be seen, and only while the page stands still: it never costs a movement */
    draw(t) { const o = .3 * souffle(t); if (Math.abs(o - doux.o) < .006 || performance.now() - remue < 500) return; doux.o = o; doux.cv.style.opacity = o.toFixed(3); } };
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true }); if (!gl) { if (matchMedia('(pointer: fine)').matches) faible = 2; return doux; } const cote = gl.getExtension('KHR_parallel_shader_compile'); let vif = false;
  const remplace = () => { if (lumiere?.draw === doux.draw) return; const d = document.createElement('div'); d.className = 'lumiere'; d.style.cssText = cv.style.cssText; Object.assign(d.dataset, cv.dataset); root.classList.remove('stone'); cv.replaceWith(d); lumiere.cv = doux.cv = d; lumiere.set = doux.set; lumiere.draw = doux.draw; if (cur) doux.set(teintes); };
  cv.addEventListener('webglcontextlost', remplace);
  const VS = 'attribute vec2 a;varying vec2 u;void main(){u=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
  const STONE = `precision highp float;varying vec2 u;uniform vec2 R;uniform mat3 M;uniform vec3 C[4];uniform vec2 O;uniform float Z,E;
    const int N=17;uniform vec4 P[17];
    vec3 rgb(vec3 c){float l=c.x+.3963377774*c.y+.2158037573*c.z,m=c.x-.1055613458*c.y-.0638541728*c.z,s=c.x-.0894841775*c.y-1.291485548*c.z;l=l*l*l;m=m*m*m;s=s*s*s;vec3 r=vec3(4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s);r=clamp(r,0.,1.);return mix(1.055*pow(r,vec3(1./2.4))-.055,r*12.92,step(r,vec3(.0031308)));}
    vec4 env(vec3 d){vec4 w;w.x=exp(-3.2*(1.-dot(d,normalize(vec3(.85,.5,.2)))));w.y=exp(-3.6*(1.-dot(d,normalize(vec3(.25,-.8,.45)))));w.z=exp(-3.4*(1.-dot(d,normalize(vec3(-.8,-.1,-.5)))));w.w=exp(-4.2*(1.-dot(d,normalize(vec3(-.2,.9,-.35)))));return w;}
    void main(){
      vec2 q=(u-.5)*R/min(R.x,R.y)*Z*vec2(1.,E)+O;vec3 ro=M*vec3(q,4.),rd=normalize(M*vec3(q*.05,-1.));
      float a=-1e3,a2=-1e3,b=1e3;vec3 n=vec3(0.),x=vec3(0.);
      for(int i=0;i<N;i++){float k=dot(P[i].xyz,rd),t=(P[i].w-dot(P[i].xyz,ro))/k;if(k<0.){if(t>a){a2=a;a=t;n=P[i].xyz;}else if(t>a2)a2=t;}else if(t<b){b=t;x=P[i].xyz;}}
      vec3 white=vec3(1.,0.,0.);if(a>b){gl_FragColor=vec4(1.);return;}
      vec3 p=ro+rd*a;float edge=exp(-(a-a2)*26.);n=normalize(n+p*.42);vec3 d=refract(rd,n,1./1.55);float g=pow(1.-abs(dot(rd,n)),3.),e=1.;vec4 w=vec4(0.);
      w+=env(reflect(rd,n))*g*.8;e-=g*.6;
      for(int j=0;j<4;j++){b=1e3;for(int i=0;i<N;i++){float k=dot(P[i].xyz,d);if(k>1e-4){float t=(P[i].w-dot(P[i].xyz,p))/k;if(t<b){b=t;x=P[i].xyz;}}}
        p+=d*b;x=normalize(x+p*.30);vec3 o=refract(d,-x,1.55);float f=dot(o,o)<.5?0.:.86;w+=env(o)*e*f;e*=1.-f;d=reflect(d,x);p+=d*1e-3;}
      float s=dot(w,vec4(1.));vec3 c=(C[0]*w.x+C[1]*w.y+C[2]*w.z+C[3]*w.w)/max(s,1e-3);float m=dot(w,vec4(length(C[0].yz),length(C[1].yz),length(C[2].yz),length(C[3].yz)))/max(s,1e-3);c.yz*=mix(1.,m/max(length(c.yz),.02),.7);float k=1.-exp(-s*1.35);k*=1.-.75*edge;gl_FragColor=vec4(rgb(mix(white,c,k)),1.);}`;
  const BLUR = `precision highp float;varying vec2 u;uniform sampler2D T;uniform vec2 R,F;uniform float Q;
    void main(){vec2 m=min(R.x,R.y)/R;float f=length((u-F)/m),r=mix(.006,.085,smoothstep(.05,.85,f))*Q;vec3 c=vec3(0.);for(int i=0;i<26;i++){float a=float(i)*2.39996+Q*3.,q=sqrt((float(i)+.5)/26.);c+=texture2D(T,u+vec2(cos(a),sin(a))*q*r*m).rgb;}gl_FragColor=vec4(c/26.,1.);}`;
  const PAGE = `precision highp float;varying vec2 u;uniform sampler2D T;uniform vec2 S;uniform float K,G;
    float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    void main(){vec2 e=.75/S;vec3 c=(texture2D(T,u+e).rgb+texture2D(T,u-e).rgb+texture2D(T,u+vec2(e.x,-e.y)).rgb+texture2D(T,u+vec2(-e.x,e.y)).rgb)*.25;c=mix(vec3(1.),c,K);gl_FragColor=vec4(c+(h(gl_FragCoord.xy)+h(gl_FragCoord.xy+17.3)-1.)*G,1.);}`;
  let lu = -1e4; const doigt = matchMedia('(hover: none) and (pointer: coarse)').matches;
  const make = fs => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); } gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); const c = {}; return { p, pret: () => !cote || gl.getProgramParameter(p, cote.COMPLETION_STATUS_KHR), u: n => c[n] ??= gl.getUniformLocation(p, n) }; };
  const A = make(STONE), D = make(BLUR), B = make(PAGE); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const buf = [0, 1].map(() => ({ t: gl.createTexture(), f: gl.createFramebuffer() })); let w = 0, h = 0, W = 0, H = 0;
  const size = () => { const a = cv.clientWidth || innerWidth, b = cv.clientHeight || innerHeight; if (a === W && b === H && w) return; W = cv.width = a; H = cv.height = b; const k = (faible ? 380 : 560) / Math.max(W, H); w = Math.round(W * k); h = Math.round(H * k); for (const { t, f } of buf) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); } };
  size(); addEventListener('resize', size);
  // planes of the stone: a table, eight crown facets, eight pavilion facets of uneven depth
  const pl = []; const add = (th, ph, d) => pl.push(Math.sin(ph) * Math.cos(th), Math.sin(ph) * Math.sin(th), Math.cos(ph), d); add(0, 0, .78); for (let i = 0; i < 8; i++) add(i * Math.PI / 4 + .2 * Math.sin(i * 2.3), .78 + .16 * Math.sin(i * 1.7), 1 + .08 * Math.cos(i * 2.9)); for (let i = 0; i < 8; i++) add(i * Math.PI / 4 + .39 + .25 * Math.cos(i * 1.9), 2.25 + .22 * Math.sin(i * 2.6), .92 + .12 * Math.sin(i * 3.1));
  const lab = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), l = Math.cbrt(.4122214708 * c[0] + .5363325363 * c[1] + .0514459929 * c[2]), m = Math.cbrt(.2119034982 * c[0] + .6806995451 * c[1] + .1073969566 * c[2]), s = Math.cbrt(.0883024619 * c[0] + .2817188376 * c[1] + .6299787005 * c[2]); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
  let teintes = [], cur = null, aim = null, force = .5, wish = .5, mx = 0, my = 0, px = 0, py = 0;
  const set = (hex, k) => { teintes = hex; aim = hex.map(lab); if (k !== undefined) wish = k; cur ??= aim.map(c => [...c]); if (force === .5 && !set.once) { force = wish; set.once = 1; } };
  const draw = (t, scroll = 0) => {
    if (!cur) return; if (!vif) { if (![A, D, B].every(q => q.pret())) return; vif = true; force = wish * .6; const px = new Uint8Array(4), d = [0, 1, 2].map(() => { const a = performance.now(); draw(t, scroll); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - a; }), ms = Math.min(d[1], d[2]); root.dataset.lumiere = ms.toFixed(1); if (ms > 15) { faible = 2; remplace(); gl.getExtension('WEBGL_lose_context')?.loseContext(); return; } if (ms > 6) { faible = 1; w = 0; size(); } root.classList.add('stone'); } for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) cur[i][j] += (aim[i][j] - cur[i][j]) * .035; force += (wish - force) * .035; if (main.x > -1e3) { px = main.x / innerWidth - .5; py = main.y / innerHeight - .5; } mx += (px - mx) * .03; my += (py - my) * .03;
    const a = t * .045 + scroll * .10 + mx * .16, b = .55 + .32 * Math.sin(t * .031) + my * .12, c = t * .02, [ca, sa, cb, sb, cc, sc] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), Math.cos(c), Math.sin(c)];
    const m = [ca * cc - sa * cb * sc, sa * cc + ca * cb * sc, sb * sc, -ca * sc - sa * cb * cc, -sa * sc + ca * cb * cc, sb * cc, sa * sb, -ca * sb, cb];
    gl.bindFramebuffer(gl.FRAMEBUFFER, buf[0].f); gl.viewport(0, 0, w, h); gl.useProgram(A.p); gl.uniform2f(A.u('R'), w, h); gl.uniformMatrix3fv(A.u('M'), false, m); gl.uniform3fv(A.u('C[0]'), cur.flat()); gl.uniform4fv(A.u('P[0]'), pl); gl.uniform2f(A.u('O'), .26, doigt ? 0 : .16); gl.uniform1f(A.u('E'), doigt ? Math.min(1, .72 * W / H / .5) : 1);   /* under a finger the stone is drawn out in height: its colours reach both edges of the screen */ gl.uniform1f(A.u('Z'), 1.06); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buf[1].f); gl.bindTexture(gl.TEXTURE_2D, buf[0].t); gl.useProgram(D.p); gl.uniform2f(D.u('R'), w, h); gl.uniform2f(D.u('F'), .66 + .16 * Math.sin(t * .05), .56 + .22 * Math.cos(t * .037)); gl.uniform1f(D.u('Q'), 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buf[0].f); gl.bindTexture(gl.TEXTURE_2D, buf[1].t); gl.uniform1f(D.u('Q'), .42); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, buf[0].t); gl.viewport(0, 0, W, H); gl.useProgram(B.p); gl.uniform2f(B.u('S'), w, h); gl.uniform1f(B.u('K'), force * souffle(t)); gl.uniform1f(B.u('G'), .009); gl.drawArrays(gl.TRIANGLES, 0, 3);
    /* on a touch screen: its colour at the top edge, for the strip behind the clock. Read while the page stands still, or now and then during a long movement */
    const n = performance.now(); if (vif && doigt && n - lu > (n - remue > 250 ? 700 : 2500)) { lu = n; const l = new Uint8Array(w * 4), K = force * souffle(t); gl.bindFramebuffer(gl.FRAMEBUFFER, buf[0].f); gl.readPixels(0, Math.max(0, h - 1 - Math.round(h * 70 / H)), w, 1, gl.RGBA, gl.UNSIGNED_BYTE, l); gl.bindFramebuffer(gl.FRAMEBUFFER, null); const s = [0, 0, 0]; for (let i = 0; i < w * 4; i++) if (i % 4 < 3) s[i % 4] += l[i]; lumiere.haut = s.map(v => Math.round(255 + (v / w - 255) * K)); }
  };
  return { cv, set, draw, fixe: remplace, haut: null };
})();

/* ---- one loop for everything */
const actes = $$('[data-acte]').map(el => { const run = ACTES[el.dataset.acte]?.(el); return { el, run, sc: $('.scene', el) }; }).filter(a => a.run), zones = $$('[data-lum]:not(.lumiere)').map(el => ({ el })), sombres = $$('.fonce, .baiser').map(el => ({ el }));
let H = 0, marches = null; const measure = () => { H = innerHeight; for (const a of actes) a.run.mesure?.(); for (const a of [...actes, ...zones, ...sombres]) { const b = a.el.getBoundingClientRect(); a.top = b.top + scrollY; a.h = b.height; a.v = a.sc?.offsetHeight ?? H; } marches?.mesure(); };
measure(); addEventListener('resize', measure); addEventListener('load', measure); document.fonts?.ready.then(measure); document.fonts?.addEventListener?.('loadingdone', measure); new ResizeObserver(measure).observe(document.body);
if (lumiere) { const d = lumiere.cv.dataset; lumiere.set(d.lum.split(','), +d.force); lumiere.draw(performance.now() / 1000, scrollY / innerHeight); }
/* ---- the first scene is read one gesture at a time: wheel, finger or key, the page goes to the next stop and holds there until what it shows has been seen. A strong gesture cannot jump over a material */
marches = (() => {
  const a = actes.find(x => x.run.arrets); if (!a) return null;
  const run = a.run, phrase = $('.parole p'), geant = $('.chute .geant'), menu = $('.tete'); let S = [], va = null, t0 = -1e4, mis = false;
  const rang = () => run.lequel(clamp((scrollY - a.top) / Math.max(1, a.h - a.v))), fin = () => S.length - 1;
  const mesure = () => {
    const L = a.h - a.v, i = va ? -1 : S.findIndex(s => Math.abs(s - scrollY) < 3), was = S.length; if (L < 60) { S = []; return; }
    S = [0, ...run.arrets().map(p => a.top + p * L)]; if (phrase) { const b = phrase.getBoundingClientRect(), haut = b.top + scrollY, mot = geant ? geant.closest('.chute').getBoundingClientRect().top + scrollY + encre(geant, geant.closest('.scene'))[1] - (small() ? 0 : geant.offsetHeight / 2) : 1e9; S.push(Math.max(haut + b.height - H * .95, Math.min(haut - Math.max(H * .08, (H - b.height) / 2), mot - H - 2))); } else S.push(a.top + L);   // the whole sentence in the middle, and nothing yet of the word that follows
    if (va) va.a = S[Math.min(va.k, fin())]; else if (i > 0 && i < fin() && was === S.length && Math.abs(S[i] - scrollY) > 2) scrollTo({ top: S[i], behavior: 'instant' });   // the window changed size: it stays on its stop
  };
  const dedans = d => S.length > 2 && !menu.classList.contains('ouvert') && (d > 0 ? scrollY < S[fin()] - 4 : scrollY > 2 && scrollY < S[fin()] + H * .12);
  /* seen long enough to go on? */
  const pret = now => { const dt = now - t0, k = va ? va.k : rang(), n = fin() - 1; return dt > 2600 || (k > 0 && k <= n ? (n > 1 ? run.dit === k - 1 && now - run.lu > 980 : run.dit === 3 && now - run.lu > 700) : dt > (k ? 900 : 450)); };
  const pas = (d, now) => {
    const k0 = va ? va.k : rang(), k = clamp(k0 + d, 0, fin()), loin = k === fin() || k0 === fin(); if (Math.abs(S[k] - scrollY) < 3) return;
    va = { de: scrollY, a: S[k], k, t: now, d: calm ? 1 : loin ? 1250 : fin() < 3 ? 1350 : k && k0 ? 760 : 1000, f: k === fin() ? ease : out }; run.but = k; run.attend = k0 ? 90 : 400; run.parti = t0 = now;   // the first material waits until the name has left its place
  };
  /* wheel and trackpad: a gesture is new after a pause, when it turns back, or when it starts again while the one before is dying out */
  let dernier = 0, sens = 0, pic = 0, creux = 0, egal = 0, avant = 0, attend = false;
  addEventListener('wheel', e => {
    if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const now = performance.now(), d = Math.sign(e.deltaY), f = Math.abs(e.deltaY) * [1, 16, H][e.deltaMode], neuf = now - dernier > 150 || d !== sens || pic > 30 && creux < pic * .5 && f > creux * 2 + 12;
    if (neuf) { pic = creux = f; attend = false; } else if (f > pic) pic = creux = f; else creux = Math.min(creux, f); egal = f >= 40 && f === avant ? egal + 1 : 0; avant = f; dernier = now; sens = d;
    if (!dedans(d)) return; e.preventDefault(); e.stopImmediatePropagation();
    if (neuf && now - t0 > 320 || d < 0 && !va && rang() === fin() || egal > 2 && now - t0 > 1100) attend = true;   // the last two: coming back up from the sentence, and a wheel with notches that keeps turning
    if (attend && pret(now)) { attend = false; pas(d, now); }
  }, { passive: false, capture: true });
  /* a finger: one touch, one step, whatever its length */
  let fx = 0, fy = 0, pris = 0, fait = false; const pose = e => { fx = e.touches[0].clientX; fy = e.touches[0].clientY; pris = e.touches.length > 1 ? -1 : 0; fait = false; };
  const glisse = e => {
    if (pris < 0 || e.touches.length > 1) return; const dy = fy - e.touches[0].clientY, d = Math.sign(dy); if (!d) return;
    if (!pris) { if (Math.abs(fx - e.touches[0].clientX) > Math.abs(dy) * 1.2 || !e.cancelable || !dedans(d)) { pris = -1; return; } pris = 1; }
    e.preventDefault(); const now = performance.now(); if (!fait && Math.abs(dy) > 14 && pret(now)) { fait = true; pas(d, now); }
  };
  addEventListener('touchstart', pose, { passive: true });
  addEventListener('keydown', e => {
    const d = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key]; if (!d || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(document.activeElement?.tagName) || !dedans(d)) return;
    e.preventDefault(); const now = performance.now(); if (pret(now)) pas(d, now);
  });
  return { mesure, tic(now) {
    /* the finger is listened to only around the scene: everywhere else the phone scrolls by itself, without asking the page */
    const pres = S.length > 2 && scrollY < S[fin()] + H * .5; if (pres !== mis) { mis = pres; document[mis ? 'addEventListener' : 'removeEventListener']('touchmove', glisse, { passive: false }); }
    if (!va) return; const q = clamp((now - va.t) / va.d), y = mix(va.de, va.a, va.f(q)); lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo({ top: y, behavior: 'instant' }); if (q >= 1) { va = null; run.but = null; }
  } };
})(); marches?.mesure();

const tete = $('.tete'), accueil = document.body.classList.contains('accueil'), bord = $('meta[name="theme-color"]'); let teinte = '', prev = scrollY, zone = null, clair = false, peint = 0, avant = 0, lent = 16, pas = 30, palier = 4e3;
function frame(now) {
  marches?.tic(now); lenis?.raf(now); const y = scrollY;
  for (const a of actes) if (y + H * 1.6 > a.top && y < a.top + a.h + H * .4) a.run(clamp((y - a.top) / Math.max(1, a.h - a.v)), now);
  let t = null; for (const z of zones) if (z.top < y + H * .55 && z.top + z.h > y + H * .45) t = z;
  if (t && t !== zone) { zone = t; const d = t.el.dataset; d.lum.split(',').forEach((c, i) => tete.style.setProperty('--l' + (i + 1), c)); if (d.encre) { tete.style.setProperty('--encre', d.encre); tete.style.setProperty('--vif', d.vif); } if (lumiere) { lumiere.set(d.lum.split(','), +d.force); if (calm) for (let i = 0; i < 90; i++) lumiere.draw(9, 0); } }
  const dt = now - avant; avant = now; if (dt < 200) lent += (dt - lent) * .04; if (lent > 21 && pas < 200 && now > palier) { pas *= 1.9; palier = now + 1200; if (pas >= 200) { faible = 2; lumiere?.fixe?.(); } } else if (lent < 17.6 && pas > 30 && now > palier + 14e3) { pas = Math.max(30, pas / 1.9); palier = now; }
  if (lumiere && !calm && now - peint > pas) { peint = now; lumiere.draw(now / 1000, y / H); }
  let c = false; for (const s of sombres) if (s.top <= y + 40 && s.top + s.h > y + 60 && (s.el.classList.contains('fonce') || s.el.classList.contains('plein'))) c = true; if (c !== clair) { tete.classList.toggle('clair', clair = c); const q = !c ? '#ffffff' : actes.some(a => a.el.classList.contains('plein')) ? '#6d0d1c' : '#191b24'; if (bord) bord.content = q; root.style.backgroundColor = c ? q : ''; teinte = ''; }
  /* the strip behind the clock of a phone takes the colour of the page itself: the light, or the ground of the header when it is there */
  if (!c && lumiere?.haut && root.classList.contains('stone')) { const barre = tete.classList.contains('voile') && !tete.classList.contains('haut'), k = barre ? tete.style.cssText.match(/--l[1-4]:\s*#[0-9a-f]{6}/gi)?.map(x => x.slice(-6)) : null, v = k?.length ? [0, 2, 4].map(i => Math.round(255 - k.reduce((n, x) => n + 255 - parseInt(x.slice(i, i + 2), 16), 0) / k.length * .08)) : lumiere.haut, q = `rgb(${v.join(', ')})`; if (q !== teinte) { teinte = q; root.style.backgroundColor = q; if (bord) bord.content = q; } }
  if (Math.abs(y - prev) > 6) { tete.classList.toggle('haut', y > prev && y > (small() ? 24 : 80) && !tete.classList.contains('ouvert')); prev = y; }
  tete.classList.toggle('voile', y > (accueil ? H * .58 : 16));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ---- texts and images that settle when they come into view */
for (const h of $$('.lignes')) {
  const txt = h.textContent.trim(), zh = /[\u4e00-\u9fff]/.test(txt), w = zh ? [...txt] : txt.split(/ /); h.setAttribute('aria-label', txt);
  const cut = () => { const was = h.classList.contains('la'); h.innerHTML = w.map(x => `<span style="display:inline-block">${x}</span>`).join(zh ? '' : ' '); const L = []; let top = null; for (const s of h.children) { if (top === null || Math.abs(s.offsetTop - top) > 4) L.push([]), top = s.offsetTop; L.at(-1).push(s.textContent); } h.innerHTML = L.map((l, i) => `<span aria-hidden="true"><span style="--i:${i}">${l.join(zh ? '' : ' ')}</span></span>`).join(''); if (was) h.classList.add('la'); };
  (document.fonts?.ready ?? Promise.resolve()).then(cut); let r, vw = innerWidth; addEventListener('resize', () => { if (innerWidth === vw) return; vw = innerWidth; clearTimeout(r); r = setTimeout(cut, 160); });
}
const vus = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) e.target.classList.add('la'), vus.unobserve(e.target); }, { rootMargin: '0px 0px -5% 0px', threshold: .04 });
{ const L = $$('.pose, .lignes, .signature, .analyse li').filter(e => !e.closest('[data-tenu]')), pied = innerHeight - 3, haut = L.map(e => e.getBoundingClientRect());
  L.forEach((e, i) => scrollY < 9 && haut[i].height && haut[i].top < pied ? requestAnimationFrame(() => e.classList.add('la')) : vus.observe(e)); }   // all that stands on the first screen shows at once, down to its last line
new MutationObserver(ms => { for (const m of ms) if (m.target.matches('[data-tenu]')) { const la = m.target.classList.contains('la'); $$('.pose, .lignes', m.target).forEach(e => e.classList.toggle('la', la)); } }).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });

/* ---- the pictures of the next screens are fetched and decoded before one gets there */
if (!econome) { const devant = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { const i = e.target; devant.unobserve(i); i.loading = 'eager'; i.decode?.().catch(() => {}); } }, { rootMargin: '80% 0px 280% 0px' }), amorce = () => { removeEventListener('scroll', amorce); $$('img[loading="lazy"]').forEach(i => devant.observe(i)); }; scrollY > 9 ? amorce() : addEventListener('scroll', amorce, { passive: true }); }

/* ---- menu on phones */
/* its picture comes when the page is there and calm, or at once under a finger */
const menuPret = () => root.classList.add('menu-pret'), calmement = setInterval(() => { if (document.readyState === 'complete' && !root.classList.contains('tot') && performance.now() - remue > 700) { clearInterval(calmement); setTimeout(menuPret, 1200); } }, 400);
const mb = $('.menu-bouton'); mb?.addEventListener('pointerdown', menuPret); mb?.addEventListener('focus', menuPret); mb?.addEventListener('click', () => { const o = tete.classList.toggle('ouvert'); mb.setAttribute('aria-expanded', o); mb.textContent = o ? mb.dataset.ferme : mb.dataset.ouvre; o ? lenis?.stop() : lenis?.start(); document.body.style.overflow = o ? 'hidden' : ''; });
addEventListener('keydown', e => { if (e.key === 'Escape' && tete.classList.contains('ouvert')) mb.click(); });

/* ---- the piece travels to its page */
$$('a[data-piece]').forEach(a => a.addEventListener('click', () => { $$('[style*="view-transition-name"]').forEach(i => i.style.viewTransitionName = ''); $$('.piece-haut .vue img').forEach(i => i.style.viewTransitionName = 'none'); const i = $('img', a); if (i) i.style.viewTransitionName = 'piece'; }));
addEventListener('pageshow', e => { if (e.persisted) $$('a[data-piece] img, .piece-haut .vue img').forEach(i => i.style.viewTransitionName = ''); });

/* ---- the butterfly at the foot of the page: it only breathes */
const repos = $('.repos'); if (repos) { const cv = $('canvas', repos), toile = peintre(cv), mesure = () => toile.taille(cv.clientWidth), s = papillon('pause', NP, JSON.parse(cv.dataset.boite), 'pause', 0, 27), w = ailes(.62); let on = false, last = 0;
  const go = now => { if (!on) return; const dt = Math.min(.05, (now - last) / 1000); last = now; toile.put(s, calm ? 0 : w.step(now, dt, false, voisin(repos, .42)) / 52 * (NP - 1), true); requestAnimationFrame(go); };
  mesure(); addEventListener('resize', mesure);
  new IntersectionObserver(e => { const v = e[0].isIntersecting; if (v && !on) { on = true; mesure(); s.load(); last = performance.now(); requestAnimationFrame(go); } else if (!v) on = false; }, { rootMargin: '40% 0px' }).observe(repos); }

/* ---- the feather, turned by hand. Between two poses (demi) it has a picture every half step; it always stops on a whole picture. First come the pictures of its arrival, the others with the first gesture */
for (const el of $$('.manege')) {
  const cv = $('canvas', el), toile = peintre(cv), mesure = () => toile.taille(cv.clientWidth), N = +el.dataset.n, [a, b] = JSON.parse(el.dataset.demi), n = N + b - a, r = $('input', el), chiffre = i => String(i).padStart(3, '0');
  const rang = p => p < a ? p : p > b ? p + b - a : 2 * p - a, pose = i => i <= a ? i : i >= 2 * b - a ? i - b + a : (i + a) / 2, juste = q => pose(Math.round(rang(q * (N - 1)))) / (N - 1);   // pose of the feather <-> number of its picture
  const s = suite(el.dataset.suite, n, i => { const p = pose(i); return p % 1 ? 'd' + chiffre(p - .5) : chiffre(p); }); s.penche = JSON.parse(cv.dataset.penche); mesure(); addEventListener('resize', mesure);
  const but = juste(+el.dataset.vers), bas = Math.max(0, Math.round(rang(but * (N - 1))) - 5), arrive = []; for (const k of [4, 2, 1]) for (let i = n - 1; i >= bas; i -= k) if (!arrive.includes(i)) arrive.push(i);
  let q = +el.dataset.depart || 0, aim = q, px = null, seen = false, dit = -1; const paint = () => { q += (aim - q) * (px === null ? .035 : .16); if (Math.abs(aim - q) < 3e-4) q = aim; toile.put(s, rang(q * (N - 1))); if (q !== dit) { dit = q; el.style.setProperty('--q', q.toFixed(4)); } if (seen) requestAnimationFrame(paint); };
  new IntersectionObserver(e => { const v = e[0].isIntersecting; if (v && !seen) { seen = true; s.load(arrive.length * .6 / n, arrive).then(() => { if (!el.lance && !calm) { el.lance = true; setTimeout(() => { if (px === null) aim = but; }, 300); } }); paint(); } else if (!v) seen = false; }, { rootMargin: '-10% 0px' }).observe(el);
  el.addEventListener('pointerdown', e => { px = e.clientX; el.setPointerCapture(e.pointerId); }); el.addEventListener('pointermove', e => { if (px === null || !e.buttons) return; s.reste(); aim = clamp(aim + (e.clientX - px) / el.clientWidth * 1.15); px = e.clientX; r.value = aim * 100; }); for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, () => { aim = juste(aim); });
  r.addEventListener('input', () => { s.reste(); aim = juste(r.value / 100); px = 0; });
}

/* ---- enquiry: opens the visitor's own mail application */
const f = $('form[data-mail]'); if (f) { const p = new URLSearchParams(location.search).get('piece'), r = $$('input[name="objet"]', f), v = $$('.vitrine figure'); if (p) f.message.value = p + '\n\n'; r.forEach((x, i) => x.addEventListener('change', () => v.forEach((g, j) => g.classList.toggle('la', i === j))));
  f.addEventListener('submit', e => { e.preventDefault(); location.href = `mailto:${f.dataset.mail}?subject=${encodeURIComponent([f.dataset.objet, f.objet.value, p, f.nom.value].filter(Boolean).join(', '))}&body=${encodeURIComponent(f.message.value + '\n\n' + f.nom.value + '\n' + f.email.value)}`; }); }

/* ---- pieces by kind */
const genres = $$('.genres button'); genres.forEach(b => b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; genres.forEach(x => x.setAttribute('aria-pressed', x === b && on)); const o = $$('.champ .objet, .cabinet figure'); $('.champ').classList.toggle('filtre', on); o.forEach(x => x.classList.toggle('loin', on && !x.dataset.genre.split(' ').includes(b.dataset.genre))); const f = on && o.find(x => !x.classList.contains('loin')); if (f && f.getBoundingClientRect().top > H * .8) (lenis ? lenis.scrollTo(f, { offset: -H * .2 }) : f.scrollIntoView({ behavior: 'smooth', block: 'center' })); }));

/* ---- light follows the hand: the engraving of the photograph is read as relief and lit from the pointer */
const lueur = (() => {
  if (calm || location.protocol === 'file:') return null; const cv = document.createElement('canvas'); cv.className = 'lueur'; let gl, pr; const L = {}, U = n => L[n] ??= gl.getUniformLocation(pr, n);
  /* made when it is first needed, never on a machine without a graphics card */
  const prepare = () => {
  if (gl !== undefined) return !!gl; if (faible > 1) return false; gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, failIfMajorPerformanceCaveat: true }); if (!gl) return false;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }; pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 u;uniform sampler2D t;uniform vec2 px,p;uniform float r,k;
    float g(vec2 q){vec4 c=texture2D(t,q);return dot(c.rgb,vec3(.3,.55,.15));}
    void main(){vec4 c=texture2D(t,u);if(c.a<.02){gl_FragColor=vec4(0.);return;}
      vec2 e=px*1.4;float dx=g(u+vec2(e.x,0.))-g(u-vec2(e.x,0.)),dy=g(u+vec2(0.,e.y))-g(u-vec2(0.,e.y));vec2 E=px*7.;float Dx=g(u+vec2(E.x,0.))-g(u-vec2(E.x,0.)),Dy=g(u+vec2(0.,E.y))-g(u-vec2(0.,E.y));
      vec3 n=normalize(vec3(-(dx*2.6+Dx*.9),-(dy*2.6+Dy*.9),1.));vec2 d=(p-u)*vec2(r,1.);float l=length(d);vec3 L=normalize(vec3(d,.30)),h=normalize(L+vec3(0.,0.,1.));
      float s=pow(max(dot(n,h),0.),46.)*exp(-l*l*5.5),b=exp(-l*l*9.)*.20;vec3 m=mix(c.rgb*1.9,vec3(1.),.22+.35*s);gl_FragColor=vec4(m*(s*.95+b)*c.a*k,0.);}`));
  gl.linkProgram(pr); gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return true; };
  let box = null, img = null, x = .5, y = .5, cx = .5, cy = .5, k = 0, want = 0, run = false;
  const draw = () => { cx += (x - cx) * .13; cy += (y - cy) * .13; k += (want - k) * .07; gl.uniform2f(U('p'), cx, cy); gl.uniform1f(U('k'), k); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); if (want || k > .01) requestAnimationFrame(draw); else run = false; };
  /* the photograph is decoded off the main thread; nothing starts while the page is moving */
  let vu = -1e4; addEventListener('scroll', () => { vu = performance.now(); }, { passive: true });
  const show = i => { const f = getComputedStyle(i); cv.style.maskImage = cv.style.webkitMaskImage = f.maskImage && f.maskImage !== 'none' ? f.maskImage : ''; cv.style.inset = 'auto'; cv.style.left = i.offsetLeft + 'px'; cv.style.top = i.offsetTop + 'px'; cv.style.width = i.offsetWidth + 'px'; cv.style.height = i.offsetHeight + 'px'; if (!run) { run = true; requestAnimationFrame(draw); } };
  const on = async b => {
    const i = $('img', b); if (!i?.complete || !i.naturalWidth || performance.now() - vu < 160 || !prepare()) return false; want = 1; if (box === b) { if (img) show(i); return true; }
    box = b; img = null; k = 0; const w = Math.min(ecran.l <= 760 ? 900 : 1400, Math.round(i.offsetWidth * Math.min(2, devicePixelRatio || 1)) || 1400), m = await fetch(i.currentSrc).then(r => r.blob()).then(q => createImageBitmap(q, { resizeWidth: w, premultiplyAlpha: 'none' })).catch(() => null); if (box !== b) { m?.close(); return false; } if (!m) { box = null; return false; }
    img = i; cv.width = m.width; cv.height = m.height; gl.viewport(0, 0, cv.width, cv.height); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m); gl.uniform2f(U('px'), 1 / cv.width, 1 / cv.height); gl.uniform1f(U('r'), cv.width / cv.height); m.close(); b.append(cv); show(i); return true;
  };
  const at = (e, b) => { const r = $('img', b).getBoundingClientRect(); x = (e.clientX - r.left) / r.width; y = (e.clientY - r.top) / r.height; };
  $$('.objet .vue, .piece-haut .vue').forEach(b => { b.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; at(e, b); if (!want) { cx = x; cy = y; } on(b); }); b.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { at(e, b); if (!want) on(b); } }); b.addEventListener('pointerleave', () => { want = 0; }); });
  /* a phone has no pointer: when the page comes to rest, the light passes once over the jewel nearest to the middle, and it follows a finger laid on one */
  if (matchMedia('(pointer: coarse)').matches) {
    const V = $$('.objet .vue, .piece-haut .vue'); let mort = 0, vue = null, tour = 0;
    const passe = async b => { const n = ++tour; cx = x = -.15; cy = y = .8; if (!await on(b) || n !== tour) return; const t0 = performance.now(); (function pas(t) { if (n !== tour) return; const q = (t - t0) / 1900; if (q < 1) { x = -.15 + 1.35 * q; y = .8 - .62 * q; requestAnimationFrame(pas); } else want = 0; })(t0); };
    addEventListener('scroll', () => { clearTimeout(mort); if (want && tour) { tour++; want = 0; } mort = setTimeout(() => { let best = null, d = ecran.h * .3; for (const b of V) { const r = b.getBoundingClientRect(), k = Math.abs(r.top + r.height / 2 - ecran.h / 2); if (r.width && k < d) { d = k; best = b; } } if (best && best !== vue) { vue = best; passe(best); } }, 380); }, { passive: true });
    V.forEach(b => { let pose = 0; b.addEventListener('touchstart', e => { const f = e.touches[0]; clearTimeout(pose); pose = setTimeout(() => { tour++; at(f, b); cx = x; cy = y; on(b); }, 140); }, { passive: true }); b.addEventListener('touchmove', e => at(e.touches[0], b), { passive: true }); for (const t of ['touchend', 'touchcancel']) b.addEventListener(t, () => { clearTimeout(pose); want = 0; }, { passive: true }); });
  }
  const first = $('.piece-haut .vue'); if (first) { const i = $('img', first), go = () => setTimeout(async () => { if (want) return; cx = x = -.15; cy = y = .8; if (!await on(first)) return; const t0 = performance.now(); (function pass(t) { const q = (t - t0) / 2600; if (q < 1 && !first.matches(':hover')) { x = -.15 + 1.35 * q; y = .8 - .62 * q; requestAnimationFrame(pass); } else if (!first.matches(':hover')) want = 0; })(t0); }, 700); i.complete ? go() : i.addEventListener('load', go, { once: true }); }
  return { on };
})();
