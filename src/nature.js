// The living parts of the scene: ground, grass, trees and mountains. Their surface is worked out in the shader, so there are no textures to load.
import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// Phones get a lighter version: fewer blades, coarser trees and mountains, and simpler noise on the ground
export const LIGHT = globalThis.innerWidth < 820;
export const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
${LIGHT ? 'float fbm(vec3 p){return n3(p)*.58+n3(p*2.6+3.)*.36;}' : 'float fbm(vec3 p){return n3(p)*.5+n3(p*2.1+3.)*.25+n3(p*4.3+7.)*.125+n3(p*8.7+1.)*.0625;}'}`;
const tinted = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const q = typeof c === 'function' ? c(i, g) : c; a[i * 3] = q.r; a[i * 3 + 1] = q.g; a[i * 3 + 2] = q.b; } g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
// A conifer: a trunk and tiers of drooping, uneven branches
export function conifer(seed = 1, tiers = 8, spokes = 11) {
  let s = seed * 7919; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const p = [], c = [], idx = [];
  for (let k = 0; k < tiers; k++) {
    const f = k / (tiers - 1), y = .9 + f * 4.2, R = 1.65 * Math.pow(1 - f, .85) + .2, drop = .55 - f * .15, base = p.length / 3, turn = rnd() * 6;
    p.push(0, y + .62, 0); c.push(.62, .62, .62);
    for (let i = 0; i < spokes * 2; i++) {
      const a = turn + i * Math.PI / spokes, tip = i % 2 === 0, q = R * (tip ? .86 + rnd() * .28 : .5 + rnd() * .1), v = tip ? 1.18 : .52;
      p.push(Math.cos(a) * q, y - (tip ? drop + rnd() * .12 : drop * .25), Math.sin(a) * q); c.push(v, v, v);
      idx.push(base, base + 1 + (i + 1) % (spokes * 2), base + 1 + i);
    }
    const under = p.length / 3; p.push(0, y - .02, 0); c.push(.3, .3, .3);
    for (let i = 0; i < spokes * 2; i++) idx.push(under, base + 1 + i, base + 1 + (i + 1) % (spokes * 2));
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(idx);
  const flat = g.toNonIndexed(); flat.computeVertexNormals(); return flat;
}
export function leafy(seed = 1) {
  let s = seed * 104729; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const all = [];
  for (let k = 0; k < 9; k++) {
    const r = .62 + rnd() * .55, g = mergeVertices(new T.IcosahedronGeometry(r, LIGHT ? 2 : 3).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position, a = rnd() * 6.3, q = k ? .5 + rnd() * .6 : 0, y = 2.7 + (k ? rnd() * 1.5 : .5);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), Y = p.getY(i), z = p.getZ(i), w = 1 + .13 * Math.sin(x * 13 + k) * Math.sin(Y * 15) + .1 * Math.sin(z * 19 + k * 2) * Math.sin(x * 17); p.setXYZ(i, x * w, Y * w * .9, z * w); }
    g.translate(Math.cos(a) * q, y, Math.sin(a) * q); g.computeVertexNormals();
    tinted(g, i => new T.Color().setScalar(.55 + .55 * Math.min(1, Math.max(0, (g.attributes.position.getY(i) - 1.9) / 2.6)))); all.push(g);
  }
  return mergeGeometries(all);
}
// A mountain with ridges, gullies and snow that lies where it is not too steep
export function peak(x, z, h) {
  const w = h * .6, g = new T.PlaneGeometry(w * 2.7, w * 2.7, ...(LIGHT ? [64, 64] : [100, 100])); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, rid = (a, b) => 1 - Math.abs(Math.sin(a) * Math.cos(b));
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i) + x * 3.1, Z = p.getZ(i) + z * 1.7, d = Math.hypot(p.getX(i), p.getZ(i)) / w, a = Math.atan2(p.getZ(i), p.getX(i));
    const n = rid(X * .11, Z * .13) * .5 + rid(X * .27 + 1, Z * .23) * .25 + rid(X * .61, Z * .57 + 2) * .12 + rid(X * 1.3, Z * 1.4) * .06, k = Math.max(0, 1 - d * (1 + .16 * Math.sin(a * 5 + x) + .08 * Math.sin(a * 11)));
    p.setY(i, Math.pow(k, 1.12) * h * (.72 + n * .42) - 2.5);
  }
  g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({ color: '#6f7a88', roughness: .95 });
  m.onBeforeCompile = q => {
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;vN=normal;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vN;${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      float f=fbm(vW*.5),st=fbm(vec3(vW.x*.15,vW.y*1.6,vW.z*.15));diffuseColor.rgb*=.62+.75*mix(f,st,.55);
      float sn=smoothstep(${(h * .16).toFixed(1)},${(h * .42).toFixed(1)},vW.y+f*9.)*smoothstep(.42,.62,normalize(vN).y+f*.22);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.86,.93),sn);
      diffuseColor.rgb=mix(mix(vec3(.2,.32,.16),vec3(.3,.42,.2),f),diffuseColor.rgb,smoothstep(-1.,3.5,vW.y+f*4.));`);
  };
  const o = new T.Mesh(g, m); o.position.set(x, 0, z); o.receiveShadow = o.castShadow = true; return o;
}


