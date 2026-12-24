import * as THREE from 'three';
import { FRAG_END, clamp01, rand } from './util';

const pointMaterial = (uniforms, vertexShader, fragmentShader, extra) =>
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader: fragmentShader.replace('//END', FRAG_END),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    ...extra,
  });

const f32 = (n, size) => new THREE.BufferAttribute(new Float32Array(n * size), size);

/* ------------------------------------------------------------------ snow */

export function createSnow(count, shared) {
  const box = new THREE.Vector3(46, 26, 46);
  const geo = new THREE.BufferGeometry();
  const pos = f32(count, 3);
  const data = f32(count, 4);
  for (let i = 0; i < count; i++) {
    pos.setXYZ(i, rand(0, box.x), rand(0, box.y), rand(0, box.z));
    // size: mostly tiny, a few big soft flakes. speed follows size.
    const big = Math.random() ** 5;
    data.setXYZW(i, 0.035 + big * 0.14, rand(0.7, 1.5) + big * 1.6, Math.random() * 6.28, rand(0.3, 1.3));
  }
  geo.setAttribute('position', pos);
  geo.setAttribute('aData', data);
  const mat = pointMaterial(
    { ...shared, uBox: { value: box }, uOpacity: { value: 1 } },
    `uniform float uTime, uH; uniform vec3 uBox; attribute vec4 aData; varying float vA; varying float vSoft;
     void main(){
       vec3 p = position;
       p.y -= uTime * aData.y;
       p.x += sin(uTime*.45*aData.w + aData.z)*1.1 + uTime*.35;
       p.z += cos(uTime*.38*aData.w + aData.z)*.9;
       p = mod(p - cameraPosition, uBox) - uBox*.5 + cameraPosition;
       vec4 mv = viewMatrix * vec4(p,1.);
       float d = -mv.z;
       vA = smoothstep(.8,3.,d) * smoothstep(uBox.x*.5, uBox.x*.3, d);
       gl_Position = projectionMatrix * mv;
       gl_PointSize = max(1.5, aData.x * projectionMatrix[1][1] * uH * .5 / d);
       vSoft = smoothstep(4., 22., gl_PointSize);
     }`,
    `uniform float uOpacity; varying float vA; varying float vSoft;
     void main(){
       float r = length(gl_PointCoord-.5)*2.;
       float a = mix(smoothstep(1.,.35,r), smoothstep(1.,0.,r)*.75, vSoft) * vA * uOpacity;
       if(a<.01) discard;
       gl_FragColor = vec4(vec3(.82,.9,1.), a*.8);
       //END
     }`,
    { blending: THREE.NormalBlending },
  );
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  return pts;
}

/* ------------------------------------------------ sparks and fireworks */

/**
 * A ring buffer of ballistic particles. Motion happens on the GPU: a spark is
 * written once, with a birth time that may lie in the future, and never
 * touched again. That keeps a sky full of fireworks cheap.
 */
