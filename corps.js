// Personnages et monstres : un seul maillage souple par corps, animé par des os. L'avant regarde vers -z.
import * as T from 'three';
export const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255].map(v => v ** 2.2);
const mel = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
let graine = 7; const al = () => (graine = graine * 16807 % 2147483647) / 2147483647;

export class Forme {
  constructor() { this.p = []; this.c = []; this.si = []; this.sw = []; this.i = []; }
  // tube le long d'un chemin. anneau : [x,y,z, rx, rz, osA, osB, part de B, couleur, alpha]
  tube(A, { n = 8, ref = [0, 0, 1], bouts = 3, cabosse = 0, dechire = 0 } = {}) {
    const R = new T.Vector3(...ref), P = A.map(a => new T.Vector3(a[0], a[1], a[2])), b0 = this.p.length / 3;
    A.forEach((a, k) => {
      const t = P[Math.min(k + 1, P.length - 1)].clone().sub(P[Math.max(k - 1, 0)]).normalize(); let u = t.clone().cross(R); if (u.lengthSq() < 1e-4) u = t.clone().cross(new T.Vector3(1, 0, 0)); u.normalize(); const v = u.clone().cross(t).normalize();
      for (let j = 0; j < n; j++) { const g = j / n * 6.28319, e = 1 + (al() - .5) * cabosse, q = P[k].clone().addScaledVector(u, Math.cos(g) * a[3] * e).addScaledVector(v, Math.sin(g) * a[4] * e); if (dechire && k === A.length - 1) q.y += al() * dechire;
        this.p.push(q.x, q.y, q.z); const s = .86 + al() * .28; this.c.push(a[8][0] * s, a[8][1] * s, a[8][2] * s, a[9] ?? 1); this.si.push(a[5], a[6], 0, 0); this.sw.push(1 - a[7], a[7], 0, 0); }
    });
    // le sens des faces dépend du repère : on le vérifie sur le premier anneau
    const f = (a, b, c) => this.i.push(a, b, c); for (let k = 0; k < A.length - 1; k++) for (let j = 0; j < n; j++) { const a = b0 + k * n + j, b = b0 + k * n + (j + 1) % n, c = a + n, d = b + n; f(a, c, b); f(b, c, d); }
    for (const [bit, k, s] of [[1, 0, 1], [2, A.length - 1, -1]]) if (bouts & bit) { const m = this.p.length / 3, a = A[k]; this.p.push(a[0], a[1], a[2]); this.c.push(...a[8], a[9] ?? 1); this.si.push(a[5], a[6], 0, 0); this.sw.push(1 - a[7], a[7], 0, 0); for (let j = 0; j < n; j++) { const q = b0 + k * n + j, r = b0 + k * n + (j + 1) % n; s > 0 ? f(m, q, r) : f(m, r, q); } }
    return this;
  }
  boule(x, y, z, rx, ry, rz, os, c, { n = 9, m = 6, cabosse = 0 } = {}) { const A = []; for (let k = 0; k <= m; k++) { const a = k / m * Math.PI, s = Math.max(.02, Math.sin(a)); A.push([x, y + Math.cos(a) * ry, z, rx * s, rz * s, os, os, 0, typeof c === 'function' ? c(k / m) : c]); } return this.tube(A, { n, cabosse }); }
  geo() {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 4)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(this.sw, 4)); g.setIndex(this.i); g.computeVertexNormals(); return g;
  }
}
const OS2 = (yH, yG, yE, yC, yP, yT, lh, le, lc, lp) => [[-1, 0, yH, 0], [0, 0, yH + (yE - yH) * .25, 0], [1, 0, yT, 0], [1, -le, yE, 0], [3, -lc, yC, 0], [1, le, yE, 0], [5, lc, yC, 0], [0, -lh, yH - .02, 0], [7, -lh, yG, 0], [0, lh, yH - .02, 0], [9, lh, yG, 0]];

export function creerMatiere(grain, voile) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: voile ? T.DoubleSide : T.FrontSide, alphaHash: !!voile });
  m.onBeforeCompile = s => { s.uniforms.gr = { value: grain }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvo=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D gr;varying vec3 vo;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat t1=texture2D(gr,vec2(vo.x+vo.z*.7,vo.y*.55)*1.1).r,t2=texture2D(gr,vec2(vo.x-vo.z,vo.y)*.33+.4).r;diffuseColor.rgb*=clamp(1.+(t1-.5)*2.4+(t2-.5)*2.6,.25,1.7);');
    if (voile) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); };
  return m;
}
export function instancier(M, mat) {
  const os = M.os.map(() => new T.Bone()); M.os.forEach(([p, x, y, z], i) => { if (p < 0) os[i].position.set(x, y, z); else { const q = M.os[p]; os[i].position.set(x - q[1], y - q[2], z - q[3]); os[p].add(os[i]); } });
  const m = new T.SkinnedMesh(M.g, mat); m.add(os[0]); m.updateMatrixWorld(true); m.bind(new T.Skeleton(os)); m.frustumCulled = false; const g = new T.Group(); g.add(m); g.userData = { os, y0: M.os[0][2] }; return g;
}

