/**
 * One physically based material for the whole world. Stone courses, slate, leaded glass, rock, snow and
 * mist are computed in the shader from each vertex's `kind`, so there are no textures to download and an
 * entire castle tier still draws in one call.
 */
import * as THREE from "three";

export const KIND = { stone: 0, slate: 1, glass: 2, wood: 3, metal: 4, rock: 5, pine: 6, flame: 7, cloth: 8, trim: 9 } as const;
export const time = { value: 0 }, mist = { value: new THREE.Color("#323c4e") }, storm = { value: 0 };

/** True when the browser is drawing without a graphics card. */
export const SOFT = (() => {
  try {
    const g = document.createElement("canvas").getContext("webgl2"), e = g?.getExtension("WEBGL_debug_renderer_info");
    const name = g ? String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)) : "";
    g?.getExtension("WEBGL_lose_context")?.loseContext();
    return /basic render|swiftshader|llvmpipe|software/i.test(name);
  } catch { return false; }
})();
/** Simpler shaders from the start, for machines without a graphics card. `?lite=1` or `?lite=0` overrides it. */
export const LITE = (() => { try { const q = /[?&]lite=([01])/.exec(location.search); return q ? q[1] === "1" : SOFT; } catch { return SOFT; } })();

/**
 * Random values for the noise, looked up instead of computed: each texel holds the four corners of one cell face,
 * so a noise sample is two fetches where it used to be eight hashes. Blending stays in the shader at full precision.
 */
export const noiseTex = { value: (() => {
  const N = 32, v = new Uint8Array(N * N * N), d = new Uint8Array(v.length * 4); let s = 1234567;
  for (let i = 0; i < v.length; i++) { s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x6d2b79f5 | 0; v[i] = (s ^ (s >>> 13)) >>> 24; }
  const at = (x: number, y: number, z: number) => v[(z * N + (y & 31)) * N + (x & 31)];
  for (let z = 0, k = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { d[k++] = at(x, y, z); d[k++] = at(x + 1, y, z); d[k++] = at(x, y + 1, z); d[k++] = at(x + 1, y + 1, z); }
  const t = new THREE.Data3DTexture(d, N, N, N); t.needsUpdate = true; return t;
})() };

export const NOISE = `${LITE ? "\n#define LITE 1" : ""}
uniform highp sampler3D uN;
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
${SOFT ? `float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }` : `float vn(vec3 p){ vec3 q=floor(p),f=p-q; ivec3 i=ivec3(q); f=f*f*(3.-2.*f);
 vec4 c=mix(texelFetch(uN,i&31,0),texelFetch(uN,(i+ivec3(0,0,1))&31,0),f.z); vec2 e=mix(c.xz,c.yw,f.x); return mix(e.x,e.y,f.y); }`}
#ifdef LITE
float fbm(vec3 p){ return vn(p)*.68+.16; }
#else
float fbm(vec3 p){ return vn(p)*.55+vn(p*2.1+7.)*.28+vn(p*4.3+3.)*.17; }
#endif
// two octaves, for mist and cloud, where the finest one can't be seen
#ifdef LITE
#define fb2 fbm
#else
float fb2(vec3 p){ return vn(p)*.64+vn(p*2.1+7.)*.36; }
#endif`;

