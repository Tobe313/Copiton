// Moteur « gravité » des copitons. Même loi de copie que pour les fentes de Young : 18 voisins, mémoire parfaite, nombres entiers de particules.
// Deux flux : W, émis par la masse (toujours +, en permanence), et U, la lumière ou la matière (signes alternés).
(function (root) {
  const RIM = 10, G = 1e-7, REACH = 2.2, C = Math.SQRT1_2; // G : resserrement de t par particule rencontrée ; C : vitesse de la lumière, en t par tic
  const RN = 1 << 20, R = new Float32Array(RN + 2048);
  for (let i = 0; i < R.length; i++) R[i] = Math.random() * 0.999999;
  // Au bord, l'espace se dilate au-delà de la portée : la copie y perd peu à peu sa fidélité.
  const fid = n => Float32Array.from({ length: n }, (_, i) => { const l = Math.max(RIM - i, i - (n - 1 - RIM), 0); return l ? Math.exp(-0.3 * (l / RIM) ** 2) : 1; });

  const wave = P => ({ k: Math.acos(2 * Math.cos(2 * Math.PI / P) - 1) });

  class Gravity {
    // o : { LX, LY, LZ, M, time, space, mu, ball, cx } ; M = GM/c² en unités de t
    constructor(o) {
      this.o = o;
      const nx = this.nx = o.LX + 1 + 2 * RIM, ny = this.ny = o.LY + 1 + 2 * RIM, nz = this.nz = o.LZ + 1 + 2 * RIM;
      this.sx = ny * nz; this.sy = nz; this.n = nx * ny * nz;
      this.fx = fid(nx); this.fy = fid(ny); this.fz = fid(nz);
      this.u = new Float32Array(this.n); this.uo = new Float32Array(this.n); this.w = new Float32Array(this.n); this.wo = new Float32Array(this.n);
      this.ci = RIM + (o.cx ?? o.LX / 2 | 0); this.cj = RIM + (o.cy ?? o.LY >> 1); this.ck = RIM + (o.LZ >> 1);
      this.one = [nx, ny, nz].map(n => new Float32Array(n).fill(1)); this.makeEdge();
      this.tick = 0; this.light = false; this.lt = 0;
      const b = o.ball ?? 3; this.mass = [];
      for (let i = -b; i <= b; i++) for (let j = -b; j <= b; j++) for (let k = -b; k <= b; k++) if (i * i + j * j + k * k <= b * b) this.mass.push(this.at(i, j, k));
      this.q = 2 * Math.PI * o.M / G / this.mass.length; // particules émises par tic et par copiton de la masse
    }
    // Bord du bloc pour le flux de la masse : l'espace continue au-delà. Le copiton du bord reçoit ce qui arrive en ligne droite de la masse,
    // à la vitesse de copie C, affaibli par la distance ; rien ne revient en écho.
    makeEdge() {
      const { nx, ny, nz, sx, sy } = this, Q = [], I = [], F = [];
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
        if (i && i < nx - 1 && j && j < ny - 1 && k && k < nz - 1) { k = nz - 2; continue; }
        const r = Math.hypot(i - this.ci, j - this.cj, k - this.ck), f = 1 - C / r, x = this.ci + (i - this.ci) * f, y = this.cj + (j - this.cj) * f, z = this.ck + (k - this.ck) * f;
        const a = Math.min(nx - 2, x | 0), b = Math.min(ny - 2, y | 0), c = Math.min(nz - 2, z | 0);
        Q.push(i * sx + j * sy + k); I.push(a * sx + b * sy + c); F.push(x - a, y - b, z - c, f);
      }
      this.eq = Int32Array.from(Q); this.ei = Int32Array.from(I); this.ef = Float32Array.from(F);
    }
    edge(U, O) {
      const { eq, ei, ef, sx, sy } = this;
      for (let n = 0, m = 0; n < eq.length; n++, m += 4) {
        const q = ei[n], x = ef[m], y = ef[m + 1], z = ef[m + 2], l = p => U[p] * (1 - z) + U[p + 1] * z;
        O[eq[n]] = Math.floor(ef[m + 3] * ((l(q) * (1 - y) + l(q + sy) * y) * (1 - x) + (l(q + sx) * (1 - y) + l(q + sx + sy) * y) * x) + Math.random());
      }
    }
    at(i, j, k) { return (this.ci + i) * this.sx + (this.cj + j) * this.sy + this.ck + k; }
    // LA RÈGLE. W : l'autre flux. Les particules rencontrées resserrent t et ralentissent le copiton.
    // (même loi que la page Young, mais sans plafond et avec un horizon)
    //   nouveau solde = 2·solde − solde précédent + tempo² × [ t² × (copies des voisins − 2·solde) − μ² × solde ]
    copy(U, O, W, mu, [fx, fy, fz]) {
      const { nx, ny, nz, sx, sy, o } = this, m2 = 2 - 2 * Math.cos(mu), g = 1 / 6, h = 1 / 12;
      for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) {
        const b = i * sx + j * sy, f = fx[i] * fy[j]; let r = (Math.random() * RN) | 0;
        let c0 = U[b - sy] + U[b + sy] + U[b - sx] + U[b + sx], c1 = U[b + 1 - sy] + U[b + 1 + sy] + U[b + 1 - sx] + U[b + 1 + sx];
        for (let k = 1, q = b + 1; k < nz - 1; k++, q++) {
          const c2 = U[q + 1 - sy] + U[q + 1 + sy] + U[q + 1 - sx] + U[q + 1 + sx], e = U[q - sx - sy] + U[q - sx + sy] + U[q + sx - sy] + U[q + sx + sy];
          const v = U[q], w = W[q], lap = g * (U[q - 1] + U[q + 1] + c1) + h * (c0 + c2 + e) - 2 * v;
          // x = GM/2rc². Tempo × (1−x)/(1+x), t × 1/(1+x)² ; à x = 1 la copie s'arrête : c'est l'horizon.
          let d = lap, A = 1;
          if (w !== 0) { const x = Math.min(1, G / 2 * w), y = 1 / (1 + x), z = y * y; if (o.time) A = (1 - x) * (1 - x) * z; d *= o.space ? A * z * z : A; }
          if (m2 > 0) d -= A * m2 * v;
          O[q] = Math.floor(f * fz[k] * (2 * v - O[q] + d) + R[r++]);
          c0 = c1; c1 = c2;
        }
      }
    }
    step() {
      const { u, uo, w, wo, o } = this;
      if (this.light) this.copy(u, uo, w, o.mu || 0, [this.fx, this.fy, this.fz]);
      this.copy(w, wo, u, 0, this.one); this.edge(w, wo);
      const q0 = this.q * Math.min(1, (this.tick + 1) / 20); // la masse s'allume en 20 tics
      for (const q of this.mass) wo[q] += Math.floor(q0 + Math.random());
      this.w = wo; this.wo = w; this.tick++;
      if (!this.light) return;
      this.lt++;
      if (o.period) { // tache de copitons qui émettent en rythme : un faisceau de lumière, centré à la distance b de la masse
        const e = o.burst * Math.sin(2 * Math.PI * this.lt / o.period) * Math.min(1, this.lt / (2 * o.period)), i = RIM + 2;
        for (let j = RIM; j < this.ny - RIM; j++) for (let k = RIM; k < this.nz - RIM; k++) {
          const y = j - this.cj - o.b, z = k - this.ck, a = e * Math.exp(-(y * y + z * z) / (o.waist * o.waist));
          if (a > 0.01 || a < -0.01) uo[i * this.sx + j * this.sy + k] += Math.floor(a + Math.random());
        }
      }
      this.u = uo; this.uo = u;
    }
    // Paquet de matière au repos, à la distance (x,y) de la masse.
    blob(x, y, sig, amp) {
      const { nx, ny, nz } = this;
      for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) for (let k = 1; k < nz - 1; k++) {
        const r2 = (i - this.ci - x) ** 2 + (j - this.cj - y) ** 2 + (k - this.ck) ** 2, v = Math.round(amp * Math.exp(-r2 / (2 * sig * sig)));
        this.u[i * this.sx + j * this.sy + k] = this.uo[i * this.sx + j * this.sy + k] = v;
      }
      this.light = true;
    }
    // Direction du faisceau dans le plan x : rapport des flux transverse et longitudinal, cumulés sur les tics.
    aim(x, acc) {
      const { u, sx, sy } = this, i = this.ci + x;
      for (let j = RIM; j < this.ny - RIM; j++) for (let k = RIM, q = i * sx + j * sy + k; k < this.nz - RIM; k++, q++) {
        const a = u[q + sx] - u[q - sx], b = u[q + sy] - u[q - sy]; acc[0] += a * b; acc[1] += a * a;
      }
      const o = this.o, kx = wave(o.period).k; return acc[0] / acc[1] * Math.sin(kx) / kx;
    }
    phi(i, j, k) { return G * this.w[this.at(i, j, k)]; }
  }
  // Charge et spin, dans une tranche (x, z) : même loi, les 18 voisins repliés sur le plan. Une aiguille = deux soldes (réel, imaginaire).
  // MAGNÉTISME : copier une particule chargée d'un copiton à l'autre fait tourner son aiguille d'un angle propre au lien.
  // Le champ magnétique est la rotation totale sur une petite boucle. SPIN : deux aiguilles (haut, bas) ; un champ augmente le rappel de l'une et baisse celui de l'autre.
  const DIR = [[1, 0], [0, 1], [1, 1], [1, -1]];
  class Plane {
    constructor(nx, nz, comps, angle, edge = 16) {
      this.nx = nx; this.nz = nz; const n = this.n = nx * nz;
      const A = () => [new Float32Array(n), new Float32Array(n)];
      this.c = Array.from({ length: comps }, () => ({ u: A(), o: A(), V: new Float32Array(n) }));
      this.D = new Float32Array(n);
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const l = Math.max(0, edge - i, i - nx + 1 + edge, edge - k, k - nz + 1 + edge); this.D[i * nz + k] = 1 - 0.25 * (l / edge) ** 2; }
      this.S = DIR.map(([a, b]) => a * nz + b); this.L = null;
      if (angle) this.L = DIR.map(([a, b]) => { const C = new Float32Array(n), Z = new Float32Array(n); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const t = angle(i, k, i + a, k + b); C[i * nz + k] = Math.cos(t); Z[i * nz + k] = Math.sin(t); } return [C, Z]; });
    }
    step() {
      const { nx, nz, S, L, D } = this;
      for (const c of this.c) {
        const [a, b] = c.u, [p, q] = c.o, V = c.V;
        for (let i = 1; i < nx - 1; i++) for (let k = 1, m = i * nz + 1; k < nz - 1; k++, m++) {
          if (D[m] === 0) { p[m] = q[m] = 0; continue; }
          let x = a[m] / 3, y = b[m] / 3;
          for (let d = 0; d < 4; d++) { const w = d < 2 ? 1 / 3 : 1 / 12, f = m + S[d], g = m - S[d];
            if (L) { const C = L[d][0], Z = L[d][1], c0 = C[m], s0 = Z[m], c1 = C[g], s1 = Z[g]; x += w * (c0 * a[f] + s0 * b[f] + c1 * a[g] - s1 * b[g]); y += w * (c0 * b[f] - s0 * a[f] + c1 * b[g] + s1 * a[g]); }
            else { x += w * (a[f] + a[g]); y += w * (b[f] + b[g]); } }
          p[m] = D[m] * (x - p[m] - V[m] * a[m]); q[m] = D[m] * (y - q[m] - V[m] * b[m]);
        }
        const t = c.u; c.u = c.o; c.o = t;
      }
    }
    // Paquet lancé selon x ; amp : poids de chaque aiguille du spin.
    pack(x0, z0, sig, k, mu2, amp, kz = 0) {
      const K = (2 - 2 * Math.cos(k)) + (2 - 2 * Math.cos(kz)), w = Math.acos(1 - (K / 2 + mu2) / 2), v = Math.sin(k) / 2 / Math.sin(w), vz = Math.sin(kz) / 2 / Math.sin(w);
      this.c.forEach((c, n) => [c.u, c.o].forEach((A, t) => { for (let i = 0; i < this.nx; i++) for (let j = 0; j < this.nz; j++) { const e = amp[n] * Math.exp(-((i - x0 + v * t) ** 2 + (j - z0 + vz * t) ** 2) / (2 * sig * sig)), h = k * (i - x0) + kz * (j - z0) + w * t; A[0][i * this.nz + j] = e * Math.cos(h); A[1][i * this.nz + j] = e * Math.sin(h); } }));
      return { w, v };
    }
  }
  // Stern-Gerlach : atome neutre, aimant dont le champ varie avec z. Aharonov-Bohm : deux fentes, bobine fermée derrière le mur.
  const SG = { nx: 231, nz: 171, mu: 0.5, k: 0.45, sig: 11, a: 55, b: 105, grad: 0.002, T: 400 };
  function sternGerlach(th) {
    const q = new Plane(SG.nx, SG.nz, 2), m2 = 2 - 2 * Math.cos(SG.mu), h = (SG.nz - 1) / 2;
    q.c.forEach((c, n) => { for (let i = 0; i < SG.nx; i++) for (let k = 0; k < SG.nz; k++) c.V[i * SG.nz + k] = m2 - (n ? -1 : 1) * SG.grad * (k - h) / ((1 + Math.exp((SG.a - i) / 2)) * (1 + Math.exp((i - SG.b) / 2))); });
    q.info = q.pack(32, h, SG.sig, SG.k, m2, [Math.cos(th / 2), Math.sin(th / 2)]); return q;
  }
  const AB = { nx: 151, nz: 161, src: 18, wall: 40, d: 24, a: 5, coil: 47, screen: 132, P: 11, gap: 31.3, ref: -0.0479 }; // ref : position des franges sans champ, mesurée une fois (la bobine n'est pas tout à fait centrée)
  function aharonovBohm(flux) {
    const h = (AB.nz - 1) / 2, x0 = AB.coil + 0.5, z0 = h + 0.5, ang = (i, k) => Math.atan2(k - z0, i - x0);
    const q = new Plane(AB.nx, AB.nz, 1, (i, k, I, K) => { let t = ang(I, K) - ang(i, k); if (t > Math.PI) t -= 2 * Math.PI; if (t < -Math.PI) t += 2 * Math.PI; return flux / (2 * Math.PI) * t; });
    for (let k = 0; k < AB.nz; k++) { const z = Math.abs(k - h); if (Math.abs(z - AB.d / 2) > AB.a / 2) for (let i = AB.wall; i < AB.wall + 2; i++) q.D[i * AB.nz + k] = 0; }
    for (let i = AB.wall; i <= AB.coil + 3; i++) for (let k = h - 3; k <= h + 4; k++) q.D[i * AB.nz + k] = 0; // la bobine est enfermée : l'onde n'y entre jamais
    q.emit = () => { q.step(); q.t = (q.t || 0) + 1; const w = 2 * Math.PI / AB.P * q.t, r = Math.min(1, q.t / 30); const m = AB.src * AB.nz + h; q.c[0].u[0][m] += r * Math.cos(w); q.c[0].u[1][m] -= r * Math.sin(w); };
    return q;
  }
  // Décalage des franges : phase de leur alternance près du centre, à la période attendue.
  function fringe(I, gap) { let a = 0, b = 0; const h = (I.length - 1) / 2; for (let k = 0; k < I.length; k++) { const z = k - h, w = Math.exp(-(z * z) / (2 * (gap * 0.9) ** 2)); a += w * I[k] * Math.cos(2 * Math.PI * z / gap); b += w * I[k] * Math.sin(2 * Math.PI * z / gap); } return Math.atan2(b, a); }
  Object.assign(root, { Plane, SG, AB, sternGerlach, aharonovBohm, fringe });
  // Atome d'hydrogène. CHARGE : le proton émet un flux + à chaque tic, copié comme les autres : il s'étale en 1/r.
  // Là où passe ce flux, l'aiguille d'une particule chargée prend un peu d'avance ou de retard à chaque tic : c'est le champ électrique.
  // Un huitième de l'espace suffit, le reste est le même en miroir (x est inversé pour l'état 2p).
  const HY = { N: 48, Q: 0.12, mu: 1, E1: 0.01344, near: [3.9834, 0.9449] }; // near : flux mesuré sur le réseau au centre et au premier voisin ; E1 : énergie du niveau 1 mesurée avec ce même bloc
  class Atom {
    constructor(state) {
      const N = HY.N, S = this.S = N + 2, n = S * S * S, m2 = this.m2 = 2 - 2 * Math.cos(HY.mu), a0 = 0.5 / (Math.sin(HY.mu) * HY.Q); this.odd = state === 3;
      this.u = [new Float32Array(n), new Float32Array(n)]; this.o = [new Float32Array(n), new Float32Array(n)]; this.F = [new Float32Array(n), new Float32Array(n)]; this.p = new Float32Array(n); this.t = 0;
      for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) for (let k = 1; k < N; k++) {
        const x = i - 1, d2 = x * x + (j - 1) ** 2 + (k - 1) ** 2, r = Math.sqrt(d2), q = (i * S + j) * S + k, V = -HY.Q * (d2 < 2 ? HY.near[d2] : 1 / r);
        this.F[0][q] = Math.cos(V); this.F[1][q] = -Math.sin(V);
        const e = state === 1 ? Math.exp(-r / a0) : state === 2 ? (1 - r / (2 * a0)) * Math.exp(-r / (2 * a0)) : x / a0 * Math.exp(-r / (2 * a0));
        this.p[q] = this.u[0][q] = e; const w = HY.mu - HY.Q / (2 * a0) / (state === 1 ? 1 : 4); this.o[0][q] = e * Math.cos(w); this.o[1][q] = e * Math.sin(w);
      }
      this.phase = 0; this.last = null; this.log = [];
    }
    step() {
      const { S, u: [a, b], o: [c, d], F: [f, g], p, m2 } = this, Z = S * S, s = this.odd ? -1 : 1, N = HY.N;
      for (const A of [a, b]) for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) A[i * S + j] = s * A[2 * Z + i * S + j];
      for (const A of [a, b]) for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) A[i * Z + j] = A[i * Z + 2 * S + j];
      for (const A of [a, b]) for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) A[(i * S + j) * S] = A[(i * S + j) * S + 2];
      const near = (A, q) => (A[q - 1] + A[q + 1] + A[q - S] + A[q + S] + A[q - Z] + A[q + Z]) / 6 + (A[q - 1 - S] + A[q - 1 + S] + A[q + 1 - S] + A[q + 1 + S] + A[q - 1 - Z] + A[q - 1 + Z] + A[q + 1 - Z] + A[q + 1 + Z] + A[q - S - Z] + A[q - S + Z] + A[q + S - Z] + A[q + S + Z]) / 12;
      let X = 0, Y = 0;
      for (let i = 1; i < N; i++) for (let j = 1; j < N; j++) { const w = (i > 1 ? 2 : 1) * (j > 1 ? 2 : 1); for (let k = 1, q = (i * S + j) * S + 1; k < N; k++, q++) {
        const C = f[q], D = g[q], v = w * (k > 1 ? 2 : 1) * p[q], x = near(a, q) - m2 * a[q] - (C * c[q] - D * d[q]), y = near(b, q) - m2 * b[q] - (C * d[q] + D * c[q]);
        X += v * a[q]; Y += v * b[q]; c[q] = C * x - D * y; d[q] = C * y + D * x; } }
      [this.u, this.o] = [this.o, this.u]; this.t++;
      // L'énergie de liaison est le retard de l'aiguille par tic, par rapport à un électron libre.
      const z = Math.atan2(Y, X); if (this.last !== null) { let e = z - this.last + HY.mu; e -= 2 * Math.PI * Math.round(e / (2 * Math.PI)); this.phase += e; this.log.push(this.phase); } this.last = z;
    }
    energy() { const L = this.log, n = L.length, m = (n - 1) / 2; let a = 0, b = 0; for (let i = 0; i < n; i++) { a += (i - m) * L[i]; b += (i - m) ** 2; } return a / b; }
  }
  Object.assign(root, { Atom, HY });
  Object.assign(root, { Gravity, GRAV: { RIM, G, C } });
})(typeof window === 'undefined' ? globalThis : window);