const main = (F, x, y, z, os, c, L = .19, sg = 1) => { F.boule(x, y - .05, z, .035, .06, .05, os, c, { n: 6, m: 4 }); for (let k = 0; k < 4; k++) { const d = (k - 1.5) * .024; F.tube([[x, y - .08, z + d, .011, .011, os, os, 0, c], [x + sg * .012, y - .08 - L * .55, z + d * 1.5, .009, .009, os, os, 0, c], [x - sg * .01, y - .08 - L, z + d * 1.7, .003, .003, os, os, 0, c]], { n: 4 }); } F.tube([[x, y - .04, z - .035, .012, .012, os, os, 0, c], [x, y - .08 - L * .3, z - .085, .005, .005, os, os, 0, c]], { n: 4 }); };

// ---------- humains ----------
export function humain({ haut = 0x4a5340, bas = 0x2f343d, peau = 0xa8806a, cheveux = 0x2a1d15, sac = 0, capuche = 0 } = {}) {
  const F = new Forme(), h = hex(haut), b = hex(bas), p = hex(peau), c = hex(cheveux), n = hex(0x1a1714), os = OS2(.95, .5, 1.4, 1.12, .86, 1.5, .1, .2, .24, .25);
  for (const s of [-1, 1]) { const u = s < 0 ? 7 : 9, x = s * .1;
    F.tube([[x, .97, 0, .095, .11, 0, u, .6, b], [x, .8, 0, .092, .1, u, u, 0, b], [x, .54, 0, .066, .074, u, u + 1, .3, b], [x, .46, 0, .062, .07, u, u + 1, .8, b], [x, .28, .01, .058, .066, u + 1, u + 1, 0, b], [x, .1, .01, .05, .06, u + 1, u + 1, 0, mel(b, n, .5)]], { n: 8 });
    F.tube([[x, .055, .09, .045, .05, u + 1, u + 1, 0, n], [x, .06, -.03, .05, .055, u + 1, u + 1, 0, n], [x, .045, -.17, .042, .038, u + 1, u + 1, 0, n]], { n: 7, ref: [0, 1, 0] });
    const a = s < 0 ? 3 : 5; F.tube([[s * .15, 1.41, 0, .06, .07, 1, a, .5, h], [s * .205, 1.36, 0, .06, .066, a, a, 0, h], [s * .235, 1.16, 0, .05, .054, a, a + 1, .25, h], [s * .245, 1.08, 0, .048, .05, a, a + 1, .8, h], [s * .25, .89, 0, .042, .044, a + 1, a + 1, 0, h]], { n: 7 }); F.boule(s * .252, .83, 0, .034, .06, .045, a + 1, p, { n: 6, m: 4 }); }
  F.tube([[0, .9, 0, .155, .115, 0, 0, 0, mel(b, h, .3)], [0, 1, 0, .165, .115, 0, 1, .4, h], [0, 1.16, 0, .16, .11, 1, 1, 0, h], [0, 1.32, 0, .19, .125, 1, 1, 0, h], [0, 1.43, 0, .15, .1, 1, 1, 0, h], [0, 1.47, 0, .07, .07, 1, 1, 0, h]], { n: 10 });
  F.tube([[0, 1.44, 0, .05, .055, 1, 2, .3, p], [0, 1.53, -.005, .048, .053, 2, 2, 0, p]], { n: 7 });
  F.boule(0, 1.635, -.01, .078, .115, .096, 2, p, { n: 10, m: 8 }); F.boule(0, 1.665, .014, .086, .1, .1, 2, capuche ? h : c, { n: 10, m: 7 }); F.tube([[0, 1.64, -.1, .014, .012, 2, 2, 0, p], [0, 1.6, -.12, .017, .014, 2, 2, 0, p]], { n: 5 });
  for (const s of [-1, 1]) F.boule(s * .031, 1.648, -.097, .014, .009, .01, 2, n, { n: 5, m: 3 });
  if (sac) { F.tube([[0, 1.02, .17, .13, .07, 1, 1, 0, hex(sac)], [0, 1.2, .19, .145, .09, 1, 1, 0, hex(sac)], [0, 1.4, .16, .11, .06, 1, 1, 0, hex(sac)]], { n: 8 }); for (const s of [-1, 1]) F.tube([[s * .11, 1.44, .04, .014, .02, 1, 1, 0, n], [s * .12, 1.36, -.115, .014, .02, 1, 1, 0, n], [s * .12, 1.12, -.11, .014, .02, 1, 1, 0, n]], { n: 4 }); }
  return { g: F.geo(), os };
}
export function fusil() {
  const F = new Forme(), b = hex(0x4a2c18), m = hex(0x26282b); F.tube([[0, -.05, .26, .022, .05, 0, 0, 0, b], [0, -.01, .08, .02, .03, 0, 0, 0, b], [0, 0, 0, .022, .034, 0, 0, 0, m], [0, .005, -.12, .022, .03, 0, 0, 0, m]], { n: 6, ref: [0, 1, 0] });
  for (const s of [-1, 1]) F.tube([[s * .013, .018, -.1, .012, .012, 0, 0, 0, m], [s * .013, .018, -.72, .012, .012, 0, 0, 0, m]], { n: 6, ref: [0, 1, 0] }); F.tube([[0, -.012, -.14, .022, .02, 0, 0, 0, b], [0, -.008, -.38, .018, .016, 0, 0, 0, b]], { n: 6, ref: [0, 1, 0] }); return F.geo();
}

