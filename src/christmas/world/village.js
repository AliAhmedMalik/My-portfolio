import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FRAG_END, noise, seeded, smooth } from './util';

export function groundHeight(x, z) {
  const r = Math.hypot(x, z);
  const open = smooth(13, 46, r);
  return (noise(x * 0.05 + 7, z * 0.05) - 0.42) * 6 * open + (noise(x * 0.22, z * 0.22) - 0.5) * 0.5 * smooth(5, 16, r) + smooth(55, 130, r) * 9;
}

/** Collects painted pieces and merges them, so the village costs three draws. */
class Bucket {
  constructor() {
    this.parts = [];
  }
  add(geo, matrix, color) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv');
    g.applyMatrix4(matrix);
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.parts.push(g);
  }
  mesh(material) {
    const m = new THREE.Mesh(mergeGeometries(this.parts), material);
    this.parts.forEach((p) => p.dispose());
    return m;
  }
}

const box = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.IcosahedronGeometry(1, 0);
const flake = new THREE.SphereGeometry(1, 9, 6);
const cone = new THREE.ConeGeometry(1, 1, 4);
const pole = new THREE.CylinderGeometry(1, 1, 1, 8);
const wreath = new THREE.TorusGeometry(1, 0.34, 6, 18);
const gable = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0);
  s.lineTo(0.5, 0);
  s.lineTo(0, 1);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
})();

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const EUL = new THREE.Euler();
const local = (x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) =>
  M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(EUL.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)).clone();

const WARM = new THREE.Color(1.35, 0.68, 0.2);
const BULBS = [new THREE.Color(2.6, 1.7, 0.6), new THREE.Color(2.4, 2.0, 1.35), new THREE.Color(0.35, 2.0, 0.95)];

const HOUSES = [
  // x, z, width, depth, wall height, wall colour, church?
  [-17, -5, 6.4, 7, 4.2, '#6b4a38'],
  [18, -7, 7, 7.4, 4.6, '#31564c'],
  [-24, -20, 7.4, 8, 5, '#8a6d50'],
  [25, -23, 6.6, 7, 4.8, '#6f4a3c'],
  [-11, -29, 6.2, 7, 4.4, '#33526e'],
  [12, -33, 6.4, 7, 4.4, '#8d7355'],
  [-36, -8, 7, 7, 4.6, '#3b5a52'],
  [37, -10, 7, 7.6, 4.6, '#7a5a45'],
  [-25, 9, 6.4, 6.6, 4, '#35506a'],
  [27, 8, 6.4, 6.6, 4.2, '#74503e'],
  [-38, -34, 7, 7, 5, '#6b4a38'],
  [2, -52, 7.6, 11, 7, '#8893a3', true],
  [38, -40, 7, 7, 5, '#33526e'],
];

