// Banc d'essai des copitons : la même loi que sim.js (18 voisins, mémoire parfaite, soldes entiers), dans des décors différents.
// Un décor n'est fait que de t : t infini = mur, t normal = passage, t qui se dilate = lointain qui avale le flux.
(function (root) {
  const RN = 1 << 18, R = new Float32Array(RN + 4096); for (let i = 0; i < R.length; i++) R[i] = Math.random() * 0.999999;
  const TAU = 2 * Math.PI, C = Math.cos, mean = a => a.reduce((x, y) => x + y, 0) / a.length;

  class Lab {
    // open(i,j,k) : faux dans les murs. far : [avant, arrière] rangées dilatées en x ; side : idem en y et z.
    constructor(nx, ny, nz, { open = () => true, far = [0, 0], side = 0 } = {}) {
      Object.assign(this, { nx, ny, nz, sx: ny * nz, sy: nz, n: nx * ny * nz, tick: 0, open });
      this.u = new Float32Array(this.n); this.o = new Float32Array(this.n); this.F = new Float32Array(this.n);
      const fade = (d, N) => d < N ? Math.exp(-0.3 * ((N - d) / N) ** 2) : 1;
      this.base = (i, j, k) => fade(i, far[0]) * fade(nx - 1 - i, far[1]) * (side ? fade(Math.min(j, ny - 1 - j), side) * fade(Math.min(k, nz - 1 - k), side) : 1);
      this.set(0, nx, open);
    }
    at(i, j, k) { return i * this.sx + j * this.sy + k; }
    set(a, b, open) { for (let i = a; i < b; i++) for (let j = 0; j < this.ny; j++) for (let k = 0; k < this.nz; k++) this.F[this.at(i, j, k)] = open(i, j, k) ? this.base(i, j, k) : 0; }
    step() {
      const { u, o, F, nx, ny, nz, sx, sy } = this;
      for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) {
        const b = i * sx + j * sy; let r = (Math.random() * RN) | 0;
        let c0 = u[b - sy] + u[b + sy] + u[b - sx] + u[b + sx], c1 = u[b + 1 - sy] + u[b + 1 + sy] + u[b + 1 - sx] + u[b + 1 + sx];
        for (let q = b + 1, e = b + nz - 1; q < e; q++) {
          const c2 = u[q + 1 - sy] + u[q + 1 + sy] + u[q + 1 - sx] + u[q + 1 + sx], f = F[q];
          o[q] = f === 0 ? 0 : Math.floor(f * ((u[q - 1] + u[q + 1] + c1) / 6 + (c0 + c2 + u[q - sx - sy] + u[q - sx + sy] + u[q + sx - sy] + u[q + sx + sy]) / 12 - o[q]) + R[r++]);
          c0 = c1; c1 = c2;
        }
      }
      this.u = o; this.o = u; this.tick++;
    }
    emit(q, x) { this.u[q] += Math.round(x); }
    // Somme des carrés sur une tranche : ce que la règle d'impact appelle probabilité de clic.
    power(i, k0 = 0, k1 = this.nz) { let s = 0; for (let j = 0; j < this.ny; j++) for (let k = k0; k < k1; k++) { const v = this.u[this.at(i, j, k)]; s += v * v; } return s; }
  }
  // Lois de propagation déduites de la règle (pour comparer, jamais pour simuler)
  const kx = (P, cy = 1, cz = 1) => (6 * C(TAU / P) - cy - cz - cy * cz) / (1 + cy + cz); // cos(kx)
  const box = (w, n = 1) => C(n * Math.PI / (w + 1));
  const bell = (n, T0, w) => Math.exp(-(((n - T0) / w) ** 2));

  // 1. Fente unique : largeur du faisceau en fonction de la largeur de la fente
  function slit(a) {
    const s = new root.Copitons({ t: 1, reach: 2.2, shape: 'uniform', vary: 0, memory: 1, signed: true, period: 7, burst: 1e6, spont: 0, d: 0, a, slits: 'both', det: 'none', force: 0, meet: 0 });
    for (let i = 0; i < 480; i++) s.step();
    return { a, z: Array.from(s.zsIn), I: Array.from(s.profile()) };
  }
  // 2. Effet tunnel : tube large (9), rétrécissement (5) trop étroit pour l'onde, de longueur L
  function tunnel(L, P = 15) {
    const x0 = 95, lab = new Lab(200, 11, 11, { far: [45, 60], open: (i, j, k) => { const w = i >= x0 && i < x0 + L ? 2 : 4; return Math.abs(j - 5) <= w && Math.abs(k - 5) <= w; } });
    const src = lab.at(55, 5, 5); let front = 0, back = 0, c = 0, pw = 0;
    const J = i => { let s = 0; for (let q = i * lab.sx; q < (i + 1) * lab.sx; q++) s += lab.u[q] * lab.o[q + lab.sx] - lab.o[q] * lab.u[q + lab.sx]; return s; };
    while (lab.tick < 1300) { lab.step(); lab.emit(src, 1e6 * Math.sin(TAU * lab.tick / P)); if (lab.tick > 700) { front += J(80); back += J(130); pw += lab.power(130); c++; } }
    return { L, front: front / c, back: back / c, power: pw / c };
  }
  // Interféromètre : une source, deux bras, un déphaseur dans un bras, puis une fenêtre de mélange qu'on ouvre ou non.
  const IF = { P: 16, y: 11, z: 21, split: 60, mixAt: 190, mix: 16, end: 225, nx: 270 };
  const armed = mixOn => (i, j, k) => j > 0 && j < 10 && k > 0 && k < 20 && !(k === 10 && i >= IF.split && !(mixOn && i >= IF.mixAt && i < IF.mixAt + IF.mix));
  function shifted(open, len) { return (i, j, k) => open(i, j, k) && !(i >= 72 && i < 72 + len && (k === 1 || k === 9)); }
  // mode : 'open' (mélange dès le départ), 'closed' (jamais), 'late-open' / 'late-closed' (décidé quand le flux est déjà dans les bras)
  function choice(mode, len) {
    const from = mode === 'open' || mode === 'late-closed', to = mode === 'open' || mode === 'late-open';
    const lab = new Lab(IF.nx, IF.y, IF.z, { far: [40, 42], open: shifted(armed(from), len) }); let A = 0, B = 0, inside = 1, ahead = 0;
    const when = 235; // la source est une plaque de copitons, pour lancer un flux propre dans l'axe
    for (let n = 0; n < 700; n++) {
      lab.step(); if (n < 150) { const e = 1e5 * bell(n, 70, 26) * Math.sin(TAU * n / IF.P); for (let j = 1; j < 10; j++) for (let k = 1; k < 20; k++) lab.emit(lab.at(47, j, k), e * Math.sin(Math.PI * j / 10) * Math.sin(Math.PI * k / 20)); }
      if (n === when) { let s = 0, t = 0; for (let i = 0; i < IF.nx; i++) { const p = lab.power(i); t += p; if (i >= IF.mixAt) ahead += p; if (i >= IF.split && i < IF.mixAt) s += p; } inside = s / t; ahead /= t; if (from !== to) lab.set(IF.mixAt, IF.mixAt + IF.mix, armed(to)); }
      A += lab.power(IF.end, 0, 10); B += lab.power(IF.end, 11, 21);
    }
    return { mode, len, D1: A / (A + B), inside, ahead };
  }
  // 3. Un flux très faible sur une séparatrice : les deux détecteurs cliquent-ils ensemble ?
  function splitter(N) {
    const lab = new Lab(130, 11, 21, { far: [30, 30], open: (i, j, k) => j > 0 && j < 10 && k > 0 && k < 20 && !(k === 10 && i >= 50) }); let A = 0, B = 0;
    const src = lab.at(38, 5, 10);
    for (let n = 0; n < 260; n++) { lab.step(); if (n < 32) lab.emit(src, N * Math.sin(TAU * (n + .5) / 16)); A += lab.power(90, 0, 10); B += lab.power(90, 11, 21); }
    return [A, B];
  }
  // 4. Deux flux identiques, chacun dans un bras, de phases sans rapport, sur la même séparatrice 50/50
  function pair(delay) {
    const m = 75, lab = new Lab(145, 11, 21, { far: [35, 35], open: (i, j, k) => j > 0 && j < 10 && k > 0 && k < 20 && !(k === 10 && !(i >= m && i < m + IF.mix)) }); let A = 0, B = 0;
    const p1 = Math.random() * TAU, p2 = Math.random() * TAU, s1 = lab.at(45, 5, 5), s2 = lab.at(45, 5, 15);
    for (let n = 0; n < 420 + delay; n++) { lab.step(); lab.emit(s1, 1e5 * bell(n, 70, 26) * Math.sin(TAU * n / IF.P + p1)); lab.emit(s2, 1e5 * bell(n, 70 + delay, 26) * Math.sin(TAU * n / IF.P + p2)); A += lab.power(102, 0, 10); B += lab.power(102, 11, 21); }
    return [A, B];
  }
  // 5. Bell : une source au centre envoie le même flux (phase commune au hasard) à deux stations. Chaque station le mélange à sa référence, réglée sur un angle local.
  function bellShot(a, b, lam) {
    const nx = 261, c = 130, m = 45, open = (i, j, k) => { const d = Math.abs(i - c); return j > 0 && j < 10 && k > 0 && k < 20 && !(k === 10 && !(d >= m && d < m + IF.mix)) && !(k > 10 && d < 12); };
    const lab = new Lab(nx, 11, 21, { far: [38, 38], open }), S = lab.at(c, 5, 5), ra = lab.at(c - 28, 5, 15), rb = lab.at(c + 28, 5, 15), out = [0, 0, 0, 0];
    while (lab.tick < 560) {
      lab.step(); const n = lab.tick, w = TAU * n / IF.P, up = Math.min(1, n / 80);
      lab.emit(S, 2e5 * up * Math.sin(w + lam)); lab.emit(ra, bellShot.ref * up * Math.sin(w + a)); lab.emit(rb, bellShot.ref * up * Math.sin(w + b));
      if (n > 400) { out[0] += lab.power(c - 78, 0, 10); out[1] += lab.power(c - 78, 11, 21); out[2] += lab.power(c + 78, 0, 10); out[3] += lab.power(c + 78, 11, 21); }
    }
    return [(out[0] - out[1]) / (out[0] + out[1]), (out[2] - out[3]) / (out[2] + out[3])];
  }
  bellShot.ref = 2e5;
  // 6. Niveaux : une boîte fermée de w copitons de côté, une impulsion, et on écoute
  function levels(w = 15, T = 4096) {
    const n = w + 2, lab = new Lab(n, n, n, { open: (i, j, k) => i > 0 && j > 0 && k > 0 && i <= w && j <= w && k <= w }), rec = new Float64Array(T);
    for (let t = 0; t < T; t++) { lab.step(); if (t < 12) lab.emit(lab.at(4, 5, 6), 1e6 * Math.sin(Math.PI * (t + .5) / 12)); rec[t] = lab.u[lab.at(5, 6, 4)]; }
    const f = [], A = []; for (let x = .015; x < .1; x += .0001) { let re = 0, im = 0; for (let t = 0; t < T; t++) { const h = .5 - .5 * C(TAU * t / T); re += h * rec[t] * C(TAU * x * t); im += h * rec[t] * Math.sin(TAU * x * t); } f.push(x); A.push(Math.hypot(re, im)); }
    return { f, A };
  }
  // 7. Vitesse d'un paquet d'ondes selon sa longueur d'onde ; tube : largeur 9 ou espace libre
  function flight(P, tube) {
    const W = tube ? 11 : 75, c = W >> 1, w = (tube ? 6 : 2.2) * P, lab = new Lab(tube ? 260 : 170, W, W, tube ? { far: [80, 80], open: (i, j, k) => j > 0 && k > 0 && j < 10 && k < 10 } : { far: [28, 28], side: 25 });
    const src = lab.at(tube ? 85 : 40, c, c), a = tube ? 105 : 75, b = tube ? 165 : 130, S = [0, 0, 0, 0];
    for (let n = 0; n < (tube ? 500 : 250) + 5 * w; n++) { lab.step(); lab.emit(src, 1e6 * bell(n, 2.5 * w, w) * Math.sin(TAU * n / P)); [a, b].forEach((i, s) => { const v = tube ? lab.power(i) : lab.u[lab.at(i, c, c)] ** 2; S[2 * s] += v; S[2 * s + 1] += v * n; }); }
    return { P, v: (b - a) / (S[3] / S[2] - S[1] / S[0]) };
  }
  // 8. Effet photoélectrique : taux de clic d'une cible selon le rythme et la force de la source
  function photo(P, N) {
    const lab = new Lab(70, 41, 41, { far: [12, 12], side: 10 }), s = lab.at(20, 20, 20); let c = 0, n = 0;
    while (lab.tick < 260) { lab.step(); lab.emit(s, N * Math.sin(TAU * lab.tick / P)); if (lab.tick > 140) { for (let j = 16; j < 25; j++) for (let k = 16; k < 25; k++) c += lab.u[lab.at(45, j, k)] ** 2; n++; } }
    return c / n / 81;
  }
  // Diffraction attendue d'après Huygens-Fresnel, aux mêmes distances que la scène.
  function slitTheory(a, zs, lam) { const k = TAU / lam; return zs.map(z => { let re = 0, im = 0; for (let s = -(a - 1) / 2; s <= (a - 1) / 2; s += .25) { const r1 = Math.hypot(24, s), r2 = Math.hypot(58, z - s), g = 1 / Math.sqrt(r1 * r2 * (r1 + r2)); re += g * C(k * (r1 + r2)); im += g * Math.sin(k * (r1 + r2)); } return re * re + im * im; }); }
  root.BANC = { slitTheory, Lab, slit, tunnel, choice, splitter, pair, bellShot, levels, flight, photo, kx, box, mean, IF };
})(typeof window === 'undefined' ? (typeof self === 'undefined' ? globalThis : self) : window);