// ---------- la Voilée : une noyée sans visage, drapée dans une voile de bateau ----------
export function voilee() {
  const F = new Forme(), i = hex(0xc9c6b6), g = hex(0x8d8a7c), s = hex(0x3b2a1e), n = hex(0x07070a), os = [[-1, 0, 1.2, 0], [0, 0, 1.45, 0], [1, 0, 1.98, 0], [1, -.24, 1.82, 0], [3, -.46, 1.4, 0], [1, .24, 1.82, 0], [5, .46, 1.4, 0], [0, 0, .8, 0], [7, 0, .4, 0]];
  F.tube([[0, 2.42, .03, .05, .06, 2, 2, 0, i], [0, 2.36, .02, .14, .16, 2, 2, 0, i], [0, 2.2, .01, .175, .2, 2, 2, 0, i], [0, 2.02, .02, .165, .19, 2, 1, .4, i], [0, 1.88, .02, .27, .2, 1, 1, 0, i], [0, 1.72, .02, .33, .22, 1, 1, 0, i], [0, 1.4, .02, .28, .22, 1, 0, .5, i], [0, 1.1, .03, .3, .26, 0, 0, 0, g], [0, .75, .05, .37, .33, 0, 7, .7, mel(g, s, .4), .97], [0, .4, .08, .46, .43, 7, 8, .7, s, .85], [0, .02, .14, .62, .62, 8, 8, 0, mel(s, n, .5), .3]], { n: 18, cabosse: .13, dechire: .34, bouts: 1 });
  F.boule(0, 2.19, -.075, .125, .17, .13, 2, k => mel(hex(0x34383c), n, Math.sin(k * 3.14)), { n: 10, m: 8 });
  for (const q of [-1, 1]) { const a = q < 0 ? 3 : 5; F.tube([[q * .2, 1.86, 0, .1, .12, 1, a, .5, i], [q * .32, 1.68, -.02, .1, .12, a, a, 0, i], [q * .46, 1.4, -.05, .1, .12, a, a + 1, .5, i], [q * .57, 1.18, -.1, .115, .15, a + 1, a + 1, 0, g], [q * .62, 1.08, -.12, .13, .17, a + 1, a + 1, 0, mel(g, s, .5), .8]], { n: 10, cabosse: .16, dechire: .12, bouts: 0 });
    F.tube([[q * .5, 1.12, .0, .02, .12, a + 1, a + 1, 0, g, .9], [q * .52, .8, .06, .015, .1, a + 1, a + 1, 0, g, .7], [q * .5, .5, .1, .01, .04, a + 1, a + 1, 0, s, .3]], { n: 6, dechire: .1, bouts: 0 });
    F.tube([[q * .56, 1.2, -.1, .035, .035, a + 1, a + 1, 0, n], [q * .63, 1.03, -.13, .03, .03, a + 1, a + 1, 0, n]], { n: 6 }); main(F, q * .64, 1.02, -.13, a + 1, n, .27, q); }
  return { g: F.geo(), os };
}