// Le calcul tourne dans un Worker pour que la page reste fluide.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  const { RIM, G, C } = GRAV, SETTLE = 110, chan = new MessageChannel();
  let s, p, id = 0, run = true, ready = true, busy = false, acc, seen, X0, clock;
  // Deux scènes sur réseau. La lumière : un faisceau rasant. La chute : un paquet de matière lâché au repos.
  // Onde gravitationnelle : deux masses en orbite. Le flux porte la direction du mouvement, une colonne par paire de directions (xx et xy ; yy = −xx).
  const ORB = { R: 3, amp: 3e7, r: 28 }, rate = P => 2 * Math.PI / P;
  function emit(s, k, t, ramp) {
    const w = rate(p.b); for (const a of [0, Math.PI]) { const x = ORB.R * Math.cos(w * t + a), y = ORB.R * Math.sin(w * t + a), q = ORB.amp * w * w * ramp * (k ? -2 * x * y : y * y - x * x), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
      for (let m = 0; m < 2; m++) for (let n = 0; n < 2; n++) s.w[s.at(i + m, j + n, 0)] += Math.floor(q * (m ? u : 1 - u) * (n ? v : 1 - v) + Math.random()); }
  }
  // Paire de particules : le solde est tenu par paire de lieus (i, j). Chaque case copie ses voisines selon i, puis selon j.
  const PN = 151, PM = 75, PK = .8, PB = Math.sin(PK); let T, pt;
  const line = (u, o, off, st) => { for (let i = 1, q = off + st; i < PN - 1; i++, q += st) { const l = Math.max(0, 12 - i, i - (PN - 13)), f = l ? 1 - .3 * (l / 12) ** 2 : 1; o[q] = f * (.5 * 2 * u[q] - o[q] + .5 * (u[q - st] + u[q + st]) - (i === PM ? PB * u[q] : 0)); } };
  function pairMake() {
    const w = Math.acos(1 - (1 - Math.cos(PK)) / 2), v = .5 * Math.sin(PK) / Math.sin(w), f = (x0, k, t) => (i, c) => { const e = Math.exp(-((i - x0 - Math.sign(k) * v * t) ** 2) / 128), a = k * (i - x0) - w * t; return e * (c ? Math.sin(a) : Math.cos(a)); };
    T = {}; pt = 0; for (const s of ['uu', 'uo', 'ou', 'oo']) { const t = [...s].map(c => c === 'u' ? 0 : -1), A = t.map(t => f(38, PK, t)), B = t.map(t => f(PN - 1 - 38 - p.b + 0, -PK, t));
      T[s] = [0, 1].map(c => { const o = new Float32Array(PN * PN); for (let i = 0; i < PN; i++) for (let j = 0; j < PN; j++) o[i * PN + j] = c ? A[0](i, 0) * B[1](j, 1) + A[0](i, 1) * B[1](j, 0) + B[0](i, 0) * A[1](j, 1) + B[0](i, 1) * A[1](j, 0) : A[0](i, 0) * B[1](j, 0) - A[0](i, 1) * B[1](j, 1) + B[0](i, 0) * A[1](j, 0) - B[0](i, 1) * A[1](j, 1); return o; }); }
  }
  function pairTick() {
    for (const y of 'uo') for (const c of [0, 1]) for (let j = 0; j < PN; j++) line(T['u' + y][c], T['o' + y][c], j, PN);
    [T.uu, T.ou, T.uo, T.oo] = [T.ou, T.uu, T.oo, T.uo];
    for (const y of 'uo') for (const c of [0, 1]) for (let i = 0; i < PN; i++) line(T[y + 'u'][c], T[y + 'o'][c], i * PN, 1);
    [T.uu, T.uo, T.ou, T.oo] = [T.uo, T.uu, T.oo, T.ou]; pt++;
  }
  function pairSend() {
    const [a, b] = T.uu, amp = new Int8Array(PN * PN), phi = new Uint8Array(PN * PN); let co = 0, tot = 0;
    for (let i = 0; i < PN; i++) for (let j = 0; j < PN; j++) { const q = i * PN + j, e = a[q] * a[q] + b[q] * b[q]; tot += e; if ((i < PM) !== (j < PM)) co += e; amp[q] = Math.max(-127, Math.min(127, a[q] * 125)); phi[q] = i === PM || j === PM ? 110 : 0; }
    ready = false; const done = pt >= PAIR_END(); if (done) run = false;
    postMessage({ id, tick: pt, wait: 0, settle: 0, amp, phi, m: done ? { co: 2 * co / tot } : null, done }, [amp.buffer, phi.buffer]);
  }
  const PAIR_END = () => 112 + Math.round(p.b * .75);
  function planeMake() { s = {}; T = p.mode === 'sg' ? sternGerlach(p.b * Math.PI / 180) : aharonovBohm(p.b * Math.PI / 180); pt = 0; seen = 0; acc = new Float64Array(AB.nz); }
  function planeTick() {
    pt++; if (p.mode === 'sg') return T.step();
    T.emit(); if (pt <= 330) return;
    const [a, b] = T.c[0].u; for (let k = 0, m = AB.screen * AB.nz; k < AB.nz; k++, m++) acc[k] += a[m] * a[m] + b[m] * b[m]; seen++;
  }
  function planeSend() {
    const { nx, nz } = T, amp = new Int8Array(nx * nz), phi = new Uint8Array(nx * nz), clip = v => Math.max(-127, Math.min(127, v)); let m = null, done = false;
    if (p.mode === 'sg') {
      const h = (nz - 1) / 2, pow = c => { const [a, b] = c.u; return q => a[q] * a[q] + b[q] * b[q]; }, U = pow(T.c[0]), W = pow(T.c[1]); let up = 0, dn = 0;
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const q = i * nz + k, a = U(q), b = W(q), t = Math.sqrt(a + b); if (k > h) up += a + b; else dn += a + b;
        amp[q] = t > .06 ? clip((a - b) / (a + b) * t * 330) : 0; phi[q] = Math.max(i >= SG.a && i <= SG.b && (k < 8 || k > nz - 9) ? 140 : 0, Math.min(255, t * 420)); }
      done = pt >= SG.T; if (done) { m = { up: up / (up + dn) }; run = false; }
    } else {
      const [a] = T.c[0].u; for (let i = 0; i < nx; i++) { const f = i < AB.wall ? 420 : 420 + (i - AB.wall) * 32; for (let k = 0; k < nz; k++) amp[i * nz + k] = clip(a[i * nz + k] * f); }
      if (seen >= 11) { const top = Math.max(...acc); m = { shift: fringe(acc, AB.gap) - AB.ref, I: Array.from(acc, v => v / top) }; }
    }
    ready = false; postMessage({ id, tick: pt, wait: Math.max(0, 341 - pt), settle: 0, amp, phi, m, done }, [amp.buffer, phi.buffer]);
  }
  const AR = 29; // rayon affiché autour du proton
  function atomSend() {
    const { S, u: [a, b], t, odd } = T, n = 2 * AR + 1, amp = new Int8Array(n * n * (AR + 1)), phi = new Uint8Array(amp.length), c = Math.cos(HY.mu * t), d = Math.sin(HY.mu * t); let o = 0;
    for (let i = -AR; i <= AR; i++) for (let j = -AR; j <= AR; j++) for (let k = -AR; k <= 0; k++, o++) { const q = ((Math.abs(i) + 1) * S + Math.abs(j) + 1) * S + 1 - k, x = a[q] * c - b[q] * d, h = Math.hypot(a[q], b[q]); amp[o] = Math.min(127, 125 * h ** .7) * (x < 0 ? -1 : 1) * (odd && i < 0 ? -1 : 1); phi[o] = Math.min(255, 150 / Math.max(1, Math.hypot(i, j, k))); }
    ready = false; postMessage({ id, tick: t, wait: Math.max(0, 200 - t), settle: 0, amp, phi, m: t >= 200 ? { E: T.energy() / HY.E1 } : null }, [amp.buffer, phi.buffer]);
  }
  const flatMode = () => p.mode === 'sg' || p.mode === 'ab';
  const make = () => {
    if (flatMode()) return planeMake();
    if (p.mode === 'atom') { s = {}; T = new Atom(p.b); return; }
    if (p.mode === 'pair') { s = {}; pairMake(); return; }
    if (p.mode === 'wave') { const o = { LX: 84, LY: 84, LZ: 60, M: 0, time: 1, space: 1 }; s = new Gravity(o); s.b = new Gravity(o); s.mass = s.b.mass = []; acc = [0, 0, 0, 0]; seen = 0; return; }
    s = p.mode === 'light'
      ? new Gravity({ LX: 120, LY: 80, LZ: 44, cx: 55, cy: 20, M: p.M, time: p.time, space: p.space, period: 12, burst: 3000, b: p.b, waist: 9 })
      : new Gravity({ LX: 84, LY: 60, LZ: 50, cx: 14, cy: 30, M: p.M, time: p.time, space: p.space, mu: 0.7, ball: 3 });
    acc = [0, 0]; seen = 0; X0 = null; clock = null;
  };
  const place = () => { // centre du paquet, pondéré par son énergie
    let A = 0, B = 0; const m = s.o.mu;
    for (let i = RIM; i < s.nx - RIM; i++) for (let q = i * s.sx; q < (i + 1) * s.sx; q++) { const v = s.u[q], d = (v - s.uo[q]) / m; if (v > 60 || v < -60 || d > 60 || d < -60) { const f = 2 * G * s.w[q], e = Math.exp(p.time * f) * v * v + Math.exp((p.time + p.space) * f) * d * d; A += e * (i - s.ci); B += e; } }
    return B ? A / B : 0;
  };
  function tick() {
    if (flatMode()) return planeTick();
    if (p.mode === 'atom') return T.step();
    if (p.mode === 'pair') return pairTick();
    if (p.mode === 'wave') {
      [s, s.b].forEach((q, k) => { q.step(); emit(q, k, q.tick, Math.min(1, q.tick / 40)); });
      const n = s.tick, a = 2 * rate(p.b) * n; s.h = [G * s.w[s.at(0, 0, -ORB.r)], G * s.b.w[s.at(0, 0, -ORB.r)]];
      if (n > 90) { seen++; acc[0] += s.h[0] * Math.cos(a); acc[1] += s.h[0] * Math.sin(a); acc[2] += s.h[1] * Math.cos(a); acc[3] += s.h[1] * Math.sin(a); if (seen % (p.b / 2) === 0) { s.out = acc.map(v => v / (p.b / 4)); acc = [0, 0, 0, 0]; } }
      return;
    }
    if (s.tick === SETTLE) { if (p.mode === 'light') s.light = true; else { s.blob(p.b, 0, 7, 20000); clock = { h: [], n: 0, d: 0 }; } }
    s.step();
    if (p.mode === 'light') { if (s.lt > 230) { seen++; acc.angle = -s.aim(50, acc); if (seen % 60 === 0) { acc[0] *= 0.5; acc[1] *= 0.5; } } }
    else if (s.light) {
      let a = 0; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) for (let k = -6; k <= 6; k++) a += s.u[s.at(p.b + i, j, k)];
      const h = clock.h; h.push(a); if (h.length > 3) h.shift(); if (h.length === 3 && s.lt < 60) { clock.n += h[1] * (h[0] + h[2]); clock.d += 2 * h[1] * h[1]; }
      if (s.lt === 9) X0 = place(); // un tour complet de vibration, pour partir d'une position stable
    }
  }
  function send() {
    if (p.mode === 'pair') return pairSend();
    if (flatMode()) return planeSend();
    if (p.mode === 'atom') return atomSend();
    const nx = s.nx - 2 * RIM, ny = s.ny - 2 * RIM, nz = s.ck - RIM + 1, amp = new Int8Array(nx * ny * nz), phi = new Uint8Array(amp.length);
    let top = 1; if (p.mode === 'fall') for (let i = RIM; i < RIM + nx; i++) for (let j = RIM, q = i * s.sx + j * s.sy + s.ck; j < RIM + ny; j++, q += s.sy) top = Math.max(top, Math.abs(s.u[q]));
    const wave = p.mode === 'wave', full = 2 * ORB.amp * (ORB.R * rate(p.b)) ** 2 / (2 * Math.PI); // quadrupôle, deux masses : amplitude × distance, en particules
    const k = p.mode === 'light' ? 1 / 38 : 120 / Math.max(top, 2000); let o = 0;
    for (let i = RIM; i < RIM + nx; i++) for (let j = RIM; j < RIM + ny; j++) for (let z = RIM, q = i * s.sx + j * s.sy + z; z <= s.ck; z++, q++) {
      if (wave) { const x = i - s.ci, y = j - s.cj, d = z - s.ck, h2 = x * x + y * y || 1; amp[o++] = Math.max(-127, Math.min(127, -((x * x - y * y) * s.w[q] + 2 * x * y * s.b.w[q]) / h2 * Math.sqrt(h2 + d * d) / full * 100)); continue; } amp[o] = Math.max(-127, Math.min(127, s.u[q] * k)); phi[o++] = Math.min(255, s.w[q] * G * 900); }
    const N = full * G / ORB.r, m = wave ? { h: s.h.map(v => v / N), out: s.out && [Math.hypot(s.out[0], s.out[1]) / N, Math.hypot(s.out[2], s.out[3]) / N] } : p.mode === 'light' ? (seen >= 12 ? { angle: acc.angle } : null) : s.lt > 12 ? { fell: X0 - place(), since: s.lt - 9, omega: s.lt > 40 ? Math.acos(clock.n / clock.d) : null } : null;
    ready = false;
    postMessage({ id, tick: s.tick, wait: Math.max(0, p.mode === 'light' ? SETTLE + 242 - s.tick : 0), settle: Math.max(0, SETTLE - s.tick), amp, phi, m, done: p.mode === 'fall' && s.lt >= 200 }, [amp.buffer, phi.buffer]);
    if (p.mode === 'fall' && s.lt >= 200) run = false;
  }
  const kick = () => { if (!busy) { busy = true; chan.port2.postMessage(0); } };
  chan.port1.onmessage = () => { busy = false; if (!run || !ready || !s) return; for (let i = 0; i < (p.mode === 'sg' || p.mode === 'atom' ? 4 : 2); i++) tick(); send(); };
  onmessage = ({ data: d }) => {
    if (d.drawn) ready = true;
    if (d.p) { p = d.p; id = d.id; ready = true; make(); postMessage({ id, geom: p.mode === 'atom' ? { nx: 2 * AR + 1, ny: 2 * AR + 1, nz: AR + 1, cx: AR, cy: AR, n: HY.N ** 3 } : flatMode() ? { nx: T.nx, ny: T.nz, nz: 1, cx: p.mode === 'ab' ? AB.coil + .5 : (T.nx - 1) / 2, cy: (T.nz - 1) / 2 + (p.mode === 'ab' ? .5 : 0), n: T.n } : p.mode === 'pair' ? { nx: PN, ny: PN, nz: 1, cx: PM, cy: PM, n: PN * PN } : { nx: s.nx - 2 * RIM, ny: s.ny - 2 * RIM, nz: s.ck - RIM + 1, cx: s.ci - RIM, cy: s.cj - RIM, n: s.n } }); }
    if (d.free) s = null;
    if ('run' in d) run = d.run;
    kick();
  };
}