export function createSparks(count, shared) {
  const geo = new THREE.BufferGeometry();
  const attrs = { position: f32(count, 3), aVel: f32(count, 3), aCol: f32(count, 3), aLife: f32(count, 4) };
  for (let i = 0; i < count; i++) attrs.aLife.setXYZW(i, -100, 1, 0, 0);
  for (const [k, a] of Object.entries(attrs)) {
    a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(k, a);
  }
  const mat = pointMaterial(
    { ...shared },
    `uniform float uTime, uH; attribute vec3 aVel, aCol; attribute vec4 aLife; varying vec3 vC; varying float vA;
     void main(){
       float age = uTime - aLife.x, k = 1.35;
       if(age < 0. || age > aLife.y){ gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 0.; return; }
       float l = age / aLife.y;
       vec3 p = position + aVel * (1. - exp(-k*age)) / k;
       p.y -= aLife.w * age * age * .5;
       vec4 mv = viewMatrix * vec4(p,1.);
       float tw = .65 + .35*sin(uTime*22. + position.x*31. + aVel.y*17.);
       vA = pow(1.-l, 1.4) * mix(1., tw, smoothstep(.25,.6,l));
       vC = mix(vec3(1.,.95,.82)*1.5, aCol, smoothstep(0.,.1,l));
       gl_Position = projectionMatrix * mv;
       gl_PointSize = max(1.5, aLife.z * (1.-l*.5) * projectionMatrix[1][1] * uH * .5 / max(.1,-mv.z));
     }`,
    `varying vec3 vC; varying float vA;
     void main(){
       float r = length(gl_PointCoord-.5)*2.;
       float a = smoothstep(1.,0.,r); a = a*a*1.1 + smoothstep(.35,0.,r);
       gl_FragColor = vec4(vC*1.45, a*vA);
       //END
     }`,
  );
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 8;

  let head = 0;
  let fresh = 0; // sparks written since the last upload
  const emit = (p, v, c, birth, life, size, gravity) => {
    const i = head;
    head = (head + 1) % count;
    fresh = Math.min(count, fresh + 1);
    attrs.position.setXYZ(i, p.x, p.y, p.z);
    attrs.aVel.setXYZ(i, v.x, v.y, v.z);
    attrs.aCol.setXYZ(i, c.r, c.g, c.b);
    attrs.aLife.setXYZW(i, birth, life, size, gravity);
  };
  /** Send only the new sparks to the graphics card. */
  const flush = () => {
    if (!fresh) return;
    const start = (head - fresh + count) % count;
    const first = Math.min(fresh, count - start);
    for (const a of Object.values(attrs)) {
      a.addUpdateRange(start * a.itemSize, first * a.itemSize);
      if (first < fresh) a.addUpdateRange(0, (fresh - first) * a.itemSize);
      a.needsUpdate = true;
    }
    fresh = 0;
  };
  return { points: pts, emit, flush };
}

/* ------------------------------------------- the starlight that writes */

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
}

/** Turns lines of text (and an optional heart) into points on a plane. */
export function sampleText(lines, count, { heart = false, font = 'Almendra', weight = 700 } = {}) {
  const px = 150;
  const c = document.createElement('canvas');
  let g = c.getContext('2d', { willReadFrequently: true });
  const f = `${weight} ${px}px ${font}, serif`;
  g.font = f;
  const w = Math.max(...lines.map((l) => g.measureText(l).width), heart ? 200 : 0) + 40;
  const lh = px * 1.02;
  const h = lines.length * lh + (heart ? 190 : 0) + 40;
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  g = c.getContext('2d', { willReadFrequently: true });
  g.font = f;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ff0';
  lines.forEach((l, i) => g.fillText(l, w / 2, 20 + lh * (i + 0.5)));
  if (heart) {
    g.fillStyle = '#f0f';
    g.translate(w / 2, h - 178);
    g.beginPath();
    g.moveTo(0, 40);
    g.bezierCurveTo(-18, -8, -92, -4, -84, 58);
    g.bezierCurveTo(-78, 100, -28, 126, 0, 158);
    g.bezierCurveTo(28, 126, 78, 100, 84, 58);
    g.bezierCurveTo(92, -4, 18, -8, 0, 40);
    g.fill();
  }
  const { data } = g.getImageData(0, 0, c.width, c.height);
  const hits = [];
  for (let y = 0; y < c.height; y += 2)
    for (let x = 0; x < c.width; x += 2) {
      const o = (y * c.width + x) * 4;
      if (data[o + 3] > 130) hits.push(x, y, data[o + 2] > 128 ? 1 : 0);
    }
  const out = new Float32Array(count * 3);
  const n = hits.length / 3;
  const order = Uint32Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i < count && n; i++) {
    if (i % n === 0) shuffle(order); // spend every spot once before reusing any
    const j = order[i % n] * 3;
    out[i * 3] = hits[j] + rand(-1, 1) - w / 2;
    out[i * 3 + 1] = h / 2 - hits[j + 1] + rand(-1, 1);
    out[i * 3 + 2] = hits[j + 2];
  }
  return { points: out, w, h };
}

