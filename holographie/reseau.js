// Boule de copitons au hasard. Chaque copiton mélange l'information de ses liens (tenseur aléatoire, état de graphe mod P).
// Sommer tous les liens internes revient à un complément de Schur : il reste une matrice G entre surface et volume.
const P = 32749;
function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function inv(a) { let r = 1, e = P - 2; for (; e; e >>= 1, a = a * a % P) if (e & 1) r = r * a % P; return r; }
class Boule {
  constructor(seed, R = 2.9, lien = 1.25, dmax = 4) {
    const u = rng(seed), W = R + lien, pts = [];
    for (let i = 0, m = Math.round(8 * W ** 3); i < m; i++) { const q = [0, 0, 0].map(() => (2 * u() - 1) * W); pts.push([...q, Math.hypot(...q)]); }
    pts.sort((a, b) => a[3] - b[3]);
    const n = pts.filter(q => q[3] < R).length, legs = Array.from({ length: n }, () => []), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    this.R = R; this.n = n; this.x = pts.slice(0, n); this.liens = []; this.bord = []; this.dmax = dmax;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (dist(pts[i], pts[j]) < lien) { legs[i].push(this.liens.length); legs[j].push(this.liens.length); this.liens.push([i, j]); }
    const E = this.liens.length;
    for (let i = 0; i < n; i++) for (let j = n; j < pts.length; j++) if (dist(pts[i], pts[j]) < lien) {
      legs[i].push(E + this.bord.length);
      // point où le lien perce la sphère
      let a = 0, b = 1; for (let k = 0; k < 20; k++) { const t = (a + b) / 2, r = Math.hypot(...[0, 1, 2].map(c => pts[i][c] * (1 - t) + pts[j][c] * t)); r < R ? a = t : b = t; }
      this.bord.push([0, 1, 2].map(c => pts[i][c] * (1 - a) + pts[j][c] * a));
    }
    this.B = this.bord.length; this.E = E;
    for (let i = 0; i < n; i++) for (let q = 0; q < dmax; q++) legs[i].push(E + this.B + q * n + i);
    const N = E + this.B + dmax * n; this.M = Array.from({ length: N }, () => new Int32Array(N));
    for (const l of legs) for (let i = 0; i < l.length; i++) for (let j = i; j < l.length; j++) { const w = u() * P | 0; this.M[l[i]][l[j]] = (this.M[l[i]][l[j]] + w) % P; if (i !== j) this.M[l[j]][l[i]] = (this.M[l[j]][l[i]] + w) % P; }
    this.c = 0;
  }
  // élimine des liens pendant ms millisecondes ; vrai quand tout est fait
  avance(ms) {
    const M = this.M, N = M.length, fin = performance.now() + ms;
    while (this.c < this.E) {
      const c = this.c; let q = c; while (q < this.E && !M[q][c]) q++; if (q === this.E) throw Error('réseau singulier');
      [M[q], M[c]] = [M[c], M[q]]; const r = M[c], iv = inv(r[c]);
      for (let i = c + 1; i < N; i++) { const t = M[i]; if (t[c]) { const f = P - t[c] * iv % P; for (let j = c; j < N; j++) t[j] = (t[j] + f * r[j]) % P; } }
      this.c++; if (performance.now() > fin) return false;
    }
    if (!this.G) { this.G = M.slice(this.E).map(r => r.slice(this.E)); this.M = null; }
    return true;
  }
  // copitons lisibles un par un depuis une partie A de la surface (les autres copitons ne portent rien)
  lire(dansA) {
    const G = this.G, a = [], b = []; for (let i = 0; i < this.B; i++) (dansA[i] ? a : b).push(i);
    const lig = base(a.map(i => b.map(j => G[i][j]))), col = base(b.map(j => a.map(i => G[i][j])));
    return this.x.map((_, k) => { const K = this.B + k; return !hors(col, a.map(i => G[i][K])) ? false : !hors(lig, b.map(j => G[K][j])); });
  }
  // d unités d'information dans chaque copiton : combien sont lisibles depuis toute la surface, et dans quels copitons
  remplir(d) {
    const G = this.G, m = d * this.n, A = Array.from({ length: this.B }, (_, i) => Int32Array.from({ length: m }, (_, k) => G[i][this.B + k])), piv = []; let r = 0;
    for (let c = 0; c < m && r < A.length; c++) {
      let q = r; while (q < A.length && !A[q][c]) q++; if (q === A.length) continue; [A[q], A[r]] = [A[r], A[q]];
      const p = A[r], iv = inv(p[c]); for (let j = c; j < m; j++) p[j] = p[j] * iv % P;
      for (let i = 0; i < A.length; i++) if (i !== r && A[i][c]) { const f = P - A[i][c]; for (let j = c; j < m; j++) A[i][j] = (A[i][j] + f * p[j]) % P; }
      piv.push(c); r++;
    }
    const libre = new Set(Array.from({ length: m }, (_, i) => i)); piv.forEach(c => libre.delete(c));
    const ok = new Array(m).fill(false); piv.forEach((c, i) => { ok[c] = true; for (const j of libre) if (A[i][j]) { ok[c] = false; break; } });
    return { demande: m, lisible: r, ok: this.x.map((_, k) => { for (let q = 0; q < d; q++) if (!ok[q * this.n + k]) return false; return true; }) };
  }
}
function base(rows) { const b = []; for (const r of rows) hors(b, r, true); return b; }
// vrai si v n'est pas combinaison de la base ; l'ajoute si demandé
function hors(b, v, ajoute) {
  v = Int32Array.from(v); for (const [c, r] of b) if (v[c]) { const f = P - v[c]; for (let j = 0; j < v.length; j++) v[j] = (v[j] + f * r[j]) % P; }
  const c = v.findIndex(t => t); if (c < 0) return false; if (ajoute) { const iv = inv(v[c]); b.push([c, v.map(t => t * iv % P)]); } return true;
}
if (typeof module !== 'undefined') module.exports = { Boule };