// The ground: grass or snow by season, bare rock where it is steep, and a bank of cleared snow along the ice.
export function soil(iceEnd) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMapIntensity: .6 });
  m.onBeforeCompile = q => {
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vN=normal;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vN;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float far=clamp(1.-distance(vW,cameraPosition)/130.,0.,1.);
      float big=fbm(vec3(vW.x*.16,0.,vW.z*.16)),mid=fbm(vec3(vW.x*.9,0.,vW.z*.9)),small=n3(vec3(vW.x*7.,0.,vW.z*5.));
      float white=smoothstep(.45,.8,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));
      float bank=smoothstep(3.45,3.6,abs(vW.x-6.*sin((-vW.z/30.)*.5)))*(1.-smoothstep(5.4,6.5,abs(vW.x-6.*sin((-vW.z/30.)*.5))+(mid-.5)*1.6))*step(${iceEnd.toFixed(1)},vW.z);
      float patchy=max(bank,smoothstep(.35,.65,white+(big-.47)*1.1+(mid-.47)*.5));
      vec3 grass=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.8,.9,.62),.6)*(.62+.62*mid+.3*(big-.4)+.22*(small-.5)*far);
      grass=mix(grass,grass*vec3(1.25,1.12,.7),smoothstep(.5,.72,big));
      vec3 snow=vec3(.8,.86,.93)*(.94+.1*mid+.05*(small-.5)*far);
      float steep=1.-normalize(vN).y;
      vec3 rock=vec3(.34,.36,.38)*(.55+.95*fbm(vec3(vW.x*.6,vW.y*2.2,vW.z*.6)));
      diffuseColor.rgb=mix(mix(grass,snow,patchy),rock,smoothstep(.3,.44,steep+(mid-.45)*.3));`)
      .replace('#include <normal_fragment_maps>', LIGHT ? '#include <normal_fragment_maps>' : `#include <normal_fragment_maps>
      {float e=.12,b0=fbm(vec3(vW.x*1.6,0.,vW.z*1.6)),bx=fbm(vec3((vW.x+e)*1.6,0.,vW.z*1.6)),bz=fbm(vec3(vW.x*1.6,0.,(vW.z+e)*1.6));
      normal=normalize(normal-(viewMatrix*vec4((bx-b0)/e,0.,(bz-b0)/e,0.)).xyz*.42*clamp(1.-distance(vW,cameraPosition)/90.,0.,1.));}`);
  };
  return m;
}

// Leaves and needles. `aSnow` says how much snow lies on a tree, 0 to 1.
export function foliage() {
  const m = new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: .95, envMapIntensity: .5 });
  m.onBeforeCompile = q => {
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSnow;varying float vS;varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=aSnow*smoothstep(.1,.75,normal.y+color.r*.3-.1);vP=position;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vS;varying vec3 vP;${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      float q=n3(vP*9.);diffuseColor.rgb*=.72+.56*q;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.96,1.),smoothstep(.35,.65,vS+(q-.5)*.5));`);
  };
  return m;
}

