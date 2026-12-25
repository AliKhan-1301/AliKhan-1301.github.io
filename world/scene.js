import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {INCOME,FORECAST,SALES,CLUSTERS,POWER,DISTRICTS,LAYERS,STACKS} from './data.js';

const V = (x,y,z) => new THREE.Vector3(x,y,z), C = h => new THREE.Color(h);
const clamp = (v,a=0,b=1) => Math.min(b,Math.max(a,v)), mix = (a,b,t) => a+(b-a)*t;
const ease = t => 1-Math.pow(1-clamp(t),4), inOut = t => (t=clamp(t))<.5?8*t**4:1-Math.pow(-2*t+2,4)/2;
let seed = 7; const rnd = () => (seed = (seed*16807)%2147483647)/2147483647;

export const BUILT = .72; // how far the tower is when nobody is dragging it

export function createWorld(canvas, {still=false, small=false}={}) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'high-performance'});
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.debug.checkShaderErrors = false; // asking for errors makes the page wait for every shader
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28,1,2,900);
  {const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();} // something for brass, steel and glass to reflect

  // ---------- materials: ivory happened, amber glass has not happened yet
  const noiseTex=(()=>{const n=256,d=new Uint8Array(n*n*4),r=Array.from({length:n*n},()=>rnd()); const cell=(x,y,s)=>{const w=n/s,a=x/s,b=y/s,i=a|0,j=b|0,f=a-i,g=b-j,u=f*f*(3-2*f),v=g*g*(3-2*g),q=(p,k)=>r[((k+w)%w)*n+(p+w)%w];return mix(mix(q(i,j),q(i+1,j),u),mix(q(i,j+1),q(i+1,j+1),u),v);};
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const v=255*clamp(cell(x,y,32)*.3+cell(x,y,16)*.25+cell(x,y,8)*.25+cell(x,y,4)*.2),i=(y*n+x)*4;d[i]=d[i+1]=d[i+2]=v;d[i+3]=255;} const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;})();
  // Windows: 'shade' carries a number per strip, so each pane gets its own bar, its own tint and its own moment to light up
  const PANES=`float u=(abs(vN.x)>.5?vP.z:vP.x)/.36,fu=fract(u),wu=fwidth(u);vBar=(1.-smoothstep(.06,.06+max(.03,wu),min(fu,1.-fu)))*(1.-smoothstep(.25,.7,wu));float tint=hs(vec3(floor(u)*1.7,floor(vShade*997.+.5),3.));diffuseColor.rgb*=.8+tint*.5;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.68,.58),vBar);`;
  const LIT=`{float n=emissive.r/2.1,uu=floor((abs(vN.x)>.5?vP.z:vP.x)/.36),id=floor(vShade*997.+.5),r1=hs(vec3(uu*2.3,id*1.31,1.)),r2=hs(vec3(uu*5.1,id*.77,7.));float on=smoothstep(r1*1.35,r1*1.35+.1,n);totalEmissiveRadiance=emissive/max(n,.001)*on*(.35+.75*r2)*(1.-vBar);}`;
  // Every surface gets a fine grain worked out from its position, and 'shade' darkens the foot of tall things
  const std = (color,{grain=[2.6,2.6,2.6,.1],panes=false,...o}={}) => { const m=new THREE.MeshStandardMaterial({color,roughness:.86,...o}), f=v=>v.toFixed(3);
    m.onBeforeCompile=s=>{ s.uniforms.tGrain={value:noiseTex}; s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float shade; varying float vShade; varying vec3 vP,vN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvShade=shade; vP=position; vN=normal;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying float vShade; varying vec3 vP,vN; float vGrain,vBar; uniform sampler2D tGrain;
float hs(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}`)
       .replace('#include <color_fragment>',`#include <color_fragment>
{vec3 q=vP*vec3(${f(grain[0])},${f(grain[1])},${f(grain[2])});vec2 gq=abs(vN.y)>.6?q.xz:abs(vN.x)>.5?q.zy:q.xy;vGrain=(texture2D(tGrain,gq*.055).r-.5)*1.5+(texture2D(tGrain,gq*.31).r-.5)*.9;diffuseColor.rgb*=${panes?'1.':'(1.-vShade)'}*(1.+vGrain*${f(grain[3])});
${panes?PANES:''}}`)
       .replace('#include <emissivemap_fragment>',panes?LIT:'#include <emissivemap_fragment>')
       .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+vGrain*.22,.05,1.);'); };
    m.customProgramCacheKey=()=>grain.join()+panes; return m; };
  const M = {
    ivory:std('#EDE9DF'), stone:std('#d3cdbf'), plinth:std('#e2dccd'), graphite:std('#2d302b',{roughness:.6}),
    red:std('#E84B26',{roughness:.6}), sage:std('#A7B7A2'), blue:std('#315B70'), brass:std('#dba85c',{metalness:.35,roughness:.32,grain:[1,14,1,.12]}),
    steel:std('#c3c6c2',{metalness:.7,roughness:.4,grain:[1,12,1,.14]}), wood:std('#b98a5b',{grain:[.9,9,9,.34]}), paper:std('#faf7ef'),
    screen:std('#46545a',{roughness:.12,metalness:.25,emissive:'#ffd9a0',emissiveIntensity:0}),
    window:std('#46545a',{panes:true,roughness:.12,metalness:.25,emissive:'#ffb552',emissiveIntensity:0}),
    lamp:std('#fff0cf',{emissive:'#ffc46b',emissiveIntensity:0}),
    pane:std('#46545a',{panes:true,roughness:.12,metalness:.25,emissive:'#ffb552',emissiveIntensity:0}), carglass:std('#39464b',{roughness:.1,metalness:.3}),
    tar:std('#2d302b',{side:THREE.DoubleSide}), kerb:std('#efe9dc',{side:THREE.DoubleSide}), dome:std('#EDE9DF',{side:THREE.DoubleSide}),
    glass:std('#e0a54e',{transparent:true,opacity:.66,roughness:.05,metalness:.15,emissive:'#d98a24',emissiveIntensity:.16})
  };
  const pencil = new THREE.LineBasicMaterial({color:'#242622',transparent:true,opacity:.26});
  const draft = new THREE.LineBasicMaterial({color:'#315B70',transparent:true,opacity:.75});
  const feet = []; // where things stand, for the soft shadow around them: x, y, z, width, depth, reach
  const plan = []; // footprints drawn on the paper before anything rises

  // ---------- builder: collects shapes, then merges them to one mesh per material
  class Build {
    constructor(x=0,z=0,laid=false){ this.laid=laid; this.g=new THREE.Group(); this.g.position.set(x,0,z); scene.add(this.g); this.b={}; this.e=[]; }
    add(mat,geo,x,y,z,ry=0,rx=0,rz=0,edge=false){
      geo = geo.index?geo.toNonIndexed():geo;
      geo.applyMatrix4(new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),V(1,1,1)));
      (this.b[mat]??=[]).push(geo);
      if(edge) this.e.push(...new THREE.EdgesGeometry(geo,28).attributes.position.array);
      return this;
    }
    box(mat,x,y,z,w,h,d,ry=0,edge=true){
      if(this.laid&&y<.4&&w*d>1.2&&!ry){const X=this.g.position.x+x,Z=this.g.position.z+z,a=w/2+.18,b=d/2+.18;
        for(const s of [[-a,-b,a,-b],[a,-b,a,b],[a,b,-a,b],[-a,b,-a,-b]]) plan.push(X+s[0],.07,Z+s[1],X+s[2],.07,Z+s[3]);}
      if(this.laid&&edge&&h>.15&&w*d>.5) feet.push(this.g.position.x+x,Math.max(y,.02)+.014,this.g.position.z+z,w,d,Math.min(1.1,.3+h*.16));
      const least=Math.min(w,h,d); if(!edge||small||least<.16) return this.add(mat,new THREE.BoxGeometry(w,h,d),x,y+h/2,z,ry,0,0,edge);
      this.add(mat,new THREE.BoxGeometry(w,h,d),x,y+h/2,z,ry,0,0,true).b[mat].pop(); // pencil lines come from the sharp box, the surface from the rounded one
      return this.add(mat,new RoundedBoxGeometry(w,h,d,1,Math.min(.075,least*.2)),x,y+h/2,z,ry);
    }
    cyl(mat,x,y,z,r,h,r2=r,n=20,edge=false){ return this.add(mat,new THREE.CylinderGeometry(r2,r,h,n),x,y+h/2,z,0,0,0,edge); }
    rod(mat,a,b,r=.06){ const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r,r,d.length(),6);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize())); const m=a.clone().add(b).multiplyScalar(.5);
      return this.add(mat,g,m.x,m.y,m.z); }
    prism(mat,x,y,z,w,h,d,ry=0){ const s=new THREE.Shape([new THREE.Vector2(-w/2,0),new THREE.Vector2(w/2,0),new THREE.Vector2(0,h)]);
      const g=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:false}); g.translate(0,0,-d/2); return this.add(mat,g,x,y,z,ry,0,0,true); }
    windows(x,y,z,w,h,d,step=.72,sides=true){ for(let f=y+.45;f<y+h-.3;f+=step){
        this.box('window',x,f,z+d/2,w*.76,step*.45,.05,0,false).box('window',x,f,z-d/2,w*.76,step*.45,.05,0,false);
        if(sides) this.box('window',x+w/2,f,z,.05,step*.45,d*.76,0,false).box('window',x-w/2,f,z,.05,step*.45,d*.76,0,false); } return this; }
    done(){ for(const k in this.b){ const m=new THREE.Mesh(mergeGeometries(this.b[k].map(g=>{g.deleteAttribute('uv');if(this.laid)g.translate(this.g.position.x,0,this.g.position.z);g.computeBoundingBox();const{min,max}=g.boundingBox,h=max.y-min.y,p=g.attributes.position,s=new Float32Array(p.count);if(k==='window'||k==='pane')s.fill((min.y*.37+min.x*.113+min.z*.071)%1);if(h>.8&&k!=='window'&&k!=='pane'&&k!=='lamp')for(let i=0;i<p.count;i++)s[i]=.2*(1-(p.getY(i)-min.y)/h);g.setAttribute('shade',new THREE.BufferAttribute(s,1));return g})),M[k]);
        m.castShadow=k!=='glass'; m.receiveShadow=true; if(this.laid)m.position.set(-this.g.position.x,0,-this.g.position.z); this.g.add(m);}
      if(this.e.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.e,3));this.g.add(new THREE.LineSegments(g,pencil));}
      return this.g; }
  }
  const mesh = (g,m,p,x=0,y=0,z=0) => {const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o;};
  const box = (w,h,d) => {const g=new THREE.BoxGeometry(w,h,d);g.translate(0,h/2,0);return g;};
  const district = {}; const at = id => DISTRICTS.find(d=>d.id===id).at; const start = id => new Build(...at(id),true); const fixed = []; const end = (id,b) => {district[id]=b.done(); for(const o of district[id].children)fixed.push([o,id]);};
  // once the city has risen, the parts that never move are drawn together: one piece per material instead of one per district
  function settle(){ const by=new Map(); for(const [o,id] of fixed){ if(!by.has(o.material))by.set(o.material,[]); by.get(o.material).push([o,id]); }
    for(const [mat,list] of by){ if(list.length<2)continue; const line=list[0][0].isLineSegments, g=mergeGeometries(list.map(([o,id])=>line?o.geometry.clone().translate(at(id)[0],0,at(id)[1]):o.geometry)), m=line?new THREE.LineSegments(g,mat):new THREE.Mesh(g,mat); if(!line){m.castShadow=list[0][0].castShadow;m.receiveShadow=true;} scene.add(m); for(const [o] of list){o.removeFromParent();o.geometry.dispose();} } fixed.length=0; }

  const spokes = DISTRICTS.filter(d=>d.id!=='plaza'&&d.id!=='studio').map(d=>{const q=d.road||d.at,a=Math.atan2(q[1]/12.5,q[0]/19);return[Math.cos(a)*19,Math.sin(a)*12.5,...q];});
  const roadGap = (x,z) => Math.min(...spokes.map(([a,b,c,d])=>{const l=(c-a)**2+(d-b)**2,t=clamp(((x-a)*(c-a)+(z-b)*(d-b))/l);return Math.hypot(x-a-(c-a)*t,z-b-(d-b)*t);}));
  const part = (id,f) => {const q=new Build();f(q);const g=q.done();scene.remove(g);district[id].add(g);return g;};

  // ---------- the drafting table
  const table = new Build(), tableTop = table.g; {const w=document.createElement('canvas');w.width=1024;w.height=1024;const c=w.getContext('2d');c.fillStyle='#8d6340';c.fillRect(0,0,1024,1024);for(let p=0;p<6;p++){c.fillStyle=['#00000012','#ffffff0d','#0000000a','#ffffff12','#00000014','#ffffff08'][p];c.fillRect(0,p*171,1024,171);c.fillStyle='#00000055';c.fillRect(0,p*171,1024,2);}for(let i=0;i<900;i++){c.fillStyle=rnd()<.6?'#3a1f0c14':'#ffe1b80f';c.fillRect(rnd()*1024-200,rnd()*1024,200+rnd()*700,1+rnd()*2);}
    const t=new THREE.CanvasTexture(w);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;const d=new THREE.Mesh(new THREE.BoxGeometry(176,3,128),std('#fff',{map:t,roughness:.62}));d.position.set(0,-1.75,4);d.receiveShadow=true;tableTop.add(d);}
  table.box('steel',-20,-.18,56,62,.35,5.5,.03).box('graphite',-20,.17,54.2,60,.02,.12,.03,false); // scale ruler
  for(let i=0;i<30;i++) table.box('graphite',-49+i*2,.17,58-(-49+i*2+20)*.03,.12,.03,i%5?.7:1.5,.03,false);
  const pen = V(74,.75,14), tip = V(80,.75,50); table.rod('red',pen,tip,.75).rod('wood',tip,V(80.5,.55,53),.42).rod('graphite',V(80.5,.55,53),V(80.65,.5,53.9),.16);
  table.done();
  const pc = document.createElement('canvas'); pc.width = small?2048:3072; pc.height = pc.width*92/132;
  const paperTex = new THREE.CanvasTexture(pc); paperTex.colorSpace = THREE.SRGBColorSpace; paperTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(132,92),std('#ffffff',{map:paperTex,roughness:.95})); sheet.rotation.x=-Math.PI/2; sheet.position.y=.02; sheet.receiveShadow=true; scene.add(sheet);
  const under = mesh(new THREE.BoxGeometry(132.4,.2,92.4),M.paper,scene,0,-.12,0);

  function drawPaper(){
    const c=pc.getContext('2d'), k=pc.width/132, X=x=>(x+66)*k, Z=z=>(z+46)*k;
    c.fillStyle='#f3eee2'; c.fillRect(0,0,pc.width,pc.height);
    c.lineWidth=k*.03; for(let i=0;i<=132;i+=2){c.strokeStyle=i%10?'#315b7016':'#315b7034';c.beginPath();c.moveTo(i*k,0);c.lineTo(i*k,pc.height);c.stroke();if(i<=92){c.beginPath();c.moveTo(0,i*k);c.lineTo(pc.width,i*k);c.stroke();}}
    const road=(w,s)=>{c.lineWidth=w*k;c.strokeStyle=s;c.beginPath();c.ellipse(X(0),Z(0),19*k,12.5*k,0,0,7);c.stroke();
      for(const q of spokes){ c.beginPath();c.moveTo(X(q[0]),Z(q[1]));c.lineTo(X(q[2]),Z(q[3]));c.stroke(); }
      for(const a of [0,1.571,3.142,4.712]){c.beginPath();c.moveTo(X(0),Z(0));c.lineTo(X(Math.cos(a)*19),Z(Math.sin(a)*12.5));c.stroke();}};
    c.lineCap='round'; road(3.1,'#24262266'); road(2.9,'#d5cfc0'); c.setLineDash([k*.8,k*.8]); road(.07,'#24262299'); c.setLineDash([]);
    c.strokeStyle='#242622'; c.lineWidth=k*.12; c.strokeRect(k*1.6,k*1.6,pc.width-k*3.2,pc.height-k*3.2);
    // title block
    c.fillStyle='#f3eee2'; c.fillRect(X(38),Z(38.4),k*26.4,k*6); c.strokeRect(X(38),Z(38.4),k*26.4,k*6);
    c.fillStyle='#242622'; c.font=`${k*1.9}px Newsreader, Georgia, serif`; c.fillText('A world built by Ali',X(39),Z(41)); c.font=`${k*.95}px "DM Mono", monospace`; c.fillText('Sheet 1 of 1    Dubai    Not to scale',X(39),Z(43.2));
    // pencil notes
    c.fillStyle='#315B70'; const note=(t,x,z,s=1.9,r=-.03)=>{c.save();c.translate(X(x),Z(z));c.rotate(r);c.font=`${k*s}px "Nanum Pen Script", cursive`;c.fillText(t,0,0);c.restore();};
    note('one tower = one quarter of income',13,-9.6); note('glass = forecast',36.5,-12.2); note('one block = one year of sales',-45,-9.3);
    note('pylon height = price of power',-62,24.5); note('93,349 customers, 200 of them here',29,15.6,1.7); note('start here',4.4,8.2,1.7);
    c.font=`${k*.85}px "DM Mono", monospace`; c.fillStyle='#242622cc'; c.textAlign='center';
    ['2021','2022','2023','2024','2025','2026','2027'].forEach((y,i)=>c.fillText(y,X(11.4+(i*4+1.5)*1.04),Z(-18.6)));
    SALES.forEach((_,i)=>c.fillText("'"+(15+i),X(-43.2+i*2.35),Z(-18.6))); c.textAlign='left';
    paperTex.needsUpdate=true;
  }
  const inked = Promise.race([new Promise(r=>setTimeout(r,900)), Promise.all(['40px "Nanum Pen Script"','40px "DM Mono"','40px Newsreader'].map(f=>document.fonts.load(f)))]).catch(()=>{}).then(drawPaper);

  // ---------- financial district: the skyline is the data
  let b = start('finance'); b.box('plinth',0,0,-1,33,.3,6);
  INCOME.forEach((v,i)=>{const x=11.4-26+i*1.04; b.box('ivory',x,.3,-1.2,.84,v*.95,2.6).windows(x,.3,-1.2,.84,v*.95,2.6,.7,false); if(i%4===3)b.box('brass',x,.3+v*.95,-1.2,.3,.25,.3,0,false);});
  b.box('stone',1,0,8,11,.35,7).box('stone',1,.35,7.4,9.6,.3,5.2).box('ivory',1,.65,6.6,8.4,2.7,3.6).windows(1,.6,6.6,8.4,2.6,3.6,1).prism('ivory',1,3.75,7.4,9.8,1.5,5.4).box('ivory',1,3.35,7.4,9.6,.4,5.2);
  for(let i=0;i<6;i++) b.cyl('ivory',-2.9+i*1.56,.65,9.5,.28,2.7,.24); b.box('brass',1,.65,8.45,1.1,1.8,.1);
  end('finance',b);
  const forecast = FORECAST.map((f,i)=>{const m=mesh(box(.84,1,2.6),M.glass,district.finance,11.4-26+(23+i)*1.04,.3,-1.2);m.castShadow=false;m.scale.y=f[2]*.95;
    const l=new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry),new THREE.LineBasicMaterial({color:'#8a5a17'}));m.add(l);return m;});

  // ---------- construction site: ready homes in ivory, off-plan in glass, one tower going up
  b = start('property'); b.box('plinth',-1.3,0,-1,29.5,.3,6);
  SALES.forEach(([r,o],i)=>{const x=-14.2+i*2.35,h=r*.00006,g=o*.00006; b.box('ivory',x,.3,-1.2,1.75,h,3.4).windows(x,.3,-1.2,1.75,h,3.4,.62).box('glass',x,.3+h,-1.2,1.75,g,3.4);});
  b.box('stone',-9.2,0,9.4,12.5,.2,8);
  end('property',b);
  const floors = [...Array(6)].map((_,i)=>{const f=new Build(); f.box('stone',0,0,0,5,.18,4); for(const x of [-2.2,0,2.2])for(const z of [-1.7,1.7])f.box('ivory',x,.18,z,.22,1.02,.22,0,false);
    const g=f.done(); scene.remove(g); g.position.set(-10.4,.2+i*1.2,9); const skin=new Build(); skin.box('ivory',0,.18,0,4.86,1.02,3.86); for(const s of [-1,1]){skin.box('pane',0,i?.42:.5,s*1.94,3.7,.56,.05,0,false).box('pane',s*2.44,.42,0,.05,.56,2.9,0,false);} const s=skin.done(); scene.remove(s); g.add(s); g.userData.skin=s; district.property.add(g); return g;});
  const roof = part('property',q=>q.box('stone',-10.4,7.4,9,5.2,.22,4.2).box('ivory',-10.4,7.62,7,5.2,.35,.18).box('ivory',-10.4,7.62,11,5.2,.35,.18).box('ivory',-12.9,7.62,9,.18,.35,4.2).box('ivory',-7.9,7.62,9,.18,.35,4.2).box('steel',-11,7.62,8.6,1.3,.6,1));
  const works = part('property',q=>{q.box('wood',-4.6,.2,11.6,2,.5,1.2).box('steel',-4.4,.2,8.4,1.6,.9,1.3).box('blue',-14.1,.2,11.6,1.9,1,1).box('paper',-14.1,.55,12.12,1,.4,.03,0,false);for(let i=0;i<9;i++)q.box('red',-14.6+i*1.35,.2,13.3,1.2,.35,.08);for(let i=0;i<6;i++)q.box('red',-3.1,.2,6+i*1.35,.08,.35,1.2);});
  const garden = part('property',q=>{q.box('sage',-13.9,.2,10.4,2.4,.08,4.8,0,false).box('sage',-5.3,.2,9.2,4,.08,7,0,false).box('paper',-10.4,.2,12.1,1.4,.05,2.4,0,false).box('brass',-10.4,.25,10.98,1.1,.95,.08);for(const[x,z]of[[-14.2,12],[-13.7,9.2],[-6.4,12],[-4.2,10.6],[-5.4,7]])q.cyl('wood',x,.2,z,.08,.9,.06,6).add('sage',new THREE.IcosahedronGeometry(.7,1),x,1.5,z);});
  const crane = (x,z,h,p)=>{const m=new Build(); m.box('stone',0,0,0,1.4,.4,1.4); for(const a of [-.28,.28])for(const c of [-.28,.28])m.rod('red',V(a,.4,c),V(a,h,c),.07); for(let y=.4;y<h-.5;y+=.8)m.rod('red',V(-.28,y,.28),V(.28,y+.8,.28),.04).rod('red',V(.28,y,-.28),V(-.28,y+.8,-.28),.04);
    const g=m.done(); scene.remove(g); g.position.set(x,.2,z); const j=new Build(); j.rod('red',V(-2.6,0,0),V(8.4,0,0),.09).rod('red',V(-1,.8,0),V(7,.1,0),.04).rod('red',V(0,0,0),V(0,1.2,0),.08).rod('red',V(0,1.2,0),V(8.2,0,0),.03).rod('red',V(0,1.2,0),V(-2.5,0,0),.03).box('stone',-2.4,-.7,0,.9,.7,.6).rod('graphite',V(6,0,0),V(6,-3,0),.02).box('wood',6,-3.4,0,1,.4,.6);
    const t=j.done(); scene.remove(t); t.position.y=h; g.add(t); p.add(g); return t;};
  const jibs = [crane(-14.4,7,14.2,district.property),crane(-5.6,6,12.2,district.property)];

  // ---------- power grid: pylon height is the price of power
  b = start('grid'); b.box('stone',5.5,0,9.8,5,.25,4).box('steel',4.4,.25,9.6,1,1.5,1).box('steel',6.2,.25,9.6,1,1.5,1).cyl('ivory',4.4,1.75,9.6,.16,.7).cyl('ivory',6.2,1.75,9.6,.16,.7); end('grid',b);
  const wires = new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#242622'})); district.grid.add(wires);
  const pylons = Object.keys(POWER).map((n,i)=>{const p=new Build(); for(const a of [-1,1])for(const c of [-1,1])p.rod('steel',V(a*.8,0,c*.8),V(a*.13,1,c*.13),.05); for(const y of [.22,.48,.72]){const r=.8-.67*y,r2=.8-.67*(y+.2);for(const s of [-1,1])p.rod('steel',V(-r,y,s*r),V(r2,y+.2,s*r2),.03).rod('steel',V(s*r,y,r),V(s*r2,y+.2,-r2),.03);}
    const g=new THREE.Group(); const legs=p.done(); scene.remove(legs); g.add(legs); const arm=new Build(); arm.rod('steel',V(-1.5,0,0),V(1.5,0,0),.07).rod('steel',V(-1,.55,0),V(1,.55,0),.06).rod('steel',V(0,-.2,0),V(0,1,0),.07).rod('red',V(0,1,0),V(0,1.12,0),.12); const a=arm.done(); scene.remove(a); g.add(a);
    g.position.set(-3+i*2.2-(i%2)*1.2,0,-13+i*4.7); g.userData={legs,arm:a,h:3,to:3}; district.grid.add(g); return g;});
  const setWires=()=>{const a=[],P=pylons.filter(p=>p.userData.h>.3).map(p=>[p.position,p.userData.h]).concat([[V(5.3,0,9.6),2.4]]); for(let i=0;i<P.length-1;i++)for(const s of [-1.45,1.45])for(let k=0;k<10;k++)for(const t of [k/10,(k+1)/10])a.push(mix(P[i][0].x,P[i+1][0].x,t)+s*(i===P.length-2?1-t*.38:1),mix(P[i][1],P[i+1][1],t)-Math.sin(t*Math.PI)*.6,mix(P[i][0].z,P[i+1][0].z,t)); wires.geometry.setAttribute('position',new THREE.Float32BufferAttribute(a,3)); wires.geometry.computeBoundingSphere();};
  const rotors = [[-9,-13,7],[-10.5,-3,8.4],[-9.5,8,6.6]].map(([x,z,h])=>{const t=new Build(); t.cyl('ivory',0,0,0,.26,h,.13,12).box('ivory',0,h-.18,.15,.36,.36,.9,0,false); const g=t.done(); scene.remove(g); g.position.set(x,0,z); district.grid.add(g);
    const r=new Build(); for(let i=0;i<3;i++){const q=new THREE.BoxGeometry(.26,3.1,.05);q.translate(0,1.6,0);r.add('ivory',q,0,0,0,0,0,i*2.094);} const s=r.done(); scene.remove(s); s.position.set(0,h,.68); g.add(s); return s;});

  // ---------- factory: sawtooth roof, one production line outside so you can see it stall
  b = start('factory'); b.box('plinth',0,0,0,19,.3,15).box('wood',-1.5,.3,-3,13.2,.07,5.7,0,false).box('ivory',-1.5,.3,-5.85,13.3,1.2,.16).box('ivory',-8.1,.3,-3,.16,1.2,5.6).box('ivory',5.1,.3,-3,.16,1.2,5.6).box('ivory',-3.75,.3,-4.7,.14,1.2,2.2).box('ivory',.75,.3,-4.7,.14,1.2,2.2);
  feet.push(-26.5,.314,21,13.5,6,.9);
  ['blue','sage','brass'].forEach((c,i)=>{const x=-6+i*4.5; b.box(c,x,.37,-4.55,3.7,.03,2,0,false).box('ivory',x,1.02,-5.1,2.4,.1,.8);for(const s of [-1,1])b.box('graphite',x+s*1.05,.37,-5.1,.08,.65,.7,0,false).box('graphite',x+s*.55,1.12,-5.05,.5,.03,.34,0,false).box('screen',x+s*.55,1.14,-5.22,.5,.34,.03,0,false);});
  b.box('wood',-1.5,.98,-1.35,4.6,.12,1.1).box('graphite',-3.1,.37,-1.35,.12,.62,.7,0,false).box('graphite',.1,.37,-1.35,.12,.62,.7,0,false).box('graphite',3.2,.37,-1.35,.1,.7,.1,0,false).box('graphite',3.2,1.05,-1.35,.1,1.3,2.1);
  for(let i=0;i<4;i++) b.box(['blue','sage','brass','red'][i],3.14,1.13+(i>>1)*.6,-1.85+(i%2)*1,.02,.5,.88,0,false);
  const lidParts = new Build(); lidParts.box('ivory',-1.5,.3,-3,13.5,3.2,6).windows(-1.5,.4,-3,13.5,2.8,6,1.2);
  for(let i=0;i<4;i++) lidParts.add('ivory',(()=>{const g=new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0,0),new THREE.Vector2(3.375,0),new THREE.Vector2(0,1.7)]),{depth:6,bevelEnabled:false});return g;})(),-8.25+i*3.375,3.5,-6,0,0,0,true).box('window',-8.28+i*3.375,3.75,-3,.05,1.1,5,0,false);
  b.cyl('red',7,.3,-4.6,.6,7,.42).cyl('ivory',7,5.6,-4.6,.56,.8,.52).cyl('red',8.4,.3,-3,.5,5.4,.36);
  b.box('graphite',-.5,.3,3.2,16,.55,1.5).box('steel',-.5,.85,3.2,16,.06,1.2,0,false);
  for(const x of [-5,-1,3]) b.box('stone',x,.3,1.4,1.5,1.9,1.1).box('graphite',x,2.2,1.4,.6,.16,.6).rod('steel',V(x,2.1,1.6),V(x+.3,2.5,3),.08);
  for(const x of [-8.1,7.6]) b.box('stone',x,.3,3.2,1.5,1.7,2).box('graphite',x-Math.sign(x)*.76,.85,3.2,.04,.95,1.3,0,false); b.box('ivory',7.6,.62,5.5,1.5,1.4,2.4).box('blue',7.6,.5,7,1.4,1.1,.55).box('window',7.6,1,7.28,1.1,.4,.03,0,false); for(const z of [4.8,6.2,7]) b.box('graphite',7.6,.3,z,1.56,.34,.4,0,false);
  lidParts.box('blue',-6.6,.3,.04,1.5,1.7,.08).box('graphite',-2.9,.3,.04,.8,1.3,.08);
  end('factory',b);
  const lid = lidParts.done(); scene.remove(lid); district.factory.add(lid);
  // the agent, the three task cards and the links between them
  const agent = new THREE.Group(); mesh(new THREE.SphereGeometry(.3,24,16),M.brass,agent); const halo=mesh(new THREE.TorusGeometry(.52,.035,8,40),M.brass,agent); agent.position.set(-1.5,2.3,-1.35); district.factory.add(agent);
  const ROOMS=[['Development',-6],['Engineering',-1.5],['Production',3]];
  const cards = ROOMS.map(([who,x])=>{const c=document.createElement('canvas');c.width=640;c.height=300;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(3.4,1.594),new THREE.MeshBasicMaterial({map:t,transparent:true,toneMapped:false}));m.renderOrder=3;m.scale.setScalar(.001);district.factory.add(m);
    m.userData={x,say(status,tone){if(m.userData.now===status)return;m.userData.now=status;const g=c.getContext('2d');g.fillStyle='#faf7ef';g.fillRect(0,0,640,300);g.fillStyle=tone;g.fillRect(0,0,640,26);g.fillStyle='#242622';g.font='400 78px Newsreader, Georgia, serif';g.fillText(who,34,130);g.font='600 46px "Schibsted Grotesk", system-ui, sans-serif';g.fillStyle=tone==='#E84B26'?'#b93413':'#4a4e47';g.fillText(status,34,222);t.needsUpdate=true;}}; return m;});
  const links = [-6,-1.5].map(x=>{const g=new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(3,3.7,-4.5),V((x+3)/2,5.6+(3-x)*.12,-4.5),V(x,3.7,-4.5)),40,.06,6);const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:'#E84B26',toneMapped:false}));m.userData.n=g.index.count;g.setDrawRange(0,0);district.factory.add(m);return m;});
  const RED='#E84B26',GREEN='#7c9476',GOLD='#D4A45F';
  // what each step shows: line speed, status of the three cards, links drawn, where the leads and one team-mate stand, where the agent hovers
  const STORY=[{flow:1,cards:null,table:1,agent:[-1.5,2.3,-1.35]},{flow:1,cards:[['On track',GREEN],['On track',GREEN],['On track',GREEN]],agent:[-1.5,2.9,-2.6]},{flow:.5,cards:[['On track',GREEN],['On track',GREEN],['Parts are late',RED]],agent:[3,2.3,-3.2]},
    {flow:.35,links:1,cards:[['Affected',RED],['Affected',RED],['Parts are late',RED]],agent:[-1.5,2.5,-3]},{flow:.35,links:1,table:2,cards:[['Joint meeting',GOLD],['Joint meeting',GOLD],['Joint meeting',GOLD]],agent:[-1.5,2.3,-1.35]},{flow:1,cards:[['New plan',GREEN],['New plan',GREEN],['New plan',GREEN]],agent:[-1.5,2.9,-2.6]},
    {flow:0,cards:[["Hasn't heard",GOLD],["Hasn't heard",GOLD],['Waiting for parts',RED]],agent:null}];
  const crates = new THREE.InstancedMesh(box(.8,.62,.8),M.wood,9); crates.castShadow=false; district.factory.add(crates);
  const stock = new THREE.InstancedMesh(box(.8,.62,.8),M.wood,6); stock.castShadow=stock.receiveShadow=true; district.factory.add(stock);
  const smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.55,1),std('#d9d4c8',{flatShading:true,transparent:true,opacity:.8}),12); smoke.frustumCulled=false; district.factory.add(smoke);
  const beacon = mesh(new THREE.SphereGeometry(.42,16,12),new THREE.MeshStandardMaterial({color:'#A7B7A2',emissive:'#7fa07a',emissiveIntensity:.35,envMapIntensity:0}),district.factory,3,2.75,1.4);

  // ---------- marketplace
  b = start('market'); b.box('plinth',0,0,0,19,.25,19);
  for(let i=0;i<4;i++){const x=-6.9+i*4.6; b.box('ivory',x,.25,-7.2,4,2.6+(i%2)*1.1,3).windows(x,.6,-7.2,4,1.9+(i%2)*1.1,3,1.1).box(['red','blue','sage','brass'][i],x+1.1,.25,-5.68,.8,1.45,.1).box('window',x+1.1,.95,-5.62,.45,.5,.02,0,false); for(let s=0;s<8;s++)b.add(s%2?'ivory':['red','blue','sage','brass'][i],new THREE.BoxGeometry(.5,.06,1.3),x-1.75+s*.5,2.1,-5.1,0,.42);}
  for(const [x,z] of [[-7,6.4],[7,6.4],[-7.6,0],[7.6,0]]){b.box('wood',x,.25,z,1.8,.8,1.1);for(const s of [-.8,.8])b.rod('graphite',V(x+s,.25,z+.4),V(x+s,1.86,z+.4),.04);for(let s=0;s<4;s++)b.add(s%2?'ivory':'red',new THREE.BoxGeometry(.5,.06,1.6),x-.75+s*.5,2,z,0,.2);}
  end('market',b);
  const person = mergeGeometries([new THREE.CylinderGeometry(.1,.2,.62,8,1,true).translate(0,.31,0),new THREE.SphereGeometry(.14,8,6).translate(0,.71,0)]);
  const N=200, crowd = new THREE.InstancedMesh(person,std('#ffffff'),N); crowd.castShadow=false; crowd.frustumCulled=false; district.market.add(crowd);
  let acc=0; const bounds=CLUSTERS.map(c=>acc+=c[1]*2), homes=[[-4.7,-1],[3.6,-1.2],[-3.6,4.8],[2.4,4.9],[6.2,3.2]];
  const folk=[...Array(N)].map((_,i)=>{const k=Math.min(4,bounds.findIndex(x=>i<x-.01)<0?4:bounds.findIndex(x=>i<x-.01)),a=rnd()*6.28,R=Math.sqrt(rnd())*Math.sqrt(CLUSTERS[k][1])*.42;
    return{k,x:rnd()*15-7.5,z:rnd()*11-3.6,tx:0,tz:0,hx:homes[k][0]+Math.cos(a)*R,hz:homes[k][1]+Math.sin(a)*R,s:.4+rnd()*.7,p:rnd()*9};});
  folk.forEach(f=>{f.tx=f.x;f.tz=f.z;}); const blocks=[[-7,6.4,1.25],[7,6.4,1.25],[-7.6,0,1.25],[7.6,0,1.25],[-1.5,7.6,1.51],[1.5,7.6,1.51]]; // stalls, then the two money stacks

  // ---------- startup office: roof off, so you can look in
  b = start('startup'); b.box('plinth',0,0,0,13,.25,10).box('wood',0,.25,0,12,.1,9,0,false).box('ivory',0,.35,-4.4,12,3,.25).box('ivory',-5.9,.35,0,.25,3,9).box('ivory',5.9,.35,-2.9,.25,3,3.2);
  b.box('window',2.4,1.5,-4.26,3.6,1.3,.04,0,false).box('paper',-2.6,1.1,-4.22,3.6,1.7,.06).box('red',-3.6,2.1,-4.17,.5,.35,.02,0,false).box('blue',-2.9,1.8,-4.17,.5,.35,.02,0,false).box('brass',-2.1,2.2,-4.17,.5,.35,.02,0,false).rod('graphite',V(-3.4,1.5,-4.15),V(-1.6,1.9,-4.15),.03);
  for(const [x,z] of [[-3.4,-1.6],[0,-1.6],[-3.4,1.6],[0,1.6]]){b.box('ivory',x,1.05,z,2.2,.1,1.1);for(const s of [-1,1])b.box('graphite',x+s*.95,.35,z,.08,.7,.9,0,false);b.box('graphite',x,1.15,z+.1,.7,.04,.45,0,false).box('screen',x,1.18,z-.12,.7,.45,.04,0,false).cyl('red',x+.75,1.15,z+.2,.09,.17).box('blue',x,.35,z+1,.6,.6,.5).box('paper',x-.75,1.15,z+.15,.35,.03,.45,.3,false);}
  b.box('red',3.9,.35,2.4,2.6,2.7,.12).box('paper',3.9,1.9,2.47,2,.6,.03,0,false).box('ivory',3.9,.35,3.5,2.2,1,.7).cyl('sage',5.2,.35,-3.6,.35,1.4,.1);
  b.box('ivory',-4.9,.35,3.45,1.4,.8,1.2).box('graphite',-4.9,1.15,3.4,1.15,.42,.8).box('red',-4.5,1.57,3.3,.16,.05,.16,0,false);
  end('startup',b);
  const cv=mesh(box(.84,.02,1.1),M.paper,district.startup,-4.9,1.3,3.2); for(let i=0;i<7;i++)mesh(box(i?.62-(i%3)*.1:.4,.006,i?.03:.08),M.graphite,cv,i?-(i%3)*.05:-.11,.02,-.42+i*.13); const print={k:0,on:false};

  const pile=(m,g,parent,x,y,z)=>{const o=mesh(g,m,parent,x,y,z);o.visible=false;return o;};
  const kept=pile(M.brass,new THREE.CylinderGeometry(1.1,1.1,1,28).translate(0,.5,0),district.market,-1.5,.25,7.6), taken=pile(M.red,new THREE.CylinderGeometry(1.1,1.1,1,28).translate(0,.5,0),district.market,1.5,.25,7.6);
  const papers=[...Array(10)].map((_,i)=>{const o=pile(i%3?M.paper:M.ivory,box(1.25,.2,1.65),district.startup,1.75+Math.sin(i*2.3)*.09,.35+i*.22,3.1);o.rotation.y=Math.sin(i*4.1)*.16;o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry),pencil));return o;}); // one bundle for each day of waiting

  // ---------- observatory
  b = start('observatory'); { const h=new THREE.SphereGeometry(8,40,12,0,6.284,0,1.571); h.scale(1,.24,.8); b.add('sage',h,0,0,0); }
  b.cyl('stone',0,1.6,0,4,.5,4,40,true).cyl('ivory',0,2,0,3.3,2.2,3.3,40,true); for(let i=1;i<12;i++)b.box('window',Math.sin(i*.5236)*3.3,2.7,Math.cos(i*.5236)*3.3,.7,.9,.08,i*.5236,false);
  b.add('dome',new THREE.SphereGeometry(3.3,40,16,0,5.75,0,1.571),0,4.2,0,2.53).cyl('wood',0,4.1,0,3.15,.12,3.15,32).rod('brass',V(.2,4.6,.5),V(2.6,7.6,3.4),.42).rod('graphite',V(2.6,7.6,3.4),V(2.75,7.8,3.58),.5).cyl('steel',.2,4.2,.5,.6,.8,.3);
  for(let i=0;i<6;i++) b.box('stone',0,.02+i*.3,6.6-i*.5,1.8,.3,.55,0,false);
  b.box('stone',0,1.85,3.7,2,.25,1.6).box('blue',0,2.1,3.3,1,1.5,.12).box('brass',.3,2.75,3.38,.1,.1,.04,0,false); end('observatory',b);

  // ---------- university
  b = start('university'); b.box('plinth',0,0,0,18,.25,10.5).box('sage',0,.25,3,15,.05,3.6,0,false).box('stone',0,.25,-1.7,8,.5,4.8).box('ivory',0,.75,-2.4,6.6,3.4,3.2);
  for(let i=0;i<6;i++) b.cyl('ivory',-2.75+i*1.1,.75,-.2,.2,2.9,.17); b.box('ivory',0,3.65,-1.4,7,.5,3.8).prism('ivory',0,4.15,-1.4,7,1.2,3.8).cyl('ivory',0,4.8,-1.8,1.1,1,1.1,24).add('brass',new THREE.SphereGeometry(1.1,24,12,0,6.284,0,1.571),0,5.8,-1.8).rod('brass',V(0,6.8,-1.8),V(0,7.9,-1.8),.05);
  for(const s of [-1,1]) b.box('ivory',s*5.9,.25,-2.4,5,2.7,3).windows(s*5.9,.25,-2.4,5,2.7,3,1.1).prism('stone',s*5.9,2.95,-2.4,3.2,.8,5.1,1.571);
  b.box('stone',0,.3,3,1.2,.04,4,0,false).box('wood',0,.75,-.78,1.1,2,.08).box('graphite',0,.75,-.72,.03,2,.04,0,false).box('stone',0,.25,1.05,3,.25,.7); for(const s of [-1,1]) b.box('wood',s*3.4,.3,2.4,1.3,.3,.4).box('blue',s*5.9,.25,-.88,.7,1.2,.06); end('university',b);

  // ---------- racetrack
  b = start('track'); b.box('plinth',0,0,0,24,.22,13).box('sage',0,.22,0,23,.04,12.2,0,false);
  const line = new THREE.CatmullRomCurve3([[-9.6,4.4],[2,4.7],[9.4,4.2],[10.5,1.5],[7.7,.1],[8.4,-2.4],[6.6,-4.7],[3.6,-4.6],[.6,-3.2],[-2,-4.6],[-5.4,-4.4],[-4.6,-1.4],[-8,.2],[-10.6,1.8]].map(p=>V(p[0],.32,p[1])),true,'catmullrom',.5);
  const ribbon=(w,y)=>{const p=[],n=260;for(let i=0;i<n;i++){const q=[i/n,(i+1)/n].map(t=>{const o=line.getPointAt(t%1),d=line.getTangentAt(t%1);return[V(o.x-d.z*w,y,o.z+d.x*w),V(o.x+d.z*w,y,o.z-d.x*w)]});for(const v of [q[0][0],q[1][0],q[0][1],q[0][1],q[1][0],q[1][1]])p.push(v.x,v.y,v.z);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.computeVertexNormals();return g;};
  const kerb=ribbon(.78,.29), tar=ribbon(.62,.31); for(const g of [kerb,tar]){g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));}
  b.b.kerb=[kerb]; b.b.tar=[tar]; for(let i=0;i<5;i++)b.box('ivory',-3,.22,5.42+i*.2,8,.2+i*.2,.2); b.box('ivory',3.5,.22,2.9,7,1,1.1).windows(3.5,.1,2.9,7,1.1,1.1,1).box('red',3.5,1.22,2.9,7.2,.12,1.3);
  for(let i=0;i<8;i++) b.box(i%2?'graphite':'paper',-1,.33,4.02+i*.155,.2,.02,.15,0,false);
  end('track',b); 
  const racer=c=>{const g=new THREE.Group(),m=std(c,{roughness:.4});mesh(box(.95,.16,.3),m,g,0,.05);mesh(box(.12,.1,.62),M.graphite,g,.5,.06);mesh(box(.12,.24,.56),M.graphite,g,-.48,.06);mesh(box(.26,.14,.2),M.graphite,g,-.05,.2);district.track.add(g);return g;};
  const cars=[racer('#E84B26'),racer('#315B70')];

  // ---------- plaza: a pair of dividers, the drafting tool
  b = start('plaza'); b.cyl('stone',0,0,0,6.4,.25,6.4,56,true).cyl('sage',0,.25,0,5.4,.05,5.4,56).cyl('stone',0,.28,0,2.9,.3,2.9,48,true);
  b.rod('brass',V(-1.7,.6,0),V(0,8,0),.17).rod('brass',V(1.7,.6,0),V(0,8,0),.17).rod('graphite',V(-1.83,.05,0),V(-1.7,.62,0),.06).rod('graphite',V(1.83,.05,0),V(1.7,.62,0),.06).cyl('brass',0,7.7,0,.42,.8,.42,24).cyl('graphite',0,8.5,0,.13,1,.16);
  { const arc=new THREE.TorusGeometry(2.5,.07,8,30,.72); b.add('steel',arc,0,5.75,0,0,0,-1.93); }
  for(let i=0;i<8;i++){const a=i*.785+.39;b.box('wood',Math.cos(a)*4.4,.3,Math.sin(a)*4.4,1.3,.35,.4,-a+1.571);}
  end('plaza',b);

  // ---------- drafting desk: a visitor's problem gets drawn here
  b = start('studio'); b.box('plinth',0,0,0,6.4,.25,8.6).box('stone',0,0,-7.9,1.3,.06,7.2,0,false).box('wood',0,.25,-.4,5.8,.06,5.4,0,false);
  for(const s of [-1,1]) b.rod('wood',V(s*2.2,.3,1.3),V(s*2.2,2.1,-.9),.09).rod('wood',V(s*2.2,.3,-2.2),V(s*2.2,2.85,-1.2),.09);
  b.add('wood',new THREE.BoxGeometry(5.6,3.7,.14),0,2.5,-.5,0,-.75,0,true).rod('brass',V(2.5,2.9,-1.6),V(2.9,4.4,-1.3),.05).rod('brass',V(2.9,4.4,-1.3),V(2,4.9,-.7),.05).cyl('red',1.9,4.6,-.6,.34,.32,.12,16).cyl('graphite',-1.9,.25,2.3,.42,.08).cyl('steel',-1.9,.3,2.3,.06,.8).cyl('red',-1.9,1.05,2.3,.44,.14);
  end('studio',b);
  const dc=document.createElement('canvas'); dc.width=1536; dc.height=1000; const deskTex=new THREE.CanvasTexture(dc); deskTex.colorSpace=THREE.SRGBColorSpace; deskTex.anisotropy=8;
  const deskSheet=mesh(new THREE.PlaneGeometry(5.2,3.385),std('#ffffff',{map:deskTex}),district.studio,0,2.5+.085*Math.sin(.75),-.5+.085*Math.cos(.75)); deskSheet.rotation.x=-.75; deskSheet.castShadow=false;
  const desk={steps:null,k:1};
  function drawDesk(){ const g=dc.getContext('2d'),n=desk.steps?.length||0; g.setLineDash([]); g.fillStyle='#faf7ef'; g.fillRect(0,0,1536,1000); g.strokeStyle='#315b7022'; g.lineWidth=2; for(let x=48;x<1536;x+=48){g.beginPath();g.moveTo(x,0);g.lineTo(x,1000);g.stroke();} for(let y=20;y<1000;y+=48){g.beginPath();g.moveTo(0,y);g.lineTo(1536,y);g.stroke();}
    g.textAlign='center'; g.fillStyle='#315B70'; if(!n){ g.font='120px "Nanum Pen Script", cursive'; g.fillText('What are you trying to fix?',768,520); deskTex.needsUpdate=true; return; }
    const cols=n>4?3:2, rows=Math.ceil(n/cols), w=cols>2?400:560, h=200, gx=(1536-cols*w)/(cols+1), gy=(1000-rows*h)/(rows+1), at2=i=>{const r=i/cols|0,c=r%2?cols-1-i%cols:i%cols;return[gx+c*(w+gx),gy+r*(h+gy)]}, u=desk.k*n; // rows run back and forth so every arrow is short
    for(let i=0;i<n&&u>i;i++){ const [x,y]=at2(i),q=clamp((u-i)*1.6),tool=desk.steps[i][1]==='tool',per=2*(w+h); g.fillStyle=tool?'#dbe6ea':'#f6e6c8'; g.globalAlpha=q; g.fillRect(x,y,w,h); g.globalAlpha=1; g.strokeStyle='#242622'; g.lineWidth=5; g.setLineDash([per*q,per]); g.strokeRect(x,y,w,h); g.setLineDash([]);
      g.globalAlpha=clamp((u-i)*2-.7); g.fillStyle='#242622'; g.font='600 46px "Schibsted Grotesk", system-ui, sans-serif'; const L=['']; for(const word of desk.steps[i][0].split(' ')){const t=(L.at(-1)+' '+word).trim(); if(g.measureText(t).width>w-44&&L.at(-1))L.push(word); else L[L.length-1]=t;} L.slice(0,3).forEach((t,j)=>g.fillText(t,x+w/2,y+h/2+16+(j-(Math.min(3,L.length)-1)/2)*50,w-30)); g.globalAlpha=1;
      if(i+1<n&&u>i+.75){ const [X,Y]=at2(i+1),same=Y===y,s=Math.sign(X-x),a=same?[s>0?x+w:x,y+h/2]:[x+w/2,y+h],e=same?[s>0?X:X+w,Y+h/2]:[X+w/2,Y]; g.strokeStyle=g.fillStyle='#E84B26'; g.lineWidth=7; g.beginPath(); g.moveTo(...a); g.lineTo(...e); g.stroke(); const an=Math.atan2(e[1]-a[1],e[0]-a[0]); g.beginPath(); g.moveTo(...e); for(const z of [-.45,.45]) g.lineTo(e[0]-30*Math.cos(an+z),e[1]-30*Math.sin(an+z)); g.fill(); } }
    deskTex.needsUpdate=true; }
  drawDesk(); document.fonts?.load && document.fonts.load('40px "Nanum Pen Script"').then(drawDesk).catch(()=>{});

  // ---------- a small Ali, in the one red jacket
  const ali=new THREE.Group(); mesh(new THREE.CylinderGeometry(.17,.2,.55,12),M.graphite,ali,0,.28); mesh(new THREE.CylinderGeometry(.2,.26,.62,12),M.red,ali,0,.85); mesh(new THREE.SphereGeometry(.2,16,12),std('#b07d55'),ali,0,1.38); mesh(new THREE.SphereGeometry(.21,16,8,0,6.3,0,1.35),M.graphite,ali,0,1.42,-.02); scene.add(ali);
  ali.position.set(2.6,.28,3.4); const aliTo=ali.position.clone();

  const cast=[]; const put=(id,a)=>{const[X,Z]=at(id);a.forEach(([x,y,z,s=1])=>cast.push([X+x,y,Z+z,s,id]));};
  put('startup',[[-3.4,.62,2.55],[0,.62,-.6],[-3.4,.62,-.6],[-2.2,.35,-3.5],[-1.2,.35,-3.3],[3.2,.35,4.3],[4.6,.35,2.95]]); put('factory',[[-5,.3,4.7],[3,.3,4.8],[-4.6,.3,.9],[6,.3,6]]); put('university',[[-3,.3,3.2],[-2.4,.3,3.5],[4.6,.3,4],[5.2,.3,3.7],[.5,.5,1.1],[3.4,.6,2.4]]);
  put('studio',[[2.4,.31,1.7]]); [[-6,2],[-3.4,1.3],[1.6,2.1],[5.2,1.5],[7,2.2]].forEach(([x,z])=>cast.push([x,.34,35+z-.4,1,'station'])); put('observatory',[[.6,2.1,4.1],[-3,1.45,3.6]]); put('plaza',[[-4.1,.65,1.7],[4.2,.3,-2.6],[3.7,.3,-2.9],[-1,.3,-4.6]]); put('finance',[[-.6,.65,9.9],[3.4,.35,11],[-2,.35,11.1]]); put('track',[...Array(34)].map((_,i)=>[-6.7+(i*2.27%7.4),.42+(i%5)*.2,5.44+(i%5)*.2,.55]));
  const bystanders=new THREE.InstancedMesh(person,std('#ffffff'),cast.length); bystanders.castShadow=true; bystanders.frustumCulled=false; scene.add(bystanders); const wear=['#f4efe3','#315B70','#D4A45F','#c98f6b','#A7B7A2'].map(C);
  // factory teams: 0 to 2 lead a room, 3 to 5 can join them, 6 to 8 stay at their desks
  const staff=new THREE.InstancedMesh(person,std('#ffffff'),9); staff.castShadow=false; staff.frustumCulled=false; district.factory.add(staff);
  const crew=[...Array(9)].map((_,i)=>{const r=i%3,x=ROOMS[r][1],row=i/3|0; staff.setColorAt(i,C(['#315B70','#8fa68a','#D4A45F'][r])); const h=[[x,-3.75],[x-.7,-4.35],[x+.7,-4.35]][row]; return{r,row,h,x:h[0],z:h[1]};});
  cast.forEach((c,i)=>bystanders.setColorAt(i,c[4]==='factory'?C('#E8862F'):wear[(i*3+(i>>2))%5]));
  for(const [x,y,z] of [[-6.9,.2,10.4],[-12.6,.2,12.4],[-5.6,.2,10.2]]) mesh(person,std('#E8862F'),works,x,y,z);
  ali.scale.setScalar(.8);
  const STROLL=20, walkers=new THREE.InstancedMesh(person,std('#ffffff'),STROLL); walkers.castShadow=false; walkers.frustumCulled=false; scene.add(walkers); for(let i=0;i<STROLL;i++)walkers.setColorAt(i,wear[(i*2+1)%5]);

  // ---------- trees, lamps, traffic, train
  const rects=[[-49,8,14,17],[-29,-19,17,13],[26,-19,18,13],[-25,24,11,9],[38,4,11,11],[-31,1,8,6.5],[-2,-25,9.5,8],[2,25,10.5,7],[33,27,13.5,8],[51,41,15,5],[16.4,27,4.6,12],[0,36.5,12,2.6]];
  const spots=[]; let guard=0; while(spots.length<(small?110:210)&&guard++<6000){const x=rnd()*122-61,z=rnd()*82-41; const e=Math.hypot(x/19,z/12.5); if(e<.62&&Math.hypot(x,z)<7.4||Math.abs(e-1)<.17||(Math.abs(x)<2.4||Math.abs(z)<2.4)&&e<1.1)continue; const o=Math.pow(Math.abs(x)/60,4)+Math.pow(Math.abs(z)/37,4); if(o>.86)continue;
    if(rects.some(r=>Math.abs(x-r[0])<r[2]&&Math.abs(z-r[1])<r[3]))continue; if(roadGap(x,z)>2.7)spots.push([x,z,.5+rnd()*.5]);}
  const leaf=(r,x,y,z)=>{const g=new THREE.IcosahedronGeometry(r,small||r<.7?1:2),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=p.getX(i),b=p.getY(i),c=p.getZ(i),k=1+.13*Math.sin(a*17+b*9)*Math.cos(c*15-b*13);p.setXYZ(i,a*k,b*k,c*k);}g.deleteAttribute('uv');g.deleteAttribute('normal');const q=mergeVertices(g);q.computeVertexNormals();return q.translate(x,y,z);};
  const crownG=mergeGeometries([leaf(.82,0,1.65,0),leaf(.6,.38,2.25,.12),leaf(.48,-.42,2.12,-.18)]), crowns=new THREE.InstancedMesh(crownG,std('#9fb198',{flatShading:true}),spots.length), trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.08,.11,1.1,6).translate(0,.55,0),M.wood,spots.length);
  const o3=new THREE.Object3D(); crowns.castShadow=trunks.castShadow=true; scene.add(crowns,trunks); const tint=C('#fff');
  const placeTrees=k=>{spots.forEach(([x,z,s],i)=>{o3.position.set(x,0,z);o3.rotation.set(0,i,0);o3.scale.setScalar(Math.max(.001,s*k));o3.updateMatrix();crowns.setMatrixAt(i,o3.matrix);trunks.setMatrixAt(i,o3.matrix);}); cast.forEach(([x,y,z,s],i)=>{o3.position.set(x,y,z);o3.rotation.set(0,0,0);o3.scale.setScalar(Math.max(.001,s*k));o3.updateMatrix();bystanders.setMatrixAt(i,o3.matrix);}); bystanders.instanceMatrix.needsUpdate=true;crowns.instanceMatrix.needsUpdate=trunks.instanceMatrix.needsUpdate=true;};
  spots.forEach((_,i)=>crowns.setColorAt(i,tint.set(['#ffffff','#f3f0d2','#dfeadf'][i%3]).multiplyScalar(.8+rnd()*.3)));
  const L=new Build(), lit=[]; for(let i=0;i<22;i++){const a=i/22*6.283,x=Math.cos(a)*21.2,z=Math.sin(a)*14.6;if(roadGap(x,z)<2.4)continue;lit.push([x,z]);L.rod('graphite',V(x,0,z),V(x,1.9,z),.05).add('lamp',new THREE.SphereGeometry(.17,10,8),x,2,z);} const lamps=L.done();
  // light spilling out of doors, stalls and the station after dark: x, height, z, size
  const GLOW=[[27,.37,-12.4,1.7],[2,.62,28.6,1.6],[-26.5,.37,26.4,2.2],[-20.5,.37,26.4,1.7],[31,.3,.2,1.4],[36,.3,.2,1.4],[40.5,.3,.2,1.4],[45,.3,.2,1.4],[-31,.36,1,2.1],[-2,2.2,-20.6,1],[-4,.36,37.2,1.3],[4,.36,37.2,1.3],[16.4,.34,29.5,1.2],[0,.33,3.6,1.3],[0,.33,-3.6,1.3],[38,.3,30.6,1.7]];
  const gc=document.createElement('canvas'); gc.width=gc.height=128; {const c=gc.getContext('2d'),g=c.createRadialGradient(64,64,4,64,64,64);g.addColorStop(0,'#ff9a3dcc');g.addColorStop(.4,'#ff8a2a55');g.addColorStop(1,'#ff8a2a00');c.fillStyle=g;c.fillRect(0,0,128,128);}
  const pool=new THREE.InstancedMesh(new THREE.PlaneGeometry(6.4,6.4).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(gc),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}),lit.length+GLOW.length); [...lit.map(([x,z])=>[x,.09,z,1]),...GLOW].forEach(([x,y,z,s],i)=>pool.setMatrixAt(i,new THREE.Matrix4().makeScale(s,1,s).setPosition(x,y,z))); scene.add(pool);
  // the outer lane leaves the ring at each road, turns round in front of the district and comes back, always on the right. One loop, so cars never meet
  const lane=[], outer=a=>V(Math.cos(a)*19.72,.03,Math.sin(a)*13.22), stops=spokes.map(([bx,bz,ex,ez])=>{const L=Math.hypot(ex-bx,ez-bz),ux=(ex-bx)/L,uz=(ez-bz)/L; let s=3; while(s<L-1&&!feet.some((_,i)=>i%6===0&&feet[i+1]<.5&&Math.abs(bx+ux*(s+1.6)-feet[i])<feet[i+3]/2+.9&&Math.abs(bz+uz*(s+1.6)-feet[i+2])<feet[i+4]/2+.9))s+=.25; return{a:Math.atan2(bz/12.5,bx/19),bx,bz,ux,uz,s};}).filter(q=>q.s>4.5).sort((p,q)=>q.a-p.a);
  stops.forEach((q,i)=>{ const P=(s,o)=>lane.push(V(q.bx+q.ux*s-q.uz*o,.03,q.bz+q.uz*s+q.ux*o)); P(2.9,.72); for(let s=5;s<q.s-1;s+=2.5)P(s,.72); P(q.s-.4,.78); P(q.s+.45,0); P(q.s-.4,-.78); for(let s=q.s-1.6;s>4.4;s-=2.5)P(s,-.72); P(2.9,-.72);
    const next=stops[(i+1)%stops.length].a-(i+1===stops.length?6.2832:0),from=q.a-.15,to=next+.15,n=Math.max(1,Math.round((from-to)*8)); for(let j=0;j<=n;j++)lane.push(outer(mix(from,to,j/n))); });
  const route=new THREE.CatmullRomCurve3(lane,true); route.arcLengthDivisions=1600; const routeLen=route.getLength();
  const CARS=20, block=(w,h,d,x,y)=>new RoundedBoxGeometry(w,h,d,1,Math.min(.07,h*.3,w*.3)).translate(x,y+h/2,0), carSet=(m,...g)=>{const o=new THREE.InstancedMesh(mergeGeometries(g.map(q=>{q.deleteAttribute('uv');return q})),m,CARS);o.receiveShadow=true;o.frustumCulled=false;scene.add(o);return o;};
  const carParts=[carSet(std('#ffffff',{roughness:.35,metalness:.1}),block(1.25,.26,.62,0,.13),block(.6,.06,.5,-.06,.66)),carSet(M.carglass,block(.7,.28,.54,-.06,.39)),carSet(M.graphite,...[-.38,.38].flatMap(x=>[-.29,.29].map(z=>new THREE.CylinderGeometry(.13,.13,.1,12).rotateX(1.571).toNonIndexed().translate(x,.13,z)))),carSet(M.lamp,block(.04,.1,.5,.63,.2)),carSet(M.red,block(.04,.1,.5,-.63,.2))];
  const traffic=[...Array(CARS)].map((_,i)=>{const g=new THREE.Object3D();carParts[0].setColorAt(i,C(['#EDE9DF','#E84B26','#315B70','#A7B7A2','#3a3d38','#D4A45F'][i%6]));return i<13?{g,t:i/13,out:true}:{g,t:(i-13)/7};});
  const rail=new THREE.CatmullRomCurve3([...Array(48)].map((_,i)=>{const a=i/48*6.2832,c=Math.cos(a),s=Math.sin(a);return V(Math.sign(c)*Math.sqrt(Math.abs(c))*62,.12,Math.sign(s)*Math.sqrt(Math.abs(s))*38.6);}),true);
  const railGroup=new THREE.Group(); scene.add(railGroup);
  { const p=new Build(0,36.7); p.box('stone',0,0,0,21,.34,2.4).box('brass',0,.34,1.02,20.6,.02,.12,0,false).box('ivory',0,.34,-.75,6,1.7,.3).box('red',0,2.1,-.1,7,.12,1.9).box('wood',-6.4,.34,-.6,1.6,.3,.4).box('wood',6.4,.34,-.6,1.6,.3,.4); for(const x of [-3.1,3.1])p.cyl('graphite',x,.34,.6,.06,1.8); for(const x of [-9.4,9.4])p.cyl('graphite',x,.34,-.6,.05,1.9).box('blue',x,1.8,-.6,1.5,.42,.08); railGroup.add(p.done()); }
  for(const off of [-.42,.42]){const pts=rail.getSpacedPoints(300).map((p,i)=>{const d=rail.getTangentAt((i/300)%1);return V(p.x-d.z*off,.16,p.z+d.x*off)});mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,true),500,.055,5,true),M.steel,railGroup);}
  const sl=new THREE.InstancedMesh(box(.28,.1,1.5),M.wood,300);for(let i=0;i<300;i++){const p=rail.getPointAt(i/300),d=rail.getTangentAt(i/300);o3.position.copy(p).setY(.03);o3.rotation.set(0,Math.atan2(-d.z,d.x),0);o3.scale.setScalar(1);o3.updateMatrix();sl.setMatrixAt(i,o3.matrix);}sl.receiveShadow=true;railGroup.add(sl);
  const train=[...Array(6)].map(()=>new THREE.Object3D()), trainParts=[[box(3,1.15,1.05),std('#ffffff'),.3],[box(2.6,.4,1.08),M.window,.8],[box(2.8,.14,.9),M.graphite,1.45]].map(([g,m,y])=>{const o=new THREE.InstancedMesh(g.translate(0,y,0),m,6);o.receiveShadow=true;o.frustumCulled=false;railGroup.add(o);return o;}); train.forEach((_,i)=>trainParts[0].setColorAt(i,C(i?'#EDE9DF':'#E84B26')));
  const plane=new THREE.Group(); mesh(new THREE.CylinderGeometry(.24,.12,3,10).rotateZ(1.571),M.ivory,plane); mesh(box(.6,.06,4),M.ivory,plane,.1); mesh(box(.35,.05,1.4),M.red,plane,-1.3); mesh(box(.4,.6,.06),M.red,plane,-1.3,.1); scene.add(plane);

  // ---------- soft shadow where things meet the ground, one quad each
  const footN=feet.length/6, fg=new THREE.InstancedBufferGeometry(); fg.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,0,-1,-1,0,1,1,0,-1,1,0,1]),3)); fg.setIndex([0,1,2,2,1,3]);
  const fa=new Float32Array(footN*3), fb=new Float32Array(footN*3); for(let i=0;i<footN;i++){fa.set(feet.slice(i*6,i*6+3),i*3);fb.set(feet.slice(i*6+3,i*6+6),i*3);} fg.setAttribute('at',new THREE.InstancedBufferAttribute(fa,3)); fg.setAttribute('size',new THREE.InstancedBufferAttribute(fb,3)); fg.instanceCount=footN;
  const contact=new THREE.Mesh(fg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,vertexShader:'attribute vec3 at,size;varying vec2 p,h;varying float r;void main(){h=size.xy*.5;r=size.z;p=position.xz*(h+r);gl_Position=projectionMatrix*viewMatrix*vec4(at.x+p.x,at.y,at.z+p.y,1.);}',fragmentShader:'varying vec2 p,h;varying float r;void main(){float d=length(max(abs(p)-h,0.))/r;gl_FragColor=vec4(.13,.1,.06,.42*pow(max(0.,1.-d),2.2));}'})); contact.frustumCulled=false; scene.add(contact);

  // ---------- footprints on the paper
  const pg=new THREE.BufferGeometry(); pg.setAttribute('position',new THREE.Float32BufferAttribute(plan,3)); const planLines=new THREE.LineSegments(pg,draft); scene.add(planLines);

  // ---------- the city taken apart: under each decision sit an application, a model, a pipeline and the raw files
  const GAP=15, apart=new THREE.Group(), stackIds=Object.keys(STACKS), px=id=>at(id)[0]*.86, pz=id=>at(id)[1]*.7; apart.visible=false; scene.add(apart); let apartK=0;
  const gridTex=(()=>{const c=document.createElement('canvas');c.width=1056;c.height=736;const g=c.getContext('2d');g.fillStyle='#f3eee255';g.fillRect(0,0,1056,736);g.strokeStyle='#315b7066';for(let i=0;i<=66;i++){g.lineWidth=i%5?1:2;g.beginPath();g.moveTo(i*16,0);g.lineTo(i*16,736);if(i<=46){g.moveTo(0,i*16);g.lineTo(1056,i*16);}g.stroke();}g.lineWidth=6;g.strokeStyle='#242622';g.strokeRect(3,3,1050,730);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;})();
  const floorsBelow=[3,2,1,0].map(i=>{ const q=new Build(), s=new THREE.Mesh(new THREE.PlaneGeometry(132,92).rotateX(-Math.PI/2),std('#ffffff',{map:gridTex,transparent:true,side:THREE.DoubleSide,depthWrite:false}));
    for(const id of stackIds){const x=px(id),z=pz(id); q.cyl('stone',x,.02,z,5.4,.3,5.4,40);
      if(i===0) for(let j=0;j<11;j++)q.box(j%4?'paper':'ivory',x+Math.sin(j*2.4)*3.1,.35+j*.09,z+Math.cos(j*3.7)*2.6,2.2,.07,3,j*1.3,false);
      if(i===1) for(const o of [-1.6,0,1.6])q.rod('steel',V(x-4,1.4,z+o),V(x+1.2,1.4,z+o),.42).rod('brass',V(x+1.2,1.4,z+o),V(x+3.6,1.4,z),.3);
      if(i===2) for(let j=0;j<6;j++)q.box(j<4?'blue':'glass',x-3.4+j*1.36,.32,z,.95,[1.6,2.4,2.1,3.3,3.9,4.6][j],.95,0,false);
      if(i===3) q.box('graphite',x,.32,z,.5,1.2,.5,0,false).box('graphite',x,1.3,z,7,4.4,.35).box('paper',x,1.5,z+.2,6.5,4,.05,0,false).box('red',x-2,1.7,z+.25,.9,1.6,.04,0,false).box('blue',x-.7,1.7,z+.25,.9,2.5,.04,0,false).box('sage',x+.6,1.7,z+.25,.9,2,.04,0,false).box('brass',x+1.9,1.7,z+.25,.9,3.2,.04,0,false); }
    const g=q.done(); scene.remove(g); g.traverse(o=>{o.castShadow=o.receiveShadow=false;}); g.add(s); apart.add(g); g.userData.depth=4-i; return g; });
  const threads=stackIds.map(id=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,1,8).translate(0,-.5,0),new THREE.MeshBasicMaterial({color:'#315B70',toneMapped:false,transparent:true}));m.renderOrder=6;m.position.set(px(id),0,pz(id));apart.add(m);return m;});
  const tags=LAYERS.map((name,i)=>{const c=document.createElement('canvas');c.width=1200;c.height=260;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const m=new THREE.Mesh(new THREE.PlaneGeometry(34,7.37),new THREE.MeshBasicMaterial({map:t,transparent:true,toneMapped:false,depthTest:false}));m.renderOrder=9;apart.add(m);
    m.userData.say=text=>{const g=c.getContext('2d');g.fillStyle='#faf7ef';g.fillRect(0,0,1200,260);g.fillStyle=i===4?'#E84B26':'#315B70';g.fillRect(0,0,16,260);g.font='400 42px "DM Mono", monospace';g.fillText(name,50,64);g.fillStyle='#242622';g.font='600 50px "Schibsted Grotesk", system-ui, sans-serif';let L=[''];for(const w of text.split(' ')){const q=(L.at(-1)+' '+w).trim();if(g.measureText(q).width>1110&&L.at(-1))L.push(w);else L[L.length-1]=q;}L.slice(0,2).forEach((l,j)=>g.fillText(l,50,138+j*60));t.needsUpdate=true;};return m;});

  // ---------- anything that moves carries its own soft shadow, so the big shadow map is drawn only when the light or a building changes
  for(const g of [...jibs,...rotors,ali,plane,...cars]) g.traverse(o=>{o.castShadow=false;});
  const bc=document.createElement('canvas'); bc.width=bc.height=64; {const g=bc.getContext('2d'),q=g.createRadialGradient(32,32,6,32,32,32);q.addColorStop(0,'#1a1408ff');q.addColorStop(.45,'#1a140899');q.addColorStop(1,'#1a140800');g.fillStyle=q;g.fillRect(0,0,64,64);}
  const BLOBS=N+STROLL+CARS+train.length+1, blobs=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(bc),transparent:true,opacity:.42,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),BLOBS); blobs.frustumCulled=false; scene.add(blobs);
  let blobN=0; const blob=(x,y,z,w,d,ry=0)=>{o3.position.set(x,y,z);o3.rotation.set(0,ry,0);o3.scale.set(w,1,d);o3.updateMatrix();blobs.setMatrixAt(blobN++,o3.matrix);};

  // ---------- light follows the clock
  const sun=new THREE.DirectionalLight('#fff',3), sky=new THREE.HemisphereLight('#fff','#cbb693',1); sun.castShadow=true; sun.shadow.mapSize.setScalar(small?2048:4096); Object.assign(sun.shadow.camera,{left:-78,right:78,top:62,bottom:-62,near:20,far:330}); sun.shadow.bias=-.0004; sun.shadow.normalBias=.06; sun.shadow.radius=3; scene.add(sun,sun.target,sky);
  let night=0, hourNow=12, shade=1; function setHour(h){ hourNow=h; shade=Math.max(shade,2);
    const e=Math.sin((h-6)/12*Math.PI), day=clamp((e+.12)/.42), low=1-clamp(e/.55); night=1-day;
    const a=(h-6)/12*Math.PI, dx=day>.02?Math.cos(a)*105:-60; sun.position.set(dx,mix(78,34+Math.max(e,0)*62,day),mix(40,58,day));
    sun.color.set('#86a6e0').lerp(C('#ffd7a6').lerp(C('#fff6e8'),1-low),day); sun.intensity=mix(.75,3,day); sky.color.set('#4a68a0').lerp(C('#fdf9f0'),day); sky.groundColor.set('#2b2f3d').lerp(C('#d8c5a4'),day); sky.intensity=mix(.55,.8,day); scene.environmentIntensity=mix(.12,.36,day);
    M.window.emissiveIntensity=night*2.1; M.screen.emissiveIntensity=night*1.3; M.pane.emissiveIntensity=handed?night*2.1:0; pool.material.opacity=night*.8; M.lamp.emissiveIntensity=night*3; M.glass.emissiveIntensity=.16+night*.75; renderer.toneMappingExposure=mix(1.05,1,day); return night; }

  // ---------- camera
  const ctl=new OrbitControls(camera,canvas); Object.assign(ctl,{enableDamping:true,dampingFactor:.06,minDistance:14,maxDistance:480,maxPolarAngle:1.42,minPolarAngle:.05,screenSpacePanning:false,zoomSpeed:.7}); ctl.enabled=false;
  let sharp=1,slow=false; // lowered when frames take too long
  let W=1,H=1,shift=[0,0],shiftTo=[0,0],fly=null; const wide=()=>Math.max(1,Math.min(2.05,1.5/(W/H)));
  const home=()=>({p:V(0,38*wide()**.6,116*wide()),t:V(0,0,W/H<.8?2:-3)}), top=()=>({p:V(0,118*wide(),.1),t:V(0,0,0)});
  function go(to,ms=1700){ if(still)ms=0; fly={a:{p:camera.position.clone(),t:ctl.target.clone()},b:to,s:performance.now(),ms}; if(!ms)step(performance.now()); }
  function step(now){ if(fly){const k=fly.ms?inOut((now-fly.s)/fly.ms):1; camera.position.lerpVectors(fly.a.p,fly.b.p,k); if(fly.ms)camera.position.y+=Math.sin(k*Math.PI)*6*(fly.b.lift??1); ctl.target.lerpVectors(fly.a.t,fly.b.t,k); camera.lookAt(ctl.target); if(k>=1)fly=null;} }
  function resize(){ W=canvas.clientWidth; H=canvas.clientHeight; if(!W||!H)return; renderer.setPixelRatio(Math.min(devicePixelRatio,small?1.5:1.75)*sharp); renderer.setSize(W,H,false); camera.aspect=W/H; lens(); if(!focus&&!fly&&!intro&&!roamed)go(home(),0); }
  function lens(){ if(Math.abs(shift[0])+Math.abs(shift[1])<.5)camera.clearViewOffset(); else camera.setViewOffset(W,H,shift[0],shift[1],W,H); camera.updateProjectionMatrix(); }
  let focus=null, roamed=false; ctl.addEventListener('start',()=>{roamed=true;fly=null;});

  // ---------- state the interface can change
  const S={flow:1,build:1,crane:1,crowd:1,segment:0,apart:null,economy:null,story:null,blue:false,paused:false}; let shown=1;
  let handed=false; const setFloors=p=>{floors.forEach((f,i)=>{f.visible=p>=.12+i*.07;f.userData.skin.visible=p>=.5+i*.06;}); roof.visible=p>=.84; jibs.forEach((j,i)=>j.parent.visible=p>=.06+i*.04&&p<.9+i*.02); works.visible=p>=.03&&p<.96; garden.visible=handed=p>=.96; setHour(hourNow);};
  const setPower=(y,up=1)=>pylons.forEach((p,i)=>{const v=Object.values(POWER)[i][y];p.userData.to=v==null?0:(1.2+v*.062)*up;});
  const setForecast=k=>forecast.forEach((m,i)=>m.userData.to=(k<0?mix(FORECAST[i][2],FORECAST[i][1],-k):mix(FORECAST[i][2],FORECAST[i][3],k))*.95); setForecast(0); setFloors(BUILT); setPower(7);
  const wire=new THREE.MeshBasicMaterial({color:'#dfe9ee',wireframe:true,transparent:true,opacity:.32});

  // ---------- opening: draw the plan, tilt, let it rise
  let intro=still?0:performance.now(); const order=['plaza','university','startup','observatory','market','factory','studio','property','finance','track','grid'];
  const extras=[lamps,pool,contact,bystanders,railGroup,crowns,trunks,ali,plane,walkers,...carParts];
  function rise(t){ const n=plan.length/3; pg.setDrawRange(0,Math.floor(ease(t/2.1)*n/2)*2); order.forEach((id,i)=>{const k=ease((t-2-i*.17)/1.5);district[id].scale.y=Math.max(.0001,k);district[id].visible=k>.001;}); const k=ease((t-3.2)/1.4); extras.forEach(e=>e.visible=k>.01); placeTrees(k); }
  if(intro){camera.position.copy(top().p);camera.lookAt(0,0,0);rise(0);} else {rise(99);settle();}
  let onIntro=()=>{}; const endIntro=()=>{ if(!intro)return; intro=0; rise(99); settle(); ctl.enabled=true; onIntro(); };

  const clockTick={last:performance.now(),t:0,frames:0,ms:16}; const phase={rot:0,belt:0,jib:0,race:0}; const tmp=V(0,0,0), col=C('#fff'), cc=CLUSTERS.map(c=>C(c[3])), base=['#f4efe3','#d9cdb4','#8fa3ad','#c98f6b'].map(C);
  let tick=0; renderer.shadowMap.autoUpdate=false;
  const STOP=.274, rt={q:still?STOP:.17,v:.0085,wait:0};
  let onFrame=()=>{};
  function frame(now){
    requestAnimationFrame(frame); if(document.hidden||!W)return; const dt=clamp((now-clockTick.last)/1000,0,.05); /* a slow start can hand the first frame an older timestamp */ clockTick.last=now; clockTick.ms=mix(clockTick.ms,dt*1000,.05);
    if(intro){ const t=Math.max(0,now-intro)/480; rise(t); const k=inOut((t-1.7)/2.9),a=top(),h=home(); camera.position.lerpVectors(a.p,h.p,k); ctl.target.lerpVectors(a.t,h.t,k); camera.lookAt(ctl.target); if(t>5.1)endIntro(); }
    else { step(now); if(!fly)ctl.update(); }
    if(Math.abs(shift[0]-shiftTo[0])+Math.abs(shift[1]-shiftTo[1])>.4){const q=still?1:.09;shift[0]=mix(shift[0],shiftTo[0],q);shift[1]=mix(shift[1],shiftTo[1],q);lens();}
    const run=S.paused||still?0:dt; clockTick.t+=run; const t=clockTick.t;
    phase.rot+=run*1.5; rotors.forEach((r,i)=>r.rotation.z=phase.rot*(1+i*.13)); phase.jib+=run*S.crane; jibs[0].rotation.y=Math.sin(phase.jib*.5)*1.3+.5; jibs[1].rotation.y=Math.sin(phase.jib*.4+2)*1.2+2.6;
    forecast.forEach(m=>m.scale.y=mix(m.scale.y,m.userData.to,still?1:.12));
    let moved=false; pylons.forEach(p=>{const u=p.userData;if(Math.abs(u.h-u.to)>.005||!u.init){u.init=1;u.h=still||!u.to?u.to:mix(u.h,u.to,.1);p.visible=u.h>.3;u.legs.scale.y=Math.max(.01,u.h);u.arm.position.y=u.h-.35;moved=true;}}); if(moved){setWires();shade=Math.max(shade,2);} blobN=0;
    phase.belt+=run*.075*S.flow; phase.smoke=(phase.smoke||0)+run*.16;
    for(let i=0;i<12;i++){const q=(i/12+phase.smoke)%1,c=i%2;o3.position.set((c?8.4:7)+q*.5,(c?5.9:7.6)+q*3.6,(c?-3:-4.6)-q*q*3.4);o3.rotation.set(q*2,i,0);o3.scale.setScalar(Math.max(.001,Math.sin(q*Math.PI)*(.5+q)*(S.flow>.2?S.flow:0)));o3.updateMatrix();smoke.setMatrixAt(i,o3.matrix);} smoke.instanceMatrix.needsUpdate=true;
    for(let i=0;i<6;i++){o3.position.set(-8.2+(i%3)*1.05,i<3?.3:.92,6.1+(i<3?0:.05));o3.rotation.set(0,i*.12,0);o3.scale.setScalar(i<Math.round(S.flow*6)?1:.001);o3.updateMatrix();stock.setMatrixAt(i,o3.matrix);} stock.instanceMatrix.needsUpdate=true;
    const st=S.story==null?null:STORY[S.story], q9=still?1:.1; if(st)S.flow=mix(S.flow,st.flow,still?1:.04);
    lid.position.y=st?(still?16:Math.min(16,lid.position.y+dt*(3+lid.position.y*2.4))):(still?0:lid.position.y<.02?0:lid.position.y*(1-Math.min(1,dt*3.4))); lid.visible=lid.position.y<15.5;
    agent.visible=!st||!!st.agent; if(st?.agent)agent.position.lerp(tmp.set(...st.agent),q9*.6); halo.rotation.set(1.2+Math.sin(now*.0013)*.3,now*.0011,0);
    cards.forEach((c,i)=>{const on=st?.cards,u=c.userData; if(on)u.say(...on[i]); const s=mix(c.scale.x,on?1:.001,q9); c.scale.setScalar(s); c.position.set(mix(-1.5,u.x,s),mix(1.6,2.9,s),mix(-1.35,-4.6,s)); c.quaternion.copy(camera.quaternion); c.visible=s>.02;});
    links.forEach((l,i)=>{const u=l.userData; u.k=mix(u.k||0,st?.links?1:0,still?1:.05); l.geometry.setDrawRange(0,Math.floor(u.k*u.n/36)*36); l.visible=u.k>.02;});
    if(lid.position.y>0||st)crew.forEach((p,i)=>{const sit=st&&(p.row===0&&st.table||p.row===1&&st.table===2),gx=sit?-3+p.r*1.5:p.h[0],gz=sit?(p.row?-.42:-2.28):p.h[1],dx=gx-p.x,dz=gz-p.z,l=Math.hypot(dx,dz),v=Math.min(l,still?99:dt*2.6);if(l>.001){p.x+=dx/l*v;p.z+=dz/l*v;} o3.position.set(p.x,.37+(l>.1&&!still?Math.abs(Math.sin(now*.011+i))*.07:0),p.z);o3.rotation.set(0,0,0);o3.scale.setScalar(1);o3.updateMatrix();staff.setMatrixAt(i,o3.matrix);}); staff.visible=lid.position.y>0||!!st; staff.instanceMatrix.needsUpdate=true;
    const eco=S.economy; kept.visible=taken.visible=eco?.show==='fee'; papers.forEach((o,i)=>o.visible=eco?.show==='auto'&&i<Math.round(eco.wait)); if(eco)for(const [o,h] of [[kept,eco.kept*.12],[taken,eco.fee*.12]])o.scale.y=Math.max(.02,mix(o.scale.y,h,still?1:.12));
    for(let i=0;i<9;i++){const q=(i/9+phase.belt)%1;o3.position.set(-8.3+q*15.6,.91,3.2);o3.rotation.set(0,0,0);o3.scale.setScalar((i*4%9)/9<S.flow+.02?Math.min(1,q*14,(1-q)*14)+.001:.001);o3.updateMatrix();crates.setMatrixAt(i,o3.matrix);} crates.instanceMatrix.needsUpdate=true;
    const bad=S.flow<.6; beacon.material.color.set(bad?'#E84B26':'#A7B7A2'); beacon.material.emissive.set(bad?'#e02a00':'#7fa07a'); beacon.material.emissiveIntensity=bad?.35+Math.sin(now*.008)*.25:.2;
    shown=mix(shown,S.crowd,.06); folk.forEach((f,i)=>{ if(S.segment){f.tx=f.hx;f.tz=f.hz;} else if(Math.hypot(f.tx-f.x,f.tz-f.z)<.2){f.tx=rnd()*15-7.5;f.tz=rnd()*11-3.6;} for(const [x,z,r] of blocks){if(r>1.5&&!kept.visible)continue;const a=f.x-x,c=f.z-z,q=Math.hypot(a,c)||1;if(q<r){f.x=x+a/q*r;f.z=z+c/q*r;}} const dx=f.tx-f.x,dz=f.tz-f.z,l=Math.hypot(dx,dz); if(l>.03){const v=Math.min(l,(still?99:run*(S.segment?5:f.s)));f.x+=dx/l*v;f.z+=dz/l*v;}
      const gone=((i*37)%N)/N>=shown; o3.position.set(f.x,.27+(l>.1&&!still?Math.abs(Math.sin(t*7+f.p))*.05:0),f.z);o3.rotation.set(0,0,0);o3.scale.setScalar(gone?.001:1);o3.updateMatrix();crowd.setMatrixAt(i,o3.matrix); if(!gone)blob(f.x+at('market')[0]+.1,.265,f.z+at('market')[1]+.05,.62,.5); crowd.setColorAt(i,col.copy(S.segment?cc[f.k]:base[i%4])); }); crowd.instanceMatrix.needsUpdate=true; crowd.instanceColor.needsUpdate=true;
    traffic.forEach(c=>{ if(c.out){c.t=(c.t+run*1.5/routeLen)%1;const d=route.getTangentAt(c.t);c.g.position.copy(route.getPointAt(c.t));c.g.rotation.y=Math.atan2(-d.z,d.x);return;} c.t+=run*.015;const a=c.t*6.2832;c.g.position.set(Math.cos(a)*18.25,.03,Math.sin(a)*11.75);c.g.rotation.y=Math.atan2(-Math.cos(a)*11.75,-Math.sin(a)*18.25);});
    traffic.forEach((c,i)=>{blob(c.g.position.x+.08,.035,c.g.position.z+.05,1.75,1.05,c.g.rotation.y);c.g.updateMatrix();carParts.forEach(m=>m.setMatrixAt(i,c.g.matrix));}); carParts.forEach(m=>m.instanceMatrix.needsUpdate=true);
    // people stroll between the plaza and the ring, on the four short roads cars don't use
    for(let i=0;i<STROLL;i++){const arm=i%4,far=arm%2?3.1:8.6,s=(t*(.55+(i%5)*.07)+i*3.7)%(far*2),out=s<far,r=7.3+(out?s:far*2-s),side=(out?1:-1)*(.45+(i%3)*.22),[x,z]=[[r,side],[-side,r],[-r,-side],[side,-r]][arm];o3.position.set(x,.03+(still?0:Math.abs(Math.sin(t*6+i))*.05),z);o3.rotation.set(0,0,0);o3.scale.setScalar(.9);o3.updateMatrix();walkers.setMatrixAt(i,o3.matrix);blob(x+.08,.035,z+.04,.6,.5);} walkers.instanceMatrix.needsUpdate=true;
    // the train brakes into the station, waits, and pulls away
    if(rt.wait>0)rt.wait-=run; else if(run){const left=(STOP-rt.q+1)%1; rt.v=Math.min(.0085,rt.v+run*.0022,Math.sqrt(.0036*left)+.0003); if(rt.v*run>=left&&left<.01){rt.q=STOP+1e-5;rt.v=0;rt.wait=9;}else rt.q=(rt.q+rt.v*run)%1;}
    const aboard=rt.wait>0&&rt.wait<6?1:rt.q>.6&&rt.q<.9?0:null; if(aboard!=null&&run){let n=0;cast.forEach((c,i)=>{if(c[4]!=='station')return;const go=aboard?clamp((6-rt.wait)*1.1-n):1;n++;c.s=aboard?1-go:Math.min(1,(c.s??1)+run*.8);o3.position.set(c[0],c[1],c[2]+(aboard?go*1.3:0));o3.rotation.set(0,0,0);o3.scale.setScalar(Math.max(.001,c.s));o3.updateMatrix();bystanders.setMatrixAt(i,o3.matrix);});bystanders.instanceMatrix.needsUpdate=true;}
    apartK=still?(S.apart?1:0):mix(apartK,S.apart?1:0,Math.min(1,dt*2.6)); if(!S.apart&&apartK<.004)apartK=0; apart.visible=apartK>0; tableTop.position.y=-GAP*4.25*apartK;
    if(apart.visible){floorsBelow.forEach(g=>{g.position.y=-GAP*g.userData.depth*apartK;}); threads.forEach((m,i)=>{const sel=stackIds[i]===S.apart;m.scale.set(sel?2.6:1,GAP*4*apartK,sel?2.6:1);m.material.color.set(sel?'#E84B26':'#315B70');});
      const sx=px(S.apart||stackIds[0]),tx=sx+(sx>0?-27:27),tz=pz(S.apart||stackIds[0]); tags.forEach((m,i)=>{const y=i===4?17:-GAP*(4-i)*apartK+4.6; m.visible=W>=760;m.position.set(mix(m.position.x,tx,still?1:.12),y,tz+8);m.quaternion.copy(camera.quaternion);m.material.opacity=clamp(apartK*2-1);});}
    if(print.on){print.k=still?1:Math.min(1,print.k+dt*.75);cv.position.z=3.2+print.k*1.05;cv.position.y=1.3-Math.max(0,print.k-.7)*.25;cv.rotation.x=Math.max(0,print.k-.7)*.6;}
    if(desk.k<1){desk.k=still?1:Math.min(1,desk.k+dt*.3);drawDesk();}
    train.forEach((g,i)=>{const q=(rt.q-i*.0096+1)%1,p=rail.getPointAt(q),d=rail.getTangentAt(q);g.position.set(p.x,.08,p.z);g.rotation.y=Math.atan2(-d.z,d.x);blob(p.x,.045,p.z,4,2.3,g.rotation.y);g.updateMatrix();trainParts.forEach(m=>m.setMatrixAt(i,g.matrix));}); trainParts.forEach(m=>m.instanceMatrix.needsUpdate=true);
    phase.race+=run*.075; cars.forEach((c,i)=>{const q=(phase.race-i*.035+1)%1,p=line.getPointAt(q),d=line.getTangentAt(q);c.position.set(p.x,.3,p.z);c.rotation.y=Math.atan2(-d.z,d.x);});
    const pa=t*.09+2.4; plane.position.set(Math.cos(pa)*54,25+Math.sin(pa*2),Math.sin(pa)*30-10); plane.rotation.set(.22,Math.atan2(-Math.cos(pa)*30,-Math.sin(pa)*54),0,'YXZ');
    ali.position.lerp(aliTo,still?1:.07); ali.position.y=aliTo.y+(tmp.copy(aliTo).sub(ali.position).setY(0).length()>.4?Math.abs(Math.sin(now*.012))*.35:0);
    blob(ali.position.x+.06,aliTo.y+.02,ali.position.z+.05,.7,.6); blobs.count=blobN; blobs.instanceMatrix.needsUpdate=true; blobs.visible=!S.blue&&!intro;
    if(intro||lid.position.y>0&&lid.position.y<15.5)shade=Math.max(shade,2); if(!(++tick%3)&&shade>0||still){shade--;renderer.shadowMap.needsUpdate=true;}
    if(!intro&&!still&&!(tick%90)&&clockTick.ms>26&&sharp>.55&&document.hasFocus()){sharp-=.15;slow=true;resize();}
    renderer.render(scene,camera); onFrame();
  }
  const pins=DISTRICTS.map(d=>({id:d.id,v:V(d.at[0],{finance:15.5,property:13.5,grid:10,factory:8,market:5.2,startup:5,observatory:9.5,university:9,track:3,studio:5.6,plaza:10.4}[d.id],d.at[1])}));
  const hits=DISTRICTS.map(d=>{const[w,h,l]={finance:[34,13,20],property:[31,12,20],grid:[22,9,34],factory:[19,7,15],market:[19,4,19],startup:[13,4,10],observatory:[14,8,12],university:[18,7,10],track:[24,2,13],studio:[6.4,4.6,8.6],plaza:[11,9,11]}[d.id],m=new THREE.Mesh(new THREE.BoxGeometry(w,h,l));m.position.set(d.at[0],h/2,d.at[1]+(d.id==='finance'||d.id==='property'?4:0));m.updateMatrixWorld();m.userData.id=d.id;return m;});
  const ray=new THREE.Raycaster(), ndc=new THREE.Vector2();
  resize(); new ResizeObserver(resize).observe(canvas); if(still){go(home(),0);ctl.enabled=true;}
  // shaders are prepared in the background, so the page stays responsive until the first frame
  Promise.all([inked,Promise.race([renderer.compileAsync(scene,camera),new Promise(r=>setTimeout(r,4000))])]).catch(()=>{}).then(()=>{ if(intro)intro=performance.now(); clockTick.last=performance.now(); performance.mark('city'); requestAnimationFrame(frame); });

  return { S,setHour,setFloors,setPower,setForecast,skip:endIntro,
    set onIntro(f){onIntro=f}, set onFrame(f){onFrame=f},
    get introRunning(){return !!intro}, get flying(){return !!fly},
    project(){ return pins.map(p=>{tmp.copy(p.v).project(camera);return{id:p.id,x:(tmp.x+1)/2*W,y:(1-tmp.y)/2*H,z:tmp.z,on:(p.id!=='factory'||S.story==null)&&tmp.z<1&&Math.abs(tmp.x)<1&&Math.abs(tmp.y)<1};}); },
    pick(x,y){ ndc.set(x/W*2-1,1-y/H*2); ray.setFromCamera(ndc,camera); return ray.intersectObjects(hits)[0]?.object.userData.id; },
    visit(id,dx=0){ endIntro(); focus=id; const d=DISTRICTS.find(q=>q.id===id),k=W<760?(id==='finance'||id==='property'?2.1:1.5):Math.max(1,1.25/((W-440)/H)),[x,z]=[d.at[0]+dx,d.at[1]]; go({p:V(x+d.view[0]*k,d.view[1]*k+2,z+d.view[2]*k),t:V(x,id==='finance'||id==='property'?4:2,z+(id==='finance'||id==='property'?2:0))}); aliTo.set(d.spot[0],id==='plaza'?.28:id==='track'?.26:.05,d.spot[1]); },
    look(id,p,t){ const [x,z]=DISTRICTS.find(q=>q.id===id).at,k=W<760?2.9:Math.max(1.12,1.72/((W-440)/H)); go({p:V(x+t[0]+(p[0]-t[0])*k,t[1]+(p[1]-t[1])*k,z+t[2]+(p[2]-t[2])*k),t:V(x+t[0],t[1],z+t[2]),lift:.3},1500); },
    get trainIn(){return rt.wait>0},
    takeApart(id){ endIntro(); focus=id&&'apart'; const first=!S.apart; S.apart=id; if(!id)return; STACKS[id][1].forEach((t,i)=>tags[i].userData.say(t)); if(first){const k=W<760?2.1:Math.max(1,1.15/((W-440)/H)); go({p:V(48*k,54*k,222*k),t:V(0,-25,0),lift:.6},2200);} },
    print(){ print.k=0; print.on=true; },
    sketch(steps){ desk.steps=steps; desk.k=steps?0:1; if(!steps)drawDesk(); },
    home(far=1){ endIntro(); focus=null; roamed=false; const h=home(); h.p.multiplyScalar(far); go(h); aliTo.set(2.6,.28,3.4); },
    offset(x,y){ shiftTo=[x,y]; },
    blueprint(v){ S.blue=v; scene.overrideMaterial=v?wire:null; renderer.shadowMap.enabled=!v; sheet.visible=contact.visible=!v; },
    stats(){ return{lines:renderer.info.render.lines,calls:renderer.info.render.calls,fps:Math.round(1000/clockTick.ms)}; }
  };
}
