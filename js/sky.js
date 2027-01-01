import * as THREE from 'three';
export const SUN = new THREE.Vector3(-.62, .62, .5).normalize();
// Each course has its own light and weather. Colours are linear.
const DAY = { dir: [-.62, .62, .5], hor: [.72, .80, .84], mid: [.22, .46, .86], top: [.08, .25, .66], glow: [1, .72, .38], disc: [12, 10, 7], size: .9995, lit: [1.05, .99, .90], shade: [.62, .68, .77], cover: .5, stars: 0, under: 0, aurora: 0,
  sun: 0xffe2b8, power: 3.5, up: 0xbfd4e6, down: 0x8a7350, fill: .6, env: .55, fog: 0xb9c8c6, near: 90, far: 520, exposure: 1.04, windows: .22, snow: 0, dust: [0x8a9a55, 0xb89c74] };
export const LOOK = {
  town: DAY,
  castle: { ...DAY, dir: [.55, .42, .62], hor: [.93, .80, .62], mid: [.34, .55, .82], top: [.10, .26, .58], glow: [1.1, .6, .25], lit: [1.15, .96, .78], shade: [.60, .58, .66], cover: .46, sun: 0xffd19a, power: 3.6, up: 0xc8d2e0, down: 0x8a6a48, fog: 0xd0bfa4, near: 100, far: 560, windows: .5 },
  docks: { ...DAY, dir: [-.72, .24, -.5], hor: [1.05, .56, .30], mid: [.52, .34, .46], top: [.10, .13, .34], glow: [1.5, .55, .16], disc: [16, 9, 4], size: .9988, lit: [1.25, .66, .42], shade: [.44, .30, .40], cover: .44, sun: 0xffc28e, power: 3.3, up: 0xb4a8c8, down: 0x6a5a5a, fill: 1, env: .8, fog: 0xc08a72, near: 80, far: 480, windows: 1.1 },
  frost: { ...DAY, dir: [-.5, .5, -.55], hor: [.84, .88, .94], mid: [.48, .64, .86], top: [.20, .38, .70], glow: [1, .85, .65], disc: [8, 7.5, 6.5], lit: [1.05, 1.03, 1.02], shade: [.70, .76, .86], cover: .36, sun: 0xffe6c4, power: 2.5, up: 0xcfdff2, down: 0x9fb0c8, fill: .55, env: .45, fog: 0xbccbdd, near: 50, far: 360, windows: 1.3, snow: 1, flakes: 1, dust: [0xf4f8ff, 0xe4ecf6] },
  wood: { ...DAY, dir: [.42, .56, -.6], hor: [.045, .07, .10], mid: [.014, .024, .06], top: [.003, .006, .022], glow: [.07, .11, .17], disc: [3.4, 3.6, 3.4], size: .9982, lit: [.09, .11, .15], shade: [.02, .03, .045], cover: .46, stars: .8, sun: 0xa9c4ff, power: 2.6, up: 0x7f98c8, down: 0x3a463c, fill: 1.6, env: 2.6, fog: 0x141e28, near: 22, far: 170, exposure: 1.25, windows: 2.4, motes: 1, dust: [0x3c4238, 0x4a4038] },
  mall: { ...DAY, dir: [.5, .68, .5], hor: [.62, .86, .94], mid: [.14, .48, .92], top: [.04, .24, .72], cover: .56, sun: 0xfff0d0, power: 3.5, up: 0xcfe8f4, down: 0xc0a078, fill: 1, env: .7, fog: 0xbfe0e6, near: 110, far: 560, windows: 1.2, dust: [0xe6d3a0, 0xe0cc9c] },
  rainbow: { ...DAY, dir: [-.45, .7, .4], hor: [.13, .05, .22], mid: [.03, .022, .13], top: [.004, .005, .035], glow: [.2, .14, .3], disc: [5, 5, 5.6], size: .9990, lit: [.24, .17, .38], shade: [.06, .04, .15], cover: .62, stars: 1.3, under: 1, aurora: .8, sun: 0xd8d0ff, power: 2, up: 0x8f8ae0, down: 0x7a4a90, fill: 1.1, env: 1.7, fog: 0x2c1c50, near: 130, far: 620, exposure: 1.18, windows: 2.2, dust: [0xffffff, 0xffffff] },
};
export function makeSky(renderer, scene) {
  const V = () => ({ value: new THREE.Vector3() }), F = () => ({ value: 0 }), u = { sun: { value: SUN }, t: F(), hor: V(), mid: V(), top: V(), glow: V(), disc: V(), lit: V(), shade: V(), size: F(), cover: F(), stars: F(), under: F(), aurora: F() };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 sun,hor,mid,top,glow,disc,lit,shade; uniform float t,size,cover,stars,under,aurora;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.), s=max(dot(v,sun),0.);
        vec3 c=mix(hor,mid,pow(smoothstep(0.,.55,y),.7)); c=mix(c,top,smoothstep(.35,1.,y));
        if(stars>0.){ vec3 a=abs(v); vec2 g=a.y>a.x&&a.y>a.z?v.xz/a.y:a.x>a.z?v.yz/a.x+7.:v.xy/a.z+13.; for(int k=0;k<2;k++){ vec2 w=g*(38.+float(k)*41.), i=floor(w); float r=h(i+float(k)*9.); vec2 o=fract(w)-.5-(vec2(h(i+3.),h(i+5.))-.5)*.6; c+=stars*smoothstep(.14,0.,length(o))*step(.86,r)*(.55+.45*sin(t*2.+r*90.))*mix(vec3(.8,.9,1.3),vec3(1.3,1.,.8),h(i+8.)); } }
        if(aurora>0.){ float q=atan(v.x,v.z), b=fb(vec2(q*3.,t*.05))*.3, l=smoothstep(.0,.1,y-.1-b)*smoothstep(.55,.1,y-.1-b); vec3 rb=.5+.5*cos(6.28*(y*2.2-b*1.5+vec3(0.,.33,.67))); c+=aurora*rb*l*(.10+.16*n(vec2(q*26.,t*.3))); }
        c+=glow*(pow(s,6.)*.22+pow(s,60.)*.35)+disc*smoothstep(size-.0002,size+.0002,s);
        vec2 q=v.xz/(y+.16)*1.1+vec2(t*.006,0.); float f=fb(q), k=smoothstep(cover,cover+.24,f)*smoothstep(.02,.2,y), l=clamp(fb(q+sun.xz*.22)-f+.55,0.,1.);
        c=mix(c,mix(lit,shade,l),k*.92);
        if(under>0.&&v.y<.03){ vec2 e=v.xz/(-min(v.y,-.0)+.07)*.8+vec2(t*.01,t*.004); float g=fb(e), g2=fb(e*1.9+4.); vec3 w=mix(shade*.8,lit*1.25,smoothstep(.25,.75,g*.65+g2*.35)); c=mix(c,w,smoothstep(.03,-.12,v.y)); }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  const tmp = new THREE.Scene(), big = sky.clone(); big.scale.setScalar(50); tmp.add(big); let env = null;
  return { t: u.t, set(L) {
    SUN.set(...L.dir).normalize(); for (const k of ['hor', 'mid', 'top', 'glow', 'disc', 'lit', 'shade']) u[k].value.set(...L[k]); for (const k of ['size', 'cover', 'stars', 'under', 'aurora']) u[k].value = L[k];
    const pm = new THREE.PMREMGenerator(renderer); env?.dispose(); env = pm.fromScene(tmp, .03); scene.environment = env.texture; scene.environmentIntensity = L.env; pm.dispose(); renderer.toneMappingExposure = L.exposure;
    scene.fog.color.setHex(L.fog); scene.fog.near = L.near; scene.fog.far = L.far;
  } };
}
// Snowflakes or fireflies that stay around the camera.
export function makeWeather(scene, N = 1500) {
  const a = new Float32Array(N * 3).map(() => Math.random()), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const u = { t: { value: 0 }, eye: { value: new THREE.Vector3() }, mode: { value: 0 }, h: { value: 700 } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: `uniform float t,mode,h; uniform vec3 eye; varying float a; void main(){ vec3 b=vec3(70.,34.,70.), p=position*b; float q=position.x*50.+position.z*90.;
      if(mode<.5){ p+=vec3(sin(t*.7+q)*1.2+t*2.2,-t*(3.5+position.y*3.),cos(t*.6+q)*1.2); } else { p+=vec3(sin(t*.5+q)*3.,sin(t*.8+q*2.)*1.5,cos(t*.4+q)*3.); b.y=7.; }
      p=mod(p-eye+b*.5,b)-b*.5+eye; vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; float d=-v.z; a=mode<.5?smoothstep(1.,4.,d)*.9:max(0.,sin(t*1.7+q*3.))*step(position.y,.12)*smoothstep(1.,4.,d); gl_PointSize=(mode<.5?.11:.2)*h/max(.5,d); }`,
    fragmentShader: 'uniform float mode; varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mode<.5?vec3(1.):vec3(.85,1.,.35),a*smoothstep(1.,.2,d));\n#include <colorspace_fragment>\n}' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.visible = false; scene.add(o); return { u, set(L) { o.visible = !!(L.flakes || L.motes); u.mode.value = L.motes ? 1 : 0; }, tick(t, eye) { u.t.value = t; u.eye.value.copy(eye); } };
}