// ---------- le Ciré : pêcheur vidé de son corps, capuche creuse bordée de dents, gaffe à la place du bras ----------
export function cire() {
  const F = new Forme(), j = hex(0x86742a), k = hex(0x3f341a), n = hex(0x050506), d = hex(0xbdb39a), f = hex(0x54504a), p = hex(0x6d6a60), b = hex(0x20261f), os = OS2(.98, .52, 1.52, 1.16, .84, 1.62, .11, .25, .3, .31);
  for (const s of [-1, 1]) { const u = s < 0 ? 7 : 9, x = s * .11; F.tube([[x, .95, 0, .1, .11, 0, u, .6, b], [x, .55, 0, .075, .085, u, u + 1, .3, b], [x, .46, 0, .085, .095, u, u + 1, .8, b], [x, .1, .01, .075, .085, u + 1, u + 1, 0, b]], { n: 8, cabosse: .1 }); F.tube([[x, .06, .1, .055, .055, u + 1, u + 1, 0, b], [x, .065, -.04, .06, .06, u + 1, u + 1, 0, b], [x * 1.2, .05, -.2, .05, .04, u + 1, u + 1, 0, b]], { n: 7, ref: [0, 1, 0] }); }
  F.tube([[0, 1.6, .02, .1, .1, 1, 1, 0, j], [0, 1.55, .02, .23, .15, 1, 1, 0, j], [0, 1.4, .01, .27, .18, 1, 1, 0, j], [0, 1.15, 0, .23, .17, 1, 0, .5, mel(j, k, .2)], [0, .9, 0, .27, .2, 0, 0, 0, mel(j, k, .4)], [0, .62, .02, .33, .26, 0, 0, 0, mel(j, k, .7)], [0, .42, .03, .37, .3, 0, 0, 0, k]], { n: 14, cabosse: .1, dechire: .2, bouts: 1 });
  for (let y = 0; y < 4; y++) F.boule(.02, 1.42 - y * .14, -.19 - y * .004, .016, .016, .01, 1, n, { n: 5, m: 3 });
  // capuche : coque ouverte devant, vide noir, couronne de dents
  F.tube([[0, 1.66, .2, .06, .1, 2, 2, 0, j], [0, 1.72, .15, .16, .2, 2, 2, 0, j], [0, 1.76, .02, .19, .24, 2, 2, 0, j], [0, 1.75, -.12, .175, .225, 2, 2, 0, j], [0, 1.74, -.2, .15, .195, 2, 2, 0, mel(j, k, .5)]], { n: 14, ref: [0, 1, 0], cabosse: .07, bouts: 1 });
  F.tube([[0, 1.74, -.2, .15, .195, 2, 2, 0, k], [0, 1.74, -.13, .12, .16, 2, 2, 0, n], [0, 1.74, -.02, .02, .03, 2, 2, 0, n]], { n: 14, ref: [0, 1, 0], bouts: 2 });
  for (let t = 0; t < 17; t++) { const a = t / 17 * 6.283, c = Math.cos(a), s = Math.sin(a), l = .045 + al() * .05; F.tube([[c * .135, 1.74 + s * .178, -.19, .011, .011, 2, 2, 0, d], [c * (.135 - l), 1.74 + s * (.178 - l), -.165, .002, .002, 2, 2, 0, d]], { n: 4 }); }
  for (const s of [-1, 1]) { const a = s < 0 ? 3 : 5; F.tube([[s * .19, 1.54, 0, .085, .09, 1, a, .5, j], [s * .26, 1.46, 0, .085, .09, a, a, 0, j], [s * .3, 1.2, 0, .075, .08, a, a + 1, .3, mel(j, k, .2)], [s * .31, 1.1, 0, .078, .08, a, a + 1, .8, mel(j, k, .3)], [s * .32, .9, -.01, .085, .09, a + 1, a + 1, 0, k]], { n: 9, cabosse: .1 }); }
  main(F, -.325, .88, -.01, 4, p, .2, -1);
  F.tube([[.32, .95, -.01, .02, .02, 6, 6, 0, hex(0x3a2817)], [.33, .2, -.03, .018, .018, 6, 6, 0, hex(0x3a2817)]], { n: 6 }); F.tube([[.33, .24, -.03, .022, .022, 6, 6, 0, f], [.33, .02, -.03, .017, .017, 6, 6, 0, f], [.33, -.08, -.1, .015, .015, 6, 6, 0, f], [.33, -.06, -.2, .012, .012, 6, 6, 0, f], [.33, .06, -.23, .003, .003, 6, 6, 0, f]], { n: 6 });
  return { g: F.geo(), os };
}