export async function createVillage(quality, breathe) {
  const group = new THREE.Group();
  const matte = new Bucket();
  const snow = new Bucket();
  const glow = new Bucket();
  const pools = [[0, 0, 11, 1.25]]; // x, z, radius, strength: light spilling onto snow
  const smoke = [];
  const rnd = seeded(24);

  for (const [hi, [x, z, w, d, h, wall, church]] of HOUSES.entries()) {
    if (hi % 3 === 2) await breathe();
    const y = groundHeight(x, z) - 0.25;
    const yaw = Math.atan2(-x, 10 - z);
    const base = local(x, y, z, 1, 1, 1, 0, yaw, 0);
    const put = (b, g, m, c) => b.add(g, base.clone().multiply(m), c);
    const peak = w * (church ? 0.85 : 0.68);
    const wood = '#24170f';

    put(matte, box, local(0, h / 2, 0, w, h, d), wall);
    put(matte, gable, local(0, h, 0, w, peak, d), wall);
    // timber frame
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(matte, box, local((sx * w) / 2, h / 2, (sz * d) / 2, 0.24, h, 0.24), wood);
    put(matte, box, local(0, h, d / 2 + 0.03, w, 0.2, 0.14), wood);
    put(matte, box, local(0, h + peak * 0.45, d / 2 + 0.03, 0.18, peak * 0.9, 0.12), wood);

    // roof: dark boards under a thick, soft blanket of snow
    const ang = Math.atan2(peak, w / 2);
    const len = Math.hypot(peak, w / 2) + 0.9;
    for (const s of [-1, 1]) {
      const cx = (s * w) / 4 + s * 0.22;
      const cy = h + peak / 2 - 0.22;
      put(matte, box, local(cx, cy, 0, len, 0.16, d + 1.1, 0, 0, -s * ang), wood);
      const nx = s * Math.sin(ang) * 0.26;
      const ny = Math.cos(ang) * 0.26;
      put(snow, box, local(cx + nx, cy + ny, 0, len + 0.1, 0.4, d + 1.35, 0, 0, -s * ang), '#e9f1ff');
      // snow rolls over the eaves
      const ex = s * (w / 2 + 0.62);
      const ey = h - 0.42;
      for (let i = 0; i <= 8; i++) put(snow, flake, local(ex, ey + 0.12, ((i / 8 - 0.5) * (d + 1)), 0.34, 0.26, 0.62), '#e9f1ff');
      // fairy lights along the eaves and up the gable
      for (let i = 0; i <= 11; i++) put(glow, ball, local(ex, ey - 0.2 - Math.abs(Math.sin(i * 1.1)) * 0.1, ((i / 11 - 0.5) * (d + 1.1)), 0.075, 0.075, 0.075), BULBS[i % 3]);
      for (let i = 0; i <= 11; i++) {
        const f = i / 11;
        put(glow, ball, local(s * (w / 2 + 0.55) * (1 - f), h - 0.42 + (peak + 0.32) * f, d / 2 + 0.72, 0.08, 0.08, 0.08), BULBS[(i + 1) % 3]);
      }
    }
    put(snow, pole, local(0, h + peak + 0.22, 0, 0.3, d + 1.35, 0.3, Math.PI / 2, 0, 0), '#eef4ff');

    const win = (wx, wy, wz, ry, ww = 1.05, wh = 1.3) => {
      const m = local(wx, wy, wz, 1, 1, 1, 0, ry, 0);
      const p = (g, b, mm, c) => put(b, g, m.clone().multiply(mm), c);
      p(box, matte, local(0, 0, 0.02, ww + 0.26, wh + 0.26, 0.1), '#e2d5bb');
      p(box, glow, local(0, 0, 0.06, ww, wh, 0.08), WARM.clone().multiplyScalar(0.7 + rnd() * 0.5));
      p(box, matte, local(0, 0, 0.12, 0.07, wh, 0.04), '#e2d5bb');
      p(box, matte, local(0, 0.05, 0.12, ww, 0.07, 0.04), '#e2d5bb');
      p(box, snow, local(0, -wh / 2 - 0.12, 0.18, ww + 0.36, 0.16, 0.34), '#eef4ff');
    };
    win(-w * 0.29, h * 0.52, d / 2, 0);
    win(w * 0.29, h * 0.52, d / 2, 0);
    win(0, h + peak * 0.36, d / 2 + 0.08, 0, 0.9, 1);
    for (const s of [-1, 1]) for (const zz of [-0.24, 0.24]) win((s * w) / 2, h * 0.52, d * zz, (s * Math.PI) / 2);

    // door and wreath
    put(matte, box, local(0, 1.2, d / 2 + 0.04, 1.35, 2.4, 0.14), '#e2d5bb');
    put(matte, box, local(0, 1.12, d / 2 + 0.1, 1.08, 2.2, 0.12), hi % 2 ? '#1d5a41' : '#24476b');
    put(matte, wreath, local(0, 1.62, d / 2 + 0.2, 0.26, 0.26, 0.26), '#1f7a4c');
    put(glow, ball, local(0, 2.75, d / 2 + 0.24, 0.13, 0.17, 0.13), WARM);
    put(snow, box, local(0, 0.22, d / 2 + 0.7, 1.9, 0.26, 1.2), '#e9f1ff');

    if (church) {
      put(matte, box, local(0, 7, d / 2 + 0.6, 3, 14, 3), wall);
      put(snow, cone, local(0, 17.4, d / 2 + 0.6, 2.7, 7, 2.7, 0, Math.PI / 4, 0), '#dce8fb');
      win(0, 11.4, d / 2 + 2.1, 0, 1.1, 1.9);
      put(glow, ball, local(0, 21.2, d / 2 + 0.6, 0.26, 0.26, 0.26), BULBS[0]);
    } else {
      const chx = w * 0.24;
      const top = h + peak + 0.7;
      put(matte, box, local(chx, h + peak * 0.62, -d * 0.2, 0.9, peak * 1.2, 0.9), '#5a3f35');
      put(snow, box, local(chx, h + peak * 1.22 + 0.1, -d * 0.2, 1.12, 0.28, 1.12), '#eef4ff');
      if (hi < 9) smoke.push(new THREE.Vector3(chx, top + 0.4, -d * 0.2).applyMatrix4(base));
    }
    const front = new THREE.Vector3(0, 0, d / 2 + 2.2).applyMatrix4(base);
    pools.push([front.x, front.z, 4.6, 0.75]);
  }
  await breathe();

  // lantern-lit path to the tree
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1]) {
      const z = 11 + i * 5.2;
      const x = s * (5.4 + i * 0.75);
      const y = groundHeight(x, z);
      matte.add(pole, local(x, y + 1.15, z, 0.07, 2.3, 0.07), '#171b22');
      matte.add(box, local(x, y + 2.28, z, 0.4, 0.07, 0.4), '#171b22');
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) matte.add(box, local(x + a * 0.17, y + 2.55, z + b * 0.17, 0.035, 0.5, 0.035), '#171b22');
      glow.add(ball, local(x, y + 2.52, z, 0.13, 0.19, 0.13), new THREE.Color(3, 1.65, 0.55));
      matte.add(cone, local(x, y + 2.92, z, 0.36, 0.26, 0.36, 0, Math.PI / 4, 0), '#171b22');
      snow.add(flake, local(x, y + 3.0, z, 0.25, 0.13, 0.25), '#eef4ff');
      pools.push([x, z, 2.7, 0.85]);
    }

  const matteMesh = matte.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }));
  const snowMesh = snow.mesh(new THREE.MeshLambertMaterial({ vertexColors: true }));
  matteMesh.castShadow = snowMesh.castShadow = matteMesh.receiveShadow = true;
  const glowMesh = glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }));
  await breathe();
  group.add(matteMesh, snowMesh, glowMesh, createGround(pools));
  await breathe();
  group.add(createForest(quality.pines));
  return { group, smoke };
}

