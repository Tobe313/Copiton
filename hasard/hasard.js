// Copitons au hasard : des événements jetés dans l'espace-temps (un par unité de volume), sans grille ni voisins fixes.
// LA LOI : un copiton copie directement tout copiton de son passé vers lequel aucun autre copiton ne s'intercale (un « lien »).
// Le hasard est tiré par une fonction de hachage : chaque case de l'espace-temps contient toujours les mêmes copitons, sans mémoire.
(function (root) {
  const POIS = []; { let p = Math.exp(-1), s = p; for (let n = 0; n < 9; n++) { POIS.push(s); p /= n + 1; s += p; } } // loi de Poisson, moyenne 1
  class Hasard {
    constructor(seed, cor) { this.seed = seed | 0; this.s = 0; this.cor = !!cor; }
    start(x, y, z, t) {
      let h = this.seed ^ Math.imul(x, 0x9E3779B1) ^ Math.imul(y, 0x85EBCA6B); h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D);
      h ^= Math.imul(z, 0xC2B2AE35); h = Math.imul(h ^ (h >>> 13), 0x297A2D39); h ^= Math.imul(t, 0x27D4EB2F); h = Math.imul(h ^ (h >>> 16), 0x9E3779B1); this.s = h ^ (h >>> 14);
    }
    next() { let a = this.s = (this.s + 0x6D2B79F5) | 0; a = Math.imul(a ^ (a >>> 15), a | 1); a ^= a + Math.imul(a ^ (a >>> 7), a | 61); return ((a ^ (a >>> 14)) >>> 0) / 4294967296; }
    count() { const u = this.next(); let n = 0; while (n < 9 && u > POIS[n]) n++; return n; }
    // Copitons d'une boîte [x0,x1)×… : f(x,y,z,t)
    box(b, f) {
      for (let x = Math.floor(b[0]); x < b[1]; x++) for (let y = Math.floor(b[2]); y < b[3]; y++) for (let z = Math.floor(b[4]); z < b[5]; z++) for (let t = Math.floor(b[6]); t < b[7]; t++) {
        this.start(x, y, z, t); const n = this.count(), l = [];
        for (let i = 0; i < n; i++) l.push([x + this.next(), y + this.next(), z + this.next(), t + this.next()]);
        for (const e of l) if (e[0] >= b[0] && e[0] < b[1] && e[1] >= b[2] && e[1] < b[3] && e[2] >= b[4] && e[2] < b[5] && e[3] >= b[6] && e[3] < b[7]) f(e);
      }
    }
    // Poids de la copie a -> b (vitesse de copie maximale : 1). Loi simple : 1 si aucun copiton ne s'intercale, sinon 0.
    // Loi corrigée (this.cor) : 2 si aucun ne s'intercale, -2 s'il y en a exactement un, 0 au-delà.
    link(a, b) {
      let seen = 0; const cor = this.cor;
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], T = b[3] - a[3], r2 = dx * dx + dy * dy + dz * dz, q = T * T - r2;
      if (T <= 0 || q <= 0) return 0;
      if (q > 11) return 0; // volume intercalé > 15,8 : probabilité d'être vide < 2e-7
      const vx = dx / T, vy = dy / T, vz = dz / T, h = Math.min(1, Math.sqrt(q / Math.max(r2, 1e-9))), t0 = Math.floor(a[3]), t1 = Math.floor(b[3]), nt = t1 - t0 + 1;
      // tranches de temps visitées dans un ordre dispersé : les cas « non » s'arrêtent vite
      let step = 1; for (const s of [7, 11, 13, 17]) if (nt % s) { step = s; break; }
      for (let i = 0, k = nt >> 1; i < nt; i++, k = (k + step) % nt) {
        const t = t0 + k, u0 = Math.max(t, a[3]) - a[3], u1 = Math.min(t + 1, b[3]) - a[3];
        // rayon perpendiculaire maximal dans la tranche ; le long de l'axe la lentille est plus mince
        const m = Math.min(Math.max(T / 2, u0), u1), R = h * Math.sqrt(Math.max(0, m * (T - m))) + 1e-9;
        const x0 = Math.floor(a[0] + Math.min(vx * u0, vx * u1) - R), x1 = Math.floor(a[0] + Math.max(vx * u0, vx * u1) + R);
        const y0 = Math.floor(a[1] + Math.min(vy * u0, vy * u1) - R), y1 = Math.floor(a[1] + Math.max(vy * u0, vy * u1) + R);
        const z0 = Math.floor(a[2] + Math.min(vz * u0, vz * u1) - R), z1 = Math.floor(a[2] + Math.max(vz * u0, vz * u1) + R);
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
          this.start(x, y, z, t);
          for (let n = this.count(); n > 0; n--) {
            const X = x + this.next(), Y = y + this.next(), Z = z + this.next(), W = t + this.next(), e = W - a[3], f = b[3] - W;
            if (e <= 0 || f <= 0) continue;
            const ax = X - a[0], ay = Y - a[1], az = Z - a[2]; if (ax * ax + ay * ay + az * az >= e * e) continue;
            const bx = b[0] - X, by = b[1] - Y, bz = b[2] - Z; if (bx * bx + by * by + bz * bz < f * f) { if (!cor || seen) return 0; seen = 1; }
          }
        }
      }
      return cor ? (seen ? -2 : 2) : 1;
    }
    // Copitons d'une zone (boîte d'espace) directement copiés par b : on ne cherche que près du cône de lumière.
    copied(b, zone, f) {
      const [X0, X1, Y0, Y1, Z0, Z1] = zone; let w;
      for (let x = Math.floor(X0); x < X1; x++) for (let y = Math.floor(Y0); y < Y1; y++) for (let z = Math.floor(Z0); z < Z1; z++) {
        const ex = Math.max(x - b[0], b[0] - x - 1, 0), ey = Math.max(y - b[1], b[1] - y - 1, 0), ez = Math.max(z - b[2], b[2] - z - 1, 0);
        const gx = Math.max(b[0] - x, x + 1 - b[0]), gy = Math.max(b[1] - y, y + 1 - b[1]), gz = Math.max(b[2] - z, z + 1 - b[2]);
        const rn = Math.sqrt(ex * ex + ey * ey + ez * ez), rm = Math.sqrt(gx * gx + gy * gy + gz * gz);
        const t0 = Math.floor(b[3] - Math.sqrt(rm * rm + 11)), t1 = Math.floor(b[3] - rn);
        for (let t = t0; t <= t1; t++) {
          this.start(x, y, z, t); const n = this.count(); if (!n) continue; const l = [];
          for (let i = 0; i < n; i++) l.push([x + this.next(), y + this.next(), z + this.next(), t + this.next()]);
          for (const e of l) if (e[0] >= X0 && e[0] < X1 && e[1] >= Y0 && e[1] < Y1 && e[2] >= Z0 && e[2] < Z1 && (w = this.link(e, b))) f(e, w);
        }
      }
    }
  }
  root.Hasard = Hasard; if (typeof module !== 'undefined') module.exports = Hasard;
})(typeof self !== 'undefined' ? self : globalThis);
