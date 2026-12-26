{
const $ = i => document.getElementById(i), fr = (v, n = 1) => v.toLocaleString('fr-FR', { maximumFractionDigits: n, minimumFractionDigits: n }), deg = 180 / Math.PI;
const CREAM = '#ffd8bd', CYAN = '#58c4cf', DIM = '#a4574f';
const TABS = {
  light: { n: 'Lumière déviée', M: [0, 1.5, .1, 1.2], b: [20, 30, 1, 24], bn: 'Distance de passage', what: 'Déviation de la lumière', key: `<b>● particules +</b> &nbsp; <i>● particules −</i> &nbsp; <u>● flux de la masse</u>` },
  fall: { n: 'Chute et horloge', M: [0, 2, .1, 1.5], b: [28, 44, 1, 36], bn: 'Distance de départ', what: 'Distance de chute', key: `<b>● particules +</b> &nbsp; <i>● particules −</i> &nbsp; <u>● flux de la masse</u>` },
  orbit: { n: 'Orbite de Mercure', M: [.1, 1.5, .1, .8], b: [30, 50, 1, 42], bn: 'Demi-grand axe', what: "Avance de l'orbite à chaque tour", key: `<b>— copitons</b> &nbsp; <em>— Einstein</em> &nbsp; <u>● flux de la masse</u>` },
  wave: { n: 'Ondes gravitationnelles', M: null, b: [60, 120, 4, 80], bn: "Durée d'un tour", bu: 'En tics', what: "Force de l'onde au-dessus de l'orbite", key: `<b>● étire</b> &nbsp; <i>● comprime</i> &nbsp; Anneau : matière libre, déformation exagérée` },
  pair: { n: 'Deux photons jumeaux', M: null, b: [0, 40, 2, 0], bn: 'Décalage des photons', what: 'Photons sortis chacun de leur côté', key: `<b>● solde +</b> &nbsp; <i>● solde −</i> &nbsp; <u>● lame semi-transparente</u>` },
  sg: { n: 'Stern-Gerlach', M: null, b: [0, 180, 15, 90], bn: 'Angle du spin au départ', bu: 'En degrés ; 0 : vers le haut', what: 'Part des atomes dans chaque tache', key: `<u>● atome avant l'aimant</u> &nbsp; <b>● spin haut</b> &nbsp; <i>● spin bas</i>` },
  ab: { n: 'Aharonov-Bohm', M: null, b: [0, 360, 15, 180], bn: 'Champ dans la bobine', bu: "En degrés de rotation de l'aiguille par tour", what: 'Décalage des franges', key: `<b>● solde +</b> &nbsp; <i>● solde −</i> &nbsp; <u>● bobine fermée</u> &nbsp; Courbe : écran` },
  atom: { n: "Atome d'hydrogène", M: null, b: [1, 3, 1, 3], bn: "État de l'électron", bu: '1 : 1s, le plus bas ; 2 : 2s ; 3 : 2p', what: 'Énergie de liaison (état 1s = 100 %)', key: `<b>● aiguille +</b> &nbsp; <i>● aiguille −</i> &nbsp; <u>● flux du proton</u>` },
  hole: { n: 'Trou noir', M: [2, 6, .5, 5], b: null, bn: '', what: "Rayon de l'ombre", key: `<b>— lumière, copitons</b> &nbsp; <em>— lumière, Einstein</em> &nbsp; <u>● flux de la masse</u>` } };
const NOTE = {
  light: "Coupe un des deux effets : la déviation tombe de moitié. Ce petit bloc mesure à la louche : l'écart avec Einstein peut atteindre 40 % aux réglages extrêmes. Sur un bloc plus grand, il tombe à 8 %.",
  fall: "Un paquet de matière est lâché au repos. Il vibre, et ce rythme lui sert d'horloge.",
  orbit: "L'excentricité est de 0,5 et la masse très exagérée : la vraie avance de Mercure est de 0,1 seconde d'arc par tour. La trajectoire est calculée à partir de la règle, sans simuler l'onde.",
  wave: "Deux masses tournent au centre. Le flux garde la direction de leur mouvement, donc l'anneau s'étire dans un sens et se comprime dans l'autre, comme l'ont vu LIGO et Virgo.",
  pair: "Chaque point est une paire de lieux : photon 1 en largeur, photon 2 en profondeur. Sans décalage, les deux photons sortent toujours du même côté. Avec un grand décalage, ils sortent au hasard.",
  sg: "Un seul paquet entre dans l'aimant. Il en sort en deux taches au lieu d'une bande continue. L'angle de départ ne change que la part de chacune.",
  ab: "L'onde n'entre jamais dans la bobine, et il n'y a aucun champ sur son chemin. Pourtant les franges se décalent. À 360°, elles reviennent à leur place.",
  atom: "Le proton, en rouge, émet le flux qui retient l'électron. La couleur change au rythme de l'énergie de liaison : lentement pour 2s et 2p, quatre fois plus vite pour 1s.",
  hole: "La boule rouge marque l'horizon : la copie s'y arrête. Les deux tracés se superposent, car la nouvelle règle est exactement la solution d'Einstein pour une masse immobile. Rayons calculés, sans simuler l'onde." };
let st = { mode: 'light', time: 1, space: 1, v: Object.fromEntries(Object.entries(TABS).map(([k, t]) => [k, { M: t.M ? t.M[3] : 0, b: t.b ? t.b[3] : 0 }])) };
let id = 0, geom = null, running = true, last = null;
const cur = () => st.v[st.mode], lattice = () => st.mode !== 'orbit' && st.mode !== 'hole';

// ---------- Trajectoires : ds² = −A c²dt² + B dl², x = GM/2rc². Copitons : A = tempo², B = 1/t². Einstein : Schwarzschild, coordonnées isotropes.
const metric = (M, time, space) => r => { const x = Math.min(.99999, M / (2 * r)); return [time ? ((1 - x) / (1 + x)) ** 2 : 1, space ? (1 + x) ** 4 : 1]; };
const schwarz = M => r => { const q = M / (2 * r); return q >= 1 ? [1e-9, 16] : [((1 - q) / (1 + q)) ** 2, (1 + q) ** 4]; };
// p² = Q(r) ; dx/ds = p, dp/ds = ½∇Q. Lumière : Q = B/A. Matière d'énergie E : Q = B(E²/A − 1).
function path(Q, x, y, px, py, n, end, step = .02) {
  const f = ([x, y, a, b]) => { const r = Math.hypot(x, y), h = r * 1e-4, g = (Q(r + h) - Q(r - h)) / (4 * h * r); return [a, b, g * x, g * y]; };
  let s = [x, y, px, py]; const out = [[x, y]]; const add = (a, k, h) => a.map((v, i) => v + h * k[i]);
  for (let i = 0; i < n; i++) {
    const h = step * Math.hypot(s[0], s[1]) / Math.max(1e-9, Math.hypot(s[2], s[3])), a = f(s), b = f(add(s, a, h / 2)), c = f(add(s, b, h / 2)), d = f(add(s, c, h));
    s = s.map((v, j) => v + h / 6 * (a[j] + 2 * b[j] + 2 * c[j] + d[j])); out.push([s[0], s[1], s[2], s[3]]); if (end(s)) break;
  }
  return out;
}
const ray = (m, b, x1, x2) => path(r => { const [A, B] = m(r); return B / A; }, x1, b, Math.sqrt(m(Math.hypot(x1, b))[1] / m(Math.hypot(x1, b))[0]), 0, 4000, s => s[0] > x2 || Math.hypot(s[0], s[1]) < .3);
const bend = (m, b) => { const s = ray(m, b, -53, 50).pop(); return -Math.atan2(s[3], s[2]); };
function fallen(M, r, n) { // chute d'Einstein depuis le repos, en n tics
  const c2 = .5; let x = r, v = 0; const m = schwarz(M);
  for (let i = 0; i < n * 10; i++) { const h = 1e-3, [A, B] = m(x), [a, b] = m(x + h), dA = (a - A) / h, dB = (b - B) / h; v += .1 * (-c2 * dA / 2 / B + v * v * (dA / A - dB / 2 / B)); x += .1 * v; }
  return r - x;
}
const E0 = .5;
function apsides(m, a) { const r1 = a * (1 - E0), r2 = a * (1 + E0), [A1, B1] = m(r1), [A2, B2] = m(r2), a1 = B1 / A1 * r1 * r1, a2 = B2 / A2 * r2 * r2, E2 = (B1 * r1 * r1 - B2 * r2 * r2) / (a1 - a2), L2 = a1 * E2 - B1 * r1 * r1; return { r1, r2, E2, L2 }; }
function advance(m, a) { const { r1, r2, E2, L2 } = apsides(m, a); if (!(L2 > 0)) return 0; const u1 = 1 / r2, u2 = 1 / r1; let s = 0; const n = 200;
  for (let i = 0; i < n; i++) { const u = (u1 + u2) / 2 + (u2 - u1) / 2 * Math.cos(Math.PI * (2 * i + 1) / (2 * n)), [A, B] = m(1 / u); s += Math.sqrt((u2 - u) * (u - u1) / (B * (E2 / A - 1) / L2 - u * u)); } return 2 * Math.PI * (s / n - 1); }
function orbit(m, a, turns) { const { r1, E2, L2 } = apsides(m, a); let t = 0, w = 0; if (!(L2 > 0)) return [[r1, 0]];
  return path(r => { const [A, B] = m(r); return B * (E2 / A - 1); }, r1, 0, 0, Math.sqrt(L2) / r1, 9000, s => { const q = Math.atan2(s[1], s[0]); let d = q - w; if (d < -Math.PI) d += 2 * Math.PI; t += d; w = q; return t > turns * 2 * Math.PI; }); }

// ---------- Scène 3D ----------
let R3 = null;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 1, 900), look = new THREE.Vector3(0, -4, 0);
let yaw = 1.2, pitch = .85, zoom = 1, need = true;
try { R3 = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true }); R3.setPixelRatio(Math.min(2, devicePixelRatio)); R3.setClearColor('#170508'); } catch (e) { $('say').textContent = "La 3D (WebGL) n'est pas disponible ici ; les mesures restent actives."; }
const mat = new THREE.ShaderMaterial({ uniforms: { h: { value: 600 }, big: { value: 1 } },
  vertexShader: `attribute float amp;attribute float top;attribute float phi;uniform float h,big;varying vec3 c;void main(){float a=min(1.,abs(amp)*1.15);
  vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;float w=smoothstep(.02,.55,phi);
  float s=max(mix(.2,1.05,a),.62*w);if(top<.5&&a<.22&&phi<.35)s=0.;
  gl_PointSize=s==0.?0.:max(1.,s*big*h/-v.z);if(s==0.)gl_Position=vec4(9.,9.,9.,1.);
  vec3 hue=amp>0.?vec3(1.,.85,.74):vec3(.27,.75,.80);c=mix(vec3(.42,.15,.18),vec3(.72,.48,1.),w);c=mix(c,hue,smoothstep(.06,.5,a))*(top<.5?.62:1.);}`,
  fragmentShader: `varying vec3 c;void main(){if(length(gl_PointCoord-.5)>.5)discard;gl_FragColor=vec4(c,1.);}` });