export function createDust(count, shared) {
  const geo = new THREE.BufferGeometry();
  const from = f32(count, 3);
  const to = f32(count, 3);
  const col = f32(count, 3);
  const seed = f32(count, 1);
  const tint = () => {
    const w = Math.random();
    return [1, 0.52 + w * 0.3, 0.1 + w * w * 0.5];
  };
  for (let i = 0; i < count; i++) {
    seed.setX(i, Math.random());
    col.setXYZ(i, ...tint());
  }
  geo.setAttribute('position', to);
  geo.setAttribute('aFrom', from);
  geo.setAttribute('aCol', col);
  geo.setAttribute('aSeed', seed);
  const u = {
    ...shared,
    uMorph: { value: 1 },
    uOpacity: { value: 0 },
    uSize: { value: 0.07 },
    uSwirl: { value: 1 },
    uWarp: { value: 0 },
    uGain: { value: 1.2 },
  };
  const mat = pointMaterial(
    u,
    `uniform float uTime,uH,uMorph,uSize,uSwirl,uWarp; attribute vec3 aFrom,aCol; attribute float aSeed;
     varying vec3 vC; varying float vA;
     void main(){
       float m = smoothstep(aSeed*.4, aSeed*.4+.6, uMorph);
       vec3 p = mix(aFrom, position, m);
       float arc = sin(m*3.14159);
       float a = aSeed*40. + m*5.;
       p += vec3(cos(a), sin(a), sin(a*1.7)) * arc * uSwirl * (.4+aSeed);
       p += vec3(sin(uTime*1.3+aSeed*90.), cos(uTime*1.1+aSeed*70.), 0.) * .018;
       p.z += uWarp * (14. + aSeed*26.);
       vec4 mv = modelViewMatrix * vec4(p,1.);
       float d = -mv.z;
       vA = (.72 + .28*sin(uTime*(1.5+aSeed*4.) + aSeed*50.)) * smoothstep(.2,1.5,d);
       vC = aCol;
       gl_Position = projectionMatrix * mv;
       float s = uSize * (.7 + aSeed*aSeed*.8) * (1. + arc*.6);
       gl_PointSize = clamp(s * projectionMatrix[1][1] * uH * .5 / max(d,.1), 1.4, 60.);
     }`,
    `uniform float uOpacity, uGain; varying vec3 vC; varying float vA;
     void main(){
       float r = length(gl_PointCoord-.5)*2.;
       float a = smoothstep(1.,.1,r);
       gl_FragColor = vec4(vC*uGain, a*a*vA*uOpacity);
       //END
     }`,
    { depthTest: false },
  );
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 20;

  /** Freeze whatever is on screen as the new starting point. */
  const settle = () => {
    const m0 = u.uMorph.value;
    for (let i = 0; i < count; i++) {
      const s = seed.array[i] * 0.4;
      const t = clamp01((m0 - s) / 0.6);
      const m = t * t * (3 - 2 * t);
      for (let k = i * 3; k < i * 3 + 3; k++) from.array[k] += (to.array[k] - from.array[k]) * m;
    }
    from.needsUpdate = true;
    u.uMorph.value = 0;
  };
  return {
    points: pts,
    u,
    count,
    /** fn(i) returns [x, y, z] or [x, y, z, isHeart] */
    aim(fn) {
      settle();
      for (let i = 0; i < count; i++) {
        const p = fn(i);
        to.setXYZ(i, p[0], p[1], p[2]);
        if (p[3]) col.setXYZ(i, 1, 0.1, 0.2);
        else if (p.length > 3) col.setXYZ(i, ...tint());
      }
      to.needsUpdate = true;
      col.needsUpdate = true;
    },
  };
}
