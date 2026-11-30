// @ts-nocheck
/**
 * Motor 3D do Pipo, a moeda mascote do Contaí (three.js).
 *
 * Modelo-base modular: moeda + rosto desenhado em canvas + braços e pernas com
 * cinemática inversa. Cada acessório é um modelo separado preso a um encaixe.
 * Sem Angular aqui: os componentes carregam este módulo sob demanda (import()).
 * Coordenadas em unidades onde o raio da moeda = 1.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ============================================================
   Base: utilidades, medidas, cores, texturas e materiais
   ============================================================ */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const smoothstep = (a, b, x) => smooth(clamp((x - a) / (b - a), 0, 1));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Medidas do personagem, em unidades onde o raio da moeda = 1 (D = 2)
const ARM_MIN = 0.3, ARM_MAX = 0.98;
const K = {
  faceR: 0.74, faceZ: 0.15, rimTop: 0.86, rimZ: 0.208, decalR: 0.745,
  C: 1.46,                        // altura do centro da moeda, em pé
  shoulder: [0.93, -0.12, 0.04], upper: 0.5, fore: 0.46, armR: 0.058, handR: 0.105,
  hip: [0.33, -0.84, 0], thigh: 0.27, shin: 0.27, legR: 0.07, ankle: 0.1,
  eyeX: 0.27, eyeY: 0.12, browY: 0.335, mouthY: -0.14,
};

const COL = {
  butter: '#F9DC8B', gold: '#F4C65B', pastel: '#FCEAB5', cream: '#FFF3E0', off: '#FAF6EF', beige: '#DCC5A6',
  caramel: '#B68655', choco: '#5C3B25', graphite: '#39342E', ink: '#3B2A1F',
  olive: '#6E7548', blue: '#55779B', rose: '#D9A2A6', wine: '#7B2F3C', black: '#2B2724', grey: '#9C978F',
  earth: '#A5683F', sage: '#93AE95', white: '#F4F0E8', denim: '#4D6C93', navy: '#2F3A52', teal: '#5E8F8A',
  metalGold: '#E0B35A', metalSilver: '#C8CBD0', tongue: '#E49A8C', blush: '#EC8F75', tear: '#9CCBE6',
};
const ACC = [
  ['olive', 'Verde oliva'], ['blue', 'Azul'], ['rose', 'Rosa suave'], ['wine', 'Vinho'], ['black', 'Preto'],
  ['grey', 'Cinza'], ['earth', 'Terroso'], ['cream', 'Creme'], ['sage', 'Sálvia'],
  ['butter', 'Amarelo manteiga'], ['metalSilver', 'Prata'], ['graphite', 'Grafite'], ['navy', 'Marinho'], ['white', 'Branco'],
];
const ACC_NAME = Object.fromEntries(ACC);