let cloud = null, movers = []; const deco = new THREE.Group(); scene.add(deco);
const flat = c => new THREE.MeshBasicMaterial({ color: c });
const drop = () => { deco.children.slice().forEach(c => { deco.remove(c); c.geometry.dispose(); c.material.dispose(); }); movers = []; };
function build() { // plan (x, y) couché à l'horizontale ; z vers le bas
  if (cloud) { scene.remove(cloud); cloud.geometry.dispose(); }
  const { nx, ny, nz } = geom, n = nx * ny * nz, pos = new Float32Array(n * 3), top = new Uint8Array(n); let o = 0;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) { top[o / 3] = k === nz - 1 ? 1 : 0; pos[o++] = i - (nx - 1) / 2; pos[o++] = k - nz + 1; pos[o++] = j - (ny - 1) / 2; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('top', new THREE.BufferAttribute(top, 1));
  g.setAttribute('amp', new THREE.BufferAttribute(new Int8Array(n), 1, true)); g.setAttribute('phi', new THREE.BufferAttribute(new Uint8Array(n), 1, true));
  cloud = new THREE.Points(g, mat); cloud.frustumCulled = false; scene.add(cloud);
  drop(); mat.uniforms.big.value = st.mode === 'pair' ? 1.25 : 1;
  if (st.mode === 'wave') { movers.pair = [ball(1.7, '#ff5a4d', 3, 0), ball(1.7, '#ff5a4d', -3, 0)]; movers.ring = Array.from({ length: 20 }, () => ball(1, '#fdeee6', 0, 0)); }
  if (st.mode === 'ab') {
    ball(4, '#b98cff', 0, 0); const h = (geom.ny - 1) / 2, wall = (z0, z1) => { const w = new THREE.Mesh(new THREE.BoxGeometry(2, 7, z1 - z0), flat('#a3182a')); w.position.set(wx(AB.wall - geom.cx + .5), 2, z0 + (z1 - z0) / 2 - h); deco.add(w); }, e = AB.d / 2, s = AB.a / 2;
    wall(0, h - e - s); wall(h - e + s, h + e - s); wall(h + e + s, 2 * h);
    const l = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: CREAM, side: THREE.DoubleSide })); l.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(geom.ny * 6), 3)); const ix = []; for (let k = 0; k < geom.ny - 1; k++) ix.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2); l.geometry.setIndex(ix); l.frustumCulled = false; deco.add(l); movers.curve = l;
  }
  if (st.mode === 'atom') ball(1.3, '#ff5a4d', 0, 0);
  if (cur().M > 0) ball(Math.max(3, st.mode === 'hole' ? cur().M / 2 : 3), '#ff5a4d', 0, 0); need = true;
}
const wx = x => geom.cx + x - (geom.nx - 1) / 2, wz = y => geom.cy + y - (geom.ny - 1) / 2;
function ball(r, c, x, y) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), flat(c)); s.position.set(wx(x), 0, wz(y)); deco.add(s); return s; }
function tube(pts, c, r, lift = .8) { if (pts.length < 2) return; const v = pts.map(([x, y]) => new THREE.Vector3(wx(x), lift, wz(y))); // ruban plat, visible sous tous les angles
  const cu = new THREE.CatmullRomCurve3(v, false, 'centripetal'); deco.add(new THREE.Mesh(new THREE.TubeGeometry(cu, Math.min(3000, v.length * 2), r, 6), flat(c))); }
