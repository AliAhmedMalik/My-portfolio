import * as THREE from 'three';
import { FRAG_END, noise, rand } from './util';

export const MOON = new THREE.Vector3(-0.86, 0.5, -1).normalize();

/**
 * The northern lights are costly to compute and move slowly, so they are
 * painted into one small round texture of the whole sky, a few times a second.
 */
function createAurora(shared, steps, size) {
  const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false });
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: shared,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: `
        varying vec2 vP; uniform float uTime;
        float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        // a folded ribbon seen from below
        float curtain(vec2 p){
          float t = uTime*.035;
          vec2 q = p + vec2(n(p*.7+t)*1.7, n(p*.6-t*1.3+9.)*1.5);
          float r = 1. - abs(n(q*vec2(.42,1.05) + vec2(t*.6,0.))*2.-1.);
          float rays = .55 + .45*n(vec2(q.x*7.+t*5., q.y*1.2));
          return pow(r, 9.) * rays;
        }
        void main(){
          float r2 = min(dot(vP,vP), 1.);
          vec3 d = vec3(vP.x*2., 1.-r2, vP.y*2.) / (1.+r2);
          vec3 a = vec3(0.);
          {
            for(int i=0;i<${steps};i++){
              float f = float(i)/${steps.toFixed(1)};
              float hh = .85 + f*.95;
              vec2 p = d.xz * hh / (d.y + .16);
              vec3 tint = mix(vec3(.02,.95,.40), vec3(.03,.34,.85), smoothstep(.15,.75,f));
              tint = mix(tint, vec3(.75,.35,.62), smoothstep(.7,1.,f)*.55);
              a += tint * curtain(p) * exp(-f*2.3);
            }
            a *= ${(1.75 / steps).toFixed(3)} * smoothstep(.0,.22,d.y) * (1.-smoothstep(.72,1.,d.y)*.6);
          }
          gl_FragColor = vec4(a, 1.);
        }`,
    }),
  );
  quad.frustumCulled = false;
  return {
    texture: target.texture,
    paint(renderer) {
      renderer.setRenderTarget(target);
      renderer.render(quad, camera);
      renderer.setRenderTarget(null);
    },
  };
}

export function createSky(shared, steps, size) {
  const group = new THREE.Group();
  const aurora = createAurora(shared, steps, size);
  group.userData.paint = aurora.paint;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(420, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uMoon: { value: MOON }, uAurora: { value: 1 }, uSky: { value: aurora.texture } },
      vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `
        varying vec3 vD; uniform float uAurora; uniform vec3 uMoon; uniform sampler2D uSky;
        float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec3 d = normalize(vD);
          float y = max(d.y, 0.);
          vec3 c = mix(vec3(.030,.082,.185), vec3(.0045,.0105,.045), pow(smoothstep(0.,.75,y),.6));
          c += vec3(.16,.085,.035) * exp(-y*15.) * .55;
          vec3 a = texture2D(uSky, d.xz / (1. + y) * .5 + .5).rgb * smoothstep(.015,.1,d.y);
          c += a * uAurora;
          float m = dot(d, uMoon);
          float disc = smoothstep(.99925,.99945,m);
          float crater = .82 + .18*n(d.xy*110.);
          c = mix(c, vec3(.92,.85,.7)*crater, disc);
          c += vec3(.55,.62,.8) * (pow(max(m,0.),900.)*.35 + pow(max(m,0.),60.)*.10);
          gl_FragColor = vec4(c,1.);
          ${FRAG_END}
        }`,
    }),
  );
  dome.renderOrder = 1; // drawn after the village, so hidden sky costs nothing
  group.add(dome);

  const N = 1700;
  const pos = new Float32Array(N * 3);
  const dat = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const v = new THREE.Vector3(rand(-1, 1), Math.random() ** 0.8 + 0.02, rand(-1, 1)).normalize().multiplyScalar(400);
    v.toArray(pos, i * 3);
    dat[i * 2] = 1.3 + Math.random() ** 9 * 4;
    dat[i * 2 + 1] = Math.random() * 100;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aD', new THREE.BufferAttribute(dat, 2));
  const stars = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime,uH; attribute vec2 aD; varying float vA; varying float vW;
        void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
          gl_PointSize = aD.x*uH/900.+.4; vA = .55+.45*sin(uTime*(.6+fract(aD.y)*2.)+aD.y); vW = fract(aD.y*7.); }`,
      fragmentShader: `varying float vA; varying float vW; void main(){ float r=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(mix(vec3(.75,.86,1.),vec3(1.,.86,.6),vW)*1.2, smoothstep(1.,.2,r)*vA); ${FRAG_END} }`,
    }),
  );
  stars.frustumCulled = false;
  stars.renderOrder = -9;
  group.add(stars);
  return group;
}

/** Two rings of moonlit peaks closing off the valley. */
export function createMountains() {
  const group = new THREE.Group();
  [
    [135, 42, 1.7, 3],
    [215, 88, 1.25, 41],
  ].forEach(([radius, height, freq, off]) => {
    const A = 260;
    const R = 16;
    const pos = [];
    const col = [];
    const idx = [];
    const rock = new THREE.Color('#0b1a35');
    const snow = new THREE.Color('#7f9cca');
    const c = new THREE.Color();
    for (let r = 0; r <= R; r++)
      for (let a = 0; a <= A; a++) {
        const th = ((a % A) / A) * Math.PI * 2;
        const f = r / R;
        const rr = radius + (f - 0.5) * height * 1.7;
        const x = Math.cos(th) * rr;
        const z = Math.sin(th) * rr;
        const nx = Math.cos(th) * 6 * freq + off;
        const nz = Math.sin(th) * 6 * freq + off;
        const ridge =
          1 - Math.abs(noise(nx + f, nz + f) * 2 - 1) * 0.75 + (noise(nx * 3 + f * 3, nz * 3) - 0.5) * 0.5 + (noise(nx * 8 + f * 9, nz * 8) - 0.5) * 0.24;
        const y = Math.sin(Math.PI * Math.min(1, f * 1.02)) * ridge * height * 0.62 - 4;
        pos.push(x, y, z);
        c.copy(rock).lerp(snow, THREE.MathUtils.smoothstep(y + (noise(x * 0.4, z * 0.4) - 0.5) * height * 0.4, height * 0.1, height * 0.36));
        col.push(c.r, c.g, c.b);
        if (r < R && a < A) {
          const i = r * (A + 1) + a;
          idx.push(i, i + 1, i + A + 1, i + 1, i + A + 2, i + A + 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })));
  });
  return group;
}