export function world(ruined = false): THREE.MeshStandardMaterial {
  const m = (LITE ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 })) as THREE.MeshStandardMaterial;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uN: noiseTex, uT: time, uMist: mist, uStorm: storm });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float kind; attribute float seed; attribute float lu; varying float vL; varying float vK; varying float vS; varying vec3 vP; varying vec3 vO; varying vec3 vWp;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vK=kind; vS=seed; vL=lu; vP=position; vO=normal;
        #ifdef FLAMES
        #endif
        `)
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 wq=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wq=instanceMatrix*wq;
        #endif
        vWp=(modelMatrix*wq).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float uT; uniform vec3 uMist; uniform float uStorm;
        varying float vL; varying float vK; varying float vS; varying vec3 vP; varying vec3 vO; varying vec3 vWp;
        float gH; float gRough; float gMetal; vec3 gGlow;
        ${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        int k=int(vK+.5); vec3 an=abs(vO); gH=0.; gRough=.93; gMetal=0.; gGlow=vec3(0.);
        vec2 uv = an.y>.72 ? vP.xz : vec2(vL,vP.y);
        if(k==0||k==9){
          float rowH=.115; float row=floor(uv.y/rowH); vec2 b=vec2(uv.x/.27+mod(row,2.)*.5+h31(vec3(row,1.,2.))*.3, uv.y/rowH);
          vec2 f=fract(b), id=floor(b); float px=fwidth(b.y);
          float edge=min(min(f.x,1.-f.x)*2.2,min(f.y,1.-f.y)); float joint=smoothstep(.02,.02+max(.13,px),edge); float fade=1.-smoothstep(.35,1.1,px);
          float tint=h31(vec3(id,3.)); float big=fbm(vP*.55), fine=fade>.01?fbm(vP*5.):.5;
          float st=mix(1.,mix(.70,1.,joint)*(.80+.34*tint),fade)*.80;
          diffuseColor.rgb*=st*(.62+.62*big)*(.82+.32*fine);
          float damp=smoothstep(.45,.8,fb2(vec3(vP.x*1.4,vP.y*.22,vP.z*1.4)+9.)); diffuseColor.rgb*=mix(1.,.55,damp*.8);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.13,.075),smoothstep(2.4,-.2,vP.y)*smoothstep(.42,.75,big)*.6);
          gH=fade*fade*(joint*.011+tint*.004)+fine*.012;
          if(vO.y>.6) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.62,.72),smoothstep(.45,.62,fbm(vP*1.3))*.55);
          // torchlight pooling at the foot of the walls
          gGlow=diffuseColor.rgb*vec3(1.,.56,.24)*exp(-max(vP.y,0.)*.62)*smoothstep(11.5,4.,length(vP.xz))*(.42+.12*sin(uT*7.+vP.x*2.))*${ruined ? ".35" : "1."};
        } else if(k==1){
          float rh=.095; float row=floor(vP.y/rh); float ang=vL; vec2 b=vec2(ang/.15+mod(row,2.)*.5,vP.y/rh); vec2 f=fract(b); float px=fwidth(b.y);
          float fade=1.-smoothstep(.4,1.3,px); float t=h31(vec3(floor(b),5.));
          diffuseColor.rgb*=mix(1.,(.72+.45*t)*mix(.62,1.,smoothstep(0.,.35,f.y)),fade)*(.6+.7*fb2(vP*.8)); gH=fade*fade*(1.-f.y)*.008; gRough=.55+.25*t;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.58,.7),smoothstep(.55,.72,fbm(vP*1.1+2.))*.45);
        } else if(k==2){
          vec2 q=uv*vec2(9.,9.); float lead=smoothstep(.06,.16,min(abs(fract(q.x+q.y)-.5),abs(fract(q.x-q.y)-.5))); float fd=1.-smoothstep(.4,1.2,fwidth(q.x)); lead=mix(.75,lead,fd);
          float lit=step(${ruined ? ".97" : ".16"},fract(vS*7.31)); float fl=.86+.14*sin(uT*(2.+vS*5.)+vS*40.)*sin(uT*3.7+vS*9.);
          vec3 warm=mix(vec3(1.,.44,.12),vec3(1.,.66,.28),fract(vS*3.7)); diffuseColor.rgb=vec3(.02,.025,.035); gRough=.22; gGlow=warm*lit*lead*fl*(1.5+1.5*fract(vS*13.));
        } else if(k==3){ float g=fbm(vec3(uv.x*9.,uv.y*.9,1.)); diffuseColor.rgb*=.45+.9*g; gH=g*.03; gRough=.8; }
        else if(k==4){ gRough=.34; gMetal=1.; diffuseColor.rgb*=.75+.5*fbm(vP*6.); }
        else if(k==5){
          float n=fbm(vP*.55), n2=fbm(vP*2.6+4.), strata=vn(vec3(vP.x*.25,vP.y*2.2+n*2.,vP.z*.25)); diffuseColor.rgb*=(.4+.75*n)*(.62+.6*n2)*(.7+.5*strata); gH=n2*.16+strata*.08+n*.2;
          float up=smoothstep(.62,.88,vO.y+n2*.22-.1); vec3 turf=mix(vec3(.035,.055,.03),vec3(.085,.095,.05),n2); diffuseColor.rgb=mix(diffuseColor.rgb,turf,up*.85);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.68,.8),smoothstep(.5,.66,fbm(vP*.42+11.))*up*.75);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.14,.1)*(.6+.8*n2),vS);
          gGlow=diffuseColor.rgb*vec3(1.,.45,.14)*smoothstep(9.5,4.,length(vP.xz))*smoothstep(-1.,0.,vP.y)*${ruined ? ".2" : ".9"};
        } else if(k==6){ float n=fbm(vP*4.); diffuseColor.rgb*=.4+1.1*n; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.64,.76),smoothstep(.5,.75,n+vO.y*.25)*.5); gH=n*.08; }
        else if(k==7){ diffuseColor.rgb=vec3(0.); gGlow=color_gl()*(3.2+1.6*sin(uT*11.+vS*50.)*sin(uT*17.+vS*20.)); }
        else if(k==8){ float w=sin(uv.x*22.+vS*9.)*.5+.5; diffuseColor.rgb*=.55+.55*w*fbm(vP*3.); gGlow=diffuseColor.rgb*.35; }`)
      .replace("void main() {", "vec3 color_gl(){\n#ifdef USE_COLOR\n return vColor.rgb;\n#else\n return vec3(1.);\n#endif\n}\nvoid main() {")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=gRough;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor=gMetal;")
      .replace("#include <normal_fragment_maps>", LITE ? "" : `
        { vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition); vec3 r1=cross(dy,normal), r2=cross(normal,dx); float det=dot(dx,r1); float hx=clamp(dFdx(gH),-.05,.05), hy=clamp(dFdy(gH),-.05,.05);
          vec3 g=sign(det)*(hx*r1+hy*r2); vec3 bn=abs(det)*normal-g*1.4; float bl=dot(bn,bn); if(bl>1e-14&&bl<1e14) normal=bn/sqrt(bl); }`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance+=gGlow;")
      .replace("#include <fog_fragment>", `#include <fog_fragment>
        if(vWp.y<0.){ float d=fb2(vec3(vWp.xz*.045,uT*.05)); float m=smoothstep(-3.5+d*3.,-14.,vWp.y); gl_FragColor.rgb=mix(gl_FragColor.rgb,uMist*(.55+.6*d),m); }`);
    if (ruined) s.fragmentShader = s.fragmentShader.replace("#include <alphamap_fragment>", "if(k!=7){ diffuseColor.rgb*=.42; float e=fbm(vP*2.2+uT*.05); gGlow+=vec3(1.,.22,.03)*smoothstep(.66,.74,e)*2.2; }\n#include <alphamap_fragment>");
  };
  m.customProgramCacheKey = () => (ruined ? "ruin" : "world");
  return m;
}