// ---------- le Rampant : quatre pattes à l'envers, gueule fendue en hauteur ----------
export function rampant() {
  const F = new Forme(), c = hex(0x8f7a72), r = hex(0x5c3a36), n = hex(0x0a0506), d = hex(0xcfc3a6), os = [[-1, 0, .62, .1], [0, 0, .66, -.2], [1, 0, .66, -.52], [1, -.14, .66, -.32], [3, -.5, 1.0, -.42], [1, .14, .66, -.32], [5, .5, 1.0, -.42], [0, -.12, .6, .42], [7, -.46, .92, .56], [0, .12, .6, .42], [9, .46, .92, .56]];
  F.tube([[0, .56, .62, .04, .05, 0, 0, 0, r], [0, .6, .48, .13, .12, 0, 0, 0, c], [0, .64, .22, .1, .1, 0, 0, 0, c], [0, .67, 0, .11, .12, 0, 1, .5, c], [0, .68, -.24, .17, .17, 1, 1, 0, c], [0, .67, -.42, .13, .13, 1, 1, 0, c], [0, .65, -.52, .07, .08, 1, 2, .6, r]], { n: 10, ref: [0, 1, 0], cabosse: .12 });
  for (let k = 0; k < 9; k++) F.tube([[0, .76 + (k > 4 ? .06 : 0), .45 - k * .1, .02, .02, k < 5 ? 0 : 1, 0, 0, r], [0, .83 + (k > 4 ? .06 : 0), .47 - k * .1, .003, .003, k < 5 ? 0 : 1, 0, 0, d]], { n: 4 });
  for (const s of [-1, 1]) { F.tube([[s * .035, .68, -.5, .06, .12, 2, 2, 0, c], [s * .05, .66, -.64, .065, .15, 2, 2, 0, c], [s * .065, .62, -.8, .04, .12, 2, 2, 0, r], [s * .075, .58, -.9, .015, .05, 2, 2, 0, r]], { n: 8, ref: [0, 1, 0], cabosse: .1 }); for (let t = 0; t < 7; t++) F.tube([[s * .04, .74 - t * .035, -.7 - t * .022, .008, .008, 2, 2, 0, d], [-s * .012, .735 - t * .035, -.72 - t * .022, .002, .002, 2, 2, 0, d]], { n: 4 }); }
  F.boule(0, .65, -.66, .035, .13, .16, 2, n, { n: 6, m: 5 });
  const patte = (s, z, y, a, zg, zp) => { F.tube([[s * .1, y, z, .06, .06, a > 6 ? 0 : 1, a, .6, c], [s * .3, y + .2, z + (zg - z) * .5, .05, .05, a, a, 0, c], [s * .49, y + .35, zg, .04, .04, a, a + 1, .5, c], [s * .54, y, (zg + zp) / 2, .034, .034, a + 1, a + 1, 0, r], [s * .58, .1, zp, .025, .028, a + 1, a + 1, 0, r], [s * .58, .03, zp - .03, .03, .03, a + 1, a + 1, 0, n]], { n: 7, cabosse: .12 }); for (let k = -1; k < 2; k++) F.tube([[s * .58, .04, zp, .015, .015, a + 1, a + 1, 0, n], [s * .58 + k * .07, .015, zp - .17, .003, .003, a + 1, a + 1, 0, n]], { n: 4 }); };
  patte(-1, -.32, .66, 3, -.42, -.62); patte(1, -.32, .66, 5, -.42, -.62); patte(-1, .42, .6, 7, .56, .62); patte(1, .42, .6, 9, .56, .62);
  return { g: F.geo(), os };
}