// Le même banc, rejoué dans le navigateur (moins de tirages que les mesures de la page).
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  importScripts('sim.js');
  const B = BANC, m = B.mean, g2 = S => m(S.map(s => s[0] * s[1])) / m(S.map(s => s[0])) / m(S.map(s => s[1]));
  const each = (list, f) => list.map((x, i) => { postMessage({ done: i / list.length }); return f(x); });
  const RUN = {
    slit: () => each([7, 13], a => { const r = B.slit(a), M = Math.max(...r.I); let i = r.z.length - 1; while (r.I[i] < M / 2) i--; return `fente ${a} : demi-largeur ${r.z[i].toFixed(0)}`; }).join(' ; '),
    tunnel: () => { const r = each([0, 2, 4, 6], L => B.tunnel(L).back); return 'transmission à L = 2, 4, 6 : ' + r.slice(1).map(x => (100 * x / r[0]).toFixed(1).replace('.', ',') + ' %').join(' ; '); },
    choice: () => { const r = each(['open', 'late-open', 'closed', 'late-closed'], k => (100 * B.choice(k, 16).D1).toFixed(1).replace('.', ',') + ' %'); return `part au détecteur 1 : mélange décidé avant ${r[0]}, après ${r[1]} ; sans mélange décidé avant ${r[2]}, après ${r[3]}`; },
    levels: () => { const { f, A } = B.levels(), M = Math.max(...A), p = f.filter((x, i) => A[i] > .3 * M && A[i] > A[i - 1] && A[i] > A[i + 1]); return 'raies les plus fortes (par tic) : ' + p.map(x => x.toFixed(4).replace('.', ',')).join(' ; '); },
    speed: () => each([13, 15, 17], P => `rythme ${P} : ${B.flight(P, true).v.toFixed(2).replace('.', ',')}`).join(' ; ') + ' (dans un tube étroit)',
    photo: () => 'clics, source lente : ' + each([1e3, 1e4, 1e5], N => Math.round(B.photo(20, N)).toLocaleString('fr-FR')).join(' ; '),
    split: () => 'coïncidences avec 1 particule émise : ' + g2(each(Array(20).fill(1), B.splitter)).toFixed(2).replace('.', ','),
    pair: () => 'coïncidences sur 40 tirages : ' + g2(each(Array(40).fill(0), B.pair)).toFixed(2).replace('.', ','),
    bell: () => { const d = Math.PI / 180, list = []; for (const [a, b] of [[0, 45], [0, -45], [90, 45], [90, -45]]) for (let i = 0; i < 10; i++) list.push([a * d, b * d, (i + Math.random()) * TAU10]); const r = each(list, x => B.bellShot(...x)), e = [0, 1, 2, 3].map(q => m(r.slice(10 * q, 10 * q + 10).map(([x, y]) => x * y))); return 'S = ' + Math.abs(e[0] + e[1] + e[2] - e[3]).toFixed(2).replace('.', ',') + ' sur 40 tirages'; } };
  const TAU10 = 2 * Math.PI / 10;
  onmessage = ({ data }) => postMessage({ text: RUN[data]() });
}