/* ---------- texturas geradas em canvas ---------- */
function makeCanvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function canvasTex(size, draw, { repeat = [1, 1], srgb = false, h } = {}) {
  const c = makeCanvas(size, h ?? size), x = c.getContext('2d'); draw(x, size, h ?? size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const TEX = {};
function noiseTex() {
  return TEX.noise ??= canvasTex(256, (x, s) => {
    const img = x.createImageData(s, s);
    for (let i = 0; i < s * s; i++) { const v = 128 + (Math.random() - 0.5) * 70; img.data.set([v, v, v, 255], i * 4); }
    x.putImageData(img, 0, 0);
  }, { repeat: [4, 4] });
}
function knitTex() {
  return TEX.knit ??= canvasTex(256, (x, s) => {
    x.fillStyle = '#808080'; x.fillRect(0, 0, s, s);
    const cols = 16, rows = 16, cw = s / cols, rh = s / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const gx = c * cw, gy = r * rh;
      const g = x.createLinearGradient(gx, 0, gx + cw, 0);
      g.addColorStop(0, '#3a3a3a'); g.addColorStop(0.5, '#e0e0e0'); g.addColorStop(1, '#3a3a3a');
      x.fillStyle = g; x.beginPath(); x.moveTo(gx + 1, gy); x.lineTo(gx + cw / 2, gy + rh); x.lineTo(gx + cw - 1, gy); x.lineTo(gx + cw / 2, gy + rh * 0.55); x.closePath(); x.fill();
    }
  }, { repeat: [6, 4] });
}
function weaveTex() {
  return TEX.weave ??= canvasTex(256, (x, s) => {
    x.fillStyle = '#E7C98F'; x.fillRect(0, 0, s, s);
    const n = 16, w = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const hz = (i + j) % 2 === 0; x.fillStyle = hz ? '#D9B676' : '#EED6A4';
      x.fillRect(i * w + 1, j * w + 1, w - 2, w - 2);
      x.strokeStyle = 'rgba(120,85,30,.35)'; x.lineWidth = 1;
      x.beginPath(); if (hz) { x.moveTo(i * w + 2, j * w + w / 2); x.lineTo(i * w + w - 2, j * w + w / 2); } else { x.moveTo(i * w + w / 2, j * w + 2); x.lineTo(i * w + w / 2, j * w + w - 2); } x.stroke();
    }
  }, { repeat: [5, 3], srgb: true });
}
function denimTex() {
  return TEX.denim ??= canvasTex(256, (x, s) => {
    x.fillStyle = COL.denim; x.fillRect(0, 0, s, s);
    x.lineWidth = 2;
    for (let i = -s; i < s * 2; i += 5) { x.strokeStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.07})`; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + s, s); x.stroke(); }
  }, { repeat: [3, 3], srgb: true });
}
function plaidTex() {
  return TEX.plaid ??= canvasTex(256, (x, s) => {
    x.fillStyle = '#F2E6CF'; x.fillRect(0, 0, s, s);
    x.fillStyle = 'rgba(176,58,58,.55)'; for (let i = 0; i < s; i += 64) { x.fillRect(i, 0, 26, s); x.fillRect(0, i, s, 26); }
    x.fillStyle = 'rgba(70,90,60,.35)'; for (let i = 36; i < s; i += 64) { x.fillRect(i, 0, 8, s); x.fillRect(0, i, s, 8); }
  }, { repeat: [3, 3], srgb: true });
}
function starsTex() {
  return TEX.stars ??= canvasTex(256, (x, s) => {
    x.fillStyle = '#B9CBE0'; x.fillRect(0, 0, s, s);
    x.fillStyle = '#FFF3E0';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { star(x, i * 64 + 32 + (j % 2) * 16, j * 64 + 32, 9, 4); }
    function star(c, cx, cy, R, r) { c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r : R; c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } c.closePath(); c.fill(); }
  }, { repeat: [3, 3], srgb: true });
}
function stripesTex(a, b) {
  const k = 'stripe' + a + b;
  return TEX[k] ??= canvasTex(128, (x, s) => { x.fillStyle = a; x.fillRect(0, 0, s, s); x.fillStyle = b; for (let i = 0; i < s; i += 32) x.fillRect(i, 0, 14, s); }, { repeat: [4, 1], srgb: true });
}
function meshDotsTex() {
  return TEX.dots ??= canvasTex(128, (x, s) => { x.fillStyle = '#d0d0d0'; x.fillRect(0, 0, s, s); x.fillStyle = '#404040'; for (let i = 0; i < s; i += 8) for (let j = 0; j < s; j += 8) { x.beginPath(); x.arc(i + 4 + ((j / 8) % 2) * 4, j + 4, 2.2, 0, TAU); x.fill(); } }, { repeat: [8, 4] });
}
function phoneScreenTex() {
  return TEX.phone ??= canvasTex(256, (x, s, h) => {
    x.fillStyle = '#FAF6EF'; x.fillRect(0, 0, s, h);
    x.fillStyle = '#F9DC8B'; roundRect(x, 18, 30, s - 36, 120, 18); x.fill();
    x.fillStyle = '#2B2114'; x.font = '700 22px sans-serif'; x.fillText('Contaí', 34, 70);
    x.font = '800 40px sans-serif'; x.fillText('R$ 1.240', 34, 125);
    for (let i = 0; i < 4; i++) { x.fillStyle = '#EEE6CF'; roundRect(x, 18, 172 + i * 62, s - 36, 48, 12); x.fill(); x.fillStyle = ['#93AE95', '#D9A2A6', '#55779B', '#B68655'][i]; x.beginPath(); x.arc(44, 196 + i * 62, 12, 0, TAU); x.fill(); x.fillStyle = '#6E6149'; x.fillRect(66, 190 + i * 62, 90, 10); }
    x.fillStyle = '#2B2114'; roundRect(x, s / 2 - 40, h - 22, 80, 6, 3); x.fill();
  }, { srgb: true, h: 512 });
}
function dialTex(face = '#FFF8EC', ink = '#2B2114') {
  const k = 'dial' + face;
  return TEX[k] ??= canvasTex(128, (x, s) => {
    x.fillStyle = face; x.fillRect(0, 0, s, s); x.translate(s / 2, s / 2);
    x.strokeStyle = ink; x.lineCap = 'round';
    for (let i = 0; i < 12; i++) { x.lineWidth = i % 3 ? 3 : 6; x.beginPath(); const a = i / 12 * TAU; x.moveTo(Math.cos(a) * 44, Math.sin(a) * 44); x.lineTo(Math.cos(a) * 54, Math.sin(a) * 54); x.stroke(); }
    x.lineWidth = 7; x.beginPath(); x.moveTo(0, 0); x.lineTo(24, -18); x.stroke();
    x.lineWidth = 5; x.beginPath(); x.moveTo(0, 0); x.lineTo(-8, -40); x.stroke();
  }, { srgb: true });
}
function flagTex() {
  return TEX.flag ??= canvasTex(512, (x, s, h) => {
    x.fillStyle = COL.butter; x.fillRect(0, 0, s, h);
    x.fillStyle = COL.gold; x.fillRect(0, h - 40, s, 40);
    x.fillStyle = '#2B2114'; x.font = '800 110px "Bricolage Grotesque", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('Contaí', s / 2, h / 2 - 12);
  }, { srgb: true, h: 320 });
}
function badgeTex() {
  return TEX.badge ??= canvasTex(256, (x, s, h) => {
    x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, s, h);
    x.fillStyle = COL.teal; x.fillRect(0, 0, s, 70);
    x.fillStyle = '#FFFFFF'; x.font = '700 30px sans-serif'; x.fillText('Plantão', 22, 48);
    x.fillStyle = COL.butter; x.beginPath(); x.arc(70, 150, 44, 0, TAU); x.fill();
    x.fillStyle = '#3B2A1F'; x.fillRect(56, 138, 7, 12); x.fillRect(78, 138, 7, 12);
    x.fillStyle = '#2B2114'; x.font = '800 34px sans-serif'; x.fillText('PIPO', 130, 150); x.font = '500 20px sans-serif'; x.fillText('Enfermagem', 130, 182);
  }, { srgb: true, h: 256 });
}
function roundRect(x, X, Y, W, H, R) { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath(); }

/* ---------- materiais (compartilhados para manter o GLB enxuto) ---------- */
const MAT = new Map();
function cached(key, mk) { let m = MAT.get(key); if (!m) { m = mk(); m.name = key; MAT.set(key, m); } return m; }
const hexOf = (c) => (c && c.startsWith('#')) ? c : (COL[c] || c || COL.cream);
function vinyl(c, o = {}) {
  const hex = hexOf(c);
  return cached(`vinil_${hex}_${o.r ?? 58}`, () => new THREE.MeshPhysicalMaterial({
    color: hex, roughness: (o.r ?? 58) / 100, metalness: 0, sheen: 0.35, sheenRoughness: 0.75,
    sheenColor: new THREE.Color('#FFF6DD'), clearcoat: 0.08, clearcoatRoughness: 0.6, envMapIntensity: 0.75,
  }));
}
function fabric(c, kind = 'algodao', map = null) {
  const hex = hexOf(c);
  return cached(`tecido_${kind}_${hex}_${map ? map.uuid.slice(0, 6) : ''}`, () => new THREE.MeshPhysicalMaterial({
    color: map ? '#FFFFFF' : hex, map, roughness: 0.9, metalness: 0, sheen: 0.7, sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#FFFFFF').lerp(new THREE.Color(hex), 0.35),
    bumpMap: kind === 'tricô' ? knitTex() : noiseTex(), bumpScale: kind === 'tricô' ? 3 : 1.2, envMapIntensity: 0.5,
  }));
}
function metal(c, r = 0.34) { const hex = hexOf(c); return cached(`metal_${hex}_${r}`, () => new THREE.MeshStandardMaterial({ color: hex, metalness: 0.9, roughness: r, envMapIntensity: 1.05 })); }
function lacquer(c, r = 0.32) { const hex = hexOf(c); return cached(`laca_${hex}_${r}`, () => new THREE.MeshPhysicalMaterial({ color: hex, roughness: r, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.3, envMapIntensity: 0.9 })); }
function rubber(c) { const hex = hexOf(c); return cached(`borracha_${hex}`, () => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.93, metalness: 0, envMapIntensity: 0.4 })); }
function glassM(c, op = 0.3) { const hex = hexOf(c); return cached(`lente_${hex}_${op}`, () => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.06, metalness: 0, transparent: true, opacity: op, depthWrite: false, envMapIntensity: 1.5, clearcoat: 1, clearcoatRoughness: 0.05 })); }
function pearlM() { return cached('perola', () => new THREE.MeshPhysicalMaterial({ color: '#F6EFE6', roughness: 0.28, metalness: 0, iridescence: 0.6, iridescenceIOR: 1.4, sheen: 0.4, sheenColor: new THREE.Color('#FFE9F0'), clearcoat: 0.6, envMapIntensity: 1.1 })); }
function glowM(c, i = 0.6) { const hex = hexOf(c); return cached(`brilho_${hex}_${i}`, () => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: i, roughness: 0.5 })); }
function mapM(map, o = {}) { return cached(`mapa_${map.uuid.slice(0, 8)}_${o.r ?? 60}_${o.e ?? 0}`, () => new THREE.MeshPhysicalMaterial({ map, roughness: (o.r ?? 60) / 100, metalness: 0, emissive: o.e ? '#FFFFFF' : '#000000', emissiveMap: o.e ? map : null, emissiveIntensity: o.e || 0, envMapIntensity: 0.6, sheen: 0.2, transparent: !!o.t })); }

/* ---------- geometria ---------- */
const G = {
  sphere: (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h),
  hemi: (r = 1, w = 40, h = 16, cut = 0.5) => new THREE.SphereGeometry(r, w, h, 0, TAU, 0, Math.PI * cut),
  rbox: (w, h, d, r = 0.02, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)),
  cyl: (rt, rb, h, s = 28, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open),
  torus: (R, r, rs = 12, ts = 40, arc = TAU) => new THREE.TorusGeometry(R, r, rs, ts, arc),
  capsule: (r, l, rs = 14) => new THREE.CapsuleGeometry(r, l, 5, rs),
  cone: (r, h, s = 28) => new THREE.ConeGeometry(r, h, s),
};
function mesh(geo, mat, pos, rot, scl) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2], rot[3] || 'XYZ');
  if (scl !== undefined) { if (typeof scl === 'number') m.scale.setScalar(scl); else m.scale.set(scl[0], scl[1], scl[2]); }
  return m;
}
function grp(name, ...kids) { const g = new THREE.Group(); if (name) g.name = name; kids.flat().forEach((k) => k && g.add(k)); return g; }
function at(obj, pos, rot, scl) { if (pos) obj.position.set(...pos); if (rot) obj.rotation.set(rot[0], rot[1], rot[2], rot[3] || 'XYZ'); if (scl !== undefined) { if (typeof scl === 'number') obj.scale.setScalar(scl); else obj.scale.set(...scl); } return obj; }

// Tubo com raio variável. Com `ref`, a seção fica achatada contra essa direção (alças sobre o corpo).
function sweep(points, radius, o = {}) {
  const { closed = false, segs = 64, radial = 12, sx = 1, sy = 1, ref = null, refAt = null } = o;
  const curve = new THREE.CatmullRomCurve3(points.map((p) => (Array.isArray(p) ? V(p[0], p[1], p[2]) : p)), closed, 'centripetal');
  const rf = typeof radius === 'function' ? radius : () => radius;
  const pos = [], uv = [], idx = [];
  const frames = ref || refAt ? null : curve.computeFrenetFrames(segs, closed);
  const P = V(), T = V(), N = V(), B = V(), R = ref ? V(ref[0], ref[1], ref[2]).normalize() : refAt ? V() : null;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; curve.getPointAt(Math.min(t, 1), P);
    if (refAt) R.copy(refAt(t)).normalize();
    if (R) { curve.getTangentAt(Math.min(t, 1), T); N.crossVectors(T, R); if (N.lengthSq() < 1e-8) N.set(1, 0, 0); N.normalize(); B.crossVectors(N, T).normalize(); }
    else { N.copy(frames.normals[Math.min(i, segs)]); B.copy(frames.binormals[Math.min(i, segs)]).negate(); }
    const r = rf(t);
    for (let j = 0; j <= radial; j++) {
      const v = (j / radial) * TAU, c = Math.cos(v), s = Math.sin(v);
      pos.push(P.x + (N.x * c * sx + B.x * s * sy) * r, P.y + (N.y * c * sx + B.y * s * sy) * r, P.z + (N.z * c * sx + B.z * s * sy) * r);
      uv.push(t * 4, j / radial);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// pontos de um anel em volta da moeda na altura y (seção quase retangular, como o corpo)
function ringPts(y, w, d, n = 56) {
  const pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a); pts.push(V(w * Math.sign(c) * Math.pow(Math.abs(c), 0.55), y, d * Math.sign(s) * Math.pow(Math.abs(s), 0.55))); }
  return pts;
}
function coinRing(y, mw = 0.05, md = 0.06) { return ringPts(y, Math.sqrt(Math.max(0.02, 1 - y * y)) + mw, 0.21 + md); }
function extrude(shape, depth, bevel = 0.01, o = {}) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: o.bt ?? bevel, bevelSize: bevel, bevelSegments: o.bs ?? 3, curveSegments: o.cs ?? 32, steps: 1 });
  g.translate(0, 0, -depth / 2); return g;
}
function lathe(points, segs = 40) { return new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(p[0], p[1])), segs); }
function shapeRoundRect(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
function shapeCircle(r) { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, TAU, false); return s; }
function shapeHeart(sz) {
  const s = new THREE.Shape(), k = sz;
  s.moveTo(0, -0.9 * k); s.bezierCurveTo(-0.35 * k, -0.55 * k, -1 * k, -0.2 * k, -0.95 * k, 0.3 * k); s.bezierCurveTo(-0.9 * k, 0.8 * k, -0.25 * k, 0.95 * k, 0, 0.45 * k);
  s.bezierCurveTo(0.25 * k, 0.95 * k, 0.9 * k, 0.8 * k, 0.95 * k, 0.3 * k); s.bezierCurveTo(1 * k, -0.2 * k, 0.35 * k, -0.55 * k, 0, -0.9 * k); return s;
}
function shapeStar(R, r, n = 5) { const s = new THREE.Shape(); for (let k = 0; k < n * 2; k++) { const a = Math.PI / 2 + (k * Math.PI) / n, rr = k % 2 ? r : R; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; k ? s.lineTo(x, y) : s.moveTo(x, y); } s.closePath(); return s; }

// superfície da frente (moeda e, se houver, roupa) para apoiar colares e alças
function coinFrontZ(x, y) {
  const r = Math.hypot(x, y);
  if (r <= K.faceR) return K.faceZ;
  if (r <= K.rimTop) return K.faceZ + (K.rimZ - K.faceZ) * smooth((r - K.faceR) / (K.rimTop - K.faceR));
  if (r >= 1) return 0;
  const u = (r - K.rimTop) / (1 - K.rimTop); return K.rimZ * Math.pow(1 - Math.pow(u, 2.6), 1 / 2.6);
}
const CLOTH = { top: { R: 0.95, depth: 0.3, bevel: 0.09, bt: 0.075, neck0: -0.47 }, outer: { R: 0.985, depth: 0.36, bevel: 0.09, bt: 0.075, neck0: -0.56 } };
for (const c of Object.values(CLOTH)) { c.th = (5 * Math.PI) / 180; c.xs = c.R * Math.cos(c.th); c.ys = c.R * Math.sin(c.th); c.zf = c.depth / 2 + c.bt; }
const neckY = (c, x) => c.neck0 + (c.ys - c.neck0) * Math.pow(Math.min(1, Math.abs(x) / c.xs), 2);
function clothFrontZ(x, y, c) {
  const R = c.R + c.bevel, zf = c.depth / 2 + c.bt, r = Math.hypot(x, y);
  if (r > R || y > neckY(c, x) + c.bevel) return 0;
  const edge = c.R; if (r < edge) return zf; const u = (r - edge) / c.bevel; return zf * Math.sqrt(Math.max(0, 1 - u * u));
}
const RIDGES = [-0.6, -0.8];
// lapelas e golas dos casacos abertos (jeans, blazer, jaleco), na frente: colares e alças passam por cima
const LAPEL = [[0.1, -0.4], [0.43, -0.3], [0.37, -0.53], [0.14, -0.9]];
function inPoly(x, y, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; }
function surfaceZ(x, y, ctx = {}, back = false) {
  let z = coinFrontZ(x, y);
  if (ctx.top) z = Math.max(z, clothFrontZ(x, y, CLOTH.top));
  // casaco aberto: vão só na frente (as costas são fechadas)
  if (ctx.outer && !(!back && ctx.outerOpen && Math.abs(x) < 0.13)) z = Math.max(z, clothFrontZ(x, y, CLOTH.outer));
  if (ctx.outerOpen && !back && inPoly(Math.abs(x), y, LAPEL)) z = Math.max(z, CLOTH.outer.zf + 0.035);
  // gomos da puffer e do colete: tubos que dão a volta no corpo (mesma conta do modelo)
  if (ctx.outer && ctx.ridge) for (const yc of RIDGES) {
    const dy = y - yc, rr = ctx.ridge; if (Math.abs(dy) >= rr) continue;
    const C = CLOTH.outer, w = Math.sqrt(Math.max(0.05, (C.R + C.bevel) ** 2 - yc * yc)) - 0.02, k = Math.abs(x) / w; if (k >= 1) continue;
    const c = Math.pow(k, 1 / 0.55), zr = C.zf * Math.pow(Math.sqrt(1 - c * c), 0.55);
    z = Math.max(z, zr + Math.sqrt(rr * rr - dy * dy));
  }
  return z;
}
/* ---------- caminhos que contornam o corpo vestido (colares, alças, cordões) ---------- */
/** Altura do capuz deitado nas costas (borda enrolada e o capuz), mesma conta do modelo. */
function hoodBackZ(x, y, ctx) {
  const back = ctx.outer ? CLOTH.outer.zf : CLOTH.top.zf, rim = neckY(CLOTH.top, x) + CLOTH.top.bevel * 0.8, ax = Math.abs(x);
  let z = 0;
  if (ax < 0.88) { const dy = y - rim; if (Math.abs(dy) < 0.075) z = back + 0.02 + (ax > 0.7 ? -0.02 : 0) + Math.sqrt(0.075 ** 2 - dy * dy); }
  const top = rim - 0.02, bot = -0.78, W = 0.56;
  if (ax < W && y < top && y > bot) {
    const v = (top - y) / (top - bot), ex = (x / W) ** 2 + ((y - top) / (bot - top)) ** 2;
    if (ex < 1.05) z = Math.max(z, back + 0.02 + 0.07 + 0.05 * Math.max(0, 1 - (x / W) ** 2) * Math.sqrt(Math.max(0, 4 * v * (1 - v))));
  }
  return z;
}
/** Frente (lado 1) ou costas (lado -1) do corpo vestido em (x, y): moeda, roupa, gomos e, nas costas, o capuz. */
function dressedZ(x, y, ctx, side = 1) {
  const z = surfaceZ(x, y, ctx, side < 0);
  return side < 0 && ctx.hood ? Math.max(z, hoodBackZ(x, y, ctx)) : z;
}
/** Raio do contorno do corpo vestido na direção (cx, cy), até onde a frente ou as costas ainda têm altura `a`. */
function dressedEdge(cx, cy, a, ctx) {
  const h = (r) => Math.max(dressedZ(r * cx, r * cy, ctx, 1), dressedZ(r * cx, r * cy, ctx, -1));
  let hi = 1.3, lo = 0;
  for (let r = 1.26; r > 0.2; r -= 0.04) { if (h(r) >= a) { lo = r; break; } hi = r; }
  if (!lo) return 0;
  for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (h(m) >= a) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
/** Empurra um ponto para fora do corpo vestido, deixando uma folga `lift` (pelo lado mais curto). */
function clearPoint(p, lift, ctx) {
  const r = Math.hypot(p.x, p.y) || 1e-6, side = p.z >= 0 ? 1 : -1, a = Math.abs(p.z);
  const h = dressedZ(p.x, p.y, ctx, side) + lift; if (a >= h) return p;
  const e = dressedEdge(p.x / r, p.y / r, a, ctx) + lift; if (r >= e) return p;
  if (h - a <= e - r) p.z = side * h; else { p.x *= e / r; p.y *= e / r; }
  return p;
}
/**
 * Caminho apoiado no corpo vestido. Cada nó é [x, y, lado] (1 = frente, -1 = costas, apoiado na
 * superfície), { over: [x, y] } (passa por cima do ombro, por fora da borda, de um lado para o
 * outro) ou { p: [x, y, z], n: [nx, ny, nz] } (ponto solto, como a argola de uma bolsa).
 * Devolve pontos densos já afastados do corpo e a normal de cada um (para a alça deitar certinho).
 */
function bodyPath(knots, lift, ctx, { closed = false, n = 120 } = {}) {
  const P = [], N = [];
  const sideOf = (k) => (Array.isArray(k) ? k[2] : k.p ? Math.sign(k.p[2]) || 1 : 0);
  knots.forEach((k, i) => {
    if (Array.isArray(k)) { const [x, y, sd] = k; P.push(V(x, y, sd * (dressedZ(x, y, ctx, sd) + lift))); N.push(V(0, 0, sd)); return; }
    if (k.p) { P.push(V(...k.p)); N.push(V(...k.n)); return; }
    // por cima do ombro: meia elipse em volta da borda, do lado de onde vem para o lado para onde vai
    const prev = knots[(i - 1 + knots.length) % knots.length], from = sideOf(prev) || 1;
    const [x, y] = k.over, r0 = Math.hypot(x, y), cx = x / r0, cy = y / r0;
    const zF = dressedZ(x, y, ctx, from) + lift, zT = dressedZ(x, y, ctx, -from) + lift, er = Math.max(dressedEdge(cx, cy, 0.02, ctx), r0) + lift;
    for (let j = 1; j < 8; j++) {
      const f = (j / 8) * Math.PI, c = Math.cos(f), sn = Math.sin(f), zm = c >= 0 ? zF : zT, rr = r0 + (er - r0) * sn;
      P.push(V(cx * rr, cy * rr, from * c * zm));
      const nr = sn / Math.max(0.02, er - r0), nz = (from * c) / zm; N.push(V(cx * nr, cy * nr, nz).normalize());
    }
  });
  const curve = new THREE.CatmullRomCurve3(P, closed, 'centripetal'), K = P.length, pts = [], nrm = [];
  for (let i = 0; i <= n; i++) {
    const u = closed ? i / (n + 1) : i / n, t = curve.getUtoTmapping(u), f = t * (closed ? K : K - 1), a = Math.floor(f) % K, b = (a + 1) % K;
    const q = clearPoint(curve.getPointAt(u), lift, ctx);
    pts.push(q); nrm.push(N[a].clone().lerp(N[closed ? b : Math.min(b, K - 1)], f - Math.floor(f)).normalize());
  }
  // alisa as dobrinhas que o afastamento deixa (onde a alça sobe do peito para o ombro) e afasta de novo
  const M = pts.length, tmp = pts.map((q) => q.clone()), tn = nrm.map((q) => q.clone());
  for (let it = 0; it < 4; it++) {
    for (let i = 0; i < M; i++) {
      const ia = closed ? (i - 1 + M) % M : Math.max(0, i - 1), ib = closed ? (i + 1) % M : Math.min(M - 1, i + 1);
      if (!closed && (i === 0 || i === M - 1)) { tmp[i].copy(pts[i]); tn[i].copy(nrm[i]); continue; }
      tmp[i].copy(pts[ia]).add(pts[ib]).addScaledVector(pts[i], 2).multiplyScalar(0.25);
      tn[i].copy(nrm[ia]).add(nrm[ib]).addScaledVector(nrm[i], 2).normalize();
    }
    for (let i = 0; i < M; i++) { pts[i].copy(clearPoint(tmp[i], lift, ctx)); nrm[i].copy(tn[i]); }
  }
  return { pts, nrm, refAt: (u) => nrm[Math.min(nrm.length - 1, Math.round(u * (nrm.length - 1)))] };
}
// caminho 2D projetado na frente do corpo, com volta por trás da moeda
function frontPath(pts2d, lift, ctx, n = 80, wrapBack = null) {
  const curve = new THREE.SplineCurve(pts2d.map((p) => new THREE.Vector2(p[0], p[1])));
  const out = [];
  for (let i = 0; i <= n; i++) { const p = curve.getPoint(i / n); out.push(V(p.x, p.y, surfaceZ(p.x, p.y, ctx) + lift)); }
  if (wrapBack) wrapBack.forEach((p) => out.push(V(...p)));
  return out;
}

/* ============================================================
   Rosto: parâmetros e desenho
   ============================================================ */
const FACE0 = {
  eyeOpenL: 1, eyeOpenR: 1, eyeScale: 1, eyeSmile: 0, lidL: 0, lidR: 0, lidTilt: 0,
  lookX: 0, lookY: 0, shine: 1, watery: 0, tear: 0,
  browYL: 0, browYR: 0, browAngL: 0, browAngR: 0, browCurve: 0.3, browThick: 1,
  mouthCurve: 0.25, mouthOpen: 0, mouthWidth: 1, mouthSkew: 0, mouthRound: 0, mouthWave: 0, tongue: 0,
  blush: 0.35, sweat: 0, eyeType: 'oval',
};
const FACE_NUM = Object.keys(FACE0).filter((k) => typeof FACE0[k] === 'number');
const INK = '#3B2A1F';

function drawFace(ctx, tctx, f, S, time) {
  const R = K.decalR, X = (x) => (x / R * 0.5 + 0.5) * S, Y = (y) => (0.5 - y / R * 0.5) * S, L = (u) => (u / R) * 0.5 * S;
  ctx.clearRect(0, 0, S, S);
  // bochechas
  if (f.blush > 0.01) for (const s of [-1, 1]) {
    const cx = X(s * 0.47), cy = Y(-0.05), g = ctx.createRadialGradient(cx, cy, 0, cx, cy, L(0.11));
    g.addColorStop(0, `rgba(236,143,117,${0.42 * f.blush})`); g.addColorStop(1, 'rgba(236,143,117,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, L(0.12), L(0.075), 0, 0, TAU); ctx.fill();
  }
  // olhos
  for (const s of [-1, 1]) {
    const open = s < 0 ? f.eyeOpenL : f.eyeOpenR, lid = s < 0 ? f.lidL : f.lidR;
    const cx = s * K.eyeX + f.lookX * 0.035, cy = K.eyeY + f.lookY * 0.03;
    const rx = 0.058 * f.eyeScale, ryF = 0.083 * f.eyeScale;
    if (f.eyeType === 'heart') { heart(ctx, X(cx), Y(cy), L(0.07 * f.eyeScale * (0.92 + 0.08 * Math.sin(time * 6))), '#C9566A'); continue; }
    if (f.eyeType === 'star') { starPath(ctx, X(cx), Y(cy), L(0.085), L(0.038)); ctx.fillStyle = INK; ctx.fill(); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(X(cx + 0.018), Y(cy + 0.03), L(0.013), 0, TAU); ctx.fill(); continue; }
    if (open < 0.14) {
      ctx.strokeStyle = INK; ctx.lineWidth = L(0.026); ctx.lineCap = 'round'; ctx.beginPath();
      const bend = -0.045 + f.eyeSmile * 0.09;
      ctx.moveTo(X(cx - rx * 1.1), Y(cy)); ctx.quadraticCurveTo(X(cx), Y(cy + bend), X(cx + rx * 1.1), Y(cy)); ctx.stroke();
      continue;
    }
    const ry = ryF * clamp(open, 0, 1.4);
    tctx.globalCompositeOperation = 'source-over'; tctx.clearRect(0, 0, S, S);
    tctx.fillStyle = INK; tctx.beginPath(); tctx.ellipse(X(cx), Y(cy), L(rx), L(ry), 0, 0, TAU); tctx.fill();
    tctx.globalCompositeOperation = 'destination-out';
    if (f.eyeSmile > 0.01) { const cyc = cy - ry * (2.4 - 1.65 * f.eyeSmile); tctx.beginPath(); tctx.ellipse(X(cx), Y(cyc), L(rx * 1.4), L(ry * 1.32), 0, 0, TAU); tctx.fill(); }
    if (lid > 0.01) {
      const y0 = cy + ry - 2 * ry * lid * 0.88, k = f.lidTilt * 0.6, x0 = cx - rx * 2, x1 = cx + rx * 2;
      tctx.beginPath(); tctx.moveTo(X(x0), Y(y0 + s * k * (x0 - cx))); tctx.lineTo(X(x1), Y(y0 + s * k * (x1 - cx))); tctx.lineTo(X(x1), Y(cy + ry * 3)); tctx.lineTo(X(x0), Y(cy + ry * 3)); tctx.closePath(); tctx.fill();
    }
    tctx.globalCompositeOperation = 'source-atop';
    if (f.watery > 0.01) { tctx.fillStyle = `rgba(160,205,232,${0.6 * f.watery})`; tctx.beginPath(); tctx.ellipse(X(cx), Y(cy - ry * 0.62), L(rx * 0.85), L(ry * 0.42), 0, 0, TAU); tctx.fill(); }
    tctx.fillStyle = '#FFFFFF';
    tctx.beginPath(); tctx.arc(X(cx + rx * 0.34), Y(cy + ry * 0.4), L(0.016 * f.shine * f.eyeScale), 0, TAU); tctx.fill();
    if (f.shine > 1.15 || f.watery > 0.3) { tctx.beginPath(); tctx.arc(X(cx - rx * 0.32), Y(cy - ry * 0.25), L(0.008 * f.shine), 0, TAU); tctx.fill(); }
    ctx.drawImage(tctx.canvas, 0, 0);
  }
  // sobrancelhas
  ctx.strokeStyle = INK; ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    const yo = s < 0 ? f.browYL : f.browYR, ang = s < 0 ? f.browAngL : f.browAngR;
    const bx = s * K.eyeX + f.lookX * 0.025, by = K.browY + yo + f.lookY * 0.015, hl = 0.075;
    const xi = bx - s * hl, xo = bx + s * hl, yi = by + ang * 0.045, yO = by - ang * 0.03;
    ctx.lineWidth = L(0.03 * f.browThick); ctx.beginPath(); ctx.moveTo(X(xi), Y(yi)); ctx.quadraticCurveTo(X(bx), Y((yi + yO) / 2 + f.browCurve * 0.03), X(xo), Y(yO)); ctx.stroke();
  }
  // boca
  const my = K.mouthY + f.lookY * 0.01, mx = f.lookX * 0.015, w = 0.1 * f.mouthWidth, c = f.mouthCurve;
  const cy = my + c * 0.03, yl = cy - f.mouthSkew * 0.025, yr = cy + f.mouthSkew * 0.035, xl = mx - w, xr = mx + w;
  ctx.lineWidth = L(0.028); ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  if (f.mouthOpen < 0.06) {
    ctx.beginPath(); ctx.moveTo(X(xl), Y(yl));
    if (f.mouthWave > 0.05) {
      const n = 24; for (let i = 1; i <= n; i++) { const t = i / n, x = lerp(xl, xr, t); const base = lerp(yl, yr, t) - c * 0.075 * 4 * t * (1 - t) * 1.0; ctx.lineTo(X(x), Y(base + Math.sin(t * TAU * 1.5) * 0.014 * f.mouthWave)); }
    } else ctx.quadraticCurveTo(X(mx + f.mouthSkew * 0.02), Y(my - c * 0.075), X(xr), Y(yr));
    ctx.stroke();
    if (f.tongue > 0.5) { ctx.fillStyle = COL.tongue; ctx.beginPath(); ctx.ellipse(X(mx + 0.025), Y(my - c * 0.04 - 0.035), L(0.04), L(0.038), 0, 0, Math.PI); ctx.fill(); }
  } else {
    const o = f.mouthOpen, topY = my - c * 0.045 + f.mouthRound * o * 0.11, botY = my - c * 0.075 - o * 0.17;
    ctx.beginPath(); ctx.moveTo(X(xl), Y(yl)); ctx.quadraticCurveTo(X(mx), Y(topY), X(xr), Y(yr)); ctx.quadraticCurveTo(X(mx), Y(botY), X(xl), Y(yl)); ctx.closePath();
    ctx.fillStyle = '#4A2A20'; ctx.fill(); ctx.stroke();
    if (f.tongue > 0.05) { ctx.save(); ctx.clip(); ctx.fillStyle = COL.tongue; ctx.beginPath(); ctx.ellipse(X(mx), Y((botY + my) / 2 - o * 0.03), L(w * 0.62), L(0.05 + o * 0.03), 0, 0, TAU); ctx.fill(); ctx.restore(); }
  }
  // suor e lágrima
  if (f.sweat > 0.02) drop(ctx, X(0.5), Y(0.4), L(0.05), f.sweat);
  if (f.tear > 0.02) for (const s of [-1, 1]) { const ph = (time * 0.45 + (s > 0 ? 0.5 : 0)) % 1; drop(ctx, X(s * (K.eyeX + 0.05)), Y(K.eyeY - 0.09 - ph * 0.09), L(0.032), f.tear * (1 - ph * 0.6)); }

  function heart(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.moveTo(x, y + r * 0.9); c.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.7, y - r * 1.2, x, y - r * 0.45); c.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.4, y - r * 0.1, x, y + r * 0.9); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(x - r * 0.42, y - r * 0.42, r * 0.17, 0, TAU); c.fill(); }
  function starPath(c, x, y, Ro, ri) { c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? ri : Ro; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); }
  function drop(c, x, y, r, a) { c.fillStyle = `rgba(156,203,230,${0.95 * a})`; c.beginPath(); c.moveTo(x, y - r * 1.5); c.bezierCurveTo(x + r * 0.9, y - r * 0.2, x + r, y + r, x, y + r); c.bezierCurveTo(x - r, y + r, x - r * 0.9, y - r * 0.2, x, y - r * 1.5); c.fill(); c.fillStyle = `rgba(255,255,255,${0.8 * a})`; c.beginPath(); c.arc(x - r * 0.3, y + r * 0.2, r * 0.22, 0, TAU); c.fill(); }
}

/* ============================================================
   O personagem: modelo-base, rig por IK e encaixes
   ============================================================ */
const LIMB = {};
function limbGeos() {
  if (LIMB.upper) return LIMB;
  LIMB.upper = new THREE.CylinderGeometry(K.armR, K.armR, 1, 20, 1, true).translate(0, -0.5, 0);
  LIMB.armCap = new THREE.SphereGeometry(K.armR, 20, 14);
  LIMB.thigh = new THREE.CapsuleGeometry(K.legR, K.thigh, 10, 22).translate(0, -K.thigh / 2, 0);
  LIMB.shin = new THREE.CylinderGeometry(K.legR, K.legR, K.shin, 22, 1, true).translate(0, -K.shin / 2, 0);
  LIMB.palm = new THREE.SphereGeometry(1, 24, 18);
  LIMB.hand = new RoundedBoxGeometry(0.074, 0.118, 0.124, 6, 0.036);
  LIMB.prox = new THREE.CapsuleGeometry(0.0195, 0.042, 8, 16).translate(0, 0.021, 0);
  LIMB.dist = new THREE.CapsuleGeometry(0.0195, 0.03, 8, 16).translate(0, 0.015, 0);
  LIMB.tprox = new THREE.CapsuleGeometry(0.022, 0.036, 8, 16).translate(0, 0.018, 0);
  LIMB.tdist = new THREE.CapsuleGeometry(0.022, 0.026, 8, 16).translate(0, 0.013, 0);
  LIMB.foot = new THREE.SphereGeometry(1, 24, 16);
  return LIMB;
}
function coinGeometry() {
  const p = [];
  for (let i = 0; i <= 8; i++) p.push([(K.faceR * i) / 8, K.faceZ]);
  p.push([0.765, 0.1515], [0.785, 0.157], [0.805, 0.167], [0.825, 0.181], [0.842, 0.194], [0.853, 0.203], [K.rimTop, K.rimZ]);
  const n = 2.6, a = 1 - K.rimTop, b = K.rimZ;
  for (let i = 1; i <= 18; i++) { const th = (Math.PI / 2) * (1 - i / 18); p.push([K.rimTop + a * Math.pow(Math.cos(th), 2 / n), b * Math.pow(Math.sin(th), 2 / n)]); }
  const front = p.slice(); for (let i = front.length - 2; i >= 0; i--) p.push([front[i][0], -front[i][1]]);
  p.reverse();
  const g = new THREE.LatheGeometry(p.map(([r, z]) => new THREE.Vector2(Math.max(r, 1e-4), z)), 128);
  g.rotateX(Math.PI / 2);
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3), cA = new THREE.Color(COL.butter), cB = new THREE.Color(COL.gold), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const r = Math.hypot(pos.getX(i), pos.getY(i)); c.copy(cA).lerp(cB, smoothstep(0.76, 0.93, r) * 0.6); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
let COIN_GEO = null;
const bodyMat = () => cached('pipo_corpo', () => new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', vertexColors: true, roughness: 0.6, metalness: 0, sheen: 0.4, sheenRoughness: 0.75, sheenColor: new THREE.Color('#FFF1C9'), clearcoat: 0.08, clearcoatRoughness: 0.65, envMapIntensity: 0.75 }));
const limbMat = () => cached('pipo_membros', () => new THREE.MeshPhysicalMaterial({ color: '#F1C460', roughness: 0.6, metalness: 0, sheen: 0.4, sheenRoughness: 0.75, sheenColor: new THREE.Color('#FFF1C9'), clearcoat: 0.08, clearcoatRoughness: 0.65, envMapIntensity: 0.75 }));

const SLOTS = ['head', 'clip', 'ears', 'eyes', 'top', 'outer', 'scarf', 'neck', 'brooch', 'watch', 'bracelet', 'ring', 'feet', 'bag', 'hand'];
const emptyLook = () => Object.fromEntries(SLOTS.map((s) => [s, null]));

/** Braço vestido: quanto a manga pode afundar na roupa (fração do raio), quanto do ombro fica escondido, trecho livre junto ao ombro e afastamento máximo do punho. */
const ARMFIT = { kappa: 0.35, hide: 0.3, skip: 0.2, maxB: 0.24, maxObs: 0.4 };
const _b = Array.from({ length: 18 }, () => V()), _bm = new THREE.Matrix4();
const _a = Array.from({ length: 8 }, () => V()), _aq = Array.from({ length: 8 }, () => ({ pz: 0, pr: 0, sz: 1, u: 0 }));
function armState() { return { t: V(), pole: V(), shape: 'round', hrot: V(), hrotW: 0, fix: 0 }; }
function legState() { return { t: V(), pole: V(), yaw: 0, pitch: 0 }; }
function rigState() { return { body: { y: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1 }, arms: { L: armState(), R: armState() }, legs: { L: legState(), R: legState() } }; }
function copyArm(dst, src) { dst.t.set(src.t[0], src.t[1], src.t[2]); dst.pole.set(src.pole[0], src.pole[1], src.pole[2]); dst.shape = src.shape || 'round'; dst.fix = src.fix ? 1 : 0; if (src.hrot) { dst.hrot.set(src.hrot[0], src.hrot[1], src.hrot[2]); dst.hrotW = 1; } else dst.hrotW = 0; }
function copyLeg(dst, src) { dst.t.set(src.t[0], src.t[1], src.t[2]); dst.pole.set(src.pole[0], src.pole[1], src.pole[2]); dst.yaw = src.yaw || 0; dst.pitch = src.pitch || 0; }
function mixFace(dst, part, w) { for (const k in part) { if (typeof part[k] === 'number') dst[k] = lerp(dst[k], part[k], w); else if (w > 0.5) dst[k] = part[k]; } }

const _v = Array.from({ length: 12 }, () => V()), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _m4 = new THREE.Matrix4();
function solveIK(S, T, a, b, poleDir, E, W) {
  const u = _v[0].subVectors(T, S); let dist = u.length() || 1e-4; u.divideScalar(dist);
  dist = clamp(dist, Math.abs(a - b) + 0.02, (a + b) * 0.998);
  const cosA = clamp((a * a + dist * dist - b * b) / (2 * a * dist), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  const p = _v[1].copy(poleDir).addScaledVector(u, -poleDir.dot(u));
  if (p.lengthSq() < 1e-8) p.set(0, 0, 1).addScaledVector(u, -u.z);
  p.normalize();
  E.copy(S).addScaledVector(u, a * cosA).addScaledVector(p, a * sinA);
  W.copy(S).addScaledVector(u, dist);
}
function basisQuat(yAxis, zHint, q) {
  const y = _v[2].copy(yAxis).normalize(), z = _v[3].copy(zHint).addScaledVector(y, -zHint.dot(y));
  if (z.lengthSq() < 1e-6) z.set(1, 0, 0).addScaledVector(y, -y.x);
  z.normalize(); const x = _v[4].crossVectors(y, z).normalize(); _m4.makeBasis(x, y, z); return q.setFromRotationMatrix(_m4);
}
function setShadow(o, cast = true) { o.traverse((m) => { if (m.isMesh) { const tr = m.material && m.material.transparent; m.castShadow = cast && !tr; m.receiveShadow = !tr; } }); }

class Pipo {
  constructor({ faceSize = 640 } = {}) {
    limbGeos();
    COIN_GEO ??= coinGeometry();
    this.root = grp('Pipo');
    this.body = grp('Pipo_Body'); this.body.rotation.order = 'YXZ'; this.root.add(this.body);
    this.bodyMaterial = bodyMat().clone(); this.limbMaterial = limbMat().clone();
    this.coinGeo = COIN_GEO.clone(); this.metalKey = '';
    this.coin = mesh(this.coinGeo, this.bodyMaterial); this.coin.name = 'Pipo_Coin'; this.body.add(this.coin);
    // rosto
    this.faceS = faceSize; this.faceCanvas = makeCanvas(faceSize); this.faceCtx = this.faceCanvas.getContext('2d');
    this.tmpCanvas = makeCanvas(faceSize); this.tmpCtx = this.tmpCanvas.getContext('2d');
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas); this.faceTex.colorSpace = THREE.SRGBColorSpace; this.faceTex.anisotropy = 4;
    const fm = new THREE.MeshStandardMaterial({ map: this.faceTex, transparent: true, roughness: 0.42, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, envMapIntensity: 0.8 });
    fm.name = 'pipo_rosto';
    this.faceMesh = mesh(new THREE.CircleGeometry(K.decalR, 72), fm, [0, 0, K.faceZ + 0.0015]); this.faceMesh.name = 'Pipo_Face';
    this.body.add(this.faceMesh);
    // âncoras
    this.anchors = {};
    for (const [n, p] of Object.entries({ head: [0, 0.92, 0], ears: [0, 0.12, 0], eyes: [0, K.eyeY, 0.2], neck: [0, -0.4, 0.2], chest: [0, -0.6, 0.22], back: [0, 0, -0.22], waist: [0, -0.74, 0] })) {
      const a = new THREE.Object3D(); a.name = 'anchor_' + n; a.position.set(...p); this.body.add(a); this.anchors[n] = a;
    }
    this.arms = { L: this.makeArm('L'), R: this.makeArm('R') };
    this.legs = { L: this.makeLeg('L'), R: this.makeLeg('R') };
    this.cur = rigState(); this.goal = rigState();
    this.face = { ...FACE0 }; this.faceGoal = { ...FACE0 }; this.faceDrawn = null;
    this.look = emptyLook(); this.mounted = {}; this.poseRecs = [];
    this.emotion = 'neutro'; this.poseId = 'neutral'; this.posePropsFor = null;
    this.over = { eyes: null, brows: null, mouth: null };
    this.time = 0; this.loopT = 0; this.action = null; this.blink = { t: 0, next: 2.2, p: -1 };
    this.reduced = false; this.holdSide = null;
    setShadow(this.root);
    this.faceMesh.castShadow = false;
    this.snap();
  }
  makeArm(side) {
    const s = side === 'R' ? 1 : -1, m = this.limbMaterial;
    // braço reto: o tubo estica do ombro até o punho; `fore` é um referencial preso ao punho (relógio, punho da manga)
    const upper = grp(`Arm_${side}`), tube = mesh(LIMB.upper, m), cap = mesh(LIMB.armCap, m);
    tube.name = `Arm_${side}_Tube`; upper.add(tube, mesh(LIMB.armCap, m), cap);
    const fore = grp(`Arm_${side}_Wrist`);
    const wrist = new THREE.Object3D(); wrist.name = `anchor_wrist_${side}`; wrist.position.y = -K.fore + 0.075; fore.add(wrist);
    const hand = this.makeHand(side, m);
    this.root.add(upper, fore, hand);
    return { s, side, upper, fore, hand, wrist, tube, cap, len: 0.6, S: V(), T: V(), P: V(), E: V(), W: V(), offS: V(), offT: V() };
  }
  makeLeg(side) {
    const s = side === 'R' ? 1 : -1, m = this.limbMaterial;
    const thigh = mesh(LIMB.thigh, m); thigh.name = `Leg_${side}_Thigh`;
    const shin = mesh(LIMB.shin, m); shin.name = `Leg_${side}_Shin`;
    const foot = grp(`Foot_${side}`); foot.rotation.order = 'YXZ';
    const bare = mesh(LIMB.foot, m, [0, -0.028, 0.04], null, [0.1, 0.072, 0.15]); bare.name = `Foot_${side}_Base`; foot.add(bare);
    this.root.add(thigh, shin, foot);
    return { s, side, thigh, shin, foot, bare, H: V(), T: V(), P: V(), Kp: V(), A: V() };
  }
  /* Mão de desenho com dedão e três dedos, cada um com duas articulações.
     Referencial da mão: +Y aponta para os dedos, +X é o lado da palma, +Z é o lado do dedão. */
  makeHand(side, m) {
    const hand = grp(`Hand_${side}`); hand.scale.set(side === 'L' ? -HAND_S : HAND_S, HAND_S, HAND_S);
    const palm = mesh(LIMB.hand, m, [0.004, 0.058, 0]); palm.name = `Hand_${side}_Palm`; hand.add(palm);
    const fingers = [0.0405, 0, -0.0405].map((z, i) => {
      const base = grp(`Finger_${side}_${i}`); base.position.set(0.004, 0.1, z);
      const p1 = grp(null, mesh(LIMB.prox, m)), p2 = grp(null, mesh(LIMB.dist, m)); p2.position.y = 0.042; p1.add(p2); base.add(p1);
      hand.add(base); return { base, p1, p2 };
    });
    const ring = new THREE.Object3D(); ring.name = `anchor_ring_${side}`; ring.position.y = 0.022; fingers[0].p1.add(ring);
    const tb = grp(`Thumb_${side}`); tb.position.set(0.012, 0.04, 0.048);
    const t1 = grp(null, mesh(LIMB.tprox, m)), t2 = grp(null, mesh(LIMB.tdist, m)); t2.position.y = 0.036; t1.add(t2); tb.add(t1); hand.add(tb);
    const grip = new THREE.Object3D(); grip.name = `anchor_grip_${side}`; grip.position.set(0.07, 0.08, 0); hand.add(grip);
    hand.userData = { fingers, tb, t1, t2, ring, cur: null };
    return hand;
  }
  // curvatura [proximal, distal] de cada dedo, abertura, e dedão [inclinação, dobra]
  poseHand(hand, shape, k) {
    const H = HAND_SHAPES[shape] || HAND_SHAPES.round, u = hand.userData;
    const tgt = [...H.f.flat(), H.spread, H.thumb[0], H.thumb[1]];
    if (!u.cur || k >= 1) u.cur = tgt.slice(); else for (let i = 0; i < tgt.length; i++) u.cur[i] += (tgt[i] - u.cur[i]) * k;
    const c = u.cur, wig = H.wig && !this.reduced ? H.wig : null;
    u.fingers.forEach((f, i) => {
      const w = wig && (wig[2] === undefined || wig[2].includes(i)) ? wig[0] * Math.max(0, Math.sin(this.time * wig[1] + i * 1.3)) : 0;
      f.base.rotation.set((1 - i) * c[6], 0, 0); f.p1.rotation.z = -(c[i * 2] + w); f.p2.rotation.z = -(c[i * 2 + 1] + w * 0.8);
    });
    u.tb.rotation.set(c[7], 0, -0.25); u.t1.rotation.z = -c[8]; u.t2.rotation.z = -c[8] * 0.8;
  }

  /* ---------- cor da moeda (bronze, prata, ouro...) ---------- */
  setMetal(spec) {
    const key = spec.face + spec.rim + spec.limb; if (this.metalKey === key) return; this.metalKey = key;
    const pos = this.coinGeo.attributes.position, col = this.coinGeo.attributes.color, a = new THREE.Color(spec.face), b = new THREE.Color(spec.rim), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { const r = Math.hypot(pos.getX(i), pos.getY(i)); c.copy(a).lerp(b, smoothstep(0.76, 0.93, r) * 0.6); col.setXYZ(i, c.r, c.g, c.b); }
    col.needsUpdate = true;
    this.limbMaterial.color.set(spec.limb); this.limbMaterial.sheenColor.set(spec.sheen); this.bodyMaterial.sheenColor.set(spec.sheen);
  }
  /** 'head': só a moeda e o que está preso nela (logo, ícone, aba); 'full': corpo inteiro. */
  setCrop(crop) { this.crop = crop; }
  dispose() { this.coinGeo.dispose(); this.faceTex.dispose(); this.bodyMaterial.dispose(); this.limbMaterial.dispose(); this.faceMesh.material.dispose(); this.faceMesh.geometry.dispose(); }

  /* ---------- visual (encaixes) ---------- */
  surfaceCtx() {
    const top = this.look.top && !this.hiddenSlots().has('top') && ITEMS[this.look.top.id];
    // a capa não veste o corpo: colares e alças continuam apoiados na roupa de baixo
    const o = this.look.outer && ITEMS[this.look.outer.id], shell = !!(o && o.shell !== false);
    return { top: !!top, outer: shell, outerOpen: !!(shell && o.open), hood: !!(top && top.hood), ridge: (shell && o.bulk) || 0 };
  }
  hiddenSlots() { const h = new Set(); for (const s of SLOTS) { const it = this.look[s] && ITEMS[this.look[s].id]; if (it && it.hides) it.hides.forEach((x) => h.add(x)); } return h; }
  setLook(look, force = false) {
    const prevCtx = JSON.stringify(this.surfaceCtx());
    const next = { ...emptyLook(), ...look };
    const changed = [];
    for (const s of SLOTS) { const a = this.look[s], b = next[s]; if (force || (a?.id || '') + (a?.color || '') !== (b?.id || '') + (b?.color || '')) changed.push(s); }
    this.look = next;
    const ctxChanged = JSON.stringify(this.surfaceCtx()) !== prevCtx;
    const deps = ctxChanged ? ['top', 'neck', 'brooch', 'bag', 'scarf'] : [];
    for (const s of new Set([...changed, ...deps])) { this.unmount(s); if (this.look[s]) this.mount(s, this.look[s]); }
    const hidden = this.hiddenSlots();
    for (const s of SLOTS) { const r = this.mounted[s]; if (r) r.objs.forEach((o) => (o.visible = !hidden.has(s))); }
    this.fitLayers(hidden);
    this.dressCtx = this.surfaceCtx(); // para a bolsinha de pulso desviar do corpo vestido
    this.posePropsFor = null; // reavalia necessidades da pose (fone, óculos)
  }
  /**
   * Acerta as camadas: o que está por baixo do casaco não fura o casaco, a manga de baixo
   * fica dentro da manga de cima e relógio e pulseiras descem para o pulso quando a manga é comprida.
   * Também guarda a "casca" do corpo vestido, que os braços usam para não atravessar a roupa.
   */
  fitLayers(hidden = this.hiddenSlots()) {
    const top = !hidden.has('top') ? this.mounted.top : null;
    const out = !hidden.has('outer') && this.mounted.outer && this.mounted.outer.item.shell !== false ? this.mounted.outer : null;
    if (top) {
      for (const o of top.objs) if (o.userData.arm) o.visible = !(out && out.sleeve);
      for (const o of top.objs) if (!o.userData.arm) this.tuckUnder(o, out);
    }
    const sl = (out && out.sleeve) || (top && top.sleeve) || null;
    for (const s of ['watch', 'bracelet']) { const r = this.mounted[s]; if (r) for (const o of r.objs) if (o.userData.wrist) o.position.y = sl && sl.kind === 'long' ? -0.05 : 0; }
    const scarf = !hidden.has('scarf') && this.mounted.scarf;
    const ctx = { top: !!top, outer: !!out };
    // bolsa pendurada do lado do corpo: o braço passa por fora dela
    const obs = !hidden.has('bag') && this.mounted.bag && this.mounted.bag.obstacle ? [this.mounted.bag.obstacle] : [];
    this.shell = (top || out || obs.length) ? { ctx, cloth: [top && CLOTH.top, out && CLOTH.outer].filter(Boolean), sleeve: sl, bulk: (out && out.item.bulk) || 0, ring: scarf ? scarfFront(ctx) : null, obs } : null;
  }
  /** Detalhes da frente da roupa de baixo (bolso, cordão, gola, botão) que o casaco cobriria. */
  tuckUnder(group, out) {
    const C = CLOTH.outer, gap = out ? (out.item.gap || 0) : 0, lim = C.zf - 0.008, floor = CLOTH.top.zf + 0.006;
    const covers = (x, y) => y < neckY(C, x) + C.bevel * 0.4 && Math.hypot(x, y) < C.R + C.bevel * 0.4 && Math.abs(x) >= gap;
    const box = new THREE.Box3(), M = new THREE.Matrix4();
    group.traverse((o) => {
      if (!o.isMesh || o.userData.slab) return;
      for (let p = o; p && p !== group.parent; p = p.parent) if (p.userData.hood) return;
      const u = o.userData; if (u.z0 === undefined) u.z0 = o.position.z;
      o.position.z = u.z0; o.visible = true;
      if (!out) return;
      M.identity(); for (let p = o; p && p !== this.body; p = p.parent) { p.updateMatrix(); M.premultiply(p.matrix); }
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.copy(o.geometry.boundingBox).applyMatrix4(M);
      if (box.max.z < 0.1) return;
      let n = 0; for (const fx of [0, 0.5, 1]) for (const fy of [0, 0.5, 1]) if (covers(lerp(box.min.x, box.max.x, fx), lerp(box.min.y, box.max.y, fy))) n++;
      if (n === 9) o.visible = false;
      else if (n > 0 && box.max.z > lim) o.position.z = u.z0 - Math.min(box.max.z - lim, Math.max(0, box.max.z - floor));
    });
  }
  unmount(slot) { const r = this.mounted[slot]; if (!r) return; r.objs.forEach((o) => o.removeFromParent()); if (r.foot) for (const L of Object.values(this.legs)) L.bare.visible = true; delete this.mounted[slot]; }
  mount(slot, spec, store = this.mounted, key = slot) {
    const it = ITEMS[spec.id]; if (!it) return;
    const out = it.build(spec.color || (it.colors && it.colors[0]) || null, this.surfaceCtx()) || {};
    const rec = { id: spec.id, objs: [], item: it, foot: false, held: null, sleeve: out.sleeve || null, obstacle: out.obstacle || null };
    const add = (parent, o, tag) => { if (!o) return; o.userData.item = spec.id; if (tag) o.userData[tag] = true; setShadow(o); parent.add(o); rec.objs.push(o); };
    if (out.body) add(this.body, out.body);
    if (out.root) add(this.root, out.root);
    if (out.upper) for (const A of Object.values(this.arms)) add(A.upper, out.upper(A.s), 'arm');
    if (out.fore) for (const A of Object.values(this.arms)) add(A.fore, out.fore(A.s), 'arm');
    if (out.wristR) add(this.arms.R.fore, out.wristR, 'wrist');
    if (out.wristL) add(this.arms.L.fore, out.wristL, 'wrist');
    if (out.handL) add(this.arms.L.hand, out.handL);
    if (out.ring) add(this.arms.L.hand.userData.ring, out.ring);
    if (out.foot) { rec.foot = true; for (const L of Object.values(this.legs)) { add(L.foot, out.foot(L.s)); L.bare.visible = !!out.showFoot; } }
    if (out.shin) for (const L of Object.values(this.legs)) add(L.shin, out.shin(L.s));
    if (out.held) { add(this.root, out.held); rec.held = out.held; }
    store[key] = rec; return rec;
  }
  // objetos e peças temporárias que a pose pede
  syncPoseProps() {
    const P = POSES[this.poseId] || POSES.neutral;
    const sig = this.poseId + '|' + (this.look.ears?.id || '') + '|' + (this.look.eyes?.id || '') + '|' + (this.look.hand?.id || '');
    if (this.posePropsFor === sig) return; this.posePropsFor = sig;
    this.poseRecs.forEach((r) => r.objs.forEach((o) => o.removeFromParent())); this.poseRecs = [];
    const tmp = {};
    for (const pr of P.props || []) {
      if (this.look.hand && this.look.hand.id === pr.id && pr.attach !== 'root' && pr.attach !== 'body' && !pr.keep) continue;
      const rec = this.mount('_p', { id: pr.id, color: pr.color }, tmp, '_p'); if (!rec) continue;
      rec.prop = pr; const o = rec.held || rec.objs[0];
      if (pr.attach === 'body') { o.removeFromParent(); this.body.add(o); at(o, pr.pos, pr.rot, pr.scale ?? 1); }
      else if (pr.attach === 'root') { at(o, pr.pos, pr.rot, pr.scale ?? 1); }
      else if (pr.scale) o.scale.setScalar(pr.scale);
      rec.held = (pr.attach === 'R' || pr.attach === 'L') ? o : null;
      this.poseRecs.push(rec);
    }
    if (P.needs) for (const [slot, id] of Object.entries(P.needs)) if (!this.look[slot]) { const rec = this.mount('_n', { id }, tmp, '_n'); if (rec) this.poseRecs.push(rec); }
  }

  /* ---------- humor, pose e ações ---------- */
  setEmotion(id) { if (EMOTIONS[id]) this.emotion = id; }
  setPose(id) { if (POSES[id] && id !== this.poseId) { this.poseId = id; this.loopT = 0; } }
  play(name) {
    const A = ACTIONS[name]; if (!A) return;
    const busy = [this.holdSide, this.bagSide];
    this.actSide = !busy.includes('R') ? 'R' : !busy.includes('L') ? 'L' : this.holdSide === 'R' ? 'L' : 'R';
    this.action = { name, t: 0, dur: A.dur };
  }
  buildGoal(dt) {
    const g = this.goal, P = POSES[this.poseId] || POSES.neutral;
    Object.assign(g.body, { y: P.body.y, rx: P.body.rx, ry: P.body.ry, rz: P.body.rz, sx: 1, sy: 1, sz: 1 });
    for (const s of ['L', 'R']) { copyArm(g.arms[s], P.arms[s]); copyLeg(g.legs[s], P.legs[s]); }
    // mão livre segura o objeto escolhido
    this.holdSide = null; this.heldProp = null; this.holdArm = null; this.actSide ??= 'R';
    const held = this.look.hand && ITEMS[this.look.hand.id];
    if (held && held.hold !== 'floor') {
      const same = (P.props || []).find((p) => (p.attach === 'R' || p.attach === 'L') && p.id === this.look.hand.id);
      if (same) { this.holdSide = same.attach; this.heldProp = same; }
      else {
        const busy = new Set((P.props || []).filter((p) => p.attach === 'R' || p.attach === 'L').map((p) => p.attach));
        const free = (P.free || []).filter((s) => !busy.has(s));
        if (free.length) { this.holdSide = free.includes('R') ? 'R' : free[0]; this.holdArm = (P.hold && P.hold[this.holdSide]) || ARM_HOLD[held.grip?.arm] || HOLD; copyArm(g.arms[this.holdSide], this.holdArm); }
      }
      if (this.holdSide && held.grip) g.arms[this.holdSide].shape = this.holdShape = held.grip.shape;
    }
    for (const pr of P.props || []) if ((pr.attach === 'R' || pr.attach === 'L') && ITEMS[pr.id]?.grip) g.arms[pr.attach].shape = ITEMS[pr.id].grip.shape;
    // bolsa de carregar (tote): vai na outra mão livre, de lado como a maleta; sem mão livre, fica no chão
    this.bagSide = null; this.bagArm = null;
    const bag = this.look.bag && ITEMS[this.look.bag.id];
    if (bag && bag.carry && bag.grip) {
      const busy = new Set((P.props || []).filter((p) => p.attach === 'R' || p.attach === 'L').map((p) => p.attach)); if (this.holdSide) busy.add(this.holdSide);
      const free = (P.free || []).filter((s) => !busy.has(s));
      if (free.length) { this.bagSide = free.includes('L') ? 'L' : free[0]; this.bagArm = ARM_HOLD[bag.grip.arm] || LOW_HOLD; copyArm(g.arms[this.bagSide], this.bagArm); g.arms[this.bagSide].shape = bag.grip.shape; }
    }
    // rosto
    const f = this.faceGoal; Object.assign(f, FACE0, EMOTIONS[this.emotion]?.face || {});
    for (const part of ['eyes', 'brows', 'mouth']) { const id = this.over[part]; if (id && FACE_PRESETS[part][id]) Object.assign(f, FACE_PRESETS[part][id].set); }
    if (P.face) Object.assign(f, P.face);
    // respiração e balanço
    const t = this.time;
    if (!this.reduced) {
      const br = Math.sin(t * 1.9);
      g.body.sy *= 1 + 0.012 * br; g.body.sx *= 1 - 0.006 * br; g.body.y += 0.006 * br;
      if (!P.loop) { g.body.rz += 0.014 * Math.sin(t * 1.1); g.arms.L.t.y += 0.012 * br; g.arms.R.t.y += 0.012 * br; }
      f.lookX += 0.12 * Math.sin(t * 0.37) * (P.face && P.face.lookX !== undefined ? 0 : 1);
    }
    if (P.loop && LOOPS[P.loop]) LOOPS[P.loop](g, this.reduced ? (P.freeze ?? 0.3) : this.loopT, this, f);
    if (this.action) {
      const a = this.action; a.t += dt; const A = ACTIONS[a.name];
      const w = smoothstep(0, 0.12, a.t) * smoothstep(0, 0.2, a.dur - a.t);
      A.fn(g, clamp(a.t / a.dur, 0, 1), w, this, f, a.t);
      if (a.t >= a.dur) { this.action = null; this.ended = A; }
    }
    // a mão que segura um objeto continua segurando, mesmo dançando ou comemorando
    if (this.holdArm && this.holdSide && (P.loop || this.action)) { copyArm(g.arms[this.holdSide], this.holdArm); g.arms[this.holdSide].shape = this.holdShape; }
    if (this.bagArm && this.bagSide && (P.loop || this.action) && !(this.action && this.actSide === this.bagSide)) { copyArm(g.arms[this.bagSide], this.bagArm); g.arms[this.bagSide].shape = bag.grip.shape; }
    // piscar
    const b = this.blink; b.t += dt;
    if (b.p < 0 && b.t > b.next) { b.p = 0; b.t = 0; b.next = rand(1.8, 4.8) * (Math.random() < 0.15 ? 0.15 : 1); }
    if (b.p >= 0) { b.p += dt / 0.16; const k = Math.sin(Math.PI * clamp(b.p, 0, 1)); f.eyeOpenL *= 1 - k; f.eyeOpenR *= 1 - k; if (b.p >= 1) b.p = -1; }
  }
  blend(k) {
    const c = this.cur, g = this.goal;
    for (const key in g.body) c.body[key] = lerp(c.body[key], g.body[key], k);
    for (const s of ['L', 'R']) {
      const ca = c.arms[s], ga = g.arms[s]; ca.t.lerp(ga.t, k); ca.pole.lerp(ga.pole, k); ca.hrot.lerp(ga.hrot, k); ca.hrotW = lerp(ca.hrotW, ga.hrotW, k); ca.fix = lerp(ca.fix, ga.fix, k); ca.shape = ga.shape;
      const cl = c.legs[s], gl = g.legs[s]; cl.t.lerp(gl.t, k); cl.pole.lerp(gl.pole, k); cl.yaw = lerp(cl.yaw, gl.yaw, k); cl.pitch = lerp(cl.pitch, gl.pitch, k);
    }
  }
  applyRig() {
    const c = this.cur, B = this.body;
    B.position.set(0, K.C + c.body.y, 0); B.rotation.set(c.body.rx, c.body.ry, c.body.rz, 'YXZ'); B.scale.set(c.body.sx, c.body.sy, c.body.sz); B.updateMatrix();
    const fwd = _v[5].set(0, 0, 1).applyQuaternion(B.quaternion), tmp = _v[6];
    for (const A of Object.values(this.arms)) {
      const st = c.arms[A.side], s = A.s;
      A.S.set(s * K.shoulder[0], K.shoulder[1], K.shoulder[2]);
      A.T.set(s * st.t.x, st.t.y, st.t.z);
      this.fitArm(A, st);
      A.S.applyMatrix4(B.matrix); A.T.applyMatrix4(B.matrix);
      A.P.set(s * st.pole.x, st.pole.y, st.pole.z).applyQuaternion(B.quaternion);
      // braço reto de comprimento flexível (estica um pouco, como desenho animado)
      const dir = _v[1].subVectors(A.T, A.S); const len = clamp(dir.length(), ARM_MIN, ARM_MAX); dir.normalize();
      A.len = len; A.W.copy(A.S).addScaledVector(dir, len); A.E.copy(A.S);
      A.upper.position.copy(A.S); basisQuat(tmp.copy(dir).negate(), fwd, A.upper.quaternion);
      A.tube.scale.y = len; A.cap.position.y = -len;
      A.upper.traverse((o) => { if (o.userData.stretch !== undefined) o.scale.y = Math.max(0.01, len - o.userData.stretch); });
      A.fore.position.copy(A.W).addScaledVector(dir, -K.fore); basisQuat(tmp.copy(dir).negate(), _v[7].copy(fwd).addScaledVector(_v[8].set(s, 0, 0).applyQuaternion(B.quaternion), 0.4), A.fore.quaternion);
      A.hand.position.copy(A.W); basisQuat(tmp.copy(dir), fwd, _q);
      if (st.hrotW > 0.001) { _e.set(st.hrot.x, s * st.hrot.y, s * st.hrot.z, 'YXZ'); _q2.setFromEuler(_e).premultiply(B.quaternion); _q.slerp(_q2, clamp(st.hrotW, 0, 1)); }
      A.hand.quaternion.copy(_q); this.poseHand(A.hand, st.shape, this.handK ?? 1);
    }
    const yawQ = _q2.setFromAxisAngle(_v[9].set(0, 1, 0), c.body.ry), lfwd = _v[10].set(0, 0, 1).applyQuaternion(yawQ);
    for (const L of Object.values(this.legs)) {
      const st = c.legs[L.side], s = L.s;
      L.H.set(s * K.hip[0], K.hip[1], K.hip[2]).applyMatrix4(B.matrix);
      L.T.set(s * st.t.x, st.t.y, st.t.z).applyQuaternion(yawQ);
      L.P.set(s * st.pole.x, st.pole.y, st.pole.z).applyQuaternion(yawQ);
      solveIK(L.H, L.T, K.thigh, K.shin, L.P, L.Kp, L.A);
      L.thigh.position.copy(L.H); basisQuat(tmp.subVectors(L.H, L.Kp), lfwd, L.thigh.quaternion);
      L.shin.position.copy(L.Kp); basisQuat(tmp.subVectors(L.Kp, L.A), lfwd, L.shin.quaternion);
      L.foot.position.copy(L.A); L.foot.rotation.set(st.pitch, c.body.ry + s * st.yaw, 0, 'YXZ');
    }
    this.placeHeld();
    const show = this.crop !== 'head';
    for (const ch of this.root.children) if (ch !== this.body) ch.visible = show;
  }
  /* ---------- braço vestido: a manga passa por fora da roupa ---------- */
  /**
   * Altura da frente do corpo vestido no ponto (x, y): moeda, roupa, gomos da puffer e cachecol.
   * Tudo com bordas suaves (sem degraus), para o braço não dar tranco ao passar por uma borda.
   */
  shellZ(x, y, extras = true) {
    const sh = this.shell, r = Math.hypot(x, y);
    let z = coinFrontZ(x, y);
    for (const C of sh.cloth) {
      if (r >= C.R + C.bevel) continue;
      const u = Math.max(0, r - C.R) / C.bevel, neck = smoothstep(-0.04, 0.08, neckY(C, x) + C.bevel * 0.6 - y);
      z = Math.max(z, C.zf * Math.sqrt(Math.max(0, 1 - u * u)) * neck);
    }
    if (!extras) return z;
    if (sh.bulk) z += sh.bulk * smoothstep(-1.02, -0.92, y) * (1 - smoothstep(-0.5, -0.4, y)) * (1 - smoothstep(CLOTH.outer.R - 0.04, CLOTH.outer.R + 0.06, r));
    if (sh.ring) {
      const base = z, ring = sh.ring;
      for (let i = 0; i < ring.length; i++) { const q = ring[i], dx = x - q.x, dy = (y - q.y) * 0.8; if (dx > 0.11 || dx < -0.11 || dy > 0.11 || dy < -0.11) continue; const d = Math.hypot(dx, dy); if (d < 0.11) z = Math.max(z, lerp(base, q.z + 0.085 * Math.sqrt(1 - (d / 0.11) ** 2), q.k)); }
      z = Math.max(z, base + 0.13 * (1 - smoothstep(0.08, 0.15, Math.abs(x + 0.45))) * smoothstep(-1.06, -0.98, y) * (1 - smoothstep(-0.46, -0.38, y)));
    }
    return z;
  }
  /**
   * Raio da silhueta do corpo vestido, na direção (cx, cy), até onde a frente ainda tem altura `a`.
   * Só moeda e roupa (cachecol e gomos contam para a frente, não para a largura).
   */
  shellEdge(cx, cy, a, z = a) { return Math.max(this.bodyEdge(cx, cy, a), this.obsEdge(cx, cy, z)); }
  /** Só a roupa (sem roupa, a moeda não empurra o braço). */
  bodyEdge(cx, cy, a) {
    if (!this.shell.cloth.length) return 0;
    let hi = 1.2, lo = 0;
    for (let r = 1.16; r > 0.2; r -= 0.04) { if (this.shellZ(r * cx, r * cy, false) >= a) { lo = r; break; } hi = r; }
    if (!lo) return 0;
    for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (this.shellZ(m * cx, m * cy, false) >= a) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  /** Bolsas penduradas do lado: até onde elas vão nessa direção, na profundidade z. */
  obsEdge(cx, cy, z, c = 0) {
    let e = 0;
    for (const ob of this.shell.obs) {
      if (z < ob.z[0] - c || z > ob.z[1] + c) continue;
      let r0 = 0, r1 = Infinity;
      for (const [d, [lo, hi]] of [[cx, ob.x], [cy, ob.y]]) {
        if (Math.abs(d) < 1e-6) { if (lo > 0 || hi < 0) { r1 = -1; break; } continue; }
        const t0 = lo / d, t1 = hi / d; r0 = Math.max(r0, Math.min(t0, t1)); r1 = Math.min(r1, Math.max(t0, t1));
      }
      if (r1 >= r0 && r1 > 0) e = Math.max(e, r1);
    }
    return e;
  }
  /**
   * Quanto um ponto do eixo do braço (manga de raio `ra`) está dentro do corpo vestido: pz é o
   * que falta para sair pela frente (ou por trás), pr o que falta para sair pelo lado.
   */
  armPen(p, ra, q) {
    q.pz = q.pr = 0; q.sz = p.z >= 0 ? 1 : -1;
    const r = Math.hypot(p.x, p.y) || 1e-6, a = Math.abs(p.z), c = ARMFIT.kappa * ra, cx = p.x / r, cy = p.y / r;
    const pz = this.shellZ(p.x, p.y) + c - a;
    if (pz > 0) { const pb = this.bodyEdge(cx, cy, a) + c - r; if (pb > 0) { q.pz = pz; q.pr = pb; } }
    const po = this.obsEdge(cx, cy, p.z, c) + c - r; if (po > 0) q.pr = Math.max(q.pr, po);
    return q;
  }
  /** Aplica o afastamento da roupa ao braço, suavizado no tempo (sem tranco quando o gesto é rápido). */
  fitArm(A, st) {
    const S0 = _a[5].copy(A.S), T0 = _a[6].copy(A.T), k = this.fitK ?? 1;
    this.clearArm(A.S, A.T, st);
    A.offS.lerp(_a[7].subVectors(A.S, S0), k); A.offT.lerp(_a[7].subVectors(A.T, T0), k);
    A.S.copy(S0).add(A.offS); A.T.copy(T0).add(A.offT);
  }
  /**
   * Com roupa, o corpo fica mais grosso e mais largo do que a moeda para a qual as poses foram
   * feitas. Aqui o braço é afastado o mínimo para a manga passar por fora: o ombro vem um pouco
   * para a frente (ou para trás) sem sair da roupa, e o punho se afasta o que faltar.
   * Coordenadas locais do corpo; mexe em S e T. Mãos presas a objetos da pose ficam onde estão.
   */
  clearArm(S, T, st) {
    const sh = this.shell, w = 1 - (st.fix || 0); if (!sh || w < 0.001) return;
    const S0 = _a[3].copy(S), T0 = _a[4].copy(T);
    const sl = sh.sleeve, F = ARMFIT, d = _a[0], W = _a[1], p = _a[2], qs = _aq;
    // punho ao lado do corpo: o braço abre para fora; punho na frente (ou atrás): passa por cima.
    // Decidido pela pose original (não pelo braço já afastado), com transição larga.
    d.subVectors(T, S); const len0 = clamp(d.length(), ARM_MIN, ARM_MAX); W.copy(S).addScaledVector(d.normalize(), len0);
    const rW = Math.hypot(W.x, W.y) || 1e-6, wR = smoothstep(0.72, 1.12, rW / (this.shellEdge(W.x / rW, W.y / rW, 0.02, W.z) || 1)), sg = W.z >= 0 ? 1 : -1;
    let zDone = 0, rDone = 0;
    for (let it = 0; it < 3; it++) {
      d.subVectors(T, S); const len = clamp(d.length(), ARM_MIN, ARM_MAX); d.normalize(); W.copy(S).addScaledVector(d, len);
      const u0 = Math.min(0.6, F.skip / len);
      let any = false;
      for (let i = 0; i < qs.length; i++) {
        const q = qs[i], u = u0 + (1 - u0) * (i / (qs.length - 1));
        const ra = sl ? lerp(sl.r, K.armR, smoothstep(sl.len - 0.04, sl.len + 0.04, u * len)) : K.armR;
        p.copy(S).lerp(W, u); this.armPen(p, ra, q); q.u = u;
        q.pz *= sh.cloth.length ? 1 - wR : 0;
        q.pr *= wR * smoothstep(0.25, 0.45, u); // perto do ombro a manga nasce dentro da roupa: não abre o braço por isso
        if (q.pz > 0 || q.pr > 0) any = true;
      }
      if (!any) break;
      // frente/trás: o ombro vem até onde ainda fica escondido; o punho cobre o resto
      let zNeed = 0; for (const q of qs) if (q.sz === sg) zNeed = Math.max(zNeed, q.pz);
      if (zNeed > 0) {
        const hideR = sl ? sl.r : K.armR, aMax = Math.max(0, this.shellZ(S.x, S.y) - F.hide * hideR - sg * S.z), a = Math.min(aMax, zNeed);
        let b = 0; for (const q of qs) if (q.sz === sg) b = Math.max(b, (q.pz - (1 - q.u) * a) / q.u);
        const bz = Math.min(b, F.maxB - zDone); zDone += bz;
        S.z += sg * a; W.z += sg * bz;
      }
      // para fora: abre o punho na direção radial dele
      let rB = 0; for (const q of qs) rB = Math.max(rB, q.pr / q.u);
      if (rB > 0) { const wr = Math.hypot(W.x, W.y) || 1; rB = Math.min(rB, (sh.obs.length ? F.maxObs : F.maxB) - rDone); rDone += rB; W.x += (W.x / wr) * rB; W.y += (W.y / wr) * rB; }
      T.copy(W);
    }
    if (w < 1) { S.lerpVectors(S0, S, w); T.lerpVectors(T0, T, w); }
  }
  /**
   * Bolsinha de pulso: pêndulo (verlet) pendurado no ponto mais baixo da argola do pulso, com
   * gravidade e amortecimento. Desvia do corpo vestido e não passa do chão. dt = 0: parada, pendurada reto.
   */
  swingBag(dt) {
    const r = this.mounted.bag, g = r && r.item.dangle && r.held; if (!g) return;
    const D = g.userData.dangle, A = this.arms[D.side], B = this.body, sim = (D.sim ??= { p: V(), q: V(), ok: false });
    const dir = _b[0].subVectors(A.W, A.S).normalize(), piv = _b[1].copy(A.W).addScaledVector(dir, -0.012);
    const down = _b[2].set(0, -1, 0).addScaledVector(dir, dir.y), dl = down.length();
    if (dl > 1e-3) piv.addScaledVector(down, (0.085 * Math.min(1, dl / 0.3)) / dl);
    _bm.copy(B.matrix).invert();
    if (!sim.ok || dt <= 0) { sim.p.copy(piv); sim.p.y -= D.len; this.bagCollide(sim.p, D); sim.q.copy(sim.p); sim.ok = true; }
    else {
      const n = Math.min(4, Math.ceil(dt * 60)), h = dt / n;
      for (let i = 0; i < n; i++) {
        const v = _b[3].subVectors(sim.p, sim.q).multiplyScalar(Math.exp(-2.6 * h));
        sim.q.copy(sim.p); sim.p.add(v); sim.p.y -= 10 * h * h;
        const d = _b[4].subVectors(sim.p, piv), len = d.length() || 1; if (len > D.len) sim.p.copy(piv).addScaledVector(d, D.len / len);
        this.bagCollide(sim.p, D);
      }
    }
    // pendurada pela alça; a face larga virada para fora do corpo
    const up = _b[5].subVectors(piv, sim.p); if (up.lengthSq() < 1e-8) up.set(0, 1, 0); up.normalize();
    // apoiada no chão, ela fica em pé
    const onFloor = smoothstep(D.half + 0.12, D.half + 0.01, sim.p.y); if (onFloor > 0) up.lerp(_b[2].set(0, 1, 0), onFloor).normalize();
    const pl = _b[6].copy(sim.p).applyMatrix4(_bm), out = _b[7].set(pl.x, 0, pl.z * 2.5); if (out.lengthSq() < 1e-6) out.set(D.side === 'L' ? -1 : 1, 0, 0);
    out.normalize().applyQuaternion(B.quaternion).addScaledVector(up, -out.dot(up)); if (out.lengthSq() < 1e-6) out.set(1, 0, 0); out.normalize();
    const side = _b[8].crossVectors(up, out).normalize();
    _bm.makeBasis(side, up, out); D.pouch.quaternion.setFromRotationMatrix(_bm); D.pouch.position.copy(sim.p);
    // nunca abaixo do chão, qualquer que seja a inclinação
    const low = D.pouch.position.y - (Math.abs(side.y) * 0.17 + Math.abs(up.y) * D.half + Math.abs(out.y) * 0.05);
    if (low < 0) D.pouch.position.y -= low;
    // as duas pernas da alcinha, dos cantos da bolsa até a argola
    D.legs.forEach((leg, k) => {
      const cn = _b[9].set(...D.corners[k]).applyQuaternion(D.pouch.quaternion).add(D.pouch.position), y = _b[10].subVectors(piv, cn), len = y.length() || 1e-3;
      y.divideScalar(len); const x = _b[11].crossVectors(y, out).normalize(), z = _b[2].crossVectors(x, y);
      _bm.makeBasis(x, y, z); leg.quaternion.setFromRotationMatrix(_bm); leg.position.copy(cn); leg.scale.set(1, len, 1);
    });
  }
  /** Tira a bolsinha de dentro do corpo vestido e de baixo do chão. */
  bagCollide(p, D) {
    const pl = _b[12].copy(p).applyMatrix4(_bm);
    clearPoint(pl, D.rad, this.dressCtx || {});
    p.copy(pl).applyMatrix4(this.body.matrix);
    // a mão (do punho até a ponta dos dedos) e o próprio braço: a bolsinha fica do lado deles, não dentro
    const A = this.arms[D.side], H = A.hand, tip = _b[13].set(0, 0.24, 0).applyQuaternion(H.quaternion).add(H.position);
    const sl = this.shell && this.shell.sleeve ? this.shell.sleeve.r : K.armR;
    this.pushOffSegment(p, H.position, tip, 0.1 + D.rad * 0.7);
    this.pushOffSegment(p, A.S, A.W, sl + D.rad * 0.8);
    if (p.y < D.half) p.y = D.half;
  }
  /** Afasta o ponto p de um segmento (cápsula de raio rad). */
  pushOffSegment(p, a, b, rad) {
    const ab = _b[14].subVectors(b, a), t = clamp(_b[15].subVectors(p, a).dot(ab) / (ab.lengthSq() || 1), 0, 1), q = _b[16].copy(a).addScaledVector(ab, t), off = _b[17].subVectors(p, q), d = off.length();
    if (d < rad) { if (d < 1e-4) off.set(0, 0, 1); p.copy(q).addScaledVector(off.normalize(), rad); }
  }
  gripPoint(side, out) { const H = this.arms[side].hand; return out.set(0.052 * HAND_S * (side === 'L' ? -1 : 1), 0.078 * HAND_S, 0).applyQuaternion(H.quaternion).add(H.position); }
  /** Coloca o objeto na mão pela pegada dele: a mão manda, o objeto acompanha (lado esquerdo espelhado). */
  placeOnHand(o, side, grip) {
    const H = this.arms[side].hand, sg = side === 'L' ? -1 : 1;
    if (grip.scale) o.scale.setScalar(grip.scale);
    const q = _q2.copy(grip.q); if (sg < 0) { q.y = -q.y; q.z = -q.z; }
    o.quaternion.copy(H.quaternion).multiply(q);
    const at = _v[11].set(grip.at[0] * sg, grip.at[1], grip.at[2]).applyQuaternion(H.quaternion).add(H.position);
    const an = _v[6].set(grip.anchor[0] * sg, grip.anchor[1], grip.anchor[2]).multiply(o.scale).applyQuaternion(o.quaternion);
    o.position.copy(at).sub(an);
  }
  placeHeld() {
    const rec = this.mounted.hand;
    if (rec && rec.held) {
      const o = rec.held, ud = o.userData, it = ITEMS[rec.id];
      if (this.holdSide && it?.grip) this.placeOnHand(o, this.holdSide, it.grip);
      else { const f = ud.floor || { pos: [1.15, 0, 0.35], rot: [0, -0.4, 0] }; o.position.set(...f.pos); o.rotation.set(...f.rot); }
    }
    for (const r of this.poseRecs) if (r.held && r.prop && ITEMS[r.prop.id]?.grip) this.placeOnHand(r.held, r.prop.attach, ITEMS[r.prop.id].grip);
    // bolsa carregada na mão, ou no chão quando as duas mãos estão ocupadas
    const br = this.mounted.bag;
    if (br && br.held && !br.item.dangle) {
      if (this.bagSide && br.item.grip) this.placeOnHand(br.held, this.bagSide, br.item.grip);
      else { const f = br.held.userData.floor; br.held.quaternion.identity(); br.held.scale.setScalar(1); br.held.position.set(...f.pos); br.held.rotation.set(...f.rot); }
    }
  }
  updateFace(k, force) {
    const f = this.face, g = this.faceGoal;
    for (const key of FACE_NUM) f[key] = lerp(f[key], g[key], k);
    f.eyeType = g.eyeType;
    let dirty = force || !this.faceDrawn || f.tear > 0.02 || f.eyeType === 'heart';
    if (!dirty) { const d = this.faceDrawn; if (d.eyeType !== f.eyeType) dirty = true; else for (const key of FACE_NUM) if (Math.abs(d[key] - f[key]) > 0.002) { dirty = true; break; } }
    if (dirty) { drawFace(this.faceCtx, this.tmpCtx, f, this.faceS, this.time); this.faceTex.needsUpdate = true; this.faceDrawn = { ...f }; }
  }
  update(dt) {
    this.time += dt; if (!this.reduced) this.loopT += dt;
    this.syncPoseProps(); this.buildGoal(dt);
    this.handK = 1 - Math.exp(-dt * 14); this.fitK = 1 - Math.exp(-dt * 20);
    this.blend(1 - Math.exp(-dt * 11));
    if (this.ended) { if (this.ended.end) this.ended.end(this); this.ended = null; }
    this.applyRig();
    this.swingBag(dt);
    this.updateFace(1 - Math.exp(-dt * 12));
    for (const r of [...this.poseRecs, this.mounted.hand]) if (r) r.objs.forEach((o) => o.userData.tick && o.userData.tick(this.time, this.reduced));
  }
  snap() { // aplica tudo sem transição (pranchas e exportação)
    this.blink.p = -1; this.blink.t = 0;
    this.syncPoseProps(); const keep = this.action; this.action = null; this.buildGoal(0); this.action = keep;
    this.handK = 1; this.fitK = 1; this.blend(1); this.applyRig(); this.swingBag(0); this.updateFace(1, true);
    for (const r of [...this.poseRecs, this.mounted.hand]) if (r) r.objs.forEach((o) => o.userData.tick && o.userData.tick(0.6, true));
  }
}

/* ---------- mãos ---------- */
const HAND_S = 1.5; // escala da mão de desenho (maior que o braço, como num boneco)
const HAND_SHAPES = {
  open: { f: [[0.06, 0.05], [0.05, 0.05], [0.08, 0.06]], spread: 0.17, thumb: [1.05, -0.1] },
  round: { f: [[0.5, 0.55], [0.6, 0.6], [0.7, 0.65]], spread: 0.05, thumb: [0.75, 0.3] },
  relaxed: { f: [[0.22, 0.3], [0.3, 0.36], [0.4, 0.42]], spread: 0.07, thumb: [0.7, 0.2] },
  nervous: { f: [[0.75, 0.85], [0.85, 0.9], [0.95, 0.95]], spread: 0.04, thumb: [0.55, 0.7], wig: [0.35, 9] },
  chin: { f: [[0.12, 0.18], [0.16, 0.22], [1.55, 1.65]], spread: 0.05, thumb: [0.35, 1.15], wig: [0.22, 3.2, [0, 1]] },
  rub: { f: [[1.4, 1.5], [1.45, 1.55], [1.5, 1.6]], spread: 0, thumb: [0.45, 1.0] },
  hold: { f: [[1.2, 1.15], [1.25, 1.2], [1.3, 1.2]], spread: 0, thumb: [0.6, 0.95] },
  fist: { f: [[1.55, 1.65], [1.55, 1.65], [1.55, 1.65]], spread: 0, thumb: [0.35, 1.15] },
  point: { f: [[0.02, 0.02], [1.55, 1.65], [1.55, 1.65]], spread: 0, thumb: [0.35, 1.15] },
  gun: { f: [[0.02, 0.02], [1.55, 1.65], [1.55, 1.65]], spread: 0, thumb: [1.5, 0] },
  peace: { f: [[0.02, 0.02], [0.02, 0.02], [1.55, 1.65]], spread: 0.26, thumb: [0.35, 1.2] },
  thumb: { f: [[1.55, 1.65], [1.55, 1.65], [1.55, 1.65]], spread: 0, thumb: [1.5, 0] },
};
/** Orientação da mão no corpo: para onde apontam os dedos e para onde vira a palma (lado direito da tela). */
const _hm = new THREE.Matrix4(), _hq = new THREE.Quaternion(), _he = new THREE.Euler();
function HR(fing, palm) {
  const y = V(...fing).normalize(), x = V(...palm); x.addScaledVector(y, -x.dot(y)).normalize(); const z = V().crossVectors(x, y);
  _hm.makeBasis(x, y, z); _hq.setFromRotationMatrix(_hm); _he.setFromQuaternion(_hq, 'YXZ'); return [_he.x, _he.y, _he.z];
}

/* ============================================================
   Catálogo de peças. Cada peça é um modelo separado que se
   prende a um encaixe; as cores são da paleta de acessórios.
   ============================================================ */
const ITEMS = {};
function item(id, def) { ITEMS[id] = { id, rarity: 'comum', colors: null, coll: [], ...def }; }
/* ---------- pegadas: o objeto encosta na mão, os dedos fecham até a superfície ----------
   Referencial da mão em unidades do mundo: +X sai da palma, +Y vai para os dedos, +Z para o dedão. */
const PALM_X = (0.004 + 0.037) * HAND_S, TUN_Y = 0.1 * HAND_S, FLAT_Y = 0.06 * HAND_S;
HAND_SHAPES.tuckgrip = { f: [[1.25, 1.0], [1.3, 1.0], [1.35, 1.05]], spread: 0, thumb: [0.45, 0.15] };
HAND_SHAPES.flatgrip = { f: [[0.1, 0.08], [0.1, 0.08], [0.12, 0.1]], spread: 0.03, thumb: [1.1, 0.05] };
/** Curvatura dos dedos que abraçam um cilindro de raio r sem atravessar (no plano da dobra). */
function wrapShape(r) {
  const key = 'wrap_' + r.toFixed(3);
  if (HAND_SHAPES[key]) return key;
  const S = HAND_S, rf = 0.0195 * S, Bx = 0.004 * S, By = 0.1 * S, L1 = 0.042 * S, L2 = 0.03 * S;
  const Ox = PALM_X + r, Oy = TUN_Y, R = r + rf + 0.006;
  const segDist = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = clamp(((Ox - ax) * dx + (Oy - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(ax + dx * t - Ox, ay + dy * t - Oy); };
  let t1 = 0; for (let a = 0; a <= 1.7; a += 0.01) { if (segDist(Bx, By, Bx + L1 * Math.sin(a), By + L1 * Math.cos(a)) < R) break; t1 = a; }
  const Jx = Bx + L1 * Math.sin(t1), Jy = By + L1 * Math.cos(t1);
  let t2 = 0; for (let a = 0; a <= 1.8; a += 0.01) { const g = t1 + a; if (segDist(Jx, Jy, Jx + L2 * Math.sin(g), Jy + L2 * Math.cos(g)) < R) break; t2 = a; }
  HAND_SHAPES[key] = { f: [[t1, t2], [t1, t2], [t1, t2]], spread: 0, thumb: [1.15, 0.2] };
  return key;
}
/** Rotação que leva os vetores a1→b1 e a2→b2 (o segundo par só define o giro). */
function quatFromPairs(a1, b1, a2, b2) {
  const basis = (u, v) => { const x = V(...u).normalize(), y = V(...v); y.addScaledVector(x, -y.dot(x)).normalize(); return new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)); };
  const Ma = basis(a1, a2), Mb = basis(b1, b2);
  return new THREE.Quaternion().setFromRotationMatrix(Mb.multiply(Ma.transpose()));
}
/** Ponto da mão onde a pegada acontece (centro do túnel dos dedos, ou o meio da palma). */
const gripLocal = (type, r = 0) => (type === 'wrap' ? [PALM_X + r, TUN_Y, 0] : [PALM_X + 0.002, FLAT_Y, 0]);
/**
 * Braço que leva a mão até um ponto do corpo (pose de duas mãos em objetos presos ao corpo).
 * wrap: `axis` é o eixo do cabo; flat: `fing` é para onde apontam os dedos. `palm` é para onde a palma olha.
 */
function grabArm({ at, axis, fing, palm, type = 'wrap', r = 0.03, pole = [1, -0.3, -0.3] }) {
  let f = fing;
  if (type === 'wrap') { const z = V(...axis).normalize(), x = V(...palm); x.addScaledVector(z, -x.dot(z)).normalize(); f = V().crossVectors(z, x).toArray(); }
  const hrot = HR(f, palm), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...hrot, 'YXZ'));
  const off = V(...gripLocal(type, r)).applyQuaternion(q), t = V(...at).sub(off).toArray();
  return { t, pole, shape: type === 'wrap' ? wrapShape(r) : 'flatgrip', hrot };
}
const HOLD = { t: [1.0, -0.6, 0.45], pole: [1, -0.15, -0.4], shape: 'hold', hrot: HR([0.1, 0.25, 1], [-1, 0, 0]) };
const LOW_HOLD = { t: [1.12, -0.74, 0.16], pole: [1, 0.1, -0.4], shape: 'hold', hrot: HR([0, -1, 0.12], [-1, 0, 0]) };
/** Como o braço fica quando segura cada tipo de objeto sem pose própria. */
const ARM_HOLD = {
  hold: HOLD,
  show: { t: [0.86, -0.46, 0.55], pole: [1, -0.4, -0.4], shape: 'flatgrip', hrot: HR([0, 1, 0.1], [0, 0, 1]) },
  tray: { t: [0.95, -0.66, 0.42], pole: [1, -0.2, -0.4], shape: 'flatgrip', hrot: HR([-0.25, 0, 1], [0, 1, 0]) },
  low: LOW_HOLD,
  up: { t: [1.18, 0.2, 0.28], pole: [1, -0.6, -0.4], shape: 'hold', hrot: HR([0, 0, 1], [-1, 0, 0]) },
  tuck: { t: [1.22, -0.68, 0.18], pole: [1, 0, -0.4], shape: 'tuckgrip', hrot: HR([0.44, -0.86, 0.21], [-1, 0, 0]) },
  side: { t: [1.1, -0.84, 0.18], pole: [1, 0.1, -0.4], shape: 'flatgrip', hrot: HR([0, -1, 0.15], [-1, 0, 0]) },
};

/* ---------- cabeça ---------- */
function capDome(mat, sc = [0.84, 0.52, 0.35], y = 0.6, seams = true) {
  const g = grp('Dome', mesh(G.hemi(1, 48, 18), mat, [0, y, 0], null, sc));
  if (seams) for (const phi of [Math.PI / 2 - 0.55, Math.PI / 2 + 0.55, -Math.PI / 2]) {
    const pts = []; for (let i = 0; i <= 12; i++) { const th = (i / 12) * Math.PI / 2; pts.push([Math.sin(th) * Math.cos(phi) * sc[0] * 1.004, y + Math.cos(th) * sc[1] * 1.004, Math.sin(th) * Math.sin(phi) * sc[2] * 1.004]); }
    g.add(mesh(sweep(pts, 0.007, { segs: 24, radial: 6 }), mat));
  }
  g.add(mesh(G.sphere(0.042, 16, 12), mat, [0, y + sc[1] - 0.005, 0]));
  return g;
}
function capBrim(mat, y = 0.61, z = 0.2, len = 0.42, w = 0.56, tilt = 0.14) {
  const s = new THREE.Shape(); s.moveTo(-w, 0); s.absellipse(0, 0, w, len, Math.PI, 0, true); s.closePath();
  return mesh(extrude(s, 0.022, 0.012, { cs: 40 }), mat, [0, y, z], [Math.PI / 2 + tilt, 0, 0]);
}
function brimRing(r0, r1, droop, zs = 0.5, th = 0.024) {
  const s = shapeCircle(r1); s.holes.push(new THREE.Path().absarc(0, 0, r0, 0, TAU, true));
  const g = extrude(s, th, 0.012, { cs: 72, bs: 2 }); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), t = clamp((r - r0) / (r1 - r0), 0, 1); p.setY(i, p.getY(i) - droop * t * t); p.setZ(i, z * zs); }
  g.computeVertexNormals(); return g;
}
const ringTube = (pts, r, sy = 1.4, sx = 1) => sweep(pts, r, { closed: true, segs: 96, radial: 12, sx, sy, ref: [0, 1, 0] });
function strawM() { return cached('palha', () => new THREE.MeshPhysicalMaterial({ map: weaveTex(), roughness: 0.85, sheen: 0.3, sheenColor: new THREE.Color('#FFF1C9'), bumpMap: weaveTex(), bumpScale: 2, envMapIntensity: 0.5 })); }
function dsMat(base) { return cached(base.name + '_2lados', () => { const m = base.clone(); m.side = THREE.DoubleSide; return m; }); }

item('bone', { name: 'Boné tradicional', slot: 'head', rarity: 'comum', colors: ['blue', 'black', 'olive', 'wine', 'cream', 'rose'], unlock: 'primeira-despesa', coll: ['lifestyle'],
  build: (c) => { const m = fabric(c); return { body: grp('Cap', capDome(m), capBrim(m)) }; } });
item('bone-tras', { name: 'Boné virado para trás', slot: 'head', rarity: 'incomum', colors: ['black', 'olive', 'cream', 'blue', 'wine'], coll: ['streetwear'],
  build: (c) => { const m = fabric(c); return { body: at(grp('CapBack', capDome(m), capBrim(m), mesh(G.torus(0.09, 0.012, 8, 24, Math.PI), fabric('cream'), [0, 0.64, -0.33], [0, 0, 0])), null, [0, Math.PI, 0]) }; } });
item('trucker', { name: 'Boné trucker', slot: 'head', rarity: 'raro', colors: ['olive', 'blue', 'black', 'earth'],
  build: (c) => {
    const m = fabric(c), front = fabric('cream'), mesh_ = cached('tela_' + hexOf(c), () => new THREE.MeshPhysicalMaterial({ color: hexOf(c), roughness: 0.85, bumpMap: meshDotsTex(), bumpScale: 4, sheen: 0.3 }));
    const sc = [0.86, 0.55, 0.36], y = 0.6;
    const fp = mesh(new THREE.SphereGeometry(1, 24, 18, Math.PI / 2 - 0.95, 1.9, 0, Math.PI / 2), front, [0, y, 0], null, sc);
    const bp = mesh(new THREE.SphereGeometry(1, 36, 18, Math.PI / 2 + 0.95, TAU - 1.9, 0, Math.PI / 2), mesh_, [0, y, 0], null, sc);
    const patch = mesh(extrude(shapeRoundRect(0.3, 0.17, 0.06), 0.012, 0.006), vinyl(COL.butter), [0, 0.86, 0.255], [-0.62, 0, 0]);
    return { body: grp('Trucker', fp, bp, capBrim(m, 0.61, 0.22, 0.44, 0.58), patch, mesh(G.sphere(0.042), m, [0, y + sc[1], 0])) };
  } });
item('gorro', { name: 'Gorro de tricô', slot: 'head', rarity: 'comum', colors: ['wine', 'olive', 'cream', 'blue', 'earth', 'grey'], coll: ['cozy'],
  build: (c) => { const m = fabric(c, 'tricô'); return { body: grp('Beanie', mesh(new THREE.SphereGeometry(1, 48, 20, 0, TAU, 0, Math.PI * 0.55), m, [0, 0.55, 0], null, [0.87, 0.62, 0.38]), mesh(ringTube(ringPts(0.58, 0.9, 0.4), 0.075, 1.5), m), mesh(G.sphere(0.16, 20, 16), m, [0, 1.19, 0])) }; } });
item('bucket', { name: 'Bucket hat', slot: 'head', rarity: 'incomum', colors: ['olive', 'cream', 'black', 'rose', 'blue'], coll: ['viagem', 'carnaval'],
  build: (c) => { const m = fabric(c); return { body: grp('Bucket', mesh(G.hemi(1, 48, 16), m, [0, 0.66, 0], null, [0.84, 0.46, 0.38]), mesh(brimRing(0.8, 1.2, 0.17, 0.48), dsMat(m), [0, 0.69, 0])) }; } });
item('viseira', { name: 'Viseira esportiva', slot: 'head', rarity: 'comum', colors: ['cream', 'black', 'sage', 'blue'], coll: ['fitness'],
  build: (c) => { const m = fabric(c); return { body: grp('Visor', mesh(ringTube(coinRing(0.6, 0.04, 0.08), 0.045, 2), m), capBrim(m, 0.6, 0.24, 0.4, 0.5, 0.18)) }; } });
item('faixa', { name: 'Faixa de cabelo', slot: 'head', rarity: 'comum', colors: ['sage', 'rose', 'cream', 'black', 'blue'], coll: ['fitness'],
  build: (c) => ({ body: grp('Headband', mesh(ringTube(coinRing(0.56, 0.05, 0.08), 0.042, 2.3), fabric(c))) }) });
function floppyCap(mat, bandMat, pom = true, tipX = 0.9) {
  const cone = mesh(sweep([[0, 0.93, 0], [0.05, 1.22, 0], [0.3, 1.38, 0], [0.62, 1.3, 0.02], [0.82, 1.08, 0.05], [tipX, 0.86, 0.07]], (t) => 0.33 * Math.pow(1 - t, 1.05) + 0.03, { segs: 48, radial: 18, sy: 0.72, ref: [0, 0, 1] }), mat);
  return grp('FloppyCap', mesh(G.hemi(1, 48, 16), mat, [0, 0.6, 0], null, [0.85, 0.5, 0.38]), cone, mesh(ringTube(coinRing(0.62, 0.05, 0.1), 0.07, 1.4), bandMat), pom ? mesh(G.sphere(0.1, 18, 14), bandMat, [tipX, 0.83, 0.07]) : null);
}
item('touca', { name: 'Touca de dormir', slot: 'head', rarity: 'incomum', colors: ['blue', 'sage', 'rose', 'cream'], coll: ['cozy'],
  build: (c) => ({ body: floppyCap(fabric(c), fabric('cream')) }) });
item('praia', { name: 'Chapéu de praia', slot: 'head', rarity: 'raro', colors: ['rose', 'olive', 'blue', 'black'], coll: ['viagem'], conflicts: ['ears'],
  build: (c) => { const s = strawM(); return { body: grp('BeachHat', mesh(G.hemi(1, 48, 16), s, [0, 0.68, 0], null, [0.81, 0.42, 0.38]), mesh(brimRing(0.79, 1.55, 0.2, 0.5), dsMat(s), [0, 0.7, 0]), mesh(ringTube(ringPts(0.73, 0.83, 0.4), 0.04, 1.6), fabric(c))) }; } });
function crownGeo() {
  const n = 210, y0 = 0.84, w = 0.6, d = 0.28, th = 0.03, pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a);
    const px = w * Math.sign(c) * Math.pow(Math.abs(c), 0.55), pz = d * Math.sign(s) * Math.pow(Math.abs(s), 0.55);
    let nx = px / (w * w), nz = pz / (d * d); const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    const h = 0.14 + 0.15 * Math.pow(Math.max(0, Math.cos(7 * (a - Math.PI / 2))), 4);
    pos.push(px + nx * th, y0, pz + nz * th, px + nx * th, y0 + h, pz + nz * th, px - nx * th, y0 + h, pz - nz * th, px - nx * th, y0, pz - nz * th);
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4), c2 = (i + 1) * 4 + k, d2 = (i + 1) * 4 + ((k + 1) % 4); idx.push(a, c2, b, b, c2, d2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
item('coroa', { name: 'Coroa dourada', slot: 'head', rarity: 'lendario', unlock: 'habito-30', coll: ['luxo'], conflicts: ['ears'],
  build: () => {
    const m = dsMat(metal(COL.metalGold, 0.38)), g = grp('Crown', mesh(crownGeo(), m));
    for (let k = 0; k < 7; k++) { const a = Math.PI / 2 + (k * TAU) / 7, c = Math.cos(a), s = Math.sin(a); const x = 0.6 * Math.sign(c) * Math.pow(Math.abs(c), 0.55), z = 0.28 * Math.sign(s) * Math.pow(Math.abs(s), 0.55); g.add(mesh(G.sphere(0.03, 14, 10), m, [x * 1.02, 1.13, z * 1.04])); }
    g.add(mesh(G.sphere(0.05, 18, 14), lacquer(COL.wine, 0.25), [0, 0.92, 0.31], null, [1, 1, 0.6]));
    g.add(mesh(G.sphere(0.035, 14, 10), lacquer(COL.sage, 0.25), [-0.34, 0.92, 0.27], null, [1, 1, 0.6]), mesh(G.sphere(0.035, 14, 10), lacquer(COL.sage, 0.25), [0.34, 0.92, 0.27], null, [1, 1, 0.6]));
    return { body: g };
  } });
item('laco', { name: 'Laço', slot: 'clip', rarity: 'comum', colors: ['rose', 'wine', 'black', 'cream'],
  build: (c) => { const m = fabric(c); return { body: at(grp('Bow', mesh(G.sphere(1, 20, 14), m, [-0.1, 0, 0], [0, 0, 0.35], [0.12, 0.08, 0.05]), mesh(G.sphere(1, 20, 14), m, [0.1, 0, 0], [0, 0, -0.35], [0.12, 0.08, 0.05]), mesh(G.sphere(0.045, 14, 10), m), mesh(G.capsule(0.022, 0.08), m, [-0.04, -0.07, 0], [0, 0, -0.4]), mesh(G.capsule(0.022, 0.08), m, [0.04, -0.07, 0], [0, 0, 0.4])), [0.5, 0.74, 0.25], [0, 0, -0.55]) }; } });
item('presilha', { name: 'Presilhas minimalistas', slot: 'clip', rarity: 'incomum',
  build: () => { const p = pearlM(), gm = metal(COL.metalGold, 0.3); return { body: grp('Clips', mesh(G.capsule(0.016, 0.16, 10), gm, [-0.5, 0.64, 0.23], [0, 0, 0.95]), mesh(G.capsule(0.016, 0.14, 10), gm, [-0.43, 0.7, 0.23], [0, 0, 0.95]), mesh(G.sphere(0.028), p, [-0.57, 0.58, 0.24]), mesh(G.sphere(0.022), p, [-0.38, 0.75, 0.235])) }; } });
// época
item('gorro-natal', { name: 'Gorro de Natal', slot: 'head', rarity: 'evento', coll: ['natal'], season: true,
  build: () => ({ body: floppyCap(fabric('#B4473F'), fabric('#FBF6EE', 'tricô'), true, 0.95) }) });
item('chapeu-festa', { name: 'Chapéu de festa', slot: 'head', rarity: 'evento', coll: ['aniversario', 'ano-novo'], season: true, colors: ['butter', 'rose', 'sage'],
  build: (c) => { const tex = stripesTex(hexOf(c === 'butter' ? COL.butter : c), '#FFF3E0'); const m = mapM(tex, { r: 55 }); return { body: at(grp('PartyHat', mesh(G.cone(0.3, 0.62, 32), m, [0, 0.31, 0]), mesh(G.sphere(0.07, 16, 12), fabric(COL.gold), [0, 0.64, 0]), mesh(G.torus(0.3, 0.025, 8, 32), fabric('cream'), [0, 0.0, 0], [Math.PI / 2, 0, 0])), [0.26, 0.93, 0], [0, 0, -0.32]) }; } });
item('bruxa', { name: 'Chapéu de bruxa', slot: 'head', rarity: 'evento', coll: ['halloween'], season: true, conflicts: ['ears'],
  build: () => { const m = fabric('#2B2724'); return { body: grp('WitchHat', mesh(G.hemi(1, 48, 16), m, [0, 0.62, 0], null, [0.85, 0.5, 0.39]), mesh(brimRing(0.8, 1.38, 0.05, 0.5), dsMat(m), [0, 0.66, 0]), mesh(sweep([[0, 0.95, 0], [0, 1.28, 0], [0.06, 1.58, 0], [0.32, 1.78, 0.02]], (t) => 0.44 * Math.pow(1 - t, 1.15) + 0.015, { segs: 48, radial: 20, sy: 0.8, ref: [0, 0, 1] }), m), mesh(ringTube(ringPts(0.7, 0.84, 0.4), 0.04, 1.8), fabric(COL.wine)), mesh(G.rbox(0.12, 0.1, 0.02, 0.01), metal(COL.metalGold), [0, 0.7, 0.41])) }; } });
item('chapeu-palha', { name: 'Chapéu de palha', slot: 'head', rarity: 'evento', coll: ['junina'], season: true, conflicts: ['ears'],
  build: () => { const s = strawM(), g = grp('StrawHat', mesh(G.hemi(1, 48, 16), s, [0, 0.68, 0], null, [0.8, 0.44, 0.38]), mesh(brimRing(0.79, 1.32, 0.12, 0.5), dsMat(s), [0, 0.7, 0]), mesh(ringTube(ringPts(0.73, 0.82, 0.4), 0.04, 1.5), fabric('#B4473F')));
    [[-0.95, 0.58, 0.21, '#55779B'], [0.85, 0.6, 0.28, '#D9A2A6'], [0.2, 0.62, 0.6, '#93AE95']].forEach(([x, y, z, c]) => g.add(mesh(G.rbox(0.16, 0.012, 0.11, 0.004), fabric(c), [x, y, z], [0, x, 0])));
    return { body: g }; } });

/* ---------- fones ---------- */
function headphones(c, big = false) {
  const m = lacquer(hexOf(c), 0.55), cush = fabric(big ? '#2B2724' : 'cream'), met = metal(COL.metalSilver, 0.35);
  const pts = []; for (let i = 0; i <= 24; i++) { const a = 0.14 + (i / 24) * (Math.PI - 0.28); pts.push([1.08 * Math.cos(a), 0.12 + 0.98 * Math.sin(a), 0]); }
  const g = grp('Headphones', mesh(sweep(pts, 0.045, { segs: 60, radial: 12, sx: 0.8, sy: 1.6, ref: [0, 0, 1] }), m));
  const r = big ? 0.19 : 0.17, h = big ? 0.13 : 0.11;
  for (const s of [-1, 1]) {
    g.add(mesh(G.cyl(r, r, h, 32), m, [s * 1.09, 0.12, 0], [0, 0, Math.PI / 2]));
    g.add(mesh(G.torus(r * 0.78, 0.05, 10, 28), cush, [s * 1.03, 0.12, 0], [0, Math.PI / 2, 0]));
    g.add(mesh(G.torus(r * 0.82, 0.014, 8, 28), met, [s * (1.09 + h / 2), 0.12, 0], [0, Math.PI / 2, 0]));
    g.add(mesh(G.cyl(0.025, 0.025, 0.12, 12), met, [s * 1.09, 0.28, 0]));
  }
  return g;
}
item('headphone', { name: 'Headphones premium', slot: 'ears', rarity: 'incomum', colors: ['cream', 'black', 'olive', 'blue'], unlock: 'importar', coll: ['tecnologia'],
  build: (c) => ({ body: headphones(c) }) });
item('earbuds', { name: 'Fones sem fio', slot: 'ears', rarity: 'comum',
  build: () => { const m = lacquer('#F6F3EE', 0.25), g = grp('Earbuds'); for (const s of [-1, 1]) g.add(mesh(G.sphere(0.06, 18, 14), m, [s * 1.0, 0.14, 0.05]), mesh(G.capsule(0.022, 0.1, 10), m, [s * 1.02, 0.04, 0.07], [0, 0, s * 0.15])); return { body: g }; } });
item('headset', { name: 'Headset gamer', slot: 'ears', rarity: 'raro', colors: ['black', 'olive', 'grey'], coll: ['gamer'],
  build: (c) => { const g = headphones(c, true); g.name = 'Headset'; const led = glowM(COL.sage, 0.7);
    for (const s of [-1, 1]) g.add(mesh(G.torus(0.13, 0.012, 8, 28), led, [s * 1.162, 0.12, 0], [0, Math.PI / 2, 0]));
    g.add(mesh(sweep([[-1.12, 0.06, 0.05], [-0.95, -0.14, 0.22], [-0.65, -0.24, 0.3], [-0.38, -0.23, 0.31]], 0.018, { segs: 30, radial: 8 }), lacquer('#2B2724', 0.5)), mesh(G.sphere(0.04, 14, 10), fabric('#2B2724'), [-0.36, -0.23, 0.31]));
    return { body: g }; } });

/* ---------- óculos ---------- */
function lensShape(kind, w, h, r, s = 1) {
  if (kind === 'circle') return shapeCircle(w / 2);
  if (kind === 'star') return shapeStar(w * 0.62, w * 0.3);
  const sh = new THREE.Shape();
  if (kind === 'aviator') {
    const X = (x) => x * s;
    sh.moveTo(X(-w / 2), h * 0.32); sh.bezierCurveTo(X(-w / 2), h * 0.62, X(w * 0.32), h * 0.62, X(w / 2), h * 0.36);
    sh.bezierCurveTo(X(w * 0.56), -h * 0.2, X(w * 0.18), -h * 0.78, X(-w * 0.12), -h * 0.62); sh.bezierCurveTo(X(-w * 0.42), -h * 0.5, X(-w / 2), -h * 0.1, X(-w / 2), h * 0.32);
    return sh;
  }
  if (kind === 'retro') {
    const t = w / 2, b = w * 0.42, hh = h / 2, k = r;
    sh.moveTo(-t + k, hh); sh.lineTo(t - k, hh); sh.quadraticCurveTo(t, hh, t, hh - k); sh.lineTo(b, -hh + k); sh.quadraticCurveTo(b - 0.01, -hh, b - k, -hh);
    sh.lineTo(-b + k, -hh); sh.quadraticCurveTo(-b + 0.01, -hh, -b, -hh + k); sh.lineTo(-t, hh - k); sh.quadraticCurveTo(-t, hh, -t + k, hh); return sh;
  }
  return shapeRoundRect(w, h, r);
}
function glasses({ kind = 'rect', w = 0.2, h = 0.13, r = 0.04, frame, lens, thick = 0.022, zf = 0.214, dbl = false }) {
  const g = grp('Glasses'), y = K.eyeY + 0.005;
  for (const s of [-1, 1]) {
    const outer = lensShape(kind, w + thick * 2, h + thick * 2, r + thick * 0.7, s); outer.holes.push(lensShape(kind, w, h, r, s));
    g.add(mesh(extrude(outer, 0.016, 0.007, { cs: 40, bs: 2 }), frame, [s * K.eyeX, y, zf]));
    g.add(mesh(new THREE.ShapeGeometry(lensShape(kind, w, h, r, s), 40), lens, [s * K.eyeX, y, zf + 0.003]));
  }
  const bx = K.eyeX - w / 2 - thick * 0.5;
  g.add(mesh(sweep([[-bx, y + h * 0.28, zf], [0, y + h * 0.42, zf + 0.012], [bx, y + h * 0.28, zf]], 0.011, { segs: 16, radial: 8 }), frame));
  if (dbl) g.add(mesh(sweep([[-bx - 0.01, y + h * 0.5, zf], [0, y + h * 0.56, zf + 0.012], [bx + 0.01, y + h * 0.5, zf]], 0.008, { segs: 16, radial: 8 }), frame));
  for (const s of [-1, 1]) {
    const ox = s * (K.eyeX + w / 2 + thick * 0.5);
    g.add(mesh(sweep([[ox, y + h * 0.3, zf - 0.004], [s * 0.66, y + h * 0.33, 0.2], [s * 0.86, y + h * 0.33, 0.232], [s * 1.0, y + h * 0.3, 0.07], [s * 0.98, y + h * 0.2, -0.1]], 0.011, { segs: 40, radial: 8 }), frame));
  }
  return g;
}
const clearLens = () => glassM('#FFFFFF', 0.12);
item('sol-retangular', { name: 'Óculos de sol retangulares', slot: 'eyes', rarity: 'comum', coll: ['streetwear'],
  build: () => ({ body: glasses({ kind: 'rect', w: 0.21, h: 0.13, r: 0.035, frame: lacquer('#24201D', 0.35), lens: glassM('#241E1A', 0.88) }) }) });
item('retro', { name: 'Óculos retrô', slot: 'eyes', rarity: 'incomum',
  build: () => ({ body: glasses({ kind: 'retro', w: 0.22, h: 0.14, r: 0.035, thick: 0.03, frame: lacquer('#7A4A2A', 0.3), lens: glassM('#4A2F18', 0.78) }) }) });
item('transparente', { name: 'Lentes transparentes', slot: 'eyes', rarity: 'comum', coll: ['gamer', 'tecnologia'],
  build: () => ({ body: glasses({ kind: 'rect', w: 0.2, h: 0.135, r: 0.05, thick: 0.026, frame: glassM('#EDE7DC', 0.6), lens: clearLens() }) }) });
item('esportivo', { name: 'Óculos esportivos', slot: 'eyes', rarity: 'raro', coll: ['fitness'],
  build: () => {
    const pts = [[-0.43, 0.075], [0, 0.085], [0.43, 0.075], [0.47, 0.0], [0.4, -0.085], [0.14, -0.095], [0.05, -0.045], [-0.05, -0.045], [-0.14, -0.095], [-0.4, -0.085], [-0.47, 0.0]];
    const sh = new THREE.Shape(); sh.moveTo(...pts[0]); sh.splineThru(pts.slice(1).map((p) => new THREE.Vector2(...p))); sh.lineTo(...pts[0]);
    const lg = new THREE.ShapeGeometry(sh, 30), p = lg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -0.28 * p.getX(i) * p.getX(i)); lg.computeVertexNormals();
    const frame = lacquer('#2B2724', 0.4), y = K.eyeY + 0.01, z = 0.235;
    const topPts = []; for (let i = 0; i <= 16; i++) { const x = -0.45 + (i / 16) * 0.9; topPts.push([x, y + 0.085, z - 0.28 * x * x + 0.004]); }
    const g = grp('SportGlasses', mesh(lg, glassM('#4C6E95', 0.72), [0, y, z]), mesh(sweep(topPts, 0.016, { segs: 32, radial: 8 }), frame));
    for (const s of [-1, 1]) g.add(mesh(sweep([[s * 0.45, y + 0.08, z - 0.056], [s * 0.7, y + 0.08, 0.2], [s * 0.88, y + 0.075, 0.232], [s * 1.0, y + 0.07, 0.06], [s * 0.97, y + 0.06, -0.1]], 0.012, { segs: 30, radial: 8 }), frame));
    return { body: g };
  } });
item('redondo', { name: 'Óculos redondos', slot: 'eyes', rarity: 'comum', unlock: 'primeira-meta', coll: ['universitario'],
  build: () => ({ body: glasses({ kind: 'circle', w: 0.19, h: 0.19, thick: 0.012, frame: metal(COL.metalGold, 0.3), lens: clearLens() }) }) });
item('aviador', { name: 'Óculos aviador', slot: 'eyes', rarity: 'raro', unlock: 'categorias', coll: ['viagem', 'luxo'],
  build: () => ({ body: glasses({ kind: 'aviator', w: 0.22, h: 0.17, thick: 0.011, frame: metal(COL.metalGold, 0.28), lens: glassM('#6B4A2E', 0.62), dbl: true }) }) });
item('colorida', { name: 'Armação colorida', slot: 'eyes', rarity: 'incomum', colors: ['rose', 'blue', 'olive', 'wine', 'butter'], coll: ['lifestyle', 'carnaval'],
  build: (c) => ({ body: glasses({ kind: 'rect', w: 0.2, h: 0.145, r: 0.065, thick: 0.03, frame: lacquer(hexOf(c === 'butter' ? COL.butter : c), 0.35), lens: clearLens() }) }) });
item('ambar', { name: 'Lentes âmbar', slot: 'eyes', rarity: 'raro',
  build: () => ({ body: glasses({ kind: 'rect', w: 0.205, h: 0.14, r: 0.06, thick: 0.017, frame: lacquer('#24201D', 0.35), lens: glassM('#D98E2B', 0.55) }) }) });
item('oculos-festa', { name: 'Óculos de estrela', slot: 'eyes', rarity: 'evento', coll: ['ano-novo'], season: true,
  build: () => ({ body: glasses({ kind: 'star', w: 0.22, h: 0.22, thick: 0.02, frame: metal(COL.metalGold, 0.3), lens: glassM(COL.gold, 0.35) }) }) });

/* ---------- roupas ---------- */
function garmentShapes(C, neckFn, gap = 0) {
  const R = C.R, xs = C.xs, ys = C.ys, N = 30, out = [];
  const neck = (x0, x1) => { const p = []; for (let i = 1; i <= N; i++) { const x = lerp(x0, x1, i / N); p.push([x, neckFn(x)]); } return p; };
  if (!gap) { const s = new THREE.Shape(); s.moveTo(-xs, ys); s.absarc(0, 0, R, Math.PI - C.th, TAU + C.th, false); neck(xs, -xs).forEach(([x, y]) => s.lineTo(x, y)); out.push(s); }
  else {
    const by = -Math.sqrt(R * R - gap * gap);
    const a = new THREE.Shape(); a.moveTo(gap, neckFn(gap)); a.lineTo(gap, by); a.absarc(0, 0, R, Math.atan2(by, gap), C.th, false); neck(xs, gap).forEach(([x, y]) => a.lineTo(x, y)); out.push(a);
    const b = new THREE.Shape(); b.moveTo(-gap, neckFn(-gap)); neck(-gap, -xs).forEach(([x, y]) => b.lineTo(x, y)); b.absarc(0, 0, R, Math.PI - C.th, TAU + Math.atan2(by, -gap), false); b.lineTo(-gap, neckFn(-gap)); out.push(b);
  }
  return out;
}
const crew = (C) => (x) => neckY(C, x);
const vneck = (C, n0 = -0.62) => (x) => n0 + (C.ys - n0) * Math.pow(Math.min(1, Math.abs(x) / C.xs), 1.15);
function garmentMesh(C, mat, neckFn, gap = 0) { return garmentShapes(C, neckFn, gap).map((s) => { const m = mesh(extrude(s, C.depth, C.bevel, { bt: C.bt, bs: 5, cs: 48 }), mat); m.userData.slab = true; return m; }); }
/**
 * Costas inteiras de um casaco aberto na frente: um painel fechado, um pouco mais fino, que
 * só aparece no vão das costas (na frente ele fica escondido dentro do corpo).
 */
function backFill(C, mat, shape) {
  const m = mesh(extrude(shape, C.depth / 2, C.bevel - 0.006, { bt: C.bt - 0.004, bs: 5, cs: 48 }), mat, [0, 0, -C.depth / 4]);
  m.userData.slab = true; return m;
}
function sleeves(mat, kind, C = CLOTH.top, cuffMat = mat) {
  const r = C === CLOTH.outer ? 0.1 : 0.088;
  if (kind === 'none') return {};
  const sleeve = { r: kind === 'short' ? r * 1.1 : r, len: kind === 'short' ? 0.28 : 9, kind };
  // Manga longa: um tubo só que estica junto com o braço reto; no punho fica só o punho da manga.
  const tube = () => { const m = mesh(new THREE.CylinderGeometry(r, r, 1, 22, 1, true).translate(0, -0.5, 0), mat); m.userData.stretch = 0.075; return m; };
  const upper = (s) => kind === 'short'
    ? grp('Sleeve', mesh(G.sphere(r * 1.02, 22, 14), mat), mesh(G.cyl(r * 1.02, r * 1.1, 0.27, 22), mat, [0, -0.135, 0]), mesh(G.torus(r * 1.08, 0.018, 8, 26), cuffMat, [0, -0.265, 0], [Math.PI / 2, 0, 0]))
    : grp('Sleeve', mesh(G.sphere(r, 22, 14), mat), tube());
  const fore = kind === 'long' ? (s) => grp('Cuff', mesh(G.torus(r * 1.0, 0.024, 8, 26), cuffMat, [0, -K.fore + 0.075, 0], [Math.PI / 2, 0, 0])) : null;
  return { upper, fore, sleeve };
}
function neckRib(C, neckFn, mat, r = 0.03, lim = 0.86) { const pts = []; for (let i = 0; i <= 30; i++) { const x = lerp(-C.xs * lim, C.xs * lim, i / 30); pts.push([x, neckFn(x) + C.bevel * 0.8, C.zf - 0.03]); } return mesh(sweep(pts, r, { segs: 60, radial: 10 }), mat); }
function buttons(xs, ys, z, mat, r = 0.022) { return ys.map((y, i) => mesh(G.sphere(r, 14, 10), mat, [Array.isArray(xs) ? xs[i] : xs, y, z], null, [1, 1, 0.5])); }
function collarFlaps(mat, y0, z, spread = 0.27, drop = 0.2) {
  return [1, -1].map((s) => { const sh = new THREE.Shape(); sh.moveTo(0.01 * s, y0); sh.lineTo(spread * s, y0 + 0.07); sh.lineTo(0.09 * s, y0 - drop); sh.closePath(); return mesh(extrude(sh, 0.018, 0.012, { bs: 2 }), mat, [0, 0, z + 0.01]); });
}
function pocket(mat, x, y, z, w = 0.2, h = 0.18) { return mesh(G.rbox(w, h, 0.03, 0.02), mat, [x, y, z]); }

function top(id, def) { item(id, { slot: 'top', thumb: 'worn', ...def }); }
top('camiseta', { name: 'Camiseta oversized', rarity: 'comum', colors: ['cream', 'black', 'sage', 'rose', 'blue', 'grey'], coll: ['lifestyle', 'carnaval'],
  build: (c) => { const C = CLOTH.top, m = fabric(c), nf = crew(C); return { body: grp('Tee', garmentMesh(C, m, nf), neckRib(C, nf, m, 0.028)), ...sleeves(m, 'short', C) }; } });
top('moletom', { name: 'Moletom oversized', rarity: 'incomum', colors: ['olive', 'grey', 'black', 'cream', 'wine', 'sage', 'blue'], unlock: 'semana', coll: ['streetwear', 'gamer', 'tecnologia', 'cozy', 'natal'],
  build: (c) => { const C = CLOTH.top, m = fabric(c, 'tricô'), nf = crew(C); return { body: grp('Sweatshirt', garmentMesh(C, m, nf), neckRib(C, nf, m, 0.04)), ...sleeves(m, 'long', C) }; } });
/**
 * Capuz abaixado: a borda enrolada sai da gola da frente, passa por cima dos ombros e contorna
 * a gola das costas; o capuz fica deitado nas costas, preso a essa borda (sem vão até a roupa).
 * Com casaco por cima, ele sai pela gola e deita sobre as costas do casaco.
 */
function hood(C, nf, m, ctx) {
  const back = (ctx && ctx.outer ? CLOTH.outer.zf : C.zf), g = grp('Hood');
  const rimY = (x) => neckY(C, x) + C.bevel * 0.8, zb = -(back + 0.02);
  // borda: frente direita → ombro → costas → ombro → frente esquerda
  const pts = [], rad = [];
  const push = (p, r) => { pts.push(V(...p)); rad.push(r); };
  const fx = [0.62, 0.74, 0.83];
  for (const x of fx) push([x, rimY(x), C.zf - 0.025], 0.04);
  push([0.915, 0.085, 0.16], 0.045); push([0.965, 0.1, 0.0], 0.05); push([0.915, 0.085, -0.17], 0.058);
  for (let i = 0; i <= 12; i++) { const x = lerp(0.83, -0.83, i / 12); push([x, rimY(x), zb + (Math.abs(x) > 0.7 ? 0.02 : 0)], 0.072); }
  push([-0.915, 0.085, -0.17], 0.058); push([-0.965, 0.1, 0.0], 0.05); push([-0.915, 0.085, 0.16], 0.045);
  for (const x of fx.slice().reverse()) push([-x, rimY(x), C.zf - 0.025], 0.04);
  // raio ao longo do comprimento (o tubo engrossa nas costas e afina na frente)
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const total = cum[cum.length - 1];
  const rAt = (t) => { const d = t * total; let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const k = clamp((d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), 0, 1); return lerp(rad[i - 1], rad[i], smooth(k)); };
  g.add(mesh(sweep(pts, rAt, { segs: 140, radial: 14, ref: [0, 1, 0] }), m));
  // o capuz deitado: um "escudo" macio que pende da borda das costas
  const W = 0.56, top = (x) => rimY(x) - 0.02, bot = -0.78;
  const sh = new THREE.Shape(); sh.moveTo(-W, top(W));
  for (let i = 1; i <= 24; i++) { const x = lerp(-W, W, i / 24); sh.lineTo(x, top(x)); }
  sh.bezierCurveTo(W + 0.03, -0.55, W * 0.55, bot + 0.02, 0, bot);
  sh.bezierCurveTo(-W * 0.55, bot + 0.02, -W - 0.03, -0.55, -W, top(W));
  // estufa o lado de fora (o que se vê de costas), mais cheio no meio, como tecido dobrado
  const pg = extrude(sh, 0.035, 0.035, { bt: 0.03, bs: 4, cs: 40 }), pp = pg.attributes.position, puff = (x, y) => { const v = clamp((top(x) - y) / (top(x) - bot), 0, 1); return 0.05 * Math.max(0, 1 - (x / W) ** 2) * Math.sqrt(4 * v * (1 - v)); };
  for (let i = 0; i < pp.count; i++) if (pp.getZ(i) < 0) pp.setZ(i, pp.getZ(i) - puff(pp.getX(i), pp.getY(i)));
  pg.computeVertexNormals();
  const pz = zb - 0.035; g.add(mesh(pg, m, [0, 0, pz]));
  // costura do meio do capuz, por cima do estufado
  const seam = []; for (let i = 0; i <= 10; i++) { const y = lerp(rimY(0) - 0.06, bot + 0.04, i / 10); seam.push([0, y, pz - 0.0475 - puff(0, y) - 0.002]); }
  g.add(mesh(sweep(seam, 0.009, { segs: 24, radial: 8 }), m));
  g.userData.hood = true;
  return g;
}
top('hoodie', { name: 'Hoodie com capuz', rarity: 'incomum', colors: ['grey', 'black', 'olive', 'rose', 'blue', 'wine'], coll: ['universitario'], hood: true,
  build: (c, ctx) => {
    const C = CLOTH.top, m = fabric(c), nf = crew(C), g = grp('Hoodie', garmentMesh(C, m, nf), neckRib(C, nf, m, 0.035));
    g.add(hood(C, nf, m, ctx));
    const pk = new THREE.Shape(); pk.moveTo(-0.3, -0.6); pk.lineTo(0.3, -0.6); pk.lineTo(0.38, -0.86); pk.quadraticCurveTo(0, -0.9, -0.38, -0.86); pk.closePath();
    g.add(mesh(extrude(pk, 0.016, 0.012, { bs: 2 }), m, [0, 0, C.zf + 0.01]));
    for (const s of [-1, 1]) { g.add(mesh(sweep([[s * 0.11, nf(0.11) + 0.07, C.zf + 0.005], [s * 0.115, -0.5, C.zf + 0.012], [s * 0.12, -0.6, C.zf + 0.01]], 0.011, { segs: 16, radial: 8 }), fabric('cream'))); g.add(mesh(G.capsule(0.015, 0.03, 8), metal(COL.metalSilver), [s * 0.12, -0.62, C.zf + 0.01])); }
    return { body: g, ...sleeves(m, 'long', C) };
  } });
top('camisa', { name: 'Camisa casual', rarity: 'comum', colors: ['sage', 'cream', 'blue', 'wine', 'rose', 'earth'], coll: ['viagem', 'namorados'],
  build: (c) => { const C = CLOTH.top, m = fabric(c), nf = vneck(C, -0.55); return { body: grp('Shirt', garmentMesh(C, m, nf), collarFlaps(m, -0.38, C.zf, 0.25, 0.16), buttons(0, [-0.62, -0.78], C.zf + 0.005, vinyl('cream')), pocket(m, 0.45, -0.56, C.zf)), ...sleeves(m, 'short', C) }; } });
top('camisa-botao', { name: 'Camisa de botão', rarity: 'incomum', colors: ['white', 'blue', 'cream', 'black'], coll: ['ano-novo'],
  build: (c) => { const C = CLOTH.top, m = fabric(c), nf = vneck(C, -0.5); return { body: grp('ButtonShirt', garmentMesh(C, m, nf), collarFlaps(m, -0.36, C.zf, 0.24, 0.15), mesh(G.rbox(0.07, 0.46, 0.02, 0.008), m, [0, -0.72, C.zf]), buttons(0, [-0.56, -0.68, -0.8, -0.92], C.zf + 0.012, vinyl('cream'), 0.018)), ...sleeves(m, 'long', C) }; } });
top('pijama', { name: 'Pijama', rarity: 'incomum', coll: ['cozy'],
  build: () => { const C = CLOTH.top, m = fabric('#B9CBE0', 'algodao', starsTex()), nf = vneck(C, -0.5); return { body: grp('Pajama', garmentMesh(C, m, nf), collarFlaps(fabric('#FFF3E0'), -0.36, C.zf, 0.25, 0.15), buttons(0, [-0.6, -0.74, -0.88], C.zf + 0.008, vinyl('cream'))), ...sleeves(m, 'long', C, fabric('#FFF3E0')) }; } });
top('esportiva', { name: 'Roupa esportiva', rarity: 'comum', colors: ['blue', 'black', 'sage', 'rose'], coll: ['fitness'],
  build: (c) => { const C = CLOTH.top, m = fabric(c), w = fabric('cream'), nf = crew(C), g = grp('Sport', garmentMesh(C, m, nf), neckRib(C, nf, w, 0.026));
    for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 12; i++) { const a = -0.25 - (i / 12) * 0.9; pts.push([s * Math.cos(a) * 1.0, Math.sin(a) * 1.0, C.zf - 0.04]); } g.add(mesh(sweep(pts, 0.018, { segs: 24, radial: 8 }), w)); }
    return { body: g, ...sleeves(w, 'short', C, m) }; } });
top('scrub', { name: 'Scrub de enfermagem', rarity: 'raro', colors: ['sage', 'blue', 'wine', 'rose'], coll: ['enfermagem'],
  build: (c) => { const C = CLOTH.top, m = fabric(c), nf = vneck(C, -0.6), g = grp('Scrub', garmentMesh(C, m, nf), pocket(m, 0.45, -0.58, C.zf, 0.22, 0.2));
    g.add(mesh(G.cyl(0.014, 0.014, 0.14, 10), lacquer(COL.navy), [0.4, -0.47, C.zf + 0.012]), mesh(G.cyl(0.014, 0.014, 0.12, 10), lacquer(COL.wine), [0.45, -0.48, C.zf + 0.012]), mesh(G.cyl(0.016, 0.016, 0.13, 10), metal(COL.metalSilver), [0.5, -0.47, C.zf + 0.012]));
    return { body: g, ...sleeves(m, 'short', C) }; } });
top('camisa-xadrez', { name: 'Camisa xadrez', rarity: 'evento', coll: ['junina'], season: true,
  build: () => { const C = CLOTH.top, m = fabric('#FFFFFF', 'algodao', plaidTex()), nf = vneck(C, -0.5); return { body: grp('Plaid', garmentMesh(C, m, nf), collarFlaps(m, -0.36, C.zf, 0.24, 0.15), buttons(0, [-0.6, -0.74, -0.88], C.zf + 0.008, vinyl('cream'))), ...sleeves(m, 'long', C) }; } });

function outer(id, def) { item(id, { slot: 'outer', thumb: 'worn', ...def }); }
outer('varsity', { name: 'Jaqueta varsity', rarity: 'raro', colors: ['wine', 'navy', 'olive', 'black'], unlock: 'meta-pessoal', coll: ['streetwear'],
  build: (c) => { const C = CLOTH.outer, m = fabric(c), cr = fabric('cream'), nf = crew(C), g = grp('Varsity', garmentMesh(C, m, nf), neckRib(C, nf, cr, 0.04), buttons(0, [-0.55, -0.7, -0.85], C.zf + 0.008, metal(COL.metalSilver, 0.3), 0.02));
    const cs = new THREE.Shape(); cs.absarc(0, 0, 0.1, 0.75, TAU - 0.75, false); cs.absarc(0, 0, 0.055, TAU - 0.75, 0.75, true); cs.closePath();
    g.add(mesh(extrude(cs, 0.014, 0.008), cr, [-0.46, -0.6, C.zf + 0.01]));
    return { body: g, ...sleeves(cr, 'long', C, m) }; } });
outer('puffer', { name: 'Jaqueta puffer', rarity: 'raro', colors: ['black', 'olive', 'cream', 'blue', 'earth'], coll: ['cozy'], bulk: 0.055,
  build: (c) => { const C = CLOTH.outer, m = lacquer(hexOf(c), 0.62), nf = crew(C), g = grp('Puffer', garmentMesh(C, m, nf), neckRib(C, nf, m, 0.05), mesh(G.rbox(0.02, 0.5, 0.02, 0.008), metal(COL.metalSilver), [0, -0.72, C.zf + 0.01]));
    for (const y of RIDGES) { const w = Math.sqrt(Math.max(0.05, (C.R + C.bevel) ** 2 - y * y)) - 0.02; g.add(mesh(ringTube(ringPts(y, w, C.zf + 0.0), 0.055, 1.0), m)); }
    return { body: g, ...sleeves(m, 'long', C) }; } });
outer('jeans', { name: 'Jaqueta jeans', rarity: 'incomum', open: true, gap: 0.13,
  build: () => { const C = CLOTH.outer, m = fabric('#FFFFFF', 'algodao', denimTex()), st = fabric('#E9C98F'), nf = crew(C), g = grp('Denim', garmentMesh(C, m, nf, 0.13), backFill(C, m, garmentShapes(C, nf)[0]), collarFlaps(m, -0.4, C.zf, 0.32, 0.18));
    for (const s of [-1, 1]) { g.add(pocket(m, s * 0.45, -0.6, C.zf, 0.22, 0.13), mesh(G.sphere(0.02, 12, 8), metal('#B7793E', 0.35), [s * 0.45, -0.58, C.zf + 0.025])); g.add(mesh(sweep([[s * 0.16, -0.45, C.zf + 0.004], [s * 0.16, -0.95, C.zf + 0.004]], 0.006, { segs: 6, radial: 6 }), st)); }
    g.add(...buttons([0.19, 0.19, 0.19], [-0.55, -0.7, -0.85], C.zf + 0.008, metal('#B7793E', 0.35), 0.022));
    return { body: g, ...sleeves(m, 'long', C) }; } });
outer('colete', { name: 'Colete acolchoado', rarity: 'incomum', colors: ['olive', 'black', 'cream', 'earth'], bulk: 0.05,
  build: (c) => { const C = CLOTH.outer, m = lacquer(hexOf(c), 0.6), nf = crew(C), g = grp('Vest', garmentMesh(C, m, nf), neckRib(C, nf, m, 0.045), mesh(G.rbox(0.02, 0.5, 0.02, 0.008), metal(COL.metalSilver), [0, -0.72, C.zf + 0.01]));
    for (const y of RIDGES) { const w = Math.sqrt(Math.max(0.05, (C.R + C.bevel) ** 2 - y * y)) - 0.02; g.add(mesh(ringTube(ringPts(y, w, C.zf), 0.05, 1.0), m)); }
    return { body: g }; } });
function lapels(mat, z, gap) { return [1, -1].map((s) => { const sh = new THREE.Shape(); sh.moveTo(s * (gap + 0.01), -0.42); sh.lineTo(s * 0.4, -0.32); sh.lineTo(s * 0.33, -0.5); sh.lineTo(s * (gap + 0.02), -0.86); sh.closePath(); return mesh(extrude(sh, 0.016, 0.01, { bs: 2 }), mat, [0, 0, z + 0.012]); }); }
outer('blazer', { name: 'Blazer', rarity: 'epico', colors: ['navy', 'black', 'grey', 'wine'], coll: ['empresario', 'luxo'], open: true, gap: 0.15, hides: ['top'],
  build: (c) => { const C = CLOTH.outer, T = CLOTH.top, m = fabric(c), sh = fabric('white'), g = grp('Blazer', garmentMesh(C, m, crew(C), 0.15), backFill(C, m, garmentShapes(C, crew(C))[0]), lapels(m, C.zf, 0.15));
    g.add(...garmentMesh(T, sh, vneck(T, -0.5)));
    const tie = new THREE.Shape(); tie.moveTo(0, -0.45); tie.lineTo(0.05, -0.5); tie.lineTo(0.065, -0.86); tie.lineTo(0, -0.94); tie.lineTo(-0.065, -0.86); tie.lineTo(-0.05, -0.5); tie.closePath();
    g.add(mesh(extrude(tie, 0.016, 0.01), fabric(COL.wine), [0, 0, T.zf + 0.012]), mesh(G.rbox(0.09, 0.07, 0.04, 0.015), fabric(COL.wine), [0, -0.44, T.zf + 0.015]));
    g.add(...buttons([0.17, 0.17], [-0.78, -0.92], C.zf + 0.006, vinyl('#2B2724'), 0.022));
    return { body: g, ...sleeves(m, 'long', C) }; } });
outer('jaleco', { name: 'Jaleco', rarity: 'raro', coll: ['enfermagem'], open: true, gap: 0.17,
  build: () => {
    const C = CLOTH.outer, m = fabric('#F8F5EF'), nf = crew(C), gap = 0.17, g = grp('LabCoat'), ang = -0.85;
    for (const s of [1, -1]) {
      const sh = new THREE.Shape();
      sh.moveTo(s * gap, nf(gap)); sh.lineTo(s * gap, -1.1); sh.lineTo(s * 0.62, -1.1); sh.quadraticCurveTo(s * 0.86, -1.08, s * C.R * Math.cos(ang), C.R * Math.sin(ang));
      if (s > 0) sh.absarc(0, 0, C.R, ang, C.th, false); else sh.absarc(0, 0, C.R, Math.PI - ang, Math.PI - C.th, true);
      for (let i = 1; i <= 30; i++) { const x = lerp(s * C.xs, s * gap, i / 30); sh.lineTo(x, nf(x)); }
      const p = mesh(extrude(sh, C.depth, C.bevel, { bt: C.bt, bs: 5, cs: 48 }), m); p.userData.slab = true; g.add(p);
    }
    // costas inteiras, com o mesmo contorno das duas metades juntas
    const bk = new THREE.Shape(); bk.moveTo(-0.62, -1.1); bk.lineTo(0.62, -1.1); bk.quadraticCurveTo(0.86, -1.08, C.R * Math.cos(ang), C.R * Math.sin(ang));
    bk.absarc(0, 0, C.R, ang, C.th, false); for (let i = 1; i <= 40; i++) { const x = lerp(C.xs, -C.xs, i / 40); bk.lineTo(x, nf(x)); }
    bk.absarc(0, 0, C.R, Math.PI - C.th, Math.PI - ang, false); bk.quadraticCurveTo(-0.86, -1.08, -0.62, -1.1);
    g.add(backFill(C, m, bk));
    g.add(...lapels(m, C.zf, gap), pocket(m, -0.48, -0.9, C.zf, 0.24, 0.2), pocket(m, 0.48, -0.9, C.zf, 0.24, 0.2), pocket(m, -0.5, -0.56, C.zf, 0.2, 0.14));
    g.add(mesh(G.cyl(0.014, 0.014, 0.14, 10), lacquer(COL.navy), [-0.47, -0.46, C.zf + 0.015]));
    return { body: g, ...sleeves(m, 'long', C) };
  } });
outer('capa', { name: 'Capa', rarity: 'evento', coll: ['halloween'], season: true, shell: false,
  build: () => { const m = dsMat(fabric('#2B2724')), g = grp('Cape', mesh(new THREE.CylinderGeometry(1.1, 1.32, 1.75, 36, 1, true, Math.PI / 2 + 0.2, Math.PI - 0.4), m, [0, -0.3, -0.05], null, [1, 1, 0.42]));
    for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(s * 0.32, 0.5); sh.lineTo(s * 0.42, 0.02); sh.closePath(); g.add(mesh(extrude(sh, 0.02, 0.01), fabric(COL.wine), [s * 0.62, 0.32, -0.22], [0, s * 0.4, 0])); }
    return { body: g }; } });

/* ---------- cachecol ---------- */
/** Frente do anel do cachecol (para os braços passarem por cima dele). */
function scarfFront(ctx) {
  const extra = (ctx.top ? 0.07 : 0) + (ctx.outer ? 0.1 : 0), dz = 0.29 + (ctx.top ? 0.04 : 0) + (ctx.outer ? 0.07 : 0), out = [];
  // só a parte da frente: nos lados o anel passa em volta do ombro, e ali o braço já nasce por baixo dele
  for (let i = 4; i <= 28; i++) { const a = (i / 32) * Math.PI, c = Math.cos(a), sn = Math.sin(a), y = -0.46 + 0.38 * c * c, w = Math.sqrt(Math.max(0.02, 1 - y * y)) + 0.075 + extra; out.push({ x: w * Math.sign(c) * Math.pow(Math.abs(c), 0.55), y, z: dz * Math.pow(sn, 0.55), k: smoothstep(0.38, 0.75, sn) }); }
  return out;
}
function scarf(m, ctx, tailMat = m) {
  const extra = (ctx.top ? 0.07 : 0) + (ctx.outer ? 0.1 : 0), dz = 0.29 + (ctx.top ? 0.04 : 0) + (ctx.outer ? 0.07 : 0), pts = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU, c = Math.cos(a), sn = Math.sin(a), y = -0.46 + 0.38 * c * c * (sn > 0 ? 1 : 0.85);
    const w = Math.sqrt(Math.max(0.02, 1 - y * y)) + 0.075 + extra;
    pts.push(V(w * Math.sign(c) * Math.pow(Math.abs(c), 0.55), y, dz * Math.sign(sn) * Math.pow(Math.abs(sn), 0.55)));
  }
  const tz = (x, yy) => surfaceZ(x, yy, ctx) + 0.09;
  return grp('Scarf', mesh(sweep(pts, 0.085, { closed: true, segs: 128, radial: 12, sx: 1, sy: 1.25, ref: [0, 1, 0] }), m), mesh(sweep([[-0.42, -0.46, tz(-0.42, -0.46)], [-0.48, -0.72, tz(-0.48, -0.72) + 0.01], [-0.46, -0.98, tz(-0.46, -0.98)]], 0.075, { segs: 24, radial: 12, sx: 1.6, sy: 0.55, ref: [0, 0, 1] }), tailMat));
}
item('cachecol', { name: 'Cachecol de tricô', slot: 'scarf', rarity: 'comum', colors: ['wine', 'cream', 'olive', 'rose', 'blue'], coll: ['cozy'], conflicts: ['neck'], thumb: 'worn',
  build: (c, ctx) => ({ body: scarf(fabric(c, 'tricô'), ctx) }) });
item('cachecol-natal', { name: 'Cachecol listrado', slot: 'scarf', rarity: 'evento', coll: ['natal'], season: true, conflicts: ['neck'], thumb: 'worn',
  build: (c, ctx) => { const m = fabric('#FFFFFF', 'tricô', stripesTex('#B4473F', '#FBF6EE')); return { body: scarf(m, ctx) }; } });

/* ---------- colares e broches ---------- */
/* Colares: dão a volta inteira no corpo vestido. Na frente seguem a gola, passam por cima dos
   ombros (acima do braço e por fora da roupa) e nas costas ficam acima da gola de trás e do capuz. */
const NECK_FRONT = [[-0.86, -0.22], [-0.66, -0.39], [-0.34, -0.49], [0, -0.52], [0.34, -0.49], [0.66, -0.39], [0.86, -0.22]];
const NECK_BACK = [[0.8, 0.08], [0.5, -0.03], [0, -0.09], [-0.5, -0.03], [-0.8, 0.08]];
const SHOULDER = [0.95, 0.16];
const overL = { over: [-SHOULDER[0], SHOULDER[1]] }, overR = { over: SHOULDER };
const onBack = (pts, dy = 0) => pts.map(([x, y]) => [x, y + dy, -1]);
/** Volta das costas (da direita para a esquerda). Com capuz, deita por cima da borda enrolada dele. */
function neckBack(ctx, dy = 0) {
  if (!ctx.hood) return onBack(NECK_BACK, dy);
  return [0.82, 0.55, 0.25, 0, -0.25, -0.55, -0.82].map((x) => [x, neckY(CLOTH.top, x) + CLOTH.top.bevel * 0.8 + dy * 0.3, -1]);
}
function neckLoop(ctx, lift = 0.022, low = 0, n = 180) {
  const f = NECK_FRONT.map(([x, y]) => [x, y - (Math.abs(x) < 0.5 ? low : 0), 1]);
  return bodyPath([...f, overR, ...neckBack(ctx), overL], lift, ctx, { closed: true, n });
}
/** Elos de corrente ao longo do caminho, deitados sobre o corpo (a normal do caminho diz para onde é "fora"). */
function chainGeo(path, link = 0.017, step = 0.04, closed = true) {
  const curve = new THREE.CatmullRomCurve3(path.pts, closed, 'centripetal'), len = curve.getLength(), n = Math.floor(len / step), geos = [];
  const base = new THREE.TorusGeometry(link, link * 0.34, 6, 12), T = V(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), P = V();
  for (let i = 0; i < n + (closed ? 0 : 1); i++) {
    const t = i / n; curve.getPointAt(t, P); curve.getTangentAt(t, T);
    const up = path.refAt(t), xA = T.clone(), zA = up.clone().addScaledVector(T, -up.dot(T)).normalize(), yA = V().crossVectors(zA, xA);
    m4.makeBasis(xA, yA, zA); q.setFromRotationMatrix(m4);
    if (i % 2) q.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2));
    geos.push(base.clone().applyMatrix4(new THREE.Matrix4().compose(P, q, V(1.25, 1, 1))));
  }
  return mergeGeometries(geos);
}
function beadsGeo(points, r, step, closed = true) { const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal'), n = Math.floor(curve.getLength() / step), base = new THREE.SphereGeometry(r, 12, 9), gs = []; for (let i = 0; i < n + (closed ? 0 : 1); i++) gs.push(base.clone().translate(...curve.getPointAt(i / n).toArray())); return mergeGeometries(gs); }
const lowestFront = (pts) => pts.reduce((a, p) => (p.z > 0 && p.y < a.y ? p : a), pts[0]);
item('corrente-ouro', { name: 'Corrente dourada', slot: 'neck', rarity: 'raro', unlock: 'desafio', coll: ['streetwear', 'luxo'], thumb: 'worn',
  build: (c, ctx) => ({ body: grp('GoldChain', mesh(chainGeo(neckLoop(ctx, 0.024)), metal(COL.metalGold, 0.3))) }) });
item('corrente-prata', { name: 'Corrente prateada', slot: 'neck', rarity: 'incomum', thumb: 'worn',
  build: (c, ctx) => ({ body: grp('SilverChain', mesh(chainGeo(neckLoop(ctx, 0.02), 0.014, 0.034), metal(COL.metalSilver, 0.28))) }) });
item('pingente', { name: 'Colar com pingente', slot: 'neck', rarity: 'epico', unlock: 'meta-compartilhada', thumb: 'worn', coll: ['namorados'],
  build: (c, ctx) => { const L = neckLoop(ctx, 0.015, 0.04), low = lowestFront(L.pts);
    return { body: grp('Pendant', mesh(sweep(L.pts, 0.008, { closed: true, segs: 200, radial: 6 }), lacquer(COL.choco, 0.5)), mesh(extrude(shapeHeart(0.07), 0.02, 0.012), metal(COL.metalGold, 0.3), [low.x, low.y - 0.08, dressedZ(low.x, low.y - 0.08, ctx) + 0.03])) }; } });
item('perolas', { name: 'Colar de pérolas', slot: 'neck', rarity: 'raro', thumb: 'worn', coll: ['luxo'],
  build: (c, ctx) => ({ body: grp('Pearls', mesh(beadsGeo(neckLoop(ctx, 0.03).pts, 0.028, 0.058), pearlM())) }) });
item('estetoscopio', { name: 'Estetoscópio', slot: 'neck', rarity: 'raro', coll: ['enfermagem'], thumb: 'worn',
  build: (c, ctx) => { const tube = lacquer('#3E4A57', 0.5), met = metal(COL.metalSilver, 0.3);
    const L = bodyPath([[-0.44, -0.66, 1], [-0.5, -0.53, 1], [-0.66, -0.37, 1], [-0.86, -0.2, 1], overL, ...neckBack(ctx, 0.02).reverse(), overR, [0.86, -0.2, 1], [0.67, -0.34, 1], [0.56, -0.45, 1]], 0.032, ctx, { n: 180 });
    const a = L.pts[0], b = L.pts[L.pts.length - 1];
    return { body: grp('Stethoscope', mesh(sweep(L.pts, 0.022, { segs: 200, radial: 10 }), tube),
      mesh(G.cyl(0.07, 0.07, 0.035, 28), met, [a.x, a.y - 0.06, a.z + 0.01], [Math.PI / 2, 0, 0]), mesh(G.torus(0.07, 0.012, 8, 28), lacquer('#3E4A57'), [a.x, a.y - 0.06, a.z + 0.03]),
      mesh(sweep([b, V(b.x - 0.05, b.y - 0.08, b.z + 0.01), V(b.x - 0.02, b.y - 0.16, b.z + 0.01)], 0.01, { segs: 10, radial: 6 }), met), mesh(G.sphere(0.022), lacquer('#2B2724'), [b.x - 0.02, b.y - 0.17, b.z + 0.01])) }; } });
item('medalha', { name: 'Medalha', slot: 'neck', rarity: 'epico', unlock: 'desafio', thumb: 'worn',
  build: (c, ctx) => { const m = metal(COL.metalGold, 0.3), mz = dressedZ(0, -0.68, ctx) + 0.06;
    const L = bodyPath([{ p: [-0.04, -0.6, mz], n: [0, 0, 1] }, [-0.3, -0.45, 1], [-0.62, -0.2, 1], [-0.84, 0.0, 1], overL, ...neckBack(ctx).reverse(), overR, [0.84, 0.0, 1], [0.62, -0.2, 1], [0.3, -0.45, 1], { p: [0.04, -0.6, mz], n: [0, 0, 1] }], 0.03, ctx, { n: 160 });
    return { body: grp('Medal', mesh(sweep(L.pts, 0.04, { segs: 200, radial: 8, sx: 1.4, sy: 0.3, refAt: L.refAt }), fabric(COL.wine)),
      mesh(extrude(shapeCircle(0.11), 0.025, 0.012), m, [0, -0.74, mz + 0.01]), mesh(extrude(shapeStar(0.06, 0.027), 0.012, 0.005), m, [0, -0.74, mz + 0.032])) }; } });
item('colar-havaiano', { name: 'Colar havaiano', slot: 'neck', rarity: 'evento', coll: ['carnaval'], season: true, thumb: 'worn',
  build: (c, ctx) => { const L = neckLoop(ctx, 0.05, 0.05, 110), g = grp('Lei'); const cols = [COL.rose, COL.butter, '#FBF6EE', COL.sage];
    cols.forEach((cc, k) => { const pts = L.pts.filter((_, i) => i % 4 === k); if (pts.length > 2) g.add(mesh(mergeGeometries(pts.map((p) => new THREE.SphereGeometry(0.05, 12, 9).translate(p.x, p.y, p.z))), fabric(cc))); }); return { body: g }; } });
function brooch(name, build) { return { slot: 'brooch', thumb: 'worn', build: (c, ctx) => { const x = 0.52, y = -0.6, z = surfaceZ(x, y, ctx) + 0.034; return { body: at(build(c), [x, y, z]) }; }, name }; }
item('broche-flor', { rarity: 'comum', colors: ['rose', 'cream', 'butter', 'sage'], ...brooch('Broche de flor', (c) => { const m = fabric(c === 'butter' ? COL.butter : c), g = grp('FlowerPin', mesh(G.sphere(0.03), vinyl(COL.gold))); for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; g.add(mesh(G.sphere(1, 14, 10), m, [Math.cos(a) * 0.045, Math.sin(a) * 0.045, -0.005], [0, 0, a], [0.04, 0.028, 0.016])); } return g; }) });
item('broche-estrela', { rarity: 'incomum', ...brooch('Broche de estrela', () => mesh(extrude(shapeStar(0.07, 0.032), 0.016, 0.008), metal(COL.metalGold, 0.32))) });
item('broche-coracao', { rarity: 'evento', coll: ['namorados'], season: true, ...brooch('Broche de coração', () => mesh(extrude(shapeHeart(0.065), 0.02, 0.012), lacquer(COL.wine, 0.4))) });
item('cracha', { rarity: 'raro', coll: ['enfermagem'], ...brooch('Crachá', () => grp('Badge', mesh(G.rbox(0.2, 0.26, 0.014, 0.012), vinyl('#FFFFFF'), [0, -0.12, 0]), mesh(new THREE.PlaneGeometry(0.18, 0.24), mapM(badgeTex(), { r: 50 }), [0, -0.12, 0.0085]), mesh(G.rbox(0.06, 0.05, 0.02, 0.008), metal(COL.metalSilver), [0, 0.02, 0.005]))) });
for (const id of ['broche-flor', 'broche-estrela', 'broche-coracao', 'cracha']) ITEMS[id].build = ((b) => (c, ctx) => { const r = b(c, ctx); if (id === 'cracha') r.body.position.set(-0.5, -0.58, r.body.position.z); return r; })(ITEMS[id].build);

/* ---------- pulsos e anéis (coordenadas do antebraço: punho em y = -K.fore) ---------- */
const WY = -K.fore + 0.085;
item('smartwatch', { name: 'Smartwatch', slot: 'watch', rarity: 'incomum', colors: ['black', 'sage', 'rose', 'grey'], coll: ['fitness'],
  build: (c) => { const scr = cached('tela_relogio', () => { const t = canvasTex(64, (x, s) => { x.fillStyle = '#1F1C1A'; x.fillRect(0, 0, s, s); x.strokeStyle = COL.butter; x.lineWidth = 6; x.beginPath(); x.arc(32, 32, 20, -1.4, 3.4); x.stroke(); }, { srgb: true }); return new THREE.MeshStandardMaterial({ map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 0.5, roughness: 0.3 }); });
    return { wristR: grp('Smartwatch', mesh(G.torus(0.068, 0.017, 8, 28), lacquer(hexOf(c), 0.6), [0, WY, 0], [Math.PI / 2, 0, 0]), mesh(G.rbox(0.1, 0.11, 0.03, 0.02), lacquer('#24201D', 0.25), [0, WY, 0.078]), mesh(new THREE.PlaneGeometry(0.08, 0.09), scr, [0, WY, 0.094])) }; } });
function analog(caseMat, bandMat) { const dial = cached('mostrador', () => new THREE.MeshStandardMaterial({ map: dialTex(), roughness: 0.5 })); return grp('Watch', mesh(G.torus(0.068, 0.016, 8, 28), bandMat, [0, WY, 0], [Math.PI / 2, 0, 0]), mesh(G.torus(0.05, 0.011, 10, 28), caseMat, [0, WY, 0.08]), mesh(G.cyl(0.05, 0.05, 0.012, 28), dial, [0, WY, 0.078], [Math.PI / 2, 0, 0])); }
item('analogico', { name: 'Relógio analógico', slot: 'watch', rarity: 'incomum', unlock: 'orcamento', coll: ['lifestyle', 'enfermagem'],
  build: () => ({ wristR: analog(metal(COL.metalSilver, 0.3), lacquer(COL.earth, 0.6)) }) });
item('analogico-ouro', { name: 'Relógio dourado', slot: 'watch', rarity: 'epico', coll: ['empresario', 'luxo'],
  build: () => ({ wristR: analog(metal(COL.metalGold, 0.3), metal(COL.metalGold, 0.36)) }) });
item('contas', { name: 'Pulseira de contas', slot: 'bracelet', rarity: 'comum', colors: ['earth', 'sage', 'rose', 'blue'],
  build: (c) => { const g = grp('Beads'); for (let k = 0; k < 13; k++) { const a = (k / 13) * TAU; g.add(mesh(G.sphere(0.022, 12, 9), vinyl(k % 3 === 0 ? COL.cream : hexOf(c), 45), [Math.cos(a) * 0.07, WY, Math.sin(a) * 0.07])); } return { wristL: g }; } });
item('metalica', { name: 'Pulseira metálica', slot: 'bracelet', rarity: 'incomum', coll: ['luxo'],
  build: () => ({ wristL: grp('Bangles', mesh(G.torus(0.07, 0.011, 8, 32), metal(COL.metalGold, 0.3), [0, WY, 0], [Math.PI / 2, 0, 0]), mesh(G.torus(0.07, 0.008, 8, 32), metal(COL.metalSilver, 0.3), [0, WY + 0.03, 0], [Math.PI / 2, 0, 0])) }) });
item('couro', { name: 'Pulseira de couro', slot: 'bracelet', rarity: 'comum',
  build: () => ({ wristL: grp('Leather', mesh(G.torus(0.069, 0.016, 8, 32), lacquer(COL.choco, 0.7), [0, WY, 0], [Math.PI / 2, 0, 0], [1, 1, 0.7]), mesh(G.rbox(0.04, 0.03, 0.02, 0.006), metal(COL.metalSilver), [0, WY, 0.08])) }) });
item('anel', { name: 'Anéis minimalistas', slot: 'ring', rarity: 'incomum', coll: ['luxo'],
  build: () => ({ ring: grp('Rings', mesh(G.torus(0.025, 0.006, 8, 24), metal(COL.metalGold, 0.28), [0, 0, 0], [Math.PI / 2, 0, 0]), mesh(G.torus(0.025, 0.005, 8, 24), metal(COL.metalSilver, 0.28), [0, 0.013, 0], [Math.PI / 2, 0, 0])) }) });

/* ---------- calçados (coordenadas do pé: tornozelo na origem, chão em y = -0.1) ---------- */
/* ---------- tiras de sandália e chinelo: seguem a superfície do pé, sempre por fora ---------- */
const FOOT = { y: -0.028, z: 0.04, a: 0.1, b: 0.072, c: 0.15 }, STRAP_GAP = 0.016;
const footSec = (z) => { const k = Math.sqrt(Math.max(0.05, 1 - ((z - FOOT.z) / FOOT.c) ** 2)); return { a: FOOT.a * k + STRAP_GAP, b: FOOT.b * k + STRAP_GAP }; };
const STRAP_SWEEP = { segs: 40, radial: 10, sx: 0.55, sy: 1.9 };
/** Tira atravessada por cima do pé, presa na sola dos dois lados. */
function strapOver(z) {
  const { a, b } = footSec(z), pts = [[a, -0.085, z]];
  for (let i = 0; i <= 12; i++) { const t = (i / 12) * Math.PI; pts.push([a * Math.cos(t), FOOT.y + b * Math.sin(t), z]); }
  pts.push([-a, -0.085, z]);
  return sweep(pts, 0.012, { ...STRAP_SWEEP, ref: [0, 0, 1] });
}
/** Tira do calcanhar, por trás do pé. */
function heelStrap() {
  const y = -0.045, k = Math.sqrt(1 - ((y - FOOT.y) / FOOT.b) ** 2), ra = FOOT.a * k + STRAP_GAP, rc = FOOT.c * k + STRAP_GAP, pts = [];
  for (let i = 0; i <= 14; i++) { const t = Math.PI * (1 + i / 14); pts.push([ra * Math.cos(t), y, FOOT.z + rc * Math.sin(t) * 0.92]); }
  return sweep(pts, 0.011, { ...STRAP_SWEEP, ref: [0, 1, 0], sx: 0.55, sy: 1.6 });
}
/** Tira em Y do chinelo: sai entre os dedos e desce pelos dois lados do peito do pé. */
function thongStrap(s) {
  const top = (z) => FOOT.y + footSec(z).b, geos = [];
  geos.push(sweep([[0, -0.08, 0.16], [0, top(0.15) - 0.006, 0.15], [0, top(0.13), 0.13]], 0.011, { segs: 12, radial: 10 }));
  for (const sd of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, z = lerp(0.13, 0.0, t), { a, b } = footSec(z), th = (Math.PI / 2) * (1 - t); pts.push([sd * a * Math.cos(th), FOOT.y + b * Math.sin(th), z]); }
    const last = pts[pts.length - 1]; pts.push([last[0], -0.085, -0.01]);
    geos.push(sweep(pts, 0.011, { ...STRAP_SWEEP, ref: [0, 0, 1] }));
  }
  return mergeGeometries(geos);
}
function shoe(kind, c) {
  return (s) => {
    const g = grp('Shoe'), col = hexOf(c);
    const sole = (h, mat, y = -0.1 + h / 2, w = 0.215, l = 0.35) => mesh(G.sphere(1, 32, 18), mat, [0, y, 0.045], null, [w / 2, h / 2, l / 2]);
    const upper = (mat, sc = [0.1, 0.078, 0.158], y = -0.035) => mesh(G.sphere(1, 28, 18), mat, [0, y, 0.045], null, sc);
    const laces = (mat, y0 = 0.035) => [0.02, 0.065, 0.11].map((z, i) => mesh(G.capsule(0.009, 0.07, 8), mat, [0, y0 - i * 0.012, z], [0.3, 0, Math.PI / 2]));
    const stripe = (mat) => mesh(sweep([[s * 0.093, -0.06, -0.06], [s * 0.1, -0.025, 0.03], [s * 0.088, -0.05, 0.12]], 0.012, { segs: 16, radial: 8 }), mat);
    const collar = (mat) => mesh(G.torus(0.068, 0.02, 8, 24), mat, [0, 0.01, -0.02], [Math.PI / 2, 0, 0]);
    switch (kind) {
      case 'street': g.add(sole(0.06, rubber('#F6F2EA')), upper(fabric(col)), collar(fabric(col)), stripe(lacquer(COL.butter, 0.4)), ...laces(fabric('#FBF8F2')), mesh(G.capsule(0.022, 0.04, 10), lacquer(COL.butter), [0, -0.01, -0.11])); break;
      case 'retro': g.add(sole(0.035, rubber(COL.caramel)), upper(fabric(col)), collar(fabric(col)), stripe(fabric('#FBF8F2')), mesh(sweep([[s * 0.09, -0.07, -0.04], [s * 0.098, -0.045, 0.05], [s * 0.084, -0.068, 0.13]], 0.008, { segs: 16, radial: 6 }), fabric('#FBF8F2')), ...laces(fabric('#FBF8F2'))); break;
      case 'esportivo': g.add(sole(0.07, rubber('#FBF8F2'), -0.065), upper(cached('malha_' + col, () => new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.85, bumpMap: meshDotsTex(), bumpScale: 3, sheen: 0.4 })), [0.098, 0.075, 0.155], -0.02), mesh(G.sphere(1, 20, 14), lacquer('#2B2724', 0.5), [0, -0.01, -0.07], null, [0.095, 0.06, 0.06]), stripe(lacquer('#FBF8F2', 0.3)), ...laces(fabric('#FBF8F2'), 0.05)); break;
      case 'canoalto': g.add(sole(0.055, rubber('#F6F2EA')), upper(fabric(col)), stripe(fabric('#FBF8F2')), ...laces(fabric('#FBF8F2'))); break;
      case 'minimal': g.add(sole(0.04, rubber('#FBF8F2')), upper(lacquer('#F7F4EE', 0.45), [0.096, 0.072, 0.152]), collar(lacquer('#F7F4EE', 0.45)), ...laces(fabric('#FBF8F2'), 0.03)); break;
      case 'chunky': g.add(sole(0.095, rubber(col), -0.052, 0.23, 0.36), mesh(G.sphere(1, 32, 14), rubber('#2B2724'), [0, -0.088, 0.045], null, [0.12, 0.014, 0.185]), upper(fabric('#F6F2EA'), [0.1, 0.075, 0.155], 0.005), collar(fabric('#F6F2EA')), ...laces(fabric(col), 0.07)); break;
      case 'bota': g.add(sole(0.05, rubber('#3A302A')), upper(lacquer(COL.earth, 0.6), [0.103, 0.082, 0.16])); break;
      case 'sandalia': { const m = lacquer(COL.choco, 0.6); g.add(sole(0.026, rubber(COL.caramel), -0.085), mesh(strapOver(0.1), m), mesh(strapOver(0.0), m), mesh(heelStrap(), m)); break; }
      case 'chinelo': g.add(sole(0.024, rubber(col), -0.087), mesh(thongStrap(s), rubber('#FBF8F2'))); break;
      case 'pantufa': g.add(sole(0.03, rubber(COL.beige), -0.085, 0.24, 0.38), mesh(G.sphere(1, 24, 16), fabric(col, 'tricô'), [0, -0.035, 0.05], null, [0.125, 0.085, 0.185]), mesh(G.sphere(0.045, 14, 10), fabric('#FBF6EE', 'tricô'), [0, 0.04, 0.12])); break;
    }
    return g;
  };
}
/** Cano do calçado preso à canela (coordenadas da canela: joelho na origem, tornozelo em y = -K.shin). */
function shinPart(kind, c) {
  if (kind === 'bota') return (s) => { const m = lacquer(COL.earth, 0.6), y0 = -K.shin; return grp('BootShaft', mesh(G.cyl(0.092, 0.098, 0.22, 24), m, [0, y0 + 0.07, 0]), mesh(G.torus(0.094, 0.016, 8, 24), lacquer(COL.choco), [0, y0 + 0.18, 0], [Math.PI / 2, 0, 0]), ...[0.0, 0.05, 0.1].map((y) => mesh(G.capsule(0.008, 0.07, 6), fabric(COL.cream), [0, y0 + y, 0.095], [0, 0, Math.PI / 2]))); };
  if (kind === 'canoalto') return (s) => { const m = fabric(hexOf(c)), w = fabric('#FBF8F2'), y0 = -K.shin; return grp('HighTop', mesh(G.cyl(0.088, 0.094, 0.15, 24), m, [0, y0 + 0.035, 0]), mesh(G.torus(0.09, 0.018, 8, 24), w, [0, y0 + 0.11, 0], [Math.PI / 2, 0, 0]), mesh(G.cyl(0.032, 0.032, 0.01, 20), w, [s * 0.092, y0 + 0.04, 0], [0, 0, Math.PI / 2])); };
  return null;
}
function shoeItem(id, name, kind, def = {}) { item(id, { name, slot: 'feet', build: (c) => ({ foot: shoe(kind, c), shin: shinPart(kind, c), showFoot: kind === 'sandalia' || kind === 'chinelo' }), ...def }); }
shoeItem('street', 'Tênis streetwear', 'street', { rarity: 'incomum', colors: ['cream', 'black', 'olive', 'wine'], coll: ['streetwear'] });
shoeItem('retro-tenis', 'Tênis retrô', 'retro', { rarity: 'comum', colors: ['olive', 'blue', 'wine', 'earth'], coll: ['universitario'] });
shoeItem('esportivo-tenis', 'Tênis esportivo', 'esportivo', { rarity: 'comum', colors: ['blue', 'sage', 'rose', 'grey'], coll: ['fitness'] });
shoeItem('cano-alto', 'Tênis de cano alto', 'canoalto', { rarity: 'epico', colors: ['wine', 'black', 'olive', 'blue'], unlock: 'sequencia-14' });
shoeItem('minimalista', 'Tênis branco minimalista', 'minimal', { rarity: 'comum', coll: ['lifestyle', 'enfermagem'] });
shoeItem('robusto', 'Tênis de solado robusto', 'chunky', { rarity: 'raro', colors: ['cream', 'rose', 'sage', 'black'] });
shoeItem('botas', 'Botas', 'bota', { rarity: 'incomum', coll: ['viagem'] });
shoeItem('sandalias', 'Sandálias', 'sandalia', { rarity: 'comum' });
shoeItem('chinelos', 'Chinelos', 'chinelo', { rarity: 'comum', colors: ['blue', 'butter', 'sage', 'rose'], coll: ['carnaval'] });
shoeItem('pantufas', 'Pantufas', 'pantufa', { rarity: 'incomum', colors: ['cream', 'rose', 'blue', 'grey'], coll: ['cozy'] });

/* ---------- bolsas ---------- */
/** Até onde o corpo vestido vai para o lado (x) na altura y. */
function sideX(y, ctx) { for (let x = 1.26; x > 0; x -= 0.01) if (Math.max(dressedZ(x, y, ctx, 1), dressedZ(x, y, ctx, -1)) > 0.03) return x; return 0; }
/* Bolsas penduradas de lado, como se carrega de verdade: a face larga para fora, encostada na
   lateral do corpo, e a alça passando por fora da roupa e por cima do ombro. Cada uma diz onde
   está (obstacle), para o braço passar por fora dela. */
item('transversal', { name: 'Bolsa transversal', slot: 'bag', rarity: 'comum', colors: ['earth', 'black', 'olive', 'cream'], thumb: 'worn',
  build: (c, ctx) => {
    const m = lacquer(hexOf(c), 0.6), yT = -0.57, yC = -0.695, bx = -(sideX(yT, ctx) + 0.062), hz = 0.15;
    const bag = at(grp('Bag', mesh(G.rbox(0.34, 0.25, 0.11, 0.05), m), mesh(G.rbox(0.35, 0.14, 0.02, 0.02), m, [0, 0.06, 0.06], [-0.12, 0, 0]), mesh(G.rbox(0.05, 0.04, 0.02, 0.008), metal(COL.metalGold), [0, 0, 0.072])), [bx, yC, 0], [0, -Math.PI / 2, 0]);
    const diag = [[-0.78, -0.56], [-0.5, -0.6], [-0.1, -0.6], [0.3, -0.5], [0.62, -0.33], [0.86, -0.08]];
    const L = bodyPath([{ p: [bx, yT + 0.01, hz], n: [0, 1, 0] }, ...diag.map(([x, y]) => [x, y, 1]), overR, ...diag.slice().reverse().map(([x, y]) => [x, y, -1]), { p: [bx, yT + 0.01, -hz], n: [0, 1, 0] }], 0.028, ctx, { n: 220 });
    return { body: grp('Crossbody', mesh(sweep(L.pts, 0.03, { segs: 260, radial: 8, sx: 1.8, sy: 0.38, refAt: L.refAt }), fabric(hexOf(c))), bag),
      obstacle: { x: [bx - 0.062, bx + 0.062], y: [yC - 0.13, yT + 0.03], z: [-0.18, 0.18] } };
  } });
/* Bolsinha de pulso: presa por uma alcinha a uma argola no pulso esquerdo e pendurada pela
   gravidade. Acompanha o braço em qualquer gesto, balança um pouco e não entra no corpo nem no chão. */
item('shoulder', { name: 'Bolsinha de pulso', slot: 'bag', rarity: 'incomum', colors: ['black', 'wine', 'cream', 'rose'], coll: ['streetwear'], thumb: 'worn', dangle: true,
  build: (c) => {
    const m = lacquer(hexOf(c), 0.55), st = lacquer(hexOf(c), 0.45);
    const pouch = grp('Bag', mesh(G.capsule(0.088, 0.16, 18), m, [0, 0, 0], [0, 0, Math.PI / 2], [1, 1, 0.56]), mesh(G.rbox(0.3, 0.07, 0.012, 0.006), m, [0, 0.042, 0.045], [-0.2, 0, 0]), mesh(G.rbox(0.04, 0.032, 0.014, 0.006), metal(COL.metalGold), [0, 0.0, 0.053]));
    const legGeo = new THREE.BoxGeometry(0.026, 1, 0.008).translate(0, 0.5, 0), legs = [mesh(legGeo, st), mesh(legGeo, st)];
    const g = grp('Wristlet', pouch, ...legs);
    Object.assign(g.userData, { dangle: { side: 'L', len: 0.38, rad: 0.085, half: 0.09, corners: [[-0.11, 0.065, 0], [0.11, 0.065, 0]], pouch, legs } });
    return { held: g, wristL: grp('WristletRing', mesh(G.torus(0.074, 0.011, 8, 28), st, [0, -K.fore + 0.012, 0], [Math.PI / 2, 0, 0])) };
  } });
item('pochete', { name: 'Pochete', slot: 'bag', rarity: 'incomum', colors: ['black', 'olive', 'rose', 'blue'], thumb: 'worn',
  build: (c, ctx) => { const y = -0.76, z = surfaceZ(0, y, ctx), w = Math.sqrt(1 - y * y) + 0.06 + (ctx.top ? 0.07 : 0) + (ctx.outer ? 0.1 : 0);
    return { body: grp('BeltBag', mesh(ringTube(ringPts(y, w + 0.02, Math.max(z, 0.21) + 0.05), 0.03, 0.5, 1), fabric('#2B2724')), mesh(G.capsule(0.09, 0.3, 18), lacquer(hexOf(c), 0.55), [0, y, z + 0.08], [0, 0, Math.PI / 2], [1, 1, 0.7]), mesh(G.rbox(0.36, 0.012, 0.02, 0.004), metal(COL.metalSilver), [0, y + 0.03, z + 0.145]), mesh(G.rbox(0.07, 0.05, 0.03, 0.01), lacquer('#2B2724'), [0.42, y, z + 0.05])) }; } });
// tote: vai na mão pelas alças, de lado (como a maleta); sem mão livre, fica no chão do lado do pé
item('tote', { name: 'Tote bag', slot: 'bag', rarity: 'comum', colors: ['cream', 'sage', 'butter', 'rose'], coll: ['lifestyle'], carry: true,
  build: (c) => { const m = fabric(c === 'butter' ? COL.butter : c), g = grp(null, mesh(G.rbox(0.34, 0.38, 0.07, 0.02), m, [0, -0.2, 0]), mesh(G.rbox(0.345, 0.05, 0.072, 0.01), fabric(COL.choco), [0, -0.12, 0]));
    for (const zz of [-0.025, 0.025]) g.add(mesh(sweep([[-0.11, -0.02, zz], [-0.1, 0.22, zz], [0.1, 0.22, zz], [0.11, -0.02, zz]], 0.014, { segs: 20, radial: 6 }), m));
    return held('Tote', g, { floor: { pos: [-1.2, 0.39, 0.12], rot: [0, -Math.PI / 2 + 0.3, 0] } }); } });
item('mochila', { name: 'Mochila', slot: 'bag', rarity: 'incomum', colors: ['olive', 'blue', 'earth', 'black', 'rose'], coll: ['universitario', 'viagem'],
  build: (c, ctx) => { const m = fabric(c), d = (ctx.outer ? 0.08 : ctx.top ? 0.05 : 0) + (ctx.hood ? 0.04 : 0), g = grp('Backpack', mesh(G.rbox(0.92, 1.05, 0.32, 0.14), m, [0, -0.12, -0.42 - d]), mesh(G.rbox(0.62, 0.42, 0.12, 0.08), m, [0, -0.36, -0.62 - d]), mesh(G.rbox(0.4, 0.02, 0.02, 0.006), metal(COL.metalSilver), [0, -0.16, -0.69 - d]));
    for (const s of [-1, 1]) {
      const L = bodyPath([{ p: [s * 0.46, 0.3, -0.27 - d], n: [0, 0.4, -1] }, [s * 0.78, 0.2, -1], { over: [s * SHOULDER[0], SHOULDER[1]] }, [s * 0.88, -0.12, 1], [s * 0.84, -0.42, 1], { over: [s * 0.8, -0.6] }, [s * 0.66, -0.64, -1], { p: [s * 0.5, -0.64, -0.27 - d], n: [0, 0, -1] }], 0.026, ctx, { n: 140 });
      g.add(mesh(sweep(L.pts, 0.032, { segs: 150, radial: 8, sx: 1.6, sy: 0.45, refAt: L.refAt }), fabric('#2B2724')));
    }
    return { body: g }; } });
item('mala', { name: 'Mala de viagem', slot: 'bag', rarity: 'raro', colors: ['sage', 'butter', 'blue', 'rose', 'black'], coll: ['viagem'],
  build: (c) => { const m = lacquer(c === 'butter' ? COL.butter : hexOf(c), 0.45), met = metal(COL.metalSilver, 0.35), g = grp('Suitcase', mesh(G.rbox(0.52, 0.74, 0.28, 0.07), m, [0, 0.43, 0]));
    for (const x of [-0.12, 0.12]) g.add(mesh(G.cyl(0.012, 0.012, 0.42, 10), met, [x, 0.98, -0.06])); g.add(mesh(G.capsule(0.022, 0.24, 10), lacquer('#2B2724'), [0, 1.19, -0.06], [0, 0, Math.PI / 2]));
    for (const x of [-0.18, 0.18]) g.add(mesh(G.cyl(0.035, 0.035, 0.04, 16), rubber('#2B2724'), [x, 0.04, 0.0], [0, 0, Math.PI / 2])); g.add(mesh(G.rbox(0.54, 0.03, 0.29, 0.01), lacquer('#2B2724'), [0, 0.5, 0]));
    g.add(mesh(extrude(shapeCircle(0.07), 0.006, 0.004), vinyl(COL.rose), [0.1, 0.6, 0.145]), mesh(extrude(shapeRoundRect(0.12, 0.08, 0.02), 0.006, 0.004), vinyl(COL.butter), [-0.12, 0.28, 0.145]));
    return { root: at(g, [-1.6, 0, 0.28], [0, 0.45, 0]) }; } });

/* ---------- objetos (segurados por uma mão livre) ---------- */
function held(name, g, ud) { g.name = name; Object.assign(g.userData, ud); return { held: g }; }
const obj = (id, def) => item(id, { slot: 'hand', hold: 'hand', ...def });
obj('celular', { name: 'Smartphone', rarity: 'comum', colors: ['black', 'rose', 'sage', 'blue'], coll: ['lifestyle'],
  build: (c) => held('Phone', grp(null, mesh(G.rbox(0.18, 0.36, 0.03, 0.03), lacquer(hexOf(c), 0.3)), mesh(new THREE.PlaneGeometry(0.16, 0.33), mapM(phoneScreenTex(), { e: 0.35, r: 30 }), [0, 0, 0.0158]), mesh(G.rbox(0.06, 0.06, 0.01, 0.015), lacquer('#24201D', 0.3), [0.04, 0.12, -0.018])), { grip: [0, -0.08, -0.02], holdRot: [0, -0.25, 0], floor: { pos: [1.15, 0.015, 0.45], rot: [-Math.PI / 2, 0, 0.4] } }) });
obj('tablet', { name: 'Tablet', rarity: 'incomum', coll: ['universitario'],
  build: () => held('Tablet', grp(null, mesh(G.rbox(0.46, 0.62, 0.03, 0.04), lacquer('#9C978F', 0.3)), mesh(new THREE.PlaneGeometry(0.42, 0.58), mapM(phoneScreenTex(), { e: 0.35, r: 30 }), [0, 0, 0.0158])), { grip: [0.2, -0.18, -0.02], holdRot: [0.15, -0.35, 0] }) });
function laptopGroup(open = true, color = 'metalSilver') {
  const al = lacquer(hexOf(color), 0.3), dark = lacquer('#3A3530', 0.6);
  const g = grp(null, mesh(G.rbox(0.62, 0.032, 0.42, 0.015), al), mesh(G.rbox(0.5, 0.006, 0.18, 0.004), dark, [0, 0.018, -0.05]), mesh(G.rbox(0.18, 0.004, 0.1, 0.004), lacquer('#A9ACB1', 0.5), [0, 0.018, 0.12]));
  // logo: o "C" do Contaí em amarelo manteiga, no meio da parte de fora da tampa
  const cs = new THREE.Shape(); cs.absarc(0, 0, 0.058, 0.8, TAU - 0.8, false); cs.absarc(0, 0, 0.032, TAU - 0.8, 0.8, true); cs.closePath();
  const logo = grp('LogoC', mesh(extrude(cs, 0.004, 0.003, { bs: 2 }), lacquer(color === 'butter' ? COL.choco : COL.butter, 0.25)));
  logo.position.set(0, 0.21, -0.013); logo.rotation.y = Math.PI;
  const lid = grp('Lid', mesh(G.rbox(0.62, 0.42, 0.02, 0.015), al, [0, 0.21, 0]), mesh(new THREE.PlaneGeometry(0.56, 0.36), mapM(phoneScreenTex(), { e: 0.35, r: 30 }), [0, 0.21, 0.0105]), logo);
  // aberto: tampa levantada; fechado: tampa deitada sobre o teclado (dobradiça atrás)
  if (open) { lid.position.set(0, 0.015, -0.2); lid.rotation.x = -0.25; }
  else { lid.position.set(0, 0.027, -0.2); lid.rotation.x = Math.PI / 2; }
  g.add(lid); return g;
}
obj('notebook', { name: 'Notebook', rarity: 'raro', coll: ['tecnologia', 'universitario'], colors: ['metalSilver', 'butter', 'graphite', 'rose'],
  build: (c) => held('Laptop', grp(null, laptopGroup(false, c || 'metalSilver')), {}) });
item('notebook-aberto', { name: 'Notebook aberto', slot: 'hand', hidden: true, build: () => ({ held: grp('LaptopOpen', laptopGroup(true)) }) });
function controllerGroup() {
  const b = lacquer('#2F2B28', 0.45), g = grp(null, mesh(G.rbox(0.34, 0.13, 0.08, 0.05), b));
  for (const s of [-1, 1]) { g.add(mesh(G.capsule(0.055, 0.08, 14), b, [s * 0.13, -0.08, 0], [0, 0, s * 0.45])); g.add(mesh(G.cyl(0.028, 0.03, 0.025, 16), lacquer('#55504A', 0.6), [s * 0.06, -0.02, 0.05], [Math.PI / 2, 0, 0])); }
  [[0.12, 0.03, COL.sage], [0.15, 0.0, COL.rose], [0.09, 0.0, COL.blue], [0.12, -0.03, COL.butter]].forEach(([x, y, cc]) => g.add(mesh(G.sphere(0.014, 10, 8), lacquer(cc, 0.4), [x, y, 0.042])));
  g.add(mesh(G.rbox(0.07, 0.022, 0.012, 0.005), lacquer('#55504A'), [-0.12, 0.01, 0.042]), mesh(G.rbox(0.022, 0.07, 0.012, 0.005), lacquer('#55504A'), [-0.12, 0.01, 0.042]));
  return g;
}
obj('controle', { name: 'Controle de videogame', rarity: 'incomum', coll: ['gamer'],
  build: () => held('Controller', controllerGroup(), { grip: [0.13, -0.06, -0.03], holdRot: [0.5, -0.2, 0] }) });
obj('camera-retro', { name: 'Câmera retrô', rarity: 'raro', coll: ['viagem'],
  build: () => { const g = grp(null, mesh(G.rbox(0.36, 0.22, 0.13, 0.03), metal(COL.metalSilver, 0.4)), mesh(G.rbox(0.365, 0.12, 0.135, 0.02), lacquer('#2B2724', 0.75), [0, -0.03, 0]), mesh(G.cyl(0.075, 0.08, 0.08, 28), lacquer('#2B2724', 0.4), [0.02, -0.02, 0.1], [Math.PI / 2, 0, 0]), mesh(G.cyl(0.05, 0.05, 0.01, 28), glassM('#4C6E95', 0.8), [0.02, -0.02, 0.142], [Math.PI / 2, 0, 0]), mesh(G.rbox(0.07, 0.04, 0.05, 0.01), metal(COL.metalSilver), [-0.1, 0.12, 0]), mesh(G.cyl(0.02, 0.02, 0.03, 12), lacquer(COL.butter), [0.12, 0.12, 0])); return held('RetroCamera', g, { grip: [0.17, -0.04, -0.03], holdRot: [0, -0.35, 0] }); } });
obj('camera-conteudo', { name: 'Câmera de conteúdo', rarity: 'incomum',
  build: () => { const g = grp(null, mesh(G.rbox(0.16, 0.13, 0.11, 0.025), lacquer('#2B2724', 0.45), [0, 0.2, 0]), mesh(G.cyl(0.045, 0.045, 0.04, 24), lacquer('#55504A'), [0, 0.2, 0.07], [Math.PI / 2, 0, 0]), mesh(G.cyl(0.032, 0.032, 0.01, 24), glassM('#4C6E95', 0.85), [0, 0.2, 0.092], [Math.PI / 2, 0, 0]), mesh(G.cyl(0.03, 0.026, 0.24, 16), rubber('#3A3530'), [0, 0.02, 0]), mesh(G.sphere(0.012), glowM('#E06A5A', 0.8), [0.06, 0.25, 0.057])); return held('VlogCamera', g, { grip: [0, 0, 0], holdRot: [0, -0.3, 0] }); } });
function cupGroup(sleeveCol = COL.caramel) { return grp(null, mesh(lathe([[0.001, -0.14], [0.072, -0.14], [0.1, 0.12], [0.001, 0.12]], 32), vinyl('#FBF6EE', 55)), mesh(G.cyl(0.094, 0.084, 0.11, 32), fabric(sleeveCol), [0, -0.01, 0]), mesh(G.cyl(0.108, 0.104, 0.035, 32), vinyl('#4A3A30', 50), [0, 0.135, 0]), mesh(G.cyl(0.07, 0.09, 0.03, 32), vinyl('#4A3A30', 50), [0, 0.165, 0])); }
obj('cafe', { name: 'Copo de café', rarity: 'comum', coll: ['universitario'],
  build: () => { const g = cupGroup(); g.userData.steam = true; return held('Coffee', g, { grip: [0.1, -0.02, 0], holdRot: [0, 0, 0] }); } });
obj('cafe-gelado', { name: 'Café gelado', rarity: 'incomum', coll: ['lifestyle'],
  build: () => { const g = grp(null, mesh(G.cyl(0.1, 0.075, 0.3, 32, true), glassM('#FFFFFF', 0.28)), mesh(G.cyl(0.092, 0.073, 0.2, 32), vinyl('#B07E52', 40), [0, -0.045, 0]), mesh(G.cyl(0.095, 0.092, 0.05, 32), vinyl('#F3E7D4', 40), [0, 0.075, 0]), mesh(G.hemi(0.102, 32, 10), glassM('#FFFFFF', 0.25), [0, 0.15, 0]), mesh(G.cyl(0.012, 0.012, 0.4, 10), lacquer(COL.sage, 0.4), [0.02, 0.2, 0], [0, 0, -0.12]));
    for (let k = 0; k < 3; k++) g.add(mesh(G.rbox(0.05, 0.05, 0.05, 0.012), glassM('#E8F2F6', 0.5), [Math.cos(k * 2) * 0.04, 0.04 + k * 0.03, Math.sin(k * 2) * 0.04], [k, k * 0.6, 0]));
    return held('IcedCoffee', g, { grip: [0.1, -0.02, 0], holdRot: [0, 0, 0] }); } });
obj('caneca', { name: 'Bebida quente', rarity: 'comum', colors: ['cream', 'sage', 'rose', 'blue'], coll: ['cozy'],
  build: (c) => { const m = vinyl(hexOf(c), 45), g = grp(null, mesh(G.cyl(0.1, 0.095, 0.2, 32), m), mesh(G.cyl(0.088, 0.088, 0.01, 32), vinyl('#8A5A3A', 35), [0, 0.09, 0]), mesh(G.torus(0.055, 0.018, 10, 20, Math.PI * 1.4), m, [-0.11, 0.0, 0], [0, 0, Math.PI / 2 + 0.6])); g.userData.steam = true; return held('Mug', g, { grip: [0.1, -0.01, 0], holdRot: [0, 0.3, 0] }); } });
obj('garrafa', { name: 'Garrafa térmica', rarity: 'comum', colors: ['olive', 'sage', 'blue', 'rose', 'black'], coll: ['fitness'],
  build: (c) => held('Bottle', grp(null, mesh(G.capsule(0.08, 0.32, 24), lacquer(hexOf(c), 0.5)), mesh(G.cyl(0.07, 0.075, 0.08, 24), lacquer('#2B2724', 0.5), [0, 0.25, 0]), mesh(G.torus(0.04, 0.012, 8, 20), lacquer('#2B2724', 0.5), [0, 0.3, 0])), { grip: [0.085, 0, 0], holdRot: [0, 0, 0] }) });
obj('livro', { name: 'Livro', rarity: 'comum', colors: ['wine', 'blue', 'olive', 'butter'], coll: ['universitario'],
  build: (c) => held('Book', grp(null, mesh(G.rbox(0.32, 0.42, 0.075, 0.012), fabric(c === 'butter' ? COL.butter : c)), mesh(G.rbox(0.3, 0.4, 0.066, 0.006), vinyl('#FBF6EE'), [0.012, 0, 0]), mesh(G.rbox(0.04, 0.42, 0.078, 0.01), fabric(COL.choco), [-0.15, 0, 0]), mesh(G.rbox(0.025, 0.12, 0.004, 0.002), fabric(COL.rose), [0.06, -0.24, 0.0])), { grip: [0.15, -0.1, -0.03], holdRot: [0, -0.45, 0] }) });
function dumbbell() { const r = rubber('#3A3530'), g = grp(null, mesh(G.cyl(0.024, 0.024, 0.3, 12), metal(COL.metalSilver, 0.35), [0, 0, 0], [0, 0, Math.PI / 2])); for (const s of [-1, 1]) g.add(mesh(G.cyl(0.075, 0.075, 0.07, 6), r, [s * 0.15, 0, 0], [0, 0, Math.PI / 2])); return g; }
obj('halter', { name: 'Halteres', rarity: 'incomum', coll: ['fitness'], build: () => held('Dumbbell', dumbbell(), { grip: [0, 0, 0], holdRot: [0, 0, 0], holdArm: LOW_HOLD }) });
obj('skate', { name: 'Skate', rarity: 'raro', hold: 'floor', colors: ['butter', 'sage', 'rose', 'black'],
  build: (c) => { const g = grp(null, mesh(G.rbox(0.28, 0.028, 0.92, 0.1), lacquer(c === 'butter' ? COL.butter : hexOf(c), 0.45), [0, 0.1, 0]));
    for (const z of [-0.3, 0.3]) { g.add(mesh(G.rbox(0.2, 0.03, 0.05, 0.01), metal(COL.metalSilver), [0, 0.07, z])); for (const x of [-0.12, 0.12]) g.add(mesh(G.cyl(0.038, 0.038, 0.04, 18), vinyl('#F3E7D4', 40), [x, 0.04, z], [0, 0, Math.PI / 2])); }
    return held('Skate', g, { floor: { pos: [1.25, 0, 0.35], rot: [0, 0.5, 0] } }); } });
obj('flores', { name: 'Flores', rarity: 'incomum', colors: ['rose', 'wine', 'butter', 'cream'], coll: ['namorados'],
  build: (c) => { const g = grp(null, mesh(G.cone(0.13, 0.36, 24, true), dsMat(fabric('#D8B98B')), [0, -0.05, 0], [Math.PI, 0, 0])), petal = fabric(c === 'butter' ? COL.butter : hexOf(c));
    [[0, 0.2, 0], [-0.08, 0.16, 0.04], [0.08, 0.16, 0.03], [-0.04, 0.14, -0.06], [0.05, 0.13, -0.05]].forEach(([x, y, z], k) => { const f = grp(null, mesh(G.sphere(0.03, 12, 8), vinyl(COL.gold))); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; f.add(mesh(G.sphere(1, 12, 8), k % 2 ? petal : fabric('#FBF6EE'), [Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04], null, [0.035, 0.02, 0.035])); } g.add(at(f, [x, y, z], [0.3, k, 0])); });
    g.add(mesh(G.sphere(1, 12, 8), fabric(COL.sage), [0.1, 0.09, 0.02], [0, 0, -0.6], [0.06, 0.02, 0.03]));
    return held('Bouquet', g, { grip: [0, -0.16, 0], holdRot: [0, 0, 0.25] }); } });
obj('almofada', { name: 'Almofada', rarity: 'comum', hold: 'floor', colors: ['rose', 'sage', 'cream', 'blue'], coll: ['cozy'],
  build: (c) => held('Pillow', grp(null, mesh(G.rbox(0.6, 0.6, 0.24, 0.12, 5), fabric(c)), mesh(G.sphere(0.03, 12, 8), fabric(COL.choco), [0, 0, 0.12])), { floor: { pos: [1.2, 0.31, 0.2], rot: [0.05, -0.5, 0.18] } }) });
obj('guarda-chuva', { name: 'Guarda-chuva', rarity: 'incomum', colors: ['sage', 'butter', 'blue', 'rose'],
  build: (c) => { const m = dsMat(fabric(c === 'butter' ? COL.butter : hexOf(c))), can = new THREE.ConeGeometry(0.78, 0.3, 10, 1, true); return held('Umbrella', grp(null, mesh(G.cyl(0.014, 0.014, 1.0, 10), metal(COL.metalSilver), [0, 0.5, 0]), mesh(can, m, [0, 1.05, 0]), mesh(G.sphere(0.025), metal(COL.metalSilver), [0, 1.21, 0]), mesh(G.torus(0.05, 0.018, 8, 20, Math.PI), lacquer(COL.choco), [0.05, 0, 0], [0, 0, Math.PI])), { grip: [0, 0.02, 0], holdRot: [0, 0, -0.18] }); } });
obj('prancheta', { name: 'Prancheta', rarity: 'incomum', coll: ['enfermagem'],
  build: () => { const lines = cached('papel', () => new THREE.MeshStandardMaterial({ map: canvasTex(128, (x, s) => { x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, s, s); x.fillStyle = '#C9D6E3'; for (let i = 24; i < s; i += 14) x.fillRect(12, i, s - 24, 3); x.fillStyle = COL.teal; x.fillRect(12, 8, 50, 8); }, { srgb: true }), roughness: 0.8 }));
    return held('Clipboard', grp(null, mesh(G.rbox(0.3, 0.4, 0.02, 0.02), lacquer(COL.caramel, 0.5)), mesh(new THREE.PlaneGeometry(0.26, 0.34), lines, [0, -0.02, 0.0115]), mesh(G.rbox(0.12, 0.05, 0.03, 0.01), metal(COL.metalSilver), [0, 0.19, 0.01])), { grip: [0.14, -0.08, -0.02], holdRot: [0, -0.45, 0] }); } });
obj('maleta', { name: 'Maleta', rarity: 'raro', coll: ['empresario'],
  build: () => { const m = lacquer(COL.choco, 0.45); return held('Briefcase', grp(null, mesh(G.rbox(0.48, 0.34, 0.12, 0.04), m, [0, -0.2, 0]), mesh(sweep([[-0.07, -0.03, 0], [-0.06, 0.05, 0], [0.06, 0.05, 0], [0.07, -0.03, 0]], 0.016, { segs: 16, radial: 8 }), lacquer('#2B2724', 0.5)), mesh(G.rbox(0.05, 0.03, 0.02, 0.006), metal(COL.metalGold), [-0.12, -0.05, 0.065]), mesh(G.rbox(0.05, 0.03, 0.02, 0.006), metal(COL.metalGold), [0.12, -0.05, 0.065])), { grip: [0, 0.04, 0], holdRot: [0, -1.2, 0], holdArm: LOW_HOLD }); } });
obj('presente', { name: 'Presente', rarity: 'evento', coll: ['natal'], season: true,
  build: () => { const r = fabric(COL.butter); return held('Gift', grp(null, mesh(G.rbox(0.3, 0.26, 0.3, 0.02), lacquer('#B4473F', 0.5)), mesh(G.rbox(0.31, 0.27, 0.05, 0.008), r), mesh(G.rbox(0.05, 0.27, 0.31, 0.008), r), mesh(G.torus(0.05, 0.018, 8, 20), r, [-0.04, 0.16, 0], [0, 0, 0.6]), mesh(G.torus(0.05, 0.018, 8, 20), r, [0.04, 0.16, 0], [0, 0, -0.6])), { grip: [0.15, -0.05, 0], holdRot: [0, -0.3, 0] }); } });
obj('balao', { name: 'Balão', rarity: 'evento', coll: ['aniversario'], season: true, colors: ['rose', 'butter', 'sage', 'blue'],
  build: (c) => { const g = grp(null, mesh(sweep([[0, 0, 0], [0.04, 0.5, 0], [-0.03, 0.9, 0], [0.02, 1.2, 0]], 0.005, { segs: 30, radial: 5 }), fabric('#FBF6EE')), mesh(G.sphere(1, 32, 24), lacquer(c === 'butter' ? COL.butter : hexOf(c), 0.25), [0.02, 1.48, 0], null, [0.24, 0.29, 0.24]), mesh(G.cone(0.03, 0.05, 12), lacquer(c === 'butter' ? COL.butter : hexOf(c), 0.25), [0.02, 1.18, 0], [Math.PI, 0, 0]));
    g.userData.tick = (t, red) => { if (!red) g.children[1].position.x = 0.02 + Math.sin(t * 1.3) * 0.04; }; return held('Balloon', g, { grip: [0, 0, 0], holdRot: [0, 0, 0.08] }); } });
obj('abobora', { name: 'Balde de abóbora', rarity: 'evento', coll: ['halloween'], season: true,
  build: () => { const geo = new THREE.SphereGeometry(0.17, 32, 20), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.06 * Math.cos(a * 8); p.setX(i, x * k); p.setZ(i, z * k); p.setY(i, p.getY(i) * 0.82); } geo.computeVertexNormals();
    const face = cached('abobora_rosto', () => new THREE.MeshStandardMaterial({ color: '#2B1D14', roughness: 0.8 }));
    return held('Pumpkin', grp(null, mesh(geo, vinyl('#D9853B', 55), [0, -0.18, 0]), mesh(G.torus(0.15, 0.012, 8, 24, Math.PI), lacquer('#2B2724'), [0, -0.12, 0], [0, 0, 0]), mesh(extrude(shapeStar(0.03, 0.015, 3), 0.01, 0.003), face, [-0.06, -0.14, 0.16]), mesh(extrude(shapeStar(0.03, 0.015, 3), 0.01, 0.003), face, [0.06, -0.14, 0.16]), mesh(G.torus(0.05, 0.012, 8, 16, Math.PI), face, [0, -0.22, 0.16], [0, 0, Math.PI])), { grip: [0, 0.02, 0], holdRot: [0, 0, 0], holdArm: LOW_HOLD }); } });
obj('estrelinha', { name: 'Estrelinha', rarity: 'evento', coll: ['ano-novo'], season: true,
  build: () => { const spark = mesh(extrude(shapeStar(0.07, 0.025, 6), 0.01, 0.004), glowM('#FFD98A', 1.2), [0, 0.46, 0]); const g = grp(null, mesh(G.cyl(0.008, 0.008, 0.45, 8), metal('#8E8A84', 0.5), [0, 0.22, 0]), spark);
    g.userData.tick = (t, red) => { const k = red ? 1 : 0.8 + 0.4 * Math.abs(Math.sin(t * 17)); spark.scale.setScalar(k); spark.rotation.z = red ? 0 : t * 3; }; return held('Sparkler', g, { grip: [0, 0.03, 0], holdRot: [0, 0, -0.3] }); } });
obj('bolo', { name: 'Bolo', rarity: 'evento', coll: ['aniversario'], season: true,
  build: () => held('Cake', grp(null, mesh(G.cyl(0.2, 0.2, 0.02, 32), vinyl('#FBF6EE', 40), [0, -0.01, 0]), mesh(G.cyl(0.16, 0.16, 0.12, 32), vinyl('#F3E0C8', 60), [0, 0.06, 0]), mesh(G.cyl(0.165, 0.165, 0.03, 32), vinyl(COL.rose, 50), [0, 0.13, 0]), mesh(G.cyl(0.012, 0.012, 0.08, 10), vinyl(COL.sage), [0, 0.185, 0]), mesh(G.sphere(0.018, 10, 8), glowM('#FFC46B', 1.0), [0, 0.24, 0], null, [1, 1.4, 1])), { grip: [0, -0.03, 0], holdRot: [0, 0, 0] }) });
obj('coracao', { name: 'Coração', rarity: 'raro', unlock: 'meta-compartilhada', coll: ['namorados'],
  build: () => held('Heart', grp(null, mesh(extrude(shapeHeart(0.24), 0.08, 0.07, { bs: 6 }), vinyl('#D76D7E', 50))), { grip: [0.2, -0.12, -0.05], holdRot: [0, -0.2, 0] }) });
obj('bandeira', { name: 'Bandeira do Contaí', rarity: 'incomum',
  build: () => { const cloth = new THREE.PlaneGeometry(0.72, 0.45, 18, 6); cloth.translate(0.36, 0, 0); const base = cloth.attributes.position.array.slice();
    const flag = mesh(cloth, cached('bandeira', () => new THREE.MeshPhysicalMaterial({ map: flagTex(), roughness: 0.85, side: THREE.DoubleSide, sheen: 0.4 })), [0.02, 1.0, 0]);
    const g = grp(null, mesh(G.cyl(0.018, 0.018, 1.32, 12), lacquer(COL.choco, 0.5), [0, 0.6, 0]), mesh(G.sphere(0.04, 14, 10), metal(COL.metalGold), [0, 1.27, 0]), flag);
    g.userData.tick = (t, red) => { const p = cloth.attributes.position; for (let i = 0; i < p.count; i++) { const x = base[i * 3]; p.setZ(i, red ? Math.sin(x * 7) * 0.025 * x : Math.sin(x * 7 - t * 5) * 0.05 * x); } p.needsUpdate = true; cloth.computeVertexNormals(); };
    return held('Flag', g, { grip: [0, 0.0, 0], holdRot: [0, -0.3, 0] }); } });
obj('trofeu', { name: 'Troféu', rarity: 'epico', unlock: 'desafio',
  build: () => { const m = metal(COL.metalGold, 0.32); return held('Trophy', grp(null, mesh(lathe([[0.001, 0.13], [0.06, 0.14], [0.13, 0.22], [0.15, 0.4], [0.14, 0.42], [0.001, 0.4]], 40), m), mesh(G.cyl(0.025, 0.035, 0.1, 16), m, [0, 0.08, 0]), mesh(G.torus(0.065, 0.014, 8, 20, Math.PI), m, [0.15, 0.31, 0], [0, 0, -Math.PI / 2]), mesh(G.torus(0.065, 0.014, 8, 20, Math.PI), m, [-0.15, 0.31, 0], [0, 0, Math.PI / 2]), mesh(G.rbox(0.2, 0.08, 0.14, 0.02), lacquer(COL.choco, 0.4), [0, -0.0, 0]), mesh(G.rbox(0.1, 0.035, 0.005, 0.004), m, [0, 0, 0.072])), { grip: [0, 0.02, 0], holdRot: [0, 0, 0] }); } });

/* ---------- pegada de cada objeto ----------
   wrap: cilindro de raio r com eixo `axis` (no objeto) passando pelo túnel dos dedos; `face` gira em volta dele.
   flat: a face de trás do objeto (ponto `anchor`) encosta na palma; `up` vai para os dedos e `out` sai da palma.
   tray: o fundo do objeto (ponto `anchor`) apoia na palma aberta virada para cima. */
const Y = [0, 1, 0], Xa = [1, 0, 0], Z = [0, 0, 1];
const GRIPS = {
  celular: { type: 'flat', anchor: [0, -0.04, -0.015], arm: 'show' },
  tablet: { type: 'flat', anchor: [0, -0.15, -0.015], arm: 'show' },
  // embaixo do braço: a tampa encosta na palma e no braço, os dedos seguram a borda de baixo
  notebook: { type: 'flat', anchor: [0.2, 0.047, -0.157], pairs: [[Y, [-1, 0, 0]], [Z, [0, -1, 0]]], scale: 0.95, shape: 'tuckgrip', arm: 'tuck' },
  controle: { type: 'flat', anchor: [0.12, -0.05, -0.045], arm: 'show' },
  'camera-retro': { type: 'flat', anchor: [0.1, -0.02, -0.07], arm: 'show' },
  'camera-conteudo': { type: 'wrap', r: 0.03, anchor: [0, 0.0, 0], face: [Z, Y], arm: 'hold' },
  cafe: { type: 'wrap', r: 0.095, anchor: [0, -0.01, 0], face: [Z, [-1, 0, 0]], arm: 'hold' },
  'cafe-gelado': { type: 'wrap', r: 0.092, anchor: [0, -0.01, 0], face: [Z, [-1, 0, 0]], arm: 'hold' },
  caneca: { type: 'wrap', r: 0.1, anchor: [0, 0, 0], face: [Xa, Xa], arm: 'hold' },
  garrafa: { type: 'wrap', r: 0.082, anchor: [0, 0, 0], arm: 'hold' },
  livro: { type: 'flat', anchor: [0, -0.06, -0.0375], arm: 'show' },
  halter: { type: 'wrap', r: 0.025, anchor: [0, 0, 0], axis: Xa, face: [Y, Xa], arm: 'low' },
  flores: { type: 'wrap', r: 0.045, anchor: [0, -0.13, 0], arm: 'hold' },
  'guarda-chuva': { type: 'wrap', r: 0.016, anchor: [0, 0.12, 0], face: [Xa, [0, -1, 0]], arm: 'up' },
  prancheta: { type: 'flat', anchor: [0, -0.06, -0.011], arm: 'show' },
  maleta: { type: 'wrap', r: 0.016, anchor: [0, 0.05, 0], axis: Xa, face: [Y, [0, -1, 0]], arm: 'low' },
  tote: { type: 'wrap', r: 0.03, anchor: [0, 0.205, 0], axis: Xa, face: [Y, [0, -1, 0]], arm: 'low' },
  presente: { type: 'tray', anchor: [0, -0.13, -0.12], arm: 'tray' },
  balao: { type: 'wrap', r: 0.008, anchor: [0, 0.03, 0], arm: 'hold' },
  abobora: { type: 'wrap', r: 0.012, anchor: [0, 0.03, 0], axis: Xa, face: [Y, [0, -1, 0]], arm: 'low' },
  estrelinha: { type: 'wrap', r: 0.01, anchor: [0, 0.06, 0], arm: 'hold' },
  bolo: { type: 'tray', anchor: [0, -0.02, -0.12], arm: 'tray' },
  coracao: { type: 'flat', anchor: [0, -0.05, -0.11], arm: 'show' },
  bandeira: { type: 'wrap', r: 0.018, anchor: [0, 0.22, 0], face: [Xa, [-1, 0, 0]], arm: 'hold' },
  trofeu: { type: 'wrap', r: 0.03, anchor: [0, 0.08, 0], face: [Z, [-1, 0, 0]], arm: 'hold' },
};
for (const [id, g] of Object.entries(GRIPS)) {
  if (g.type === 'wrap') { const ax = g.axis || Y, fc = g.face || [ax === Y ? Z : Y, Y]; g.q = quatFromPairs(ax, Z, fc[0], fc[1]); g.shape = wrapShape(g.r); }
  else if (g.type === 'flat') { g.q = g.pairs ? quatFromPairs(g.pairs[0][0], g.pairs[0][1], g.pairs[1][0], g.pairs[1][1]) : quatFromPairs(Z, Xa, Y, Y); g.shape = g.shape || 'flatgrip'; }
  else { g.q = quatFromPairs(Y, Xa, Z, Y); g.shape = 'flatgrip'; }
  g.at = gripLocal(g.type === 'wrap' ? 'wrap' : 'flat', g.r);
  if (ITEMS[id]) ITEMS[id].grip = g;
}

/* ============================================================
   Rosto: estilos avulsos de olhos, sobrancelhas e boca
   ============================================================ */
const FACE_PRESETS = {
  eyes: {
    ovais: { name: 'Ovais', set: { eyeType: 'oval', eyeScale: 1, eyeSmile: 0, lidL: 0, lidR: 0, lidTilt: 0 } },
    pequenos: { name: 'Pequenos', set: { eyeType: 'oval', eyeScale: 0.78 } },
    brilhantes: { name: 'Brilhantes', set: { eyeType: 'oval', eyeScale: 1.06, shine: 1.6 } },
    felizes: { name: 'Sorrindo', set: { eyeType: 'oval', eyeSmile: 1, lidL: 0, lidR: 0 } },
    semicerrados: { name: 'Semicerrados', set: { eyeType: 'oval', lidL: 0.38, lidR: 0.38, lidTilt: 0, eyeSmile: 0 } },
    sonolentos: { name: 'Sonolentos', set: { eyeType: 'oval', lidL: 0.55, lidR: 0.55, lidTilt: -0.25 } },
    piscando: { name: 'Piscando', set: { eyeType: 'oval', eyeOpenR: 0, eyeSmile: 0.3 } },
    fechados: { name: 'Fechados', set: { eyeOpenL: 0, eyeOpenR: 0, eyeSmile: 0 } },
    marejados: { name: 'Marejados', set: { eyeType: 'oval', watery: 1, shine: 1.4 } },
    coracoes: { name: 'Corações', set: { eyeType: 'heart' } },
    estrelas: { name: 'Estrelas', set: { eyeType: 'star' } },
  },
  brows: {
    suaves: { name: 'Suaves', set: { browAngL: 0, browAngR: 0, browCurve: 0.3, browYL: 0, browYR: 0, browThick: 1 } },
    arqueadas: { name: 'Arqueadas', set: { browCurve: 0.95, browYL: 0.03, browYR: 0.03, browAngL: 0, browAngR: 0 } },
    retas: { name: 'Retas', set: { browCurve: 0, browAngL: 0, browAngR: 0 } },
    franzidas: { name: 'Franzidas', set: { browAngL: -0.75, browAngR: -0.75, browYL: -0.03, browYR: -0.03, browCurve: 0.1 } },
    preocupadas: { name: 'Preocupadas', set: { browAngL: 0.7, browAngR: 0.7, browYL: 0.02, browYR: 0.02 } },
    levantada: { name: 'Uma levantada', set: { browYR: 0.075, browAngR: -0.15, browYL: -0.015, browAngL: -0.25 } },
    grossas: { name: 'Grossas', set: { browThick: 1.55 } },
    finas: { name: 'Finas', set: { browThick: 0.6 } },
  },
  mouth: {
    sorriso: { name: 'Sorriso', set: { mouthCurve: 0.7, mouthOpen: 0, mouthWidth: 1, mouthSkew: 0, mouthRound: 0, mouthWave: 0, tongue: 0 } },
    sorrisao: { name: 'Sorrisão', set: { mouthCurve: 0.95, mouthOpen: 0.55, mouthWidth: 1.05, mouthSkew: 0, mouthRound: 0, tongue: 0.5, mouthWave: 0 } },
    lado: { name: 'De lado', set: { mouthCurve: 0.35, mouthSkew: 0.9, mouthWidth: 0.85, mouthOpen: 0, mouthRound: 0, mouthWave: 0 } },
    neutra: { name: 'Neutra', set: { mouthCurve: 0, mouthWidth: 0.75, mouthOpen: 0, mouthSkew: 0, mouthRound: 0, mouthWave: 0 } },
    o: { name: 'Ó', set: { mouthRound: 1, mouthOpen: 0.5, mouthWidth: 0.45, mouthCurve: 0, mouthSkew: 0, tongue: 0 } },
    lingua: { name: 'Língua', set: { mouthCurve: 0.5, mouthOpen: 0, mouthWidth: 0.8, tongue: 1, mouthRound: 0, mouthSkew: 0.2 } },
    bico: { name: 'Bico', set: { mouthRound: 1, mouthOpen: 0.14, mouthWidth: 0.3, mouthCurve: 0, tongue: 0 } },
    ondulada: { name: 'Ondulada', set: { mouthWave: 1, mouthCurve: -0.1, mouthOpen: 0, mouthWidth: 0.85 } },
    rindo: { name: 'Rindo', set: { mouthCurve: 1, mouthOpen: 0.8, tongue: 0.6, mouthWidth: 1.15, mouthRound: 0, mouthSkew: 0 } },
    tristinha: { name: 'Tristinha', set: { mouthCurve: -0.6, mouthOpen: 0, mouthWidth: 0.7, mouthWave: 0 } },
  },
};

/* ============================================================
   Emoções (rosto + linguagem corporal + efeito)
   ============================================================ */
const EMOTIONS = {
  neutro: { name: 'Neutro', face: {}, pose: 'neutral', when: 'Estado padrão, quando nada especial acontece.' },
  feliz: { name: 'Feliz', face: { eyeSmile: 0.4, mouthCurve: 0.75, blush: 0.55, browYL: 0.012, browYR: 0.012 }, pose: 'neutral', when: 'Registrou gastos nos últimos dias.' },
  muitoFeliz: { name: 'Muito feliz', face: { eyeSmile: 1, mouthCurve: 0.95, mouthOpen: 0.55, tongue: 0.6, blush: 0.75, browYL: 0.03, browYR: 0.03, browCurve: 0.6 }, pose: 'armsUp', fx: 'brilhos', when: 'Fechou o mês dentro do plano.' },
  comemorando: { name: 'Comemorando', face: { eyeSmile: 1, mouthCurve: 1, mouthOpen: 0.7, tongue: 0.6, blush: 0.8, browYL: 0.035, browYR: 0.035 }, pose: 'jumpJoy', fx: 'confete', when: 'Bateu uma meta.' },
  confiante: { name: 'Confiante', face: { lidL: 0.22, lidR: 0.22, eyeSmile: 0.2, mouthCurve: 0.45, mouthSkew: 0.7, mouthWidth: 0.9, browYR: 0.03, browAngL: -0.1 }, pose: 'handsOnHips', when: 'Orçamento sob controle no meio do mês.' },
  debochado: { name: 'Debochado', face: { lidL: 0.4, lidR: 0.3, mouthCurve: 0.35, mouthSkew: 1, mouthWidth: 0.8, browYR: 0.075, browAngR: -0.15, browYL: -0.02, browAngL: -0.3, lookX: 0.35 }, pose: 'handOnHip', when: 'Piadinha quando a pessoa ignora a mesma dica três vezes.' },
  surpreso: { name: 'Surpreso', face: { eyeScale: 1.14, eyeOpenL: 1.12, eyeOpenR: 1.12, shine: 1.25, browYL: 0.07, browYR: 0.07, browCurve: 0.7, mouthRound: 1, mouthOpen: 0.55, mouthWidth: 0.42, mouthCurve: 0 }, pose: 'surprised', when: 'Passou do orçamento de uma categoria.' },
  pensativo: { name: 'Pensativo', face: { lookX: 0.5, lookY: 0.6, browYL: 0.04, browAngL: 0.25, browYR: -0.01, mouthCurve: -0.05, mouthSkew: -0.45, mouthWidth: 0.6 }, pose: 'thinking', fx: 'duvida', when: 'Gasto sem categoria ou mês para replanejar.' },
  preocupado: { name: 'Preocupado', face: { browAngL: 0.65, browAngR: 0.65, browYL: 0.02, browYR: 0.02, mouthWave: 1, mouthCurve: -0.15, mouthWidth: 0.8, sweat: 1, eyeOpenL: 1.05, eyeOpenR: 1.05 }, pose: 'worried', when: 'Categoria perto do limite (85%).' },
  triste: { name: 'Triste', face: { browAngL: 0.75, browAngR: 0.75, lookY: -0.6, lidL: 0.3, lidR: 0.3, lidTilt: -0.6, mouthCurve: -0.7, mouthWidth: 0.7, watery: 0.45, blush: 0.2 }, pose: 'sad', when: 'Empatia: a pessoa marcou o mês como difícil.' },
  emocionado: { name: 'Emocionado', face: { eyeSmile: 0.65, watery: 1, tear: 1, mouthCurve: 0.6, mouthWave: 0.5, blush: 0.85, browAngL: 0.4, browAngR: 0.4 }, pose: 'touched', when: 'Concluiu uma meta longa, como a reserva de emergência.' },
  irritado: { name: 'Irritado', face: { browAngL: -0.75, browAngR: -0.75, browYL: -0.03, browYR: -0.03, lidL: 0.3, lidR: 0.3, lidTilt: 0.85, mouthCurve: -0.45, mouthWidth: 0.65, blush: 0.15 }, pose: 'armsCrossed', fx: 'fumaca', when: 'Brincadeira quando a pessoa toca nele sem parar.' },
  sonolento: { name: 'Sonolento', face: { lidL: 0.58, lidR: 0.58, lidTilt: -0.15, lookY: -0.3, mouthRound: 1, mouthOpen: 0.3, mouthWidth: 0.48, browYL: -0.02, browYR: -0.02, browAngL: 0.2, browAngR: 0.2 }, pose: 'sleepy', fx: 'zz', when: '2 dias sem abrir o app.' },
  dormindo: { name: 'Dormindo', face: { eyeOpenL: 0, eyeOpenR: 0, mouthRound: 1, mouthOpen: 0.1, mouthWidth: 0.32, mouthCurve: 0, browAngL: 0.1, browAngR: 0.1, blush: 0.5 }, pose: 'sleeping', fx: 'zz', when: 'Depois das 23h ou com o app parado há horas.' },
  apaixonado: { name: 'Apaixonado', face: { eyeType: 'heart', blush: 1, mouthCurve: 0.8, browYL: 0.02, browYR: 0.02 }, pose: 'holdHeart', fx: 'coracoes', when: 'Meta compartilhada concluída com o par.' },
  orgulhoso: { name: 'Orgulhoso', face: { eyeOpenL: 0, eyeOpenR: 0, eyeSmile: 1, mouthCurve: 0.7, mouthSkew: 0.25, blush: 0.5, browYL: 0.02, browYR: 0.02 }, pose: 'proud', fx: 'brilhos', when: 'Sequência de 7 dias registrando.' },
  determinado: { name: 'Determinado', face: { browAngL: -0.35, browAngR: -0.35, browYL: -0.02, browYR: -0.02, lidL: 0.15, lidR: 0.15, lidTilt: 0.4, mouthCurve: 0.25, mouthSkew: 0.35, mouthWidth: 0.8, shine: 1.3 }, pose: 'determined', when: 'Começou um desafio financeiro.' },
  relaxado: { name: 'Relaxado', face: { lidL: 0.42, lidR: 0.42, eyeSmile: 0.45, mouthCurve: 0.55, blush: 0.45 }, pose: 'sitRelax', fx: 'notas', when: 'Fim de semana sem pendências.' },
  entediado: { name: 'Entediado', face: { lidL: 0.5, lidR: 0.5, lidTilt: -0.2, lookX: -0.5, lookY: 0.2, mouthCurve: -0.1, mouthWidth: 0.6, mouthSkew: -0.3, browCurve: 0 }, pose: 'bored', when: '3 a 4 dias sem abrir o app.' },
  carente: { name: 'Carente', face: { eyeScale: 1.08, shine: 1.55, watery: 0.5, browAngL: 0.55, browAngR: 0.55, browYL: 0.02, browYR: 0.02, mouthCurve: -0.25, mouthWidth: 0.5, blush: 0.65, lookY: 0.3 }, pose: 'needy', when: '5 dias ou mais sem abrir o app.' },
};

/* ============================================================
   Poses (coordenadas com x positivo para fora de cada lado)
   ============================================================ */
const REST = { t: [1.1, -0.72, 0.12], pole: [1, 0.1, -0.45], shape: 'relaxed' };
const HIP = { t: [0.88, -0.56, 0.22], pole: [1, 0.35, -0.35], shape: 'fist', hrot: HR([0.1, -0.5, 0.85], [-1, 0, 0]) };
const STAND = { t: [0.34, 0.1, 0.02], pole: [0, 0, 1] };
const SIT_LEGS = { t: [0.3, 0.09, 0.62], pole: [0, 1, 0.3], pitch: -0.5 };
const CROSS_LEGS = { R: { t: [0.0, 0.1, 0.38], pole: [1, 1.2, 0.3], yaw: -1.0 }, L: { t: [-0.04, 0.15, 0.34], pole: [1, 1.2, 0.3], yaw: -1.1 } };
function P(def) {
  const a = { ...(def.arms || {}) }, l = def.legs || {};
  for (const k of Object.keys(a)) if (a[k] && a[k].grab) a[k] = { ...grabArm({ ...a[k].grab, pole: a[k].pole }), fix: true }; // a mão segura um objeto da pose: não mexe
  const free = def.free ?? ['R', 'L'].filter((s) => !a[s] && !a.both);
  return {
    name: def.name, desc: def.desc || '', list: def.list !== false,
    body: { y: 0, rx: 0, ry: 0, rz: 0, ...(def.body || {}) },
    arms: { R: a.R || a.both || REST, L: a.L || a.both || REST },
    legs: { R: l.R || l.both || STAND, L: l.L || l.both || STAND },
    props: def.props || [], face: def.face || null, loop: def.loop || null, freeze: def.freeze, free, hold: def.hold, needs: def.needs, emotion: def.emotion,
  };
}
const SIT = { y: -0.46, rx: -0.12 };
const POSES = {
  neutral: P({ name: 'Em pé, neutro', desc: 'A pose base, com o peso nos dois pés.', emotion: 'neutro' }),
  handsOnHips: P({ name: 'Mãos na cintura', arms: { both: HIP }, emotion: 'confiante' }),
  armsCrossed: P({ name: 'Braços cruzados', arms: { R: { t: [0.12, -0.4, 0.32], pole: [0.6, -0.7, 0.5], shape: 'relaxed', hrot: HR([-1, 0.1, 0.15], [0, -1, 0]) }, L: { t: [0.14, -0.47, 0.35], pole: [0.6, -0.7, 0.5], shape: 'relaxed', hrot: HR([-1, -0.1, 0.15], [0, -1, 0]) } }, body: { rx: -0.03 }, emotion: 'irritado' }),
  peace: P({ name: 'Sinal de paz', arms: { R: { t: [0.72, 0.42, 0.34], pole: [1, -0.8, -0.2], shape: 'peace', hrot: HR([0.18, 1, 0], [0, 0, 1]) }, L: HIP }, legs: { L: { t: [0.42, 0.1, 0.06], pole: [0, 0, 1] } }, emotion: 'feliz' }),
  thumbsUp: P({ name: 'Sinal de positivo', arms: { R: { t: [0.55, -0.3, 0.6], pole: [1, -0.5, -0.3], shape: 'thumb', hrot: HR([0, 0, 1], [-1, 0, 0]) } }, emotion: 'feliz', free: ['L'] }),
  pointing: P({ name: 'Apontando para você', arms: { R: { t: [0.52, -0.12, 0.86], pole: [1, 0, -0.3], shape: 'point', hrot: HR([0, 0, 1], [0, -1, 0]) }, L: HIP }, body: { rx: 0.06 }, face: { mouthSkew: 0.5, mouthCurve: 0.5, browYR: 0.04 }, emotion: 'confiante' }),
  adjustGlasses: P({ name: 'Ajustando os óculos', arms: { R: { t: [0.5, 0.12, 0.36], pole: [1, -1, 0], shape: 'point', hrot: HR([-0.45, 0.9, 0], [0, 0, -1]) } }, needs: { eyes: 'redondo' }, face: { mouthSkew: 0.6, mouthCurve: 0.4 }, emotion: 'confiante', free: ['L'] }),
  wink: P({ name: 'Piscando um olho', arms: { R: { t: [0.58, 0.02, 0.55], pole: [1, -0.6, -0.3], shape: 'gun', hrot: HR([0, 0.1, 1], [-1, 0, 0]) }, L: HIP }, face: { eyeOpenR: 0, eyeSmile: 0.25, mouthSkew: 0.8, mouthCurve: 0.55 }, emotion: 'confiante' }),
  walking: P({ name: 'Caminhando', loop: 'walk', freeze: 0.23, emotion: 'feliz' }),
  running: P({ name: 'Correndo', loop: 'run', freeze: 0.12, body: { rx: 0.14 }, arms: { both: { t: [0.95, -0.45, 0.25], pole: [1, -0.6, -0.6], shape: 'fist' } }, emotion: 'determinado' }),
  jumpJoy: P({ name: 'Pulando de felicidade', loop: 'hop', freeze: 0.36, arms: { both: { t: [1.35, 0.55, 0.15], pole: [1, -0.5, -0.4], shape: 'open', hrot: HR([0.3, 1, 0], [0, 0, 1]) } }, emotion: 'comemorando' }),
  dancing: P({ name: 'Dançando', loop: 'dance', freeze: 0.26, emotion: 'muitoFeliz' }),
  sitStretched: P({ name: 'Sentado, pernas esticadas', body: SIT, legs: { both: SIT_LEGS }, arms: { both: { t: [1.08, -0.78, -0.22], pole: [1, 0.3, 0.2], shape: 'open', hrot: HR([0.25, 0, -1], [0, -1, 0]) } }, emotion: 'relaxado' }),
  sitCrossed: P({ name: 'Sentado, pernas cruzadas', body: { y: -0.5 }, legs: CROSS_LEGS, arms: { both: { t: [0.62, -0.88, 0.36], pole: [1, 0, -0.3], shape: 'relaxed', hrot: HR([-0.2, -0.4, 0.9], [0, -1, 0]) } }, emotion: 'feliz' }),
  lyingBelly: P({ name: 'Deitado de bruços', body: { y: -0.57, rx: 0.7 }, legs: { both: { t: [0.3, 0.5, -0.92], pole: [0, -1, 0] } }, arms: { both: { t: [0.3, -0.62, 0.36], pole: [0.3, -1, 0.3], shape: 'relaxed', hrot: HR([-0.5, 0.85, 0.1], [0, 0, -1]) } }, loop: 'kick', freeze: 0.2, face: { lookY: 0.35 }, emotion: 'feliz' }),
  sleeping: P({ name: 'Dormindo', body: { y: -0.46, rx: -0.16, rz: 0.2 }, legs: { both: SIT_LEGS }, arms: { both: { t: [0.5, -0.85, 0.34], pole: [1, 0.2, -0.2], shape: 'relaxed', hrot: HR([-0.4, -0.3, 0.85], [0, -1, 0]) } }, loop: 'breathe', emotion: 'dormindo' }),
  phone: P({ name: 'Segurando o celular', arms: { R: { t: [0.42, -0.42, 0.55], pole: [1, -0.3, -0.4], shape: 'hold', hrot: HR([0, 0.8, 0.5], [-0.42, 0.48, -0.77]) } }, props: [{ id: 'celular', attach: 'R', rot: [-0.5, Math.PI + 0.5, 0], grip: [0, -0.08, -0.02] }], face: { lookX: 0.25, lookY: -0.45 }, emotion: 'feliz', free: ['L'] }),
  laptop: P({ name: 'Usando o notebook', body: { y: -0.5 }, legs: CROSS_LEGS, arms: { both: { grab: { type: 'flat', at: [0.16, -0.61, 0.46], fing: [-0.25, -0.1, 1], palm: [0, -1, 0] }, pole: [1, -0.3, -0.2] } }, props: [{ id: 'notebook-aberto', attach: 'root', pos: [0, 0.3, 0.5], rot: [0, Math.PI, 0] }], face: { lookY: -0.45 }, emotion: 'pensativo', free: [] }),
  gaming: P({ name: 'Jogando videogame', body: { y: -0.5 }, legs: CROSS_LEGS, arms: { both: { grab: { type: 'wrap', r: 0.055, at: [0.13, -0.504, 0.474], axis: [-0.435, 0.266, 0.86], palm: [-0.5, 0.8, 0] }, pole: [1, -0.6, -0.2] } }, props: [{ id: 'controle', attach: 'body', pos: [0, -0.48, 0.55], rot: [1.27, Math.PI, 0] }], loop: 'game', face: { lookY: -0.35, tongue: 1, mouthOpen: 0, mouthCurve: 0.35 }, emotion: 'determinado', free: [] }),
  coffee: P({ name: 'Tomando café', arms: { R: { t: [0.5, -0.4, 0.5], pole: [1, -0.4, -0.4], shape: 'hold', hrot: HR([0, 0.25, 1], [-1, 0, 0]) }, L: HIP }, props: [{ id: 'cafe', attach: 'R', rot: [0, 0, 0], grip: [0.1, -0.02, 0] }], loop: 'sip', freeze: 0.1, emotion: 'feliz', free: [] }),
  music: P({ name: 'Ouvindo música', arms: { R: { t: [1.06, 0.0, 0.2], pole: [1, -1, -0.3], shape: 'relaxed', hrot: HR([0, 1, 0.3], [-1, 0, 0]) } }, needs: { ears: 'headphone' }, loop: 'bob', face: { eyeOpenL: 0, eyeOpenR: 0, eyeSmile: 1, mouthCurve: 0.7 }, emotion: 'relaxado', free: ['L'] }),
  selfie: P({ name: 'Tirando uma selfie', arms: { R: { t: [0.72, 0.5, 0.72], pole: [1, -0.6, -0.4], shape: 'hold', hrot: HR([0, 1, 0.1], [-0.65, -0.39, -0.65]) }, L: { t: [0.62, 0.3, 0.36], pole: [1, -0.8, -0.2], shape: 'peace', hrot: HR([0.18, 1, 0], [0, 0, 1]) } }, props: [{ id: 'celular', attach: 'R', rot: [0.4, Math.PI + 0.78, 0], grip: [0, -0.08, 0.02] }], face: { eyeOpenR: 0, eyeSmile: 0.3, mouthCurve: 0.8, tongue: 1, mouthOpen: 0 }, emotion: 'feliz', free: [] }),
  holdHeart: P({ name: 'Segurando um coração', arms: { both: { grab: { type: 'flat', at: [0.275, -0.38, 0.5], fing: [0, 0.65, 0.75], palm: [-1, 0, 0] }, pole: [1, -0.5, -0.2] } }, props: [{ id: 'coracao', attach: 'body', pos: [0, -0.42, 0.5], rot: [0, 0, 0], scale: 1.05 }], emotion: 'apaixonado', free: [] }),
  flag: P({ name: 'Bandeira do Contaí', arms: { R: { t: [1.08, 0.55, 0.25], pole: [1, -1, -0.3], shape: 'hold', hrot: HR([0, 0, 1], [-1, 0, 0]) }, L: HIP }, props: [{ id: 'bandeira', attach: 'R', rot: [0, -0.3, 0], grip: [0, 0.22, 0] }], emotion: 'muitoFeliz', free: [] }),
  trophy: P({ name: 'Levantando um troféu', arms: { R: { t: [1.02, 0.62, 0.25], pole: [1, -1, -0.3], shape: 'hold', hrot: HR([0, 0, 1], [-1, 0, 0]) }, L: { t: [0.85, 0.35, 0.35], pole: [1, -1, -0.2], shape: 'fist' } }, props: [{ id: 'trofeu', attach: 'R', rot: [0, 0, 0] }], emotion: 'comemorando', free: [] }),
  exercise: P({ name: 'Praticando exercícios', arms: { both: { t: [1.02, -0.8, 0.3], pole: [1, 0.2, -0.6], shape: 'hold', hrot: HR([0, 0, 1], [0, 1, 0]) } }, props: [{ id: 'halter', attach: 'R', keep: true }, { id: 'halter', attach: 'L', keep: true }], loop: 'curl', freeze: 0.83, face: { sweat: 0.6 }, emotion: 'determinado', free: [] }),
  photoPose: P({ name: 'Pose de foto', body: { rz: 0.08, ry: -0.22 }, arms: { R: { t: [0.72, 0.5, -0.02], pole: [1, 0.2, -0.6], shape: 'relaxed', hrot: HR([-0.6, 0.7, -0.4], [-1, 0, 0]) }, L: HIP }, legs: { L: { t: [0.06, 0.1, 0.12], pole: [0, 0, 1], yaw: 0.4 } }, face: { mouthSkew: 0.7, mouthCurve: 0.45, lidL: 0.2, lidR: 0.2 }, emotion: 'confiante' }),
  // linguagem corporal das emoções
  armsUp: P({ name: 'Braços para cima', list: false, arms: { both: { t: [1.35, 0.5, 0.2], pole: [1, -0.5, -0.4], shape: 'open', hrot: HR([0.3, 1, 0], [0, 0, 1]) } } }),
  surprised: P({ name: 'Mãos perto do rosto', list: false, arms: { both: { t: [0.82, 0.22, 0.42], pole: [1, -0.8, -0.2], shape: 'open', hrot: HR([-0.2, 1, 0], [0, 0, 1]) } }, body: { rx: -0.06 } }),
  thinking: P({ name: 'Dois dedos no queixo', list: false, arms: { R: { t: [0.2, -0.6, 0.3], pole: [0.6, -1, 0.2], shape: 'chin', hrot: HR([-0.45, 0.88, -0.05], [0, 0, -1]) }, L: HIP } }),
  worried: P({ name: 'Mãos na boca', list: false, arms: { both: { t: [0.22, -0.44, 0.3], pole: [0.8, -1, 0], shape: 'nervous', hrot: HR([-0.35, 0.94, 0], [0, 0, -1]) } }, body: { y: -0.03, rx: 0.04 } }),
  sad: P({ name: 'Cabisbaixo', list: false, arms: { both: { t: [1.04, -0.78, 0.14], pole: [1, 0, 0.3], shape: 'relaxed' } }, body: { rx: 0.12, y: -0.04 }, legs: { both: { t: [0.26, 0.1, 0.04], pole: [0, 0, 1] } } }),
  touched: P({ name: 'Mãos no peito', list: false, arms: { both: { t: [0.28, -0.66, 0.3], pole: [0.7, -0.8, 0.3], shape: 'relaxed', hrot: HR([-0.55, 0.8, 0], [0, 0, -1]) } } }),
  sleepy: P({ name: 'Coçando o olho', list: false, arms: { R: { t: [0.36, -0.05, 0.32], pole: [1, -1, 0], shape: 'rub', hrot: HR([-0.3, 0.95, 0], [0, 0, -1]) } }, body: { rz: 0.06 }, loop: 'rub', free: ['L'] }),
  proud: P({ name: 'Peito estufado', list: false, arms: { both: HIP }, body: { rx: -0.07 } }),
  determined: P({ name: 'Punho erguido', list: false, arms: { R: { t: [0.95, 0.22, 0.32], pole: [1, -1, -0.2], shape: 'fist', hrot: HR([0, 1, 0.2], [-1, 0, 0]) }, L: { t: [1.05, -0.72, 0.25], pole: [1, 0, -0.4], shape: 'fist', hrot: HR([0, -0.8, 0.6], [-1, 0, 0]) } } }),
  sitRelax: P({ name: 'Sentado relaxando', list: false, body: { y: -0.46, rx: -0.2 }, legs: { both: SIT_LEGS }, arms: { both: { t: [1.08, -0.72, -0.3], pole: [1, 0.3, 0.2], shape: 'open', hrot: HR([0.25, 0, -1], [0, -1, 0]) } }, needs: { ears: 'headphone' }, loop: 'bob', freeze: 0.1 }),
  bored: P({ name: 'Largado', list: false, body: { rz: -0.12, ry: 0.1, y: -0.03 }, arms: { both: { t: [1.1, -0.78, 0.1], pole: [1, 0, 0.2], shape: 'relaxed' } }, loop: 'sway' }),
  needy: P({ name: 'Tímido', list: false, arms: { both: { t: [0.22, -0.56, 0.36], pole: [0.8, -0.6, 0.3], shape: 'relaxed', hrot: HR([-0.55, -0.45, 0.7], [-1, 0, 0]) } }, body: { rz: 0.07, rx: 0.05 }, legs: { both: { t: [0.3, 0.1, 0.06], pole: [0, 0, 1], yaw: -0.35 } } }),
  handOnHip: P({ name: 'Mão na cintura', list: false, arms: { R: { t: [1.0, -0.38, 0.5], pole: [1, 0, -0.4], shape: 'open', hrot: HR([0.35, 0.1, 1], [0, 1, 0]) }, L: HIP }, body: { rz: -0.05 } }),
};

/* ---------- ciclos das poses animadas ---------- */
const _lv = V();
const mixArr = (vec, arr, k) => vec.lerp(_lv.set(arr[0], arr[1], arr[2]), k);
const LOOPS = {
  walk(g, t) { const w = t * TAU * 1.1, s = Math.sin(w), c = Math.cos(w);
    g.legs.R.t.z += 0.2 * s; g.legs.L.t.z -= 0.2 * s; g.legs.R.t.y += 0.09 * Math.max(0, c); g.legs.L.t.y += 0.09 * Math.max(0, -c);
    g.legs.R.pitch = 0.25 * s; g.legs.L.pitch = -0.25 * s;
    g.arms.R.t.z -= 0.26 * s; g.arms.L.t.z += 0.26 * s; g.body.y += 0.035 * Math.abs(s) - 0.02; g.body.rz += 0.03 * s; g.body.ry += 0.05 * s; },
  run(g, t) { const w = t * TAU * 2, s = Math.sin(w), c = Math.cos(w);
    g.legs.R.t.z += 0.3 * s; g.legs.L.t.z -= 0.3 * s; g.legs.R.t.y += 0.18 * Math.max(0, c); g.legs.L.t.y += 0.18 * Math.max(0, -c);
    g.legs.R.pitch = 0.4 * s; g.legs.L.pitch = -0.4 * s;
    g.arms.R.t.z -= 0.32 * s; g.arms.L.t.z += 0.32 * s; g.arms.R.t.y += 0.1 * s; g.arms.L.t.y -= 0.1 * s; g.body.y += 0.07 * Math.abs(s) - 0.02; g.body.rz += 0.04 * s; },
  hop(g, t) { const T = 0.72, p = (t % T) / T, h = 4 * p * (1 - p) * 0.4;
    g.body.y += h; g.legs.R.t.y += h * 0.92; g.legs.L.t.y += h * 0.92; g.legs.R.pitch = g.legs.L.pitch = 0.3 * h;
    const land = Math.max(0, 1 - Math.min(p, 1 - p) / 0.09); g.body.sy *= 1 - 0.09 * land + 0.04 * (1 - land) * Math.sin(p * Math.PI); g.body.sx *= 1 + 0.05 * land;
    g.arms.R.t.y += 0.12 * Math.sin(p * TAU); g.arms.L.t.y += 0.12 * Math.sin(p * TAU); },
  dance(g, t, pipo, f) { const w = t * TAU * 0.95, s = Math.sin(w), up = (s + 1) / 2;
    g.body.rz += 0.14 * s; g.body.y += 0.05 * Math.abs(Math.sin(w * 2)) - 0.03; g.body.ry += 0.18 * Math.sin(w * 0.5);
    g.arms.R.t.set(...HIP.t); mixArr(g.arms.R.t, [1.22, 0.48, 0.28], up); g.arms.L.t.set(...HIP.t); mixArr(g.arms.L.t, [1.22, 0.48, 0.28], 1 - up);
    g.arms.R.pole.set(1, -0.4, -0.4); g.arms.L.pole.set(1, -0.4, -0.4); g.arms.R.shape = g.arms.L.shape = 'open';
    g.legs.R.t.x += 0.06 * s; g.legs.L.t.x -= 0.06 * s; g.legs.R.t.y += 0.06 * Math.max(0, s); g.legs.L.t.y += 0.06 * Math.max(0, -s);
    if (f) { f.eyeSmile = Math.max(f.eyeSmile, 0.6); f.mouthCurve = Math.max(f.mouthCurve, 0.8); } },
  curl(g, t) { const k = (1 - Math.cos(t * TAU * 0.6)) / 2; for (const s of ['R', 'L']) { g.arms[s].t.set(1.02, -0.8, 0.3); mixArr(g.arms[s].t, [0.8, -0.24, 0.42], s === 'R' ? k : 1 - k); } },
  sip(g, t, pipo, f) { const T = 4.2, p = (t % T) / T, k = smoothstep(0.35, 0.5, p) * (1 - smoothstep(0.75, 0.9, p)); mixArr(g.arms.R.t, [0.26, -0.24, 0.42], k); if (f) { f.eyeSmile = lerp(f.eyeSmile, 1, k); f.eyeOpenL = lerp(f.eyeOpenL, 0, k * 0.9); f.eyeOpenR = lerp(f.eyeOpenR, 0, k * 0.9); f.blush = lerp(f.blush, 0.7, k); } },
  bob(g, t) { const w = t * TAU * 1.5; g.body.rz += 0.06 * Math.sin(w); g.body.y += 0.02 * Math.abs(Math.sin(w)); g.legs.R.t.y += 0.03 * Math.max(0, Math.sin(w * 2)); g.legs.R.pitch = -0.3 * Math.max(0, Math.sin(w * 2)); },
  breathe(g, t) { g.body.sy *= 1 + 0.022 * Math.sin(t * 1.3); g.body.rz += 0.012 * Math.sin(t * 0.6); },
  kick(g, t) { const w = t * TAU * 0.9; g.legs.R.t.y += 0.12 * Math.sin(w); g.legs.L.t.y -= 0.12 * Math.sin(w); },
  game(g, t) { g.body.rz += 0.035 * Math.sin(t * 2.1); g.arms.R.t.y += 0.008 * Math.sin(t * 15); g.arms.L.t.y += 0.008 * Math.sin(t * 13); },
  sway(g, t) { g.body.rz += 0.04 * Math.sin(t * 0.9); },
  rub(g, t) { g.body.rz += 0.04 * Math.sin(t * 0.9); const k = Math.sin(t * TAU * 1.6); g.arms.R.t.x += 0.03 * k; g.arms.R.t.y += 0.015 * Math.abs(k); },
};

/* ---------- ações curtas ---------- */
const ACTIONS = {
  wave: { name: 'Acenar', dur: 1.9, fn(g, p, w, pipo, f, t) { const a = g.arms[pipo.actSide]; mixArr(a.t, [0.98 + 0.1 * Math.sin(t * TAU * 1.8), 0.52, 0.36], w); mixArr(a.pole, [1, -0.8, -0.3], w); if (w > 0.3) { a.shape = 'open'; a.hrotW = w; const k = -0.35 * Math.sin(t * TAU * 1.8); a.hrot.set(...HR([-Math.sin(k), Math.cos(k), 0], [0, 0, 1])); } mixFace(f, { mouthCurve: 0.8, eyeSmile: 0.45, mouthOpen: 0.2, blush: 0.6 }, w); } },
  jump: { name: 'Pular', dur: 0.95, fn(g, p, w, pipo, f) { const jz = HR([0.3, 1, 0], [0, 0, 1]); const h = p < 0.18 ? -0.07 * Math.sin((p / 0.18) * Math.PI) : p < 0.85 ? Math.sin(((p - 0.18) / 0.67) * Math.PI) * 0.5 : -0.05 * Math.sin(((p - 0.85) / 0.15) * Math.PI);
      g.body.y += h; const lift = Math.max(0, h) * 0.85; g.legs.R.t.y += lift; g.legs.L.t.y += lift;
      if (h < 0) { g.body.sy *= 1 + h * 1.5; g.body.sx *= 1 - h * 0.8; } else g.body.sy *= 1 + h * 0.08;
      const k = smoothstep(0.2, 0.4, p) * (1 - smoothstep(0.7, 0.9, p)); mixArr(g.arms.R.t, [1.3, 0.4, 0.2], k); mixArr(g.arms.L.t, [1.3, 0.4, 0.2], k); if (k > 0.4) { for (const a of [g.arms.R, g.arms.L]) { a.shape = 'open'; a.hrot.set(...jz); a.hrotW = k; } }
      mixFace(f, { eyeSmile: 0.7, mouthOpen: 0.4, mouthCurve: 0.9 }, w); } },
  dance: { name: 'Dançar', dur: 3.4, fn(g, p, w, pipo, f, t) { if (w > 0.02) LOOPS.dance(g, t, pipo, f); } },
  yawn: { name: 'Bocejar', dur: 2.4, fn(g, p, w, pipo, f) { const k = smoothstep(0.1, 0.35, p) * (1 - smoothstep(0.75, 0.95, p)) * w;
      const A = g.arms[pipo.actSide], O = g.arms[pipo.actSide === 'R' ? 'L' : 'R']; mixArr(A.t, [0.2, -0.46, 0.3], k); mixArr(A.pole, [0.8, -1, 0], k); mixArr(O.t, [1.15, 0.62, 0.05], k); mixArr(O.pole, [1, -0.6, -0.6], k);
      if (k > 0.4) { A.shape = 'open'; A.hrot.set(...HR([-0.35, 0.94, 0], [0, 0, -1])); A.hrotW = k; O.shape = 'fist'; }
      g.body.sy *= 1 + 0.045 * k; mixFace(f, { mouthRound: 1, mouthOpen: 0.95, mouthWidth: 0.6, mouthCurve: 0, eyeOpenL: 0, eyeOpenR: 0, eyeSmile: 0, browAngL: 0.4, browAngR: 0.4, browYL: 0.04, browYR: 0.04, tongue: 0.3, lidL: 0, lidR: 0 }, k); } },
  celebrate: { name: 'Comemorar', dur: 2.6, fx: 'confete', fn(g, p, w, pipo, f, t) { if (p < 0.82) LOOPS.hop(g, t); const k = w; mixArr(g.arms.R.t, [1.35, 0.55, 0.15], k); mixArr(g.arms.L.t, [1.35, 0.55, 0.15], k); if (k > 0.3) { const jz = HR([0.3, 1, 0], [0, 0, 1]); for (const a of [g.arms.R, g.arms.L]) { a.shape = 'open'; a.hrot.set(...jz); a.hrotW = k; } }
      mixFace(f, EMOTIONS.comemorando.face, w); } },
  nod: { name: 'Mexer a cabeça', dur: 1.4, fn(g, p, w, pipo, f, t) { g.body.rz += 0.13 * Math.sin(t * TAU * 1.5) * w; g.body.rx += 0.07 * Math.sin(t * TAU * 3) * w; mixFace(f, { mouthCurve: 0.6, eyeSmile: 0.3 }, w); } },
  spin: { name: 'Cara ou coroa', dur: 1.25, end(pipo) { pipo.cur.body.ry -= TAU; }, fn(g, p, w, pipo, f) { const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; g.body.ry += TAU * e; const h = Math.sin(p * Math.PI) * 0.5; g.body.y += h; g.legs.R.t.y += h * 0.85; g.legs.L.t.y += h * 0.85; mixFace(f, { eyeSmile: 0.8, mouthOpen: 0.45, mouthCurve: 0.9, mouthRound: 0.3 }, w); } },
  giggle: { name: 'Risadinha', dur: 1.1, fn(g, p, w, pipo, f, t) { mixArr(g.arms[pipo.actSide].t, [0.2, -0.46, 0.3], w); mixArr(g.arms[pipo.actSide].pole, [0.8, -1, 0], w); if (w > 0.4) { g.arms[pipo.actSide].shape = 'relaxed'; g.arms[pipo.actSide].hrot.set(...HR([-0.35, 0.94, 0], [0, 0, -1])); g.arms[pipo.actSide].hrotW = w; }
      g.body.rz += 0.07 * Math.sin(t * TAU * 6) * w; g.body.sy *= 1 - 0.05 * w * Math.abs(Math.sin(t * TAU * 3)); mixFace(f, { eyeSmile: 1, mouthOpen: 0.45, mouthCurve: 0.95, blush: 0.95, tongue: 0.4 }, w); } },
  hop: { name: 'Pulinho', dur: 0.6, fn(g, p, w) { const h = Math.sin(p * Math.PI) * 0.22; g.body.y += h; g.legs.R.t.y += h * 0.85; g.legs.L.t.y += h * 0.85; } },
  look: { name: 'Olhar em volta', dur: 2.6, fn(g, p, w, pipo, f) { f.lookX = lerp(f.lookX, Math.sin(p * TAU) * 0.85, w); f.lookY = lerp(f.lookY, 0.15, w); g.body.ry += 0.12 * Math.sin(p * TAU) * w; } },
  stretch: { name: 'Espreguiçar', dur: 2.2, fn(g, p, w, pipo, f) { const k = smoothstep(0.1, 0.4, p) * (1 - smoothstep(0.7, 0.95, p)) * w; mixArr(g.arms.R.t, [1.1, 0.65, 0.0], k); mixArr(g.arms.L.t, [1.1, 0.65, 0.0], k); if (k > 0.4) g.arms.R.shape = g.arms.L.shape = 'open'; g.arms.R.hrot.set(...HR([0, 1, 0], [-1, 0, 0])); g.arms.L.hrot.set(...HR([0, 1, 0], [-1, 0, 0])); g.arms.R.hrotW = g.arms.L.hrotW = k; g.body.rz += 0.1 * Math.sin(p * TAU) * k; g.body.sy *= 1 + 0.04 * k; mixFace(f, { eyeOpenL: 0, eyeOpenR: 0, eyeSmile: 1, mouthCurve: 0.5 }, k); } },
  adjust: { name: 'Ajustar acessório', dur: 1.5, fn(g, p, w, pipo, f) { const k = smoothstep(0.05, 0.3, p) * (1 - smoothstep(0.7, 0.95, p)) * w; const tgt = pipo.look.eyes ? [0.5, 0.12, 0.36] : pipo.look.head ? [0.62, 0.78, 0.3] : [0.75, 0.5, 0.3];
      mixArr(g.arms[pipo.actSide].t, tgt, k); mixArr(g.arms[pipo.actSide].pole, [1, -1, 0], k); if (k > 0.4) { g.arms[pipo.actSide].shape = pipo.look.eyes ? 'point' : 'round'; g.arms[pipo.actSide].hrotW = k; g.arms[pipo.actSide].hrot.set(...HR([-0.45, 0.9, 0], [0, 0, -1])); } mixFace(f, { mouthSkew: 0.6, mouthCurve: 0.45 }, k); } },
  checkWatch: { name: 'Olhar o relógio', dur: 1.8, fn(g, p, w, pipo, f) { const k = smoothstep(0.05, 0.3, p) * (1 - smoothstep(0.7, 0.95, p)) * w; mixArr(g.arms[pipo.actSide].t, [0.42, -0.1, 0.58], k); mixArr(g.arms[pipo.actSide].pole, [1, -0.6, -0.4], k); if (k > 0.4) { g.arms[pipo.actSide].shape = 'fist'; g.arms[pipo.actSide].hrot.set(...HR([-1, 0.2, 0.2], [0, -1, 0])); g.arms[pipo.actSide].hrotW = k; } mixFace(f, { lookX: 0.35, lookY: -0.3, browYL: 0.03 }, k); } },
};

/* ============================================================
   Efeitos visuais (sprites leves em volta do personagem)
   ============================================================ */
const GLYPH = {};
function glyphTex(kind) {
  if (GLYPH[kind]) return GLYPH[kind];
  const c = makeCanvas(128), x = c.getContext('2d'); x.translate(64, 64);
  if (kind === 'sparkle') { x.fillStyle = '#FFF6D6'; x.beginPath(); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, r = k % 2 ? 12 : 56; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.shadowColor = '#F4C65B'; x.shadowBlur = 18; x.fill(); }
  if (kind === 'heart') { x.fillStyle = '#D76D7E'; x.beginPath(); x.moveTo(0, 44); x.bezierCurveTo(-70, 0, -40, -56, 0, -24); x.bezierCurveTo(40, -56, 70, 0, 0, 44); x.fill(); x.fillStyle = 'rgba(255,255,255,.6)'; x.beginPath(); x.arc(-20, -16, 8, 0, TAU); x.fill(); }
  if (kind === 'note') { x.fillStyle = '#5C3B25'; x.beginPath(); x.ellipse(-14, 30, 22, 16, -0.4, 0, TAU); x.fill(); x.fillRect(2, -48, 9, 80); x.beginPath(); x.moveTo(11, -48); x.quadraticCurveTo(46, -38, 36, -6); x.quadraticCurveTo(34, -26, 11, -24); x.fill(); }
  if (kind === 'z') { x.fillStyle = '#5C3B25'; x.font = '800 96px "Bricolage Grotesque Variable", "Bricolage Grotesque", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('z', 0, 0); }
  if (kind === 'q') { x.fillStyle = '#5C3B25'; x.font = '800 100px "Bricolage Grotesque Variable", "Bricolage Grotesque", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 0, 4); }
  if (kind === 'puff') { const g = x.createRadialGradient(0, 0, 0, 0, 0, 60); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128); }
  if (kind === 'coin') { x.fillStyle = '#E8B94A'; x.beginPath(); x.arc(0, 0, 52, 0, TAU); x.fill(); x.fillStyle = '#F9DC8B'; x.beginPath(); x.arc(0, 0, 40, 0, TAU); x.fill(); x.fillStyle = '#FFF3C7'; x.beginPath(); x.arc(-14, -14, 10, 0, TAU); x.fill(); }
  if (kind === 'glow') { const g = x.createRadialGradient(0, 0, 0, 0, 0, 64); g.addColorStop(0, 'rgba(255,236,170,.75)'); g.addColorStop(1, 'rgba(255,236,170,0)'); x.fillStyle = g; x.fillRect(-64, -64, 128, 128); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (GLYPH[kind] = t);
}
const FX_DEFS = {
  nenhum: { name: 'Nenhum' },
  brilhos: { name: 'Brilhos', glyph: 'sparkle', n: 8 },
  confete: { name: 'Confete', n: 70 },
  coracoes: { name: 'Corações', glyph: 'heart', n: 7 },
  notas: { name: 'Notas musicais', glyph: 'note', n: 5 },
  zz: { name: 'Zzz', glyph: 'z', n: 3 },
  duvida: { name: 'Interrogação', glyph: 'q', n: 1 },
  fumaca: { name: 'Fumacinha', glyph: 'puff', n: 6 },
  moedinhas: { name: 'Moedinhas', glyph: 'coin', n: 12 },
  aura: { name: 'Aura dourada', glyph: 'glow', n: 1 },
};
class Effects {
  constructor(scene) { this.group = grp('Effects'); scene.add(this.group); this.kind = 'nenhum'; this.items = []; this.t = 0; this.burstUntil = 0; this.burstKind = null; }
  clear() { this.items.forEach((o) => { o.removeFromParent(); }); this.items = []; }
  set(kind) { if (kind === this.kind && this.items.length) return; this.kind = kind; this.rebuild(kind); }
  burst(kind, secs = 2.4) { this.burstKind = kind; this.burstUntil = this.t + secs; this.rebuild(kind); }
  rebuild(kind) {
    this.clear(); const d = FX_DEFS[kind]; if (!d || kind === 'nenhum') return;
    if (kind === 'confete') {
      const cols = [COL.butter, COL.rose, COL.sage, COL.blue, COL.gold, '#FFFFFF'], geo = new THREE.PlaneGeometry(0.07, 0.11);
      for (let i = 0; i < d.n; i++) { const m = new THREE.Mesh(geo, cached('confete' + i % 6, () => new THREE.MeshBasicMaterial({ color: cols[i % 6], side: THREE.DoubleSide }))); m.userData = { x: rand(-1.8, 1.8), z: rand(-0.8, 1.2), y: rand(0, 3.6), v: rand(0.5, 0.9), s: rand(1, 4), ph: rand(0, TAU) }; this.group.add(m); this.items.push(m); }
      return;
    }
    const mat = new THREE.SpriteMaterial({ map: glyphTex(d.glyph), transparent: true, depthWrite: false });
    for (let i = 0; i < d.n; i++) { const s = new THREE.Sprite(mat); s.userData = { ph: i / d.n, a: rand(0, TAU), r: rand(1.15, 1.6), y: rand(0.6, 2.6) }; this.group.add(s); this.items.push(s); }
  }
  update(dt, root, reduced) {
    this.t += dt; if (this.burstKind && this.t > this.burstUntil) { this.burstKind = null; this.rebuild(this.kind); }
    const kind = this.burstKind || this.kind, T = reduced ? 0.0 : this.t;
    this.group.position.copy(root.position);
    for (const o of this.items) {
      const u = o.userData;
      switch (kind) {
        case 'confete': { const y = reduced ? u.y : (((u.y - T * u.v) % 3.6) + 3.6) % 3.6; o.position.set(u.x + Math.sin(T * 1.3 + u.ph) * 0.1, y, u.z); o.rotation.set(T * u.s + u.ph, T * u.s * 0.7, u.ph); break; }
        case 'brilhos': { const p = (T * 0.45 + u.ph) % 1, k = Math.sin(p * Math.PI); o.position.set(Math.cos(u.a) * u.r, u.y, Math.sin(u.a) * 0.6 + 0.2); o.scale.setScalar(reduced ? 0.18 : 0.04 + 0.22 * k); break; }
        case 'coracoes': case 'notas': { const p = (T * 0.28 + u.ph) % 1; o.position.set(Math.cos(u.a) * u.r * 0.9 + Math.sin(p * 9) * 0.06, 1.3 + p * 1.9, 0.3); o.material.opacity = reduced ? 1 : Math.sin(p * Math.PI); o.scale.setScalar(0.26 + 0.08 * p); break; }
        case 'zz': { const p = (T * 0.3 + u.ph) % 1; o.position.set(0.7 + p * 0.6, 2.35 + p * 0.8, 0.2); o.scale.setScalar(0.16 + 0.22 * p); o.material.opacity = reduced ? 1 : Math.sin(p * Math.PI); break; }
        case 'duvida': { o.position.set(0.85, 2.75 + Math.sin(T * 2) * 0.05, 0.2); o.scale.setScalar(0.42); break; }
        case 'fumaca': { const p = (T * 0.5 + u.ph) % 1, sd = u.ph < 0.5 ? -1 : 1; o.position.set(sd * (0.55 + p * 0.25), 2.45 + p * 0.55, 0); o.scale.setScalar(0.12 + p * 0.25); o.material.opacity = (reduced ? 0.6 : Math.sin(p * Math.PI)) * 0.7; break; }
        case 'moedinhas': { const y = reduced ? u.y : ((((u.y - T * 0.8) % 3.4) + 3.4) % 3.4); o.position.set(Math.cos(u.a) * u.r * 1.1, y, Math.sin(u.a) * 0.5); o.scale.set(0.2 * Math.abs(Math.cos(T * 4 + u.ph * 9)) + 0.02, 0.2, 1); break; }
        case 'aura': { o.position.set(0, 1.5, -0.4); o.scale.setScalar(3.6 + (reduced ? 0 : Math.sin(T * 1.4) * 0.15)); break; }
      }
    }
  }
}

/* ============================================================
   Cores da moeda. Bronze, prata e ouro são os níveis; as outras
   liberam quando a moeda chega ao ouro. Só a cor muda: sem borda
   de outro metal e sem símbolo na moeda.
   ============================================================ */
const METALS = {
  bronze: { name: 'Bronze', face: '#BC7C56', rim: '#955A38', limb: '#AA6C48', sheen: '#F6D2BC' },
  prata: { name: 'Prata', face: '#B7BDC6', rim: '#8A929E', limb: '#A1A8B2', sheen: '#EEF2F7' },
  ouro: { name: 'Ouro', face: '#F9DC8B', rim: '#F4C65B', limb: '#F1C460', sheen: '#FFF1C9' },
  rose: { name: 'Rosé', face: '#F2C9BC', rim: '#DFA594', limb: '#E7B5A5', sheen: '#FFF0EA' },
  menta: { name: 'Menta', face: '#C8E6D2', rim: '#9FCBAF', limb: '#B1D8BF', sheen: '#F1FFF6' },
  lavanda: { name: 'Lavanda', face: '#DED4F0', rim: '#BCAEDD', limb: '#CCBFE7', sheen: '#F8F3FF' },
  ceu: { name: 'Céu', face: '#CFE2F3', rim: '#A5C4E0', limb: '#B8D2EA', sheen: '#F3F9FF' },
};
function metalSpec(id, custom) {
  if (id === 'custom' && custom) {
    const hsl = {}; new THREE.Color(custom).getHSL(hsl, THREE.SRGBColorSpace);
    const mk = (dl, ds = 0) => '#' + new THREE.Color().setHSL(hsl.h, clamp(hsl.s + ds, 0, 1), clamp(hsl.l + dl, 0, 1), THREE.SRGBColorSpace).getHexString();
    return { name: 'Personalizada', face: custom, rim: mk(-0.12, 0.05), limb: mk(-0.06), sheen: mk(0.25, -0.3) };
  }
  return METALS[id] || METALS.ouro;
}

/* ---------- cena padrão: luz suave, sombra de contato e reflexos discretos ---------- */
function setupRenderer(renderer, shadows = true) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
}
function buildScene(renderer, { shadows = true } = {}) {
  setupRenderer(renderer, shadows);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose();
  scene.environment = env; scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight('#FFF6E5', '#D8C3A0', 0.85));
  const key = new THREE.DirectionalLight('#FFF4E0', 2.1); key.position.set(3, 5.5, 4.5);
  if (shadows) { key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -3, right: 3, top: 4, bottom: -1, near: 0.5, far: 20 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; }
  scene.add(key);
  const rim = new THREE.DirectionalLight('#FFE9C4', 0.9); rim.position.set(-3.5, 2.5, -3.5); scene.add(rim);
  const fill = new THREE.DirectionalLight('#FFF8EE', 0.45); fill.position.set(-4, 2, 3); scene.add(fill);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.16 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshBasicMaterial({ map: canvasTex(128, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(70,50,20,.42)'); g.addColorStop(1, 'rgba(70,50,20,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); }), transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.002; scene.add(blob);
  return { scene, env, blob, floor };
}
/** Enquadramentos: corpo inteiro, ou só a moeda (logo, ícone, aba). */
function frameCamera(cam, crop = 'full', azimuth = 0.36) {
  const t = crop === 'head' ? V(0, K.C + 0.12, 0) : V(0, 1.36, 0), d = crop === 'head' ? 4.7 : 7.2, el = crop === 'head' ? 0.12 : 0.2;
  cam.position.set(Math.sin(azimuth) * d * Math.cos(el), t.y + Math.sin(el) * d, Math.cos(azimuth) * d * Math.cos(el)); cam.lookAt(t); cam.updateProjectionMatrix();
  return t;
}

export {
  coinFrontZ, THREE, OrbitControls, K, COL, ARMFIT, ACC, ACC_NAME, Pipo, ITEMS, EMOTIONS, POSES, ACTIONS, FX_DEFS, FACE_PRESETS, Effects, SLOTS, emptyLook,
  METALS, metalSpec, buildScene, frameCamera, pick,
};
