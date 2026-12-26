// Moteur des copitons. Aucune formule d'interférence ici : chaque copiton ne lit que ses 18 voisins (6 à la distance t, 12 en diagonale à t√2) et sa propre mémoire.
(function (root) {
  // Dimensions physiques de la scène, en unités de longueur.
  const SCENE = { LX: 90, LY: 20, LZ: 116, source: 8, wall: 32, RIM: 10 };

  // Rencontre de deux flux : seuil K (en particules) et rythme, durée d'un tirage et position des détecteurs.
  const MEET = { K: 1e5, period: 29, hold: 29, dx: 5, dz: 0 };

  // Réserve de hasard relue à partir d'un point tiré au sort à chaque rangée (bien plus rapide que Math.random par copiton).
  const RN = 1 << 20, R = new Float32Array(RN + 1024);
  for (let i = 0; i < R.length; i++) R[i] = Math.random() * 0.999999;

  // Espacement local t, selon l'axe et la position.
  function spacing(p, axis, v) {
    const g = p.vary;
    let k = 1;
    if (p.shape === 'path' && axis === 'x' && v > SCENE.wall) k = 1 + g * (v - SCENE.wall) / (SCENE.LX - SCENE.wall);
    if (p.shape === 'side' && axis === 'z') k = 1 + g * v / (SCENE.LZ / 2);
    if (p.shape === 'center' && axis === 'z') k = 1 + g * Math.pow(v / (SCENE.LZ / 2), 2);
    return p.t * Math.max(0.4, k);
  }
  // Fidélité de copie : parfaite tant que t reste sous la portée, puis elle s'éteint avec la distance.
  // C'est la seule loi du décor : mur et lointain sont des régions où t est plus grand.
  const fidelity = (t, reach) => t <= reach ? 1 : Math.exp(1 - t / reach);
  // Un axe : les copitons de la scène, puis RIM rangées où l'espace se dilate peu à peu au-delà de la portée.
  function axisOf(p, axis, lo, hi) {
    const v = [0], t = [spacing(p, axis, 0)], N = SCENE.RIM;
    for (let x = t[0]; x <= hi; x += spacing(p, axis, x)) { v.push(x); t.push(spacing(p, axis, x)); }
    for (let x = -t[0]; x >= lo; x -= spacing(p, axis, x)) { v.unshift(x); t.unshift(spacing(p, axis, x)); }
    for (let l = 1; l <= N; l++) { const T = Math.max(p.t, p.reach) * (1 + 0.3 * (l / N) ** 2); v.push(v[v.length - 1] + T); t.push(T); v.unshift(v[0] - T); t.unshift(T); }
    return { v: Float32Array.from(v), f: Float32Array.from(t, T => fidelity(T, p.reach)) };
  }

  class Copitons {
    constructor(p) {
      this.p = p;
      const X = axisOf(p, 'x', 0, SCENE.LX), Y = axisOf(p, 'y', -SCENE.LY / 2, SCENE.LY / 2), Z = axisOf(p, 'z', -SCENE.LZ / 2, SCENE.LZ / 2);
      this.xs = X.v; this.ys = Y.v; this.zs = Z.v; this.fx = X.f; this.fy = Y.f; this.fz = Z.f;
      const nx = this.nx = this.xs.length, ny = this.ny = this.ys.length, nz = this.nz = this.zs.length;
      this.n = nx * ny * nz;
      this.sz = 1; this.sy = nz; this.sx = nz * ny;
      this.u = new Float32Array(this.n); this.old = new Float32Array(this.n);
      this.jc = this.ys.indexOf(0); this.kc = this.zs.indexOf(0);
      const near = v => this.xs.reduce((b, x, i) => Math.abs(x - v) < Math.abs(this.xs[b] - v) ? i : b, 0);
      this.is = near(SCENE.source); this.iw = near(SCENE.wall); this.ie = nx - 1 - SCENE.RIM;
      this.src = this.is * this.sx + this.jc * this.sy + this.kc;
      this.tick = 0;
      this.sum = new Float64Array(ny * nz); this.count = 0;
      this.open = new Uint8Array(nz); this.setSlits();
    }
    // Dans le mur, t est infini : fidélité nulle. Dans les fentes, t garde sa valeur normale.
    setSlits() {
      const { d, a, slits } = this.p;
      this.zs.forEach((z, k) => {
        const l = Math.abs(z + d / 2) <= a / 2 && slits !== 'right', r = Math.abs(z - d / 2) <= a / 2 && slits !== 'left';
        this.open[k] = l || r ? 1 : 0;
      });
      this.placeDetectors();
      this.clearScreen();
    }
    clearScreen() { this.met = [0, 0]; this.sum.fill(0); this.count = 0; this.since = this.tick; }
    // Temps avant de croire l'écran : deux traversées complètes, et bien plus si la source ne change jamais de signe,
    // car l'à-coup de son allumage résonne longtemps et ne doit pas compter dans la mesure.
    get warm() { return Math.round((this.p.signed ? 3.4 : 12) * this.nx); }

    // Copie d'un flux U (mémoire O, réécrite sur place). W : l'autre flux, s'il existe.
    // RENCONTRE : là où les deux flux occupent le même copiton, chacun modifie l'espacement t que l'autre ressent
    // (t² multiplié par 1 − effet) : un solde + le resserre, un solde − le dilate. L'effet est borné par p.meet.
    copy(U, O, W) {
      const { nx, ny, nz, sx, sy, p, open, fx, fy, fz, iw } = this, m = p.memory, g = (1 + m) / 12, h = g / 2, K = MEET.K * MEET.K, Q = p.meet;
      for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) {
        const b = i * sx + j * sy, f = fx[i] * fy[j], wall = i === iw; let r = (Math.random() * RN) | 0;
        // c : quatre voisins droits hors de l'axe z ; e : quatre diagonales du plan xy
        let c0 = U[b - sy] + U[b + sy] + U[b - sx] + U[b + sx], c1 = U[b + 1 - sy] + U[b + 1 + sy] + U[b + 1 - sx] + U[b + 1 + sx];
        for (let k = 1, q = b + 1; k < nz - 1; k++, q++) {
          const c2 = U[q + 1 - sy] + U[q + 1 + sy] + U[q + 1 - sx] + U[q + 1 + sx], e = U[q - sx - sy] + U[q - sx + sy] + U[q + sx - sy] + U[q + sx + sy];
          const near = g * (U[q - 1] + U[q + 1] + c1) + h * (c0 + c2 + e); let s = near - m * O[q];
          if (W !== null) { const w = W[q]; s -= Q * w / Math.sqrt(w * w + K) * (near - (1 + m) * U[q]); }
          O[q] = wall && !open[k] ? 0 : Math.floor(f * fz[k] * s + R[r++]);
          c0 = c1; c1 = c2;
        }
      }
    }
    meet() {
      const { u, old, v, vold, p } = this;
      this.copy(u, old, v); this.copy(v, vold, u);
      // Les copitons détecteurs émettent leur propre flux, en rythme ; à chaque cycle, chaque détecteur tire sa force au hasard.
      this.dets.forEach(D => {
        if (this.tick % MEET.hold === 0) D.level = 1 - 2 * Math.random();
        const e = Math.round(p.force * D.level * Math.sin(2 * Math.PI * this.tick / MEET.period));
        for (const q of D.cells) vold[q] += e;
      });
      this.v = vold; this.vold = v;
    }
    placeDetectors() {
      const { p, xs, ys, zs, nz, sx, sy } = this, near = (a, v) => a.reduce((b, x, i) => Math.abs(x - v) < Math.abs(a[b] - v) ? i : b, 0);
      const on = p.det && p.det !== 'none' ? (p.det === 'both' ? [-1, 1] : p.det === 'left' ? [-1] : [1]) : [];
      const i = near(xs, SCENE.wall + MEET.dx);
      this.dets = on.map(s => { const k = near(zs, s * (p.d / 2 + MEET.dz)), cells = []; for (let j = SCENE.RIM; j < this.ny - SCENE.RIM; j++) cells.push(i * sx + j * sy + k); return { cells, level: 1 }; });
      // Relevé : zones juste derrière chaque fente où l'on compte les rencontres des deux flux.
      this.zones = [-1, 1].map(s => { const c = []; for (let a = this.iw + 1; a < this.ie && xs[a] <= SCENE.wall + 9; a++) for (let j = SCENE.RIM; j < this.ny - SCENE.RIM; j++) zs.forEach((z, k) => { if (Math.abs(z - s * p.d / 2) <= Math.min(5, p.d / 2 - 1)) c.push(a * sx + j * sy + k); }); return c; });
      if (on.length) { if (!this.v) { this.v = new Float32Array(this.n); this.vold = new Float32Array(this.n); } } else this.v = this.vold = null;
    }

    step() {
      const { u, old, ny, nz, sx, sy, p, open } = this, noise = p.spont;
      // LA RÈGLE, la même pour tous les copitons, mur, écran et source compris :
      // copier chaque particule voisine avec une probabilité en 1/distance² (g à distance t, g/2 à t√2),
      // annuler m fois sa propre émission précédente,
      // le tout avec la fidélité que permet l'espacement t local.
      // floor(x + hasard) rend un nombre entier de particules dont la moyenne vaut x.
      if (this.v) this.meet(); else this.copy(u, old, null);
      // Émission spontanée : une particule de signe tiré au sort.
      if (noise > 0) for (let c = Math.floor(noise * this.n + Math.random()); c > 0; c--) old[(Math.random() * this.n) | 0] += Math.random() < 0.5 && p.signed ? -1 : 1;
      // Le copiton source copie comme les autres ; il émet en plus, spontanément et en rythme.
      this.tick++;
      const s = Math.sin(2 * Math.PI * this.tick / p.period);
      old[this.src] += Math.round(p.burst * (p.signed ? s : 1));
      this.u = old; this.old = u;
      // Écran : chaque copiton y clique avec une probabilité proportionnelle au carré de son solde.
      if (this.tick - this.since > this.warm) {
        const o = this.ie * sx, S = this.sum, v = this.u;
        for (let q = 0; q < sx; q++) { const x = v[o + q]; S[q] += x * x; }
        if (this.v) this.zones.forEach((c, i) => { let s = 0; for (const q of c) { const a = v[q], b = this.v[q]; s += a * a * b * b / (b * b + MEET.K * MEET.K); } this.met[i] += s; });
        this.count++;
      }
    }
    // Profil mesuré sur l'écran, moyenné sur la hauteur centrale.
    profile() {
      const { nz, jc } = this, h = Math.max(1, Math.round(4 / this.p.t)), out = new Float64Array(nz);
      for (let j = jc - h; j <= jc + h; j++) for (let k = 0; k < nz; k++) out[k] += this.sum[j * nz + k];
      const c = Math.max(1, this.count) * (2 * h + 1);
      return out.map(v => v / c).slice(SCENE.RIM, nz - SCENE.RIM);
    }
    get zsIn() { return this.zs.slice(SCENE.RIM, this.nz - SCENE.RIM); }
    // Tirage d'impacts d'après ce que l'écran reçoit à cet instant.
    hits(n) {
      const o = this.ie * this.sx, v = this.u, { nz, sx } = this, out = [];
      let tot = 0; const N = SCENE.RIM, inside = q => { const j = (q / nz) | 0, k = q % nz; return j >= N && j < this.ny - N && k >= N && k < nz - N; };
      for (let q = 0; q < sx; q++) if (inside(q)) tot += v[o + q] * v[o + q];
      if (!tot) return out;
      const cut = Array.from({ length: n }, () => Math.random() * tot).sort((x, y) => x - y);
      for (let q = 0, a = 0, i = 0; q < sx && i < n; q++) { if (!inside(q)) continue; a += v[o + q] * v[o + q]; while (i < n && cut[i] <= a) { out.push([(q / nz) | 0, q % nz]); i++; } }
      return out;
    }
  }

  // Mesure : contraste et interfrange lus sur le profil, sans rien supposer de la théorie.
  function measure(zs, I) {
    const n = I.length, s = Array.from(I, (v, k) => k && k < n - 1 ? (I[k - 1] + 2 * v + I[k + 1]) / 4 : v);
    const top = Math.max(...s.slice(2, -2)), peaks = [];
    if (!(top > 0)) return { V: 0, gap: 0, peaks: [] };
    // Un maximum compte s'il domine d'au moins 12 % du sommet les creux qui le séparent des maxima plus hauts.
    for (let k = 3; k < n - 3; k++) if (s[k] > s[k - 1] && s[k] >= s[k + 1]) {
      let l = s[k], r = s[k], i;
      for (i = k; i > 1 && s[i] <= s[k]; i--) l = Math.min(l, s[i]);
      const le = i <= 1; for (i = k; i < n - 2 && s[i] <= s[k]; i++) r = Math.min(r, s[i]);
      const re = i >= n - 2, base = le && re ? Math.min(l, r) : le ? r : re ? l : Math.max(l, r);
      if (s[k] - base > 0.12 * top) { const den = s[k - 1] - 2 * s[k] + s[k + 1], f = den ? 0.5 * (s[k - 1] - s[k + 1]) / den : 0;
        peaks.push({ k, z: zs[k] + f * (zs[k + 1] - zs[k]), v: s[k] }); }
    }
    if (peaks.length < 2) return { V: 0, gap: 0, peaks };
    // Le sommet le plus central et ses voisins
    let c = 0; peaks.forEach((q, i) => { if (Math.abs(q.z) < Math.abs(peaks[c].z)) c = i; });
    const side = [c - 1, c + 1].filter(i => peaks[i]);
    let V = 0, gap = 0;
    for (const i of side) { const a = Math.min(peaks[i].k, peaks[c].k), b = Math.max(peaks[i].k, peaks[c].k), lo = Math.min(...s.slice(a, b + 1)), hi = (peaks[i].v + peaks[c].v) / 2; V += (hi - lo) / (hi + lo); gap += Math.abs(peaks[i].z - peaks[c].z); }
    return { V: V / side.length, gap: gap / side.length, peaks };
  }
  // Visibilité des franges de Young : (clair − sombre)/(clair + sombre), lue aux endroits où la formule place les franges centrales.
  function visibility(p, zs, I) {
    const Y = youngPrediction(p), at = z => { let i = 0; while (i < zs.length - 2 && zs[i + 1] < z) i++; const f = (z - zs[i]) / (zs[i + 1] - zs[i]); return I[i] * (1 - f) + I[i + 1] * f; };
    const mean = n => (at(Y.at(n)) + at(-Y.at(n))) / 2, light = mean(0) / 2 + mean(1) + mean(2) / 2, dark = mean(0.5) + mean(1.5);
    return light + dark > 0 ? (light - dark) / (light + dark) : 0;
  }
  root.fringeVisibility = visibility;
  root.Copitons = Copitons; root.measureFringes = measure; root.COPITON_SCENE = SCENE; root.COPITON_MEET = MEET; root.copitonSpacing = spacing;
  // Longueur d'onde qui découle de la règle à m = 1, et position prédite par Young du premier maximum (différence de marche = λ).
  root.youngPrediction = p => {
    const lam = 2 * Math.PI / Math.acos(2 * Math.cos(2 * Math.PI / p.period) - 1) * p.t, L = SCENE.LX - SCENE.wall;
    const at = n => { const h = p.d / 2; let z = 0; while (z < 400 && Math.hypot(L, z + h) - Math.hypot(L, z - h) < n * lam) z += 0.05; return z; };
    return { lam, at };
  };
})(typeof window === 'undefined' ? globalThis : window);