// ---------- le Carillonneur : colosse à tête de cloche fêlée, qui traîne une ancre ----------
export function carillonneur() {
  const F = new Forme(), c = hex(0x776a60), s = hex(0x4a3a32), t = hex(0x2b221c), n = hex(0x050505), br = hex(0x6b6238), vg = hex(0x4e7462), f = hex(0x3a3532), ro = hex(0x5d3420), co = hex(0x6d6048);
  const os = OS2(2.3, 1.2, 3.55, 2.6, 1.75, 3.75, .3, .72, .86, .9);
  for (const q of [-1, 1]) { const u = q < 0 ? 7 : 9, x = q * .3; F.tube([[x, 2.35, 0, .32, .34, 0, u, .6, t], [x, 1.9, 0, .29, .31, u, u, 0, t], [x, 1.3, 0, .21, .23, u, u + 1, .3, s], [x, 1.1, 0, .2, .22, u, u + 1, .8, s], [x, .8, .02, .22, .24, u + 1, u + 1, 0, co], [x, .5, .02, .17, .19, u + 1, u + 1, 0, s], [x, .2, .02, .16, .18, u + 1, u + 1, 0, co]], { n: 11, cabosse: .12 }); F.tube([[x, .13, .24, .13, .12, u + 1, u + 1, 0, s], [x, .15, -.08, .17, .14, u + 1, u + 1, 0, s], [x, .09, -.42, .15, .08, u + 1, u + 1, 0, s]], { n: 9, ref: [0, 1, 0], cabosse: .1 });
    const a = q < 0 ? 3 : 5; F.tube([[q * .5, 3.6, .02, .24, .27, 1, a, .4, c], [q * .74, 3.5, .02, .26, .28, a, a, 0, c], [q * .84, 3.05, .01, .22, .24, a, a, 0, c], [q * .87, 2.62, 0, .17, .18, a, a + 1, .5, s], [q * .89, 2.35, -.02, .19, .2, a + 1, a + 1, 0, c], [q * .9, 1.95, -.03, .13, .15, a + 1, a + 1, 0, co]], { n: 11, cabosse: .13 }); F.boule(q * .9, 1.75, -.04, .13, .2, .17, a + 1, s, { n: 8, m: 6, cabosse: .1 }); for (let k = 0; k < 4; k++) F.tube([[q * .92, 1.68, -.14 + k * .075, .038, .038, a + 1, a + 1, 0, s], [q * .88, 1.45, -.15 + k * .075, .03, .03, a + 1, a + 1, 0, s], [q * .8, 1.4, -.14 + k * .075, .02, .02, a + 1, a + 1, 0, n]], { n: 5 }); }
  F.tube([[0, 2.2, 0, .46, .36, 0, 0, 0, t], [0, 2.45, .01, .52, .4, 0, 1, .4, s], [0, 2.8, .02, .55, .42, 1, 1, 0, c], [0, 3.2, .04, .66, .46, 1, 1, 0, c], [0, 3.55, .05, .62, .42, 1, 1, 0, c], [0, 3.75, .02, .36, .32, 1, 1, 0, s], [0, 3.85, 0, .2, .2, 1, 1, 0, s]], { n: 14, cabosse: .1 });
  // tablier de cuir
  F.tube([[0, 3.3, -.42, .34, .04, 1, 1, 0, t], [0, 2.75, -.46, .44, .05, 1, 1, 0, t], [0, 2.3, -.45, .52, .05, 0, 0, 0, t], [0, 1.6, -.43, .56, .05, 0, 0, 0, mel(t, ro, .4)], [0, .85, -.4, .6, .04, 0, 0, 0, mel(t, ro, .6)]], { n: 12, cabosse: .1, dechire: .35 });
  // cloche : profil évasé, vert-de-gris, fêlure noire sur l'avant
  const cl = [[5.02, .1], [4.98, .26], [4.86, .38], [4.6, .45], [4.3, .5], [4.05, .58], [3.88, .7], [3.76, .8], [3.7, .82]], i0 = F.c.length / 4, N = 26; F.tube(cl.map(([y, x], k) => [0, y, -.03, x, x, 2, 2, 0, mel(br, vg, .25 + .6 * al())]), { n: N, bouts: 1, cabosse: .015 });
  for (let k = 3; k < cl.length; k++) { const j = Math.round(N * .75) + [0, 0, 0, 0, 1, 1, 0, -1, 0][k], q = (i0 + k * N + (j + N) % N) * 4; F.c[q] = F.c[q + 1] = F.c[q + 2] = .004; }
  F.tube([[0, 3.7, -.03, .82, .82, 2, 2, 0, br], [0, 3.78, -.03, .7, .7, 2, 2, 0, n], [0, 4.4, -.03, .3, .3, 2, 2, 0, n]], { n: N, bouts: 2 }); for (const y of [4.72, 4.14]) F.tube([[0, y + .025, -.03, y > 4.5 ? .44 : .565, y > 4.5 ? .44 : .565, 2, 2, 0, br], [0, y - .025, -.03, y > 4.5 ? .445 : .585, y > 4.5 ? .445 : .585, 2, 2, 0, br]], { n: N, bouts: 0 });
  F.tube([[-.13, 5, -.03, .045, .045, 2, 2, 0, br], [-.11, 5.18, -.03, .045, .045, 2, 2, 0, br], [.11, 5.18, -.03, .045, .045, 2, 2, 0, br], [.13, 5, -.03, .045, .045, 2, 2, 0, br]], { n: 6 });
  // chaînes sur le torse, ancre tenue de la main droite
  for (const q of [-1, 1]) for (let k = 0; k < 13; k++) { const u = k / 12; F.boule(q * (-.5 + u), 3.55 - u * 1.05, -.43 - .05 * Math.sin(u * 3.1), .035, .055, .03, u < .7 ? 1 : 0, f, { n: 5, m: 3 }); }
  const A = (u, d = 0) => [.93 + .12 * u, 1.62 - 1.38 * u + d, 2.3 * u]; const pa = (u, r, k = f) => [...A(u), r, r, 6, 6, 0, k]; F.tube([pa(-.12, .05), pa(.1, .06), pa(.6, .075), pa(1, .1, ro)], { n: 8, ref: [1, 0, 0] });
  { const [x, y, z] = A(0); F.tube([[x - .42, y + .02, z - .02, .04, .04, 6, 6, 0, ro], [x + .42, y + .02, z - .02, .04, .04, 6, 6, 0, ro]], { n: 6 }); }
  for (const q of [-1, 1]) { const [x, y, z] = A(1); F.tube([[x, y, z, .1, .1, 6, 6, 0, ro], [x + q * .4, y + .02, z - .1, .09, .09, 6, 6, 0, f], [x + q * .72, y + .1, z - .38, .07, .07, 6, 6, 0, f], [x + q * .84, y + .16, z - .6, .17, .05, 6, 6, 0, ro], [x + q * .88, y + .22, z - .92, .01, .01, 6, 6, 0, f]], { n: 7, ref: [0, 1, 0] }); }
  return { g: F.geo(), os };
}