function still() { // orbites et trou noir : le réseau sert de décor, teinté par le flux de la masse
  const { M, b } = cur(), mine = metric(M, st.time, st.space), gr = schwarz(M);
  geom = { nx: 141, ny: 121, nz: 1, cx: 70, cy: 60 }; build();
  const f = cloud.geometry.attributes.phi.array; for (let i = 0; i < 141; i++) for (let j = 0; j < 121; j++) f[i * 121 + j] = Math.min(255, 900 * (st.mode === 'hole' ? .25 : 1) * M / Math.max(3, Math.hypot(i - 70, j - 60)));
  if (st.mode === 'orbit') {
    const A = orbit(mine, b, 4), B = orbit(gr, b, 4); tube(B, CYAN, .3, .5); tube(A, CREAM, .3, 1.2);
    movers = [[ball(1.3, CYAN, b / 2, 0), B, .5], [ball(1.7, CREAM, b / 2, 0), A, 1.2]];
    const x = advance(mine, b) * deg, y = advance(gr, b) * deg, z = advance(metric(M, 1, 0), b) * deg;
    bars([['Copitons', x, CREAM], ['Einstein', y, CYAN], ['Ralentissement seul', z, DIM]], v => fr(v) + '°');
    $('say').textContent = !st.time ? 'Sans ralentissement, rien ne retient la planète' : Math.abs(x / y - 1) < .1 ? "L'orbite tourne comme chez Einstein" : "L'orbite tourne trop lentement";
  } else {
    for (const k of [3, 4.5, 5.3, 5.6, 6.5, 8, 10]) for (const s of [1, -1]) if (k * M < 60) {
      const cut = (p, rs) => { const o = []; for (const q of p) { if (Math.abs(q[0]) > 71 || Math.abs(q[1]) > 60) { if (o.length) break; continue; } o.push(q); if (Math.hypot(q[0], q[1]) < rs) break; } return o; };
      const go = (m, stop) => cut(path(r => { const [A, B] = m(r); return B / A; }, -4e4, s * k * M, 1, 0, 5000, q => q[0] > 72 || (Math.abs(q[1]) > 62 && q[0] > -72) || Math.hypot(q[0], q[1]) < stop || (q[2] < 0 && q[0] < -72)), stop), hot = k === 5.3 ? .5 : .22;
      tube(go(gr, M / 2), CYAN, hot, .5); tube(go(mine, M / 2), CREAM, hot, 1.2);
    }
    let c = 1e9; for (let r = M / 2 * 1.001; r < 40 * M; r *= 1.002) { const [A, B] = mine(r); c = Math.min(c, r * Math.sqrt(B / A) / M); }
    bars([['Copitons', c, CREAM], ['Einstein', Math.sqrt(27), CYAN]], v => fr(v, 2) + ' GM/c²');
    $('say').textContent = c > 5 ? "Même ombre et même horizon que chez Einstein" : c > .6 ? 'Ombre trop petite avec un seul des deux effets' : 'Sans effet, la lumière file droit';
  }
}
function bars(rows, f) { const top = Math.max(1e-9, ...rows.map(r => Math.abs(r[1] || 0))); $('bars').innerHTML = rows.map(([n, v, c]) => `<div><span>${n}</span><b>${v === null ? '…' : f(v)}</b><s><i style="width:${v === null ? 0 : Math.max(0, v) / top * 100}%;background:${c}"></i></s></div>`).join(''); }
function size() { if (!R3) return; const b = $('stage').getBoundingClientRect(); R3.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; cam.updateProjectionMatrix(); mat.uniforms.h.value = b.height * R3.getPixelRatio() / (2 * Math.tan(cam.fov * Math.PI / 360)); need = true; }
const ro = new ResizeObserver(size); ro.observe($('stage'));
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let clock = 0;
function draw() {
  requestAnimationFrame(draw);
  if (movers.length && running && !calm) { clock += .0035; for (const [m, P, l] of movers) { // vitesse réelle : lente loin, rapide près
      const T = P.t || (P.t = P.reduce((a, q, i) => { a.push(i ? a[i - 1] + Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]) * Math.hypot(q[0], q[1]) ** .5 : 0); return a; }, [])), t = clock % 4 / 4 * T[T.length - 1]; let i = P.i || 0; if (T[i] > t) i = 0; while (i < T.length - 1 && T[i] < t) i++; P.i = i; m.position.set(wx(P[i][0]), l, wz(P[i][1])); } need = true; }
  if (!R3 || !need) return; need = false;
  const D = (geom && lattice() ? geom.nx * 1.12 + 22 : 165) * zoom * Math.max(1, 1.2 / cam.aspect);
  cam.position.set(look.x + D * Math.cos(pitch) * Math.cos(yaw), look.y + D * Math.sin(pitch), look.z + D * Math.cos(pitch) * Math.sin(yaw)); cam.lookAt(look); R3.render(scene, cam);
}
// Un doigt : tourner (le défilement vertical reste à la page). Deux doigts : zoom et inclinaison.
const pt = new Map(), gl = $('gl'), tilt = v => { pitch = Math.max(.08, Math.min(1.55, v)); need = true; }, zoomBy = f => { zoom = Math.max(.3, Math.min(1.8, zoom * f)); need = true; };
gl.addEventListener('pointerdown', e => { pt.set(e.pointerId, e); gl.setPointerCapture(e.pointerId); });
gl.addEventListener('pointermove', e => { const a = pt.get(e.pointerId); if (!a) return; const dx = e.clientX - a.clientX, dy = e.clientY - a.clientY;
  if (pt.size === 1) { yaw += dx * .007; if (e.pointerType === 'mouse') tilt(pitch + dy * .006); }
  else { const b = [...pt.values()].find(q => q.pointerId !== e.pointerId), l = q => Math.hypot(q.clientX - b.clientX, q.clientY - b.clientY); zoomBy(l(a) / Math.max(20, l(e))); tilt(pitch + dy * .003); }
  pt.set(e.pointerId, e); need = true; });