// Le calcul tourne dans un Worker pour que la page reste fluide.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let sim, p, view = 'half', slow = false, still = false, run = false, ready = true, id = 0, chan = new MessageChannel(), busy = false;
  const GEOM = ['t', 'reach', 'shape', 'vary'];
  function send() {
    const N = COPITON_SCENE.RIM, { nx, ny, nz, sx, sy, u, jc } = sim, x1 = nx - N, z1 = nz - N;
    // Luminosité : chaque couche verticale est rapportée à sa propre amplitude, sinon l'aval serait invisible.
    const ref = new Float32Array(nx);
    for (let i = N; i < x1; i++) { let s = 0; for (let k = N; k < z1; k++) { const v = u[i * sx + jc * sy + k]; s += v * v; } ref[i] = Math.sqrt(s / (z1 - N)); }
    const j0 = view === 'plane' ? jc : N, j1 = view === 'full' ? ny - N : jc + 1, out = new Int8Array((x1 - N) * (j1 - j0) * (z1 - N)), b = sim.v, flux = new Int8Array(b ? out.length : 0), kb = 127 / COPITON_MEET.K;
    let o = 0;
    for (let i = N; i < x1; i++) { let r = 0, c = 0; for (let e = Math.max(N, i - 4); e <= Math.min(x1 - 1, i + 4); e++) { r += ref[e]; c++; } r = 55 / Math.max(2, r / c);
      for (let j = j0; j < j1; j++) for (let k = N, q = i * sx + j * sy + N; k < z1; k++, q++) { if (b) flux[o] = Math.min(127, Math.abs(b[q]) * kb); out[o++] = Math.max(-127, Math.min(127, u[q] * r)); } }
    const warm = sim.count > 0, I = sim.profile();
    ready = false;
    postMessage({ id, tick: sim.tick, wait: Math.max(0, sim.warm - (sim.tick - sim.since)), count: sim.count, cells: out, flux, I, met: b ? sim.met : null, vis: warm && p.slits === 'both' ? fringeVisibility(p, sim.zsIn, I) : null, hits: warm ? sim.hits(slow ? 4 : 40).map(([j, k]) => [sim.ys[j], sim.zs[k]]) : [], m: warm ? measureFringes(sim.zsIn, I) : null }, [out.buffer, flux.buffer]);
  }
  function describe() {
    const N = COPITON_SCENE.RIM, cut = a => a.slice(N, a.length - N), ys = cut(sim.ys), jc = ys.indexOf(0);
    postMessage({ id, geom: { xs: cut(sim.xs), ys: view === 'plane' ? ys.slice(jc, jc + 1) : view === 'half' ? ys.slice(0, jc + 1) : ys, zs: cut(sim.zs), n: sim.n } });
  }
  function loop() {
    busy = false;
    if (!run) return;
    if (!ready) return; // la page redemande quand elle a dessiné
    const n = slow ? 1 : still ? p.period : p.period + 1; // stroboscope : l'onde semble avancer d'un tic par image
    for (let i = 0; i < n; i++) sim.step();
    send();
  }
  const kick = () => { if (!busy) { busy = true; chan.port2.postMessage(0); } };
  chan.port1.onmessage = loop;
  onmessage = ({ data: d }) => {
    if (d.drawn) { ready = true; kick(); return; }
    if ('slow' in d) slow = d.slow;
    if ('still' in d) still = d.still;
    if ('id' in d) id = d.id;
    let fresh = d.reset;
    if (d.p) { fresh = fresh || !p || GEOM.some(k => p[k] !== d.p[k]); p = d.p; }
    if (fresh) sim = new Copitons(p); else if (d.p) { sim.p = p; sim.setSlits(); }
    if (d.view) view = d.view;
    if (fresh || d.view) { describe(); }
    if ('run' in d) run = d.run;
    if (!run && (d.view || fresh)) send(); else if (d.p || d.reset || d.run) { ready = true; }
    kick();
  };
}
