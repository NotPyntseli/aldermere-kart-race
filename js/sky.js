import * as THREE from 'three';
export const SUN = new THREE.Vector3(-.62, .62, .5).normalize();
export function makeSky(renderer, scene) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, t: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; uniform float t;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.), s=max(dot(v,sun),0.);
        vec3 c=mix(vec3(.72,.80,.84),vec3(.22,.46,.86),pow(smoothstep(0.,.55,y),.7)); c=mix(c,vec3(.08,.25,.66),smoothstep(.35,1.,y));
        c+=vec3(1.,.72,.38)*(pow(s,6.)*.22+pow(s,60.)*.35)+vec3(12.,10.,7.)*smoothstep(.9993,.9997,s);
        vec2 q=v.xz/(y+.16)*1.1+vec2(t*.006,0.); float f=fb(q), k=smoothstep(.5,.74,f)*smoothstep(.02,.2,y), l=clamp(fb(q+sun.xz*.22)-f+.55,0.,1.);
        c=mix(c,mix(vec3(1.05,.99,.90),vec3(.62,.68,.77),l),k*.92);
        gl_FragColor=vec4(c,1.); #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace('gl_FragColor=vec4(c,1.); #include', 'gl_FragColor=vec4(c,1.);\n#include') });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); sky.frustumCulled = false; sky.renderOrder = -1;
  const tmp = new THREE.Scene(), big = sky.clone(); big.scale.setScalar(50); tmp.add(big);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(tmp, .03).texture; scene.environmentIntensity = .55; pm.dispose();
  scene.add(sky); return m.uniforms.t;
}