for (const n of ['pointerup', 'pointercancel']) gl.addEventListener(n, e => pt.delete(e.pointerId));
gl.addEventListener('wheel', e => { if (!e.ctrlKey && document.activeElement !== gl) return; e.preventDefault(); zoomBy(Math.exp(e.deltaY * .001)); }, { passive: false });
gl.addEventListener('keydown', e => { const f = { ArrowLeft: () => yaw -= .1, ArrowRight: () => yaw += .1, ArrowUp: () => tilt(pitch + .08), ArrowDown: () => tilt(pitch - .08), '+': () => zoomBy(.9), '-': () => zoomBy(1.1) }[e.key]; if (f) { f(); need = true; e.preventDefault(); } });

// ---------- Mesures sur le réseau ----------
let ref = null;
function report() {
  const { M, b } = cur(), m = last && last.m, say = t => { $('say').textContent = t; };
  if (st.mode === 'wave') {
    const o = m && m.out ? (m.out[0] + m.out[1]) / 2 : null; bars([['Copitons, mesuré', o, CREAM], ['Einstein', 1, CYAN], ['Règle sans direction', 0, DIM]], v => fr(100 * v, 0) + ' %');
    say(!last ? 'Mise en place des copitons…' : !o ? "L'onde gagne tout le bloc" : "L'onde étire et comprime l'anneau");
    if (m && movers.ring) { const t = 2 * Math.PI * last.tick / b, [p, q] = m.h; movers.pair.forEach((s, i) => s.position.set(3 * Math.cos(t + i * Math.PI), 0, 3 * Math.sin(t + i * Math.PI)));
      movers.ring.forEach((s, i) => { const a = i / 20 * 2 * Math.PI, x = 12 * Math.cos(a), y = 12 * Math.sin(a); s.position.set(x + .45 * (p * x + q * y), 28, y + .45 * (q * x - p * y)); }); }
  } else if (st.mode === 'atom') {
    bars([['Copitons, mesuré', m ? m.E : null, CREAM], ['Hydrogène réel', b === 1 ? 1 : .25, CYAN]], v => fr(100 * v, 0) + ' %');
    say(!last ? 'Mise en place des copitons…' : !m ? "L'électron s'installe autour du proton" : ["État 1s : une boule serrée", "État 2s : une boule et une coquille", "État 2p : deux lobes opposés"][b - 1]);
  } else if (st.mode === 'sg') {
    const q = Math.cos(b * Math.PI / 360) ** 2; bars([['Tache du haut', m ? m.up : null, CREAM], ['Prévu par la théorie', q, CYAN], ['Tache du bas', m ? 1 - m.up : null, DIM]], v => fr(100 * v, 0) + ' %');
    say(!last ? 'Mise en place des copitons…' : !m ? "L'atome traverse l'aimant" : b === 0 || b === 180 ? 'Une seule tache : le spin était déjà aligné' : 'Deux taches séparées, pas une bande continue');
  } else if (st.mode === 'ab') {
    const turn = m ? ((Math.round(-m.shift * deg * 10) / 10 % 360) + 360) % 360 : null, shown = turn > 359.5 ? 0 : turn; bars([['Copitons, mesuré', m ? shown : null, CREAM], ['Prévu par la théorie', b % 360, CYAN], ['Si seul le champ traversé comptait', 0, DIM]], v => fr(v, 0) + '°');
    say(!last ? 'Mise en place des copitons…' : last.wait ? `Les franges se forment : mesure dans ${last.wait} tics` : b % 360 ? 'Les franges se décalent sans toucher le champ' : 'Franges à leur place');
    if (m && movers.curve) { const P = movers.curve.geometry.attributes.position, X = wx(AB.screen - geom.cx); m.I.forEach((v, k) => { const z = k - (geom.ny - 1) / 2; P.setXYZ(2 * k, X, 1, z); P.setXYZ(2 * k + 1, X, 1 + 30 * v, z); }); P.needsUpdate = true; }
  } else if (st.mode === 'pair') {
    bars([['Copitons, solde par paire', m ? m.co : null, CREAM], ['Laboratoire, au mieux', .17, CYAN], ['Ancienne règle', .57, DIM]], v => fr(100 * v, 0) + ' %');
    say(!last ? 'Mise en place des copitons…' : !m ? 'Les deux photons vont vers la lame' : m.co < .1 ? 'Ils sortent toujours du même côté' : m.co > .9 ? 'Ils sortent au hasard' : 'Ils sortent souvent du même côté');
  } else if (st.mode === 'light') {
    bars([['Copitons, mesuré', m ? m.angle * deg : null, CREAM], ['Einstein', ref[0] * deg, CYAN], ['Newton', ref[1] * deg, DIM]], v => fr(v) + '°');
    say(!last ? 'Mise en place des copitons…' : last.settle ? 'La masse émet : son flux gagne tout le bloc' : last.wait ? `La lumière avance : mesure dans ${last.wait} tics` : M ? 'La lumière est déviée vers la masse' : 'Sans masse, la lumière va droit');
  } else {
    bars([['Copitons, mesuré', m ? m.fell : null, CREAM], ['Einstein', m ? fallen(M, b, m.since) : null, CYAN]], v => fr(v) + ' t');
    say(!last ? 'Mise en place des copitons…' : last.settle ? 'La masse émet : son flux gagne tout le bloc' : last.done ? 'Fin de la chute' : 'Le paquet de matière est lâché');
    $('note').textContent = m && m.omega ? `Son horloge bat à ${fr(m.omega / .7158, 3)} du rythme sans masse. Einstein prévoit ${fr(Math.sqrt(schwarz(Math.max(1e-6, M))(b)[0]), 3)}.` : NOTE.fall;
  }
}
const W = new Worker('grav.js'), post = o => W.postMessage(o);
W.onerror = () => { $('say').textContent = "Le moteur de calcul n'a pas pu démarrer dans ce navigateur."; };
W.onmessage = ({ data: d }) => {
  if (d.id !== id || !lattice()) return;
  if (d.geom) { geom = d.geom; build(); return; }
  last = d; const g = cloud.geometry.attributes; g.amp.array.set(d.amp); g.phi.array.set(d.phi); g.amp.needsUpdate = g.phi.needsUpdate = true; need = true; report();
  if (d.done) return play(false);
  setTimeout(() => post({ drawn: 1 }), 16);
};
function play(on) { running = on; $('go').textContent = on ? 'Pause' : 'Reprendre'; if (lattice()) post({ run: on }); }
function change() {
  id++; last = null; paint(); const { M, b } = cur(); play(true);
  if (!lattice()) { post({ free: 1, run: false }); still(); return; }
  if (st.mode === 'light') ref = M ? [bend(schwarz(M), b), bend(metric(M, 1, 0), b)] : [0, 0];
  report(); post({ id, run: true, p: { mode: st.mode, M, b, time: st.time, space: st.space } });
}
$('tabs').innerHTML = Object.entries(TABS).map(([k, t]) => `<button id="t-${k}">${t.n}</button>`).join('');
function paint() {
  const T = TABS[st.mode], v = cur();
  for (const k in TABS) { const e = $('t-' + k); e.setAttribute('aria-pressed', k === st.mode); if (k === st.mode) $('tabs').scrollLeft = e.offsetLeft - 60; }
  for (const k of ['M', 'b']) { const c = $('c-' + k), r = T[k]; c.closest('label').hidden = !r; c.closest('label').style.display = r ? '' : 'none'; if (r) { [c.min, c.max, c.step] = r; c.value = v[k]; $('o-' + k).textContent = fr(v[k], k === 'M' ? 1 : 0); } }
  $('n-b').textContent = T.bn || ''; $('u-b').textContent = T.bu || "En nombre d'espacements t"; $('fx').hidden = !T.M; $('what').textContent = T.what; $('key').innerHTML = T.key; $('note').textContent = NOTE[st.mode];
  for (const k of ['time', 'space']) $('s-' + k).setAttribute('aria-pressed', !!st[k]);
}
let wait = 0;
for (const k in TABS) $('t-' + k).onclick = () => { st.mode = k; change(); };
for (const k of ['M', 'b']) $('c-' + k).oninput = e => { cur()[k] = +e.target.value; $('o-' + k).textContent = fr(cur()[k], k === 'M' ? 1 : 0); clearTimeout(wait); wait = setTimeout(change, 200); };
for (const k of ['time', 'space']) $('s-' + k).onclick = () => { st[k] = st[k] ? 0 : 1; change(); };
$('go').onclick = () => last && last.done ? change() : play(!running); $('again').onclick = change;