function createGround(pools) {
  const N = 150;
  const g = new THREE.PlaneGeometry(2, 2, N, N).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const glow = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    // squeeze the grid toward the middle, where the camera looks closely
    const warp = (v) => Math.sign(v) * (Math.abs(v) * 28 + Math.abs(v) ** 3 * 150);
    const x = warp(p.getX(i));
    const z = warp(p.getZ(i));
    p.setXYZ(i, x, groundHeight(x, z), z);
    let l = 0;
    for (const [px, pz, r, s] of pools) {
      const d2 = (x - px) ** 2 + (z - pz) ** 2;
      if (d2 < r * r * 6) l += s * Math.exp(-d2 / (r * r));
    }
    glow[i] = l;
  }
  g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
  g.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ color: '#b3c6ea' });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow; varying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow; vW = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow; varying vec3 vW;\nfloat hs(vec2 p){ p=fract(p*vec2(233.34,851.73)); p+=dot(p,p+23.45); return fract(p.x*p.y); }')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         totalEmissiveRadiance += vec3(1.,.55,.2) * vGlow * .42;
         float dist = length(vW - cameraPosition);
         vec2 cell = floor(vW.xz*16.);
         float gl = hs(cell);
         float facing = fract(gl*57. + dot(normalize(vW-cameraPosition), vec3(9.,7.,8.)));
         vec2 q = fract(vW.xz*16.)-.5;
         totalEmissiveRadiance += vec3(.85,.93,1.) * step(.975,gl) * smoothstep(.9,1.,facing) * smoothstep(.3,.0,length(q)) * smoothstep(38.,8.,dist) * 1.6;`,
      );
  };
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}

function createForest(count) {
  const b = new Bucket();
  const rnd = seeded(7);
  b.add(pole, local(0, 0.5, 0, 0.18, 1.4, 0.18), '#20160f');
  for (let i = 0; i < 6; i++) {
    const f = i / 5;
    const r = 1.75 * (1 - f * 0.82);
    const y = 1.3 + i * 0.88;
    for (const top of [0, 1]) {
      const g = new THREE.ConeGeometry(r * (top ? 0.86 : 1), top ? 1.3 : 1.55, 14, 1, true);
      const p = g.attributes.position;
      for (let v = 0; v < p.count; v++)
        if (p.getY(v) < 0) {
          const k = (v % 2 ? 0.78 : 1.08) * (0.93 + rnd() * 0.12);
          p.setXYZ(v, p.getX(v) * k, p.getY(v) - (v % 2 ? 0 : 0.2), p.getZ(v) * k);
        }
      g.computeVertexNormals();
      b.add(g, local(0, y + (top ? 0.2 : 0), 0, 1, 1, 1, 0, i * 1.3, 0), top ? '#b9cce8' : '#0e3329');
    }
  }
  const proto = b.mesh();
  const mesh = new THREE.InstancedMesh(proto.geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), count);
  let placed = 0;
  for (let tries = 0; placed < count && tries < 20000; tries++) {
    const a = rnd() * Math.PI * 2;
    const r = 25 + rnd() ** 0.7 * 78;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (z > -4 && Math.abs(x) < 17 + z * 0.28) continue; // keep the camera's view clear
    if (Math.abs(x) < 9 && z > -48) continue;
    if (HOUSES.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 7.6)) continue;
    // and the line of sight to each house front
    if (HOUSES.some(([hx, hz]) => Math.hypot(hx * 0.78 - x, hz * 0.78 + 4 - z) < 5)) continue;
    const s = 0.8 + rnd() * 1.15;
    mesh.setMatrixAt(placed++, local(x, groundHeight(x, z) - 0.3, z, s, s * (0.95 + rnd() * 0.4), s, 0, rnd() * 6, 0));
  }
  mesh.count = placed;
  mesh.frustumCulled = false;
  return mesh;
}

export function createSmoke(origins, shared) {
  const PER = 16;
  const n = origins.length * PER;
  const pos = new Float32Array(n * 3);
  const sd = new Float32Array(n);
  origins.forEach((o, i) => {
    for (let k = 0; k < PER; k++) {
      o.toArray(pos, (i * PER + k) * 3);
      sd[i * PER + k] = k / PER + i * 0.137;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aS', new THREE.BufferAttribute(sd, 1));
  const p = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float uTime,uH; attribute float aS; varying float vA;
        void main(){ float l = fract(uTime*.07 + aS); vec3 p = position;
          p.y += l*7.; p.x += l*l*3.2 + sin(l*7.+aS*20.)*.35*l; vec4 mv = viewMatrix*vec4(p,1.);
          vA = smoothstep(0.,.12,l)*(1.-l)*.2; gl_Position = projectionMatrix*mv;
          gl_PointSize = (.7+l*2.6)*projectionMatrix[1][1]*uH*.5/-mv.z; }`,
      fragmentShader: `varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(.42,.5,.66, smoothstep(1.,0.,r)*vA); ${FRAG_END} }`,
    }),
  );
  p.frustumCulled = false;
  p.renderOrder = 2;
  return p;
}