// ---------- animations : e = { t, v (vitesse), pose } ----------
const S = Math.sin, m2 = (a, b, t) => a + (b - a) * t;
export function animerHumain(g, e) {
  const o = g.userData.os, k = Math.min(1, e.v / 1.4), c = Math.min(1, Math.max(0, (e.v - 2.6) / 2.4)), f = e.t * (6.4 + c * 3.4), a = k * (.5 + c * .4);
  o[0].position.y = g.userData.y0 - (e.bas || 0) * .32 + Math.abs(S(f)) * .03 * k; o[0].rotation.set(-.06 * k - c * .14, 0, 0); o[7].rotation.x = S(f) * a + (e.bas || 0) * .9; o[9].rotation.x = -S(f) * a + (e.bas || 0) * .9;
  o[8].rotation.x = -Math.max(0, -S(f - .6)) * a * 1.7 - .06 - (e.bas || 0) * 1.6; o[10].rotation.x = -Math.max(0, S(f - .6)) * a * 1.7 - .06 - (e.bas || 0) * 1.6; o[1].rotation.set(-.03 + S(e.t * 1.7) * .012 - (e.bas || 0) * .3, S(f) * .07 * k, 0); o[2].rotation.set(.04, S(e.t * .7) * .18 * (1 - k), 0);
  if (e.arme) { const v = e.vise; o[3].rotation.set(m2(.75, 1.3, v), 0, m2(.42, .5, v)); o[4].rotation.set(m2(.95, .35, v), 0, 0); o[5].rotation.set(m2(.35, .95, v), 0, -.12); o[6].rotation.set(m2(1.15, .95, v), 0, m2(.25, .2, v)); }
  else { o[3].rotation.set(-S(f) * a * .8 + (e.peur || 0) * 1.9, 0, -.08); o[5].rotation.set(S(f) * a * .8 + (e.peur || 0) * 1.9, 0, .08); o[4].rotation.x = .22 + c * .9 + (e.peur || 0) * 1.2; o[6].rotation.x = .22 + c * .9 + (e.peur || 0) * 1.2; }
  g.children[0].rotation.x = (e.mort || 0) * 1.5; g.children[0].position.y = (e.mort || 0) * .12;
}
export const ANIM = {
  voilee(g, e) { const o = g.userData.os, t = e.t, k = Math.min(1, e.v); o[0].position.y = g.userData.y0 + .06 + S(t * 1.3) * .05 - (e.mort || 0) * 1.5; o[0].rotation.set(-.08 * k, 0, S(t * .9) * .04); o[1].rotation.set(S(t * .8) * .04 - .05, 0, 0); o[2].rotation.set(.18 + S(t * .5) * .06, S(t * .37) * .3, S(t * .61) * .22); const a = e.attaque; for (const [i, q] of [[3, -1], [5, 1]]) { o[i].rotation.set(.25 + S(t * 1.1 + q) * .08 + a * 1.25, 0, q * (.12 - a * .2)); o[i + 1].rotation.set(.15 + S(t * 1.4 + q * 2) * .1 + a * .2, 0, 0); } o[7].rotation.set(.12 * k + S(t * 1.5) * .06, 0, S(t * 1.1) * .06); o[8].rotation.set(.16 * k + S(t * 1.5 - .8) * .09, 0, S(t * 1.1 - .8) * .08); },
  cire(g, e) { const o = g.userData.os, t = Math.floor(e.t * 11) / 11, k = Math.min(1, e.v / 1.2), f = e.t * (4.6 + e.v * 1.1), a = k * .55, x = S(t * 37.7) > .72 ? 1 : 0; o[0].position.y = g.userData.y0 - .05 + Math.abs(S(f)) * .05 * k - (e.mort || 0) * .85; o[0].rotation.set(-.12 * k - (e.mort || 0) * 1.3, 0, .06 + S(f) * .06 * k); o[7].rotation.x = S(f) * a; o[9].rotation.x = -S(f) * a * .55; o[8].rotation.x = -Math.max(0, -S(f - .6)) * a * 1.6 - .1; o[10].rotation.x = -.12; o[1].rotation.set(-.22 + x * .14, S(f) * .12 * k + x * .2, -.1); o[2].rotation.set(.2 - x * .5, x * S(t * 91) * .9, .32 + x * S(t * 53) * .5); o[3].rotation.set(.3 + S(f) * .3 * k, 0, -.1 - x * .3); o[4].rotation.x = .5 + x * .5; o[5].rotation.set(.1 - S(f) * .2 * k + e.attaque * 2.5, 0, .12); o[6].rotation.x = .25 + e.attaque * .3; },
  rampant(g, e) { const o = g.userData.os, f = e.t * (5 + e.v * 2.1), k = Math.min(1, e.v / 1.5) * .55 + .04, b = e.attaque; o[0].position.y = g.userData.y0 - .06 + S(f * 2) * .03 - (e.mort || 0) * .45; o[0].rotation.set(S(f) * .05 - b * .35, S(f) * .1, (e.mort || 0) * 2.6); o[1].rotation.set(S(f + 1) * .07, -S(f) * .16, 0); o[2].rotation.set(.1 + S(e.t * 3.1) * .14 + b * .5, S(e.t * 2.3) * .3, S(e.t * 7) * .1); [[3, 0], [9, .3], [5, 3.14], [7, 3.44]].forEach(([i, p]) => { const s = i === 3 || i === 7 ? 1 : -1; o[i].rotation.set(S(f + p) * k, 0, s * Math.max(0, S(f + p + 1.57)) * k * .5); o[i + 1].rotation.set(S(f + p) * k * .4, 0, 0); }); },
  geant(g, e) { const o = g.userData.os, f = e.t * (2 + e.v * .55), k = Math.min(1, e.v / 1.2), a = k * .42, q = e.sonne || 0; o[0].position.y = g.userData.y0 - .06 - q * .9 + Math.abs(S(f)) * .08 * k; o[0].rotation.set(-.05 - q * .35, 0, S(f) * .05 * k); o[7].rotation.x = S(f) * a + q * 1.1; o[9].rotation.x = -S(f) * a + q * .3; o[8].rotation.x = -Math.max(0, -S(f - .6)) * a * 1.4 - .05 - q * 1.7; o[10].rotation.x = -Math.max(0, S(f - .6)) * a * 1.4 - .05 - q * 1.5; const A = e.attaque; o[1].rotation.set(-.1 - q * .2 + (A > 0 ? S(A * 3.14) * -.25 : 0), S(f) * .08 * k + (A > 0 ? (A - .4) * -.6 : 0), 0); o[2].rotation.set(S(f * 1 + .6) * .07 * k + q * .3, S(e.t * .4) * .12, S(f) * .11 * k + S(e.t * .9) * .03); o[3].rotation.set(-S(f) * a * .6 + .1, 0, -.12); o[4].rotation.x = .25; const l = A <= 0 ? 0 : A < .55 ? A / .55 : A < .7 ? 1 - (A - .55) / .15 * 1.35 : -.35 * (1 - (A - .7) / .3); o[5].rotation.set(.04 + l * 2.7, 0, .06 - l * .25); o[6].rotation.x = Math.max(0, l) * .25; },
};