// Blades of grass and a few flowers around you. `colour` and `bare` give the ground and the snow for a part of the year, 0 to 1.
export function grass({ count, from, perYear, colour, bare, rnd }) {
  const camZ = { value: 0 }, road = { value: new T.Matrix4().makeTranslation(1e5, 0, 0) }, blade = new T.BufferGeometry(), P = [], C = [];
  for (let i = 0; i < 4; i++) { const a = i * 1.7, x = Math.cos(a), z = Math.sin(a), o = .05 * (i - 1.5), h = .13 + (i % 3) * .05; P.push(o - x * .02, 0, o - z * .02, o + x * .02, 0, o + z * .02, o + z * .09, h, o - x * .09); C.push(.72, .72, .72, .72, .72, .72, 1.25, 1.25, 1.1); }
  blade.setAttribute('position', new T.Float32BufferAttribute(P, 3)); blade.setAttribute('color', new T.Float32BufferAttribute(C, 3));
  blade.setAttribute('normal', new T.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const seedAt = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { const far = rnd(); seedAt.set([(rnd() < .5 ? -1 : 1) * (6.3 + Math.pow(far, 1.15) * 17), rnd() * 78, rnd(), .7 + rnd() * .9], i * 4); }
  const ramp = new Uint8Array(256 * 4), a = new T.Color();
  for (let i = 0; i < 256; i++) { colour(i / 256, a); a.convertLinearToSRGB(); const w = bare(i / 256); ramp.set([a.r * 255, a.g * 255, a.b * 255, 255 * (1 - Math.min(1, w * 1.6))], i * 4); }
  const tex = new T.DataTexture(ramp, 256, 1); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = T.RepeatWrapping; tex.magFilter = tex.minFilter = T.LinearFilter; tex.needsUpdate = true;
  const g = new T.InstancedBufferGeometry().copy(blade); g.instanceCount = count; g.setAttribute('seed4', new T.InstancedBufferAttribute(seedAt, 4));
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: .4, side: T.DoubleSide });
  m.onBeforeCompile = q => {
    q.uniforms.camZ = camZ; q.uniforms.road = road; q.uniforms.year = { value: tex };
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 seed4;uniform float camZ;uniform mat4 road;uniform sampler2D year;varying vec3 vG;').replace('#include <begin_vertex>', `
      float z=camZ+6.-mod(seed4.y+camZ,78.);float t=${from.toFixed(5)}-z/${perYear.toFixed(1)};vec4 y=texture2D(year,vec2(fract(t),.5));
      float k=smoothstep(.35,.8,y.a+seed4.z*.4-.2)*seed4.w*(1.-smoothstep(52.,72.,camZ-z));
      float r=seed4.z*6.283;vec3 b=position*k*(abs(seed4.x)>9.?1.35:.8);
      vec3 transformed=vec3(b.x*cos(r)-b.z*sin(r),b.y,b.x*sin(r)+b.z*cos(r))+vec3(6.*sin((-z/${perYear.toFixed(1)})*.5)+seed4.x,-.06,z);
      vec3 onRoad=(road*vec4(transformed,1.)).xyz;if(abs(onRoad.x)<3.4&&onRoad.z>-2.&&onRoad.z<30.)transformed.y-=9.;
      vG=y.rgb*vec3(.86,.97,.66)*(.8+.4*seed4.z);if(position.y>.12&&fract(seed4.z*37.)>.93)vG=fract(seed4.z*91.)>.5?vec3(1.,.86,.25):vec3(1.,.96,.98);`);
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vG;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);');
  };
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return { mesh, follow(z) { camZ.value = z; }, clear(matrix) { road.value.copy(matrix).invert(); }, thin() { g.instanceCount = Math.round(count / 3); } };
}

// Loose stones under a railway track, with an uneven edge
export function gravel() {
  const m = new T.MeshStandardMaterial({ color: '#8f8f8c', roughness: 1 });
  m.onBeforeCompile = q => {
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying float vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vU=(uv.x-.5)*2.;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying float vU;${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      float s=n3(vec3(vW.x*11.,0.,vW.z*11.)),b=n3(vec3(vW.x*23.,3.,vW.z*23.));if(abs(vU)>.76+.24*n3(vec3(vW.x*3.,1.,vW.z*3.)))discard;diffuseColor.rgb*=.5+.55*s+.4*b;`);
  };
  m.defines = { ...m.defines, USE_UV: '' };
  return m;
}