const MIT = 'https://dspace.mit.edu/handle/1721.1/109312', ROW = [
  ['Mercure, avance par siècle', '42,98″', '42,98″', '42,980 ± 0,001″', MIT, 'MESSENGER', 'c'],
  ['Lumière au bord du Soleil', '1,751″', '1,751″', '1,751″ à 0,002 % près', MIT, 'déduit de Cassini', 'c'],
  ['Trou noir, rayon de l\'ombre', '5,44 GM/c²', '5,20 GM/c²', '4,55 à 5,22 GM/c²', 'https://arxiv.org/abs/2205.07787', 'Sgr A*', 'c'],
  ['Forme des ondes gravitationnelles', 'Gonfle partout', 'Étire et comprime', 'Étire et comprime', 'https://arxiv.org/abs/1811.00364', 'GW170817', 's'],
  ['Pulsar double, énergie perdue en ondes', 'Non calculé', '1 fois Einstein', '0,998 ± 0,002 fois Einstein', 'https://arxiv.org/abs/1606.02744', 'Hulse-Taylor', 'c'],
  ['Entraînement par la Terre qui tourne', 'Aucun', '39 mas/an', '37 ± 7 mas/an', 'https://arxiv.org/abs/1105.3456', 'Gravity Probe B', 'c'],
  ['Niveaux d\'un électron en boîte', '1 / 1,41 / 1,72', '1 / 1,96 / 2,89', '1 / 2 / 3 (théorie)', '../face-au-reel/', 'banc d\'essai', 's'],
  ['Photoélectrique, fréquence minimale', 'Aucune', 'Oui', 'Oui', 'https://openstax.org/books/university-physics-volume-3/pages/6-2-photoelectric-effect', 'OpenStax', 's'],
  ['Photon unique, double clic', '1,00', '0', '0,019 ± 0,007', 'https://people.reed.edu/~beckm/QM/grangier/grangier.html', 'Reed College', 'r'],
  ['Photons jumeaux, coïncidences', '0,57', '0,00', '0,17', 'https://en.wikipedia.org/wiki/Hong-Ou-Mandel_effect', 'Hong-Ou-Mandel', 's'],
  ['Test de Bell, valeur de S', '1,35', '2,83', '2,42 ± 0,20', 'https://arxiv.org/abs/1508.05949', 'Hensen, 2015', 's'],
  ['Stern-Gerlach', 'Pas de spin', 'Deux taches', 'Deux taches, à 0,2 mm', 'https://physicstoday.aip.org/features/stern-and-gerlach-how-a-bad-cigar-helped-reorient-atomic-physics', '1922', 's'],
  ['Aharonov-Bohm, champ réglé à 180°', 'Pas de champ', '180°', '180°', 'https://www.osti.gov/biblio/5627065', 'Tonomura', 's'],
  ['Force entre deux charges', 'Pas de charge', 'Loi de Coulomb à 13 % près', 'Loi de Coulomb', 'https://openstax.org/books/university-physics-volume-2/pages/5-3-coulombs-law', 'OpenStax', 's'],
  ['Hydrogène, énergies des niveaux 1, 2, 3', 'Pas d\'atome', '1 / 0,24 / 0,10', '1 / 0,25 / 0,11', 'https://pml.nist.gov/cgi-bin/Ionization/atom.php?element=H', 'NIST', 's'],
  ['Tour complet du spin', 'Pas de spin', '720°', '704 ± 38°', 'https://www.oeaw.ac.at/fileadmin/Institute/IQOQI-Vienna/PDF/publications-zeilinger/1975_Verification_of_Coherent_Spinor_Rotation_of_Fermions.pdf', 'neutrons, 1975', 's']];
const H = ['Test', 'Avant', 'Maintenant', 'Observé', 'Obtenu par'], HOW = { c: 'Calcul avec la règle', s: 'Simulation du réseau', r: 'Posé par la règle' };
$('tb').innerHTML = ROW.map(r => `<tr>${[...r.slice(0, 4), HOW[r[6]]].map((c, i) => `<td data-l="${H[i]}">${c}${i === 3 ? ` (<a href="${r[4]}">${r[5]}</a>)` : ''}</td>`).join('')}</tr>`).join('');
const start = d => { if (d && d.st) st = d.st; size(); change(); draw(); };
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ st }));
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
