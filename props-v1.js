/* Striker Run 3D - props prosedural v1 (Three.js r128)
   Rintangan, penghalang, maskot, bola & serangan bos, kit stadion, dan 4 suasana.
   Ukuran dan hitbox mengikuti game; file ini hanya mengganti tampilan. */
(function(){
'use strict';
const BASE_URL=((document.currentScript&&document.currentScript.src)||'').replace(/[^\/]*(\?.*)?$/,'');
let A,T,made={},okInstall=false;
const GEO={},TEX={},P2=Math.PI*2,V3=THREE.Vector3;
const QL=()=>A.QL(),seg=()=>[8,8,12,16][QL()];
const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(1234);

/* ---------- material ---------- */
const VM=new THREE.MeshLambertMaterial({vertexColors:true});
const VD=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
const VU=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
const basic=o=>new THREE.MeshBasicMaterial(Object.assign({transparent:true,depthWrite:false},o));
const add=o=>basic(Object.assign({side:THREE.DoubleSide},o));   // tembus pandang biasa (warna tetap jelas di rumput terang)
const night=o=>add(Object.assign({blending:THREE.AdditiveBlending},o));

/* ---------- geometri dasar ---------- */
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
const cyl=(a,b,h,n,open)=>new THREE.CylinderGeometry(a,b,h,n||seg(),1,!!open);
const sph=(r,n)=>new THREE.SphereGeometry(r,n||seg(),Math.max(6,(n||seg())-4));
const cone=(r,h,n)=>new THREE.ConeGeometry(r,h,n||seg());
const tor=(r,t,a,b)=>new THREE.TorusGeometry(r,t,a||6,b||seg()+4);
const _o=new THREE.Object3D(),_c=new THREE.Color();
function kit(){
  const P=[],N=[],C=[];
  const k={
    // tambah(geo, warna, [x,y,z], [sx,sy,sz], [rx,ry,rz])
    a(g,c,p,s,r){
      _o.position.set(0,0,0);_o.scale.set(1,1,1);_o.rotation.set(0,0,0);
      if(p)_o.position.set(p[0],p[1],p[2]);if(s)_o.scale.set(s[0],s[1],s[2]);if(r)_o.rotation.set(r[0],r[1],r[2]);
      _o.updateMatrix();const n=g.index?g.toNonIndexed():g.clone();n.applyMatrix4(_o.matrix);
      const q=n.attributes.position.array,m=n.attributes.normal.array;_c.set(c);
      for(let i=0;i<q.length;i++){P.push(q[i]);N.push(m[i]);}
      for(let i=0;i<q.length/3;i++)C.push(_c.r,_c.g,_c.b);return k;
    },
    // batang di antara dua titik
    rod(c,a,b,r,n){
      const d=new V3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),l=d.length(),q=new THREE.Quaternion().setFromUnitVectors(new V3(0,1,0),d.normalize()),e=new THREE.Euler().setFromQuaternion(q);
      return k.a(cyl(r,r,l,n||6),c,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],0,[e.x,e.y,e.z]);
    },
    // segitiga / segi-n datar dari titik
    poly(c,pts){
      _c.set(c);
      for(let i=1;i<pts.length-1;i++){
        const a=new V3(...pts[0]),b=new V3(...pts[i]),d=new V3(...pts[i+1]),n=b.clone().sub(a).cross(d.clone().sub(a)).normalize();
        [a,b,d].forEach(v=>{P.push(v.x,v.y,v.z);N.push(n.x,n.y,n.z);C.push(_c.r,_c.g,_c.b);});
      }
      return k;
    },
    geo(){
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.computeBoundingSphere();return g;
    }
  };
  return k;
}
// geometri gabungan disimpan per jenis & kualitas supaya hemat memori
const cached=(key,fn)=>GEO[key+QL()]||(GEO[key+QL()]=(()=>{const k=kit();fn(k);return k.geo();})());
const mesh=(key,fn,mat)=>new THREE.Mesh(cached(key,fn),mat||VM);
const grp=(...c)=>{const g=new THREE.Group();c.forEach(o=>o&&g.add(o));return g;};

/* ---------- tekstur kanvas ---------- */
function tex(key,w,h,fn,o){
  if(TEX[key])return TEX[key];
  const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);if(o&&o.wrap)t.wrapS=t.wrapT=THREE.RepeatWrapping;return TEX[key]=t;
}
const circ=(g,x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,P2);g.fill();};
const glowTex=()=>tex('glow',64,64,g=>{const r=g.createRadialGradient(32,32,2,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.4,'rgba(255,255,255,.45)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);});
const sprite=(c,s,op,light)=>{const m=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color:c,transparent:true,opacity:op===undefined?.8:op,blending:light?THREE.AdditiveBlending:THREE.NormalBlending,depthWrite:false}));m.scale.set(s,s,1);return m;};
const anim=(m,fn)=>{m.frustumCulled=false;m.onBeforeRender=()=>fn(performance.now()/1000,m);return m;};

/* =====================================================================
   1. RINTANGAN LAPANGAN
   ===================================================================== */
function blobPts(r,sx,sz,ph,y,n){
  const p=[];for(let i=0;i<n;i++){const a=i/n*P2,k=r*(1+.13*Math.sin(3*a+ph)+.08*Math.sin(5*a+ph*2));p.push([Math.cos(a)*k*sx,y,-Math.sin(a)*k*sz]);}return p;
}
const blobFan=(k,c,r,sx,sz,ph,y,cx,cz)=>{const p=blobPts(r,sx,sz,ph,y,28);for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];k.poly(c,[[cx||0,y,cz||0],[a[0]+(cx||0),y,a[2]+(cz||0)],[b[0]+(cx||0),y,b[2]+(cz||0)]]);}};
function tufts(k,list,c){list.forEach(([x,z,s])=>{for(let i=-1;i<=1;i++)k.a(cone(.025*s,.16*s,5),c,[x+i*.045*s,.07*s,z],0,[0,0,-i*.4]);});}
const flat=(k,c,x,y,z,r,sx,sz)=>k.a(sph(r,10),c,[x,y,z],[sx||1,.35,sz||1]);

made.cone=()=>grp(mesh('cone',k=>{
  const O=0xf26a1b,W=0xf6efe6,D=0xc94f0e,y0=.09,rad=y=>.3-(y-y0)/.81*.23;
  k.a(box(.8,.07,.8),O,[0,.045,0]).a(box(.72,.03,.72),0xff8a3d,[0,.09,0]);
  [[y0,.3,O],[.3,.46,W],[.46,.58,O],[.58,.71,W],[.71,.9,O]].forEach(([a,b,c])=>k.a(cyl(rad(b),rad(a),b-a,seg()+4,true),c,[0,(a+b)/2,0]));
  k.a(tor(.07,.018),D,[0,.9,0],0,[Math.PI/2,0,0]).a(cyl(.055,.055,.01),0x3a1703,[0,.895,0]);
  k.poly(0x8a3606,[[.12,.34,.232],[.17,.43,.188],[.105,.4,.226]]);
  [[-.34,.34],[.33,-.35]].forEach(([x,z])=>k.a(box(.09,.01,.05),D,[x,.108,z],0,[0,.6,0]));
}));

made.puddle=()=>{
  const g=grp(mesh('puddle',k=>{
    blobFan(k,0x67b84a,1.18,1,1.25,1,.012);blobFan(k,0x2f6fae,1.02,1,1.26,1,.022);blobFan(k,0x4fa3dd,.88,1,1.24,1.3,.028);
    blobFan(k,0x8fd0f5,.45,1,1,2.4,.033,-.15,-.3);
    [[-1.05,.75,.13],[.95,.95,.08],[1.1,-.35,.06],[-.6,-1.35,.07]].forEach(([x,z,r])=>flat(k,0x8fd0f5,x,.04,z,r));
    tufts(k,[[-1.08,-.4,1.1],[1.05,.3,1],[.35,-1.38,.9],[-.35,1.4,1],[.75,1.15,.8]],0x3f8f2e);
  },VD));
  const rip=mesh('ripple',k=>{[[.16,.012],[.3,.01]].forEach(([r,t])=>k.a(tor(r,t,4,24),0xe8f8ff,[0,0,0],0,[Math.PI/2,0,0]));k.a(box(.34,.005,.035),0xffffff,[-.4,0,-.45],0,[0,.5,0]);},VU);
  rip.position.set(.1,.04,.1);g.add(anim(rip,(t,m)=>{const s=1+.08*Math.sin(t*3);m.scale.set(s,1,s);}));return g;
};

made.mud=()=>grp(mesh('mud',k=>{
  blobFan(k,0x7a5230,1.08,1,1.33,.4,.03);blobFan(k,0x5a3a20,.82,1,1.3,2,.037);blobFan(k,0x9a6c42,.25,1.4,1,1,.042,-.3,.6);
  for(let i=0;i<9;i++){const z=-.9+i*.22;[-.3,.32].forEach(x=>{[-1,1].forEach(s=>k.a(box(.2,.025,.06),0x3b2413,[x+s*.08,.05,z+(x>0?.08:0)],0,[0,s*.45,0]));});}
  [[-1,.5,.14],[.98,-.6,.16],[.9,.9,.1],[-.85,-.9,.11],[-.2,1.42,.09],[.4,-1.4,.12]].forEach(([x,z,r])=>flat(k,0x6b4526,x,.045,z,r));
  [[.75,-1.05],[-.9,.15],[.2,-1.25]].forEach(([x,z])=>{for(let i=0;i<3;i++)k.a(sph(.05-i*.012,8),0x5a3a20,[x+i*.07,.12+i*.09,z-i*.04],[1,1.5,1]);});
  tufts(k,[[-1.12,-.25,1],[1.08,.35,.9],[.15,1.48,.8]],0x3f8f2e);
},VD));

made.grass=()=>{
  const g=grp(mesh('wetgrass',k=>{
    blobFan(k,0x7a5230,1.14,1,1.3,3,.012);blobFan(k,0x6cbc3a,1.05,1,1.3,3,.035);
    const n=[0,60,110,170][QL()];
    for(let i=0;i<n;i++){const a=rnd()*P2,r=Math.sqrt(rnd())*.98,x=Math.cos(a)*r,z=Math.sin(a)*r*1.3;
      k.a(cone(.025,.08+rnd()*.07,4),[0x66b52c,0x9fd64e,0x4a9a24][i%3],[x,.07,z],0,[(rnd()-.5)*.6,0,(rnd()-.5)*.6]);}
  },VD));
  const w=mesh('wetshine',k=>{
    [[-.2,-.35,.16,1.3],[.3,.25,.11,1],[.05,.7,.07,.7],[-.5,.45,.06,.5]].forEach(([x,z,r,l])=>k.a(sph(r,10),0xd6fff0,[x,.12,z],[1,.12,l/r*.45],[0,.45,0]));
    [[-.7,-.2],[.6,-.6],[.55,.75],[-.3,1]].forEach(([x,z])=>k.a(sph(.06,8),0xdff6ff,[x,.15,z],[1,.7,1]));
  },basic({vertexColors:true,opacity:.72}));
  g.add(w);return g;
};

made.flare=()=>{
  const g=grp(mesh('flare',k=>{
    k.a(cyl(.075,.075,.4),0xc62828,[0,.24,0]).a(cyl(.088,.088,.07),0x8a8f98,[0,.46,0]).a(cyl(.088,.088,.06),0x5a606b,[0,.04,0]);
    k.a(cyl(.078,.078,.05),0xf4d35e,[0,.2,0]).a(box(.02,.3,.01),0xff8a80,[-.03,.25,.075]);
  }));
  const fl=mesh('flame',k=>{k.a(cone(.17,.42),0xff6a00,[0,.04,0]).a(cone(.1,.3),0xffd23f,[0,-.01,.02]).a(sph(.08),0xffffff,[0,-.1,.03]);
    for(let i=0;i<6;i++){const a=i/6*P2;k.a(cone(.025,.16,4),0xffa000,[Math.cos(a)*.16,-.06,Math.sin(a)*.16],0,[Math.sin(a)*1.1,0,-Math.cos(a)*1.1]);}},VU);
  fl.position.y=.68;g.add(fl);g.userData.fl=fl;
  const halo=sprite(0xff3b1f,1.2,.7);halo.position.y=.62;g.add(halo);
  const sm=mesh('smoke',k=>{
    [[0,.95,.2],[.14,1.15,.26],[-.1,1.38,.33],[.22,1.58,.38],[-.22,1.72,.36],[.08,1.92,.48],[.38,2.08,.36],[-.3,2.18,.38],[.04,2.4,.4]]
      .forEach(([x,y,r],i)=>k.a(sph(r,10),[0xe0403a,0xf0655c,0xc93232][i%3],[x,y,(i%2-.5)*.18]));
  },new THREE.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.72,depthWrite:false,emissive:0x3a0505}));
  g.add(anim(sm,(t,m)=>{m.position.x=Math.sin(t*2.3)*.08;m.rotation.y=Math.sin(t*1.4)*.35;const s=1+.05*Math.sin(t*5);m.scale.set(s,1,s);}));
  return g;
};

made.bottle=()=>{
  const prof=[[0,-.28],[.1,-.28],[.122,-.22],[.104,-.15],[.122,-.09],[.122,.09],[.1,.16],[.046,.22],[.046,.26],[0,.26]].map(p=>new THREE.Vector2(p[0],p[1]));
  const body=new THREE.Mesh(GEO.pet||(GEO.pet=new THREE.LatheGeometry(prof,12)),new THREE.MeshLambertMaterial({color:0xcfeeff,transparent:true,opacity:.62,emissive:0x1d3a4a}));
  const lb=mesh('petlabel',k=>{k.a(cyl(.127,.127,.14,12,true),0x1565c0,[0,0,0]).a(cyl(.129,.129,.025,12,true),0xffffff,[0,.015,0],0,[.18,0,0]);
    k.a(cyl(.058,.058,.075,10),0x1976d2,[0,.29,0]).a(cyl(.062,.062,.012,10),0x0d47a1,[0,.255,0]);},VD);
  const g=grp(body,lb);g.scale.setScalar(1.15);return g;
};
const card=c=>()=>{
  if(!GEO.card){const s=new THREE.Shape(),w=.17,h=.24,r=.045;
    s.moveTo(-w+r,-h);s.lineTo(w-r,-h);s.quadraticCurveTo(w,-h,w,-h+r);s.lineTo(w,h-r);s.quadraticCurveTo(w,h,w-r,h);s.lineTo(-w+r,h);s.quadraticCurveTo(-w,h,-w,h-r);s.lineTo(-w,-h+r);s.quadraticCurveTo(-w,-h,-w+r,-h);
    GEO.card=new THREE.ExtrudeGeometry(s,{depth:.03,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:1});GEO.card.translate(0,0,-.015);}
  const m=new THREE.Mesh(GEO.card,new THREE.MeshLambertMaterial({color:c,emissive:c,emissiveIntensity:.35}));
  const s=sprite(c,.9,.45);return grp(m,s);
};
made.card_red=card(0xe5262d);made.card_yellow=card(0xffd60a);

/* =====================================================================
   2. PENGHALANG
   ===================================================================== */
made.board=()=>grp(mesh('barrier',k=>{
  const Y=0xffc414,D=0x24262e,G=0x8a93a1,zf=y=>y<1.14?.22:.22-(y-1.14)/.41*.1;
  // badan beton: profil alas lebar, atas ramping
  const pr=[[.22,1],[.22,1.14],[.12,1.55],[-.12,1.55],[-.22,1.14],[-.22,1]];
  for(let i=0;i<pr.length;i++){const a=pr[i],b=pr[(i+1)%pr.length];k.poly(i===2?0xffda5c:Y,[[-1.1,a[1],a[0]],[1.1,a[1],a[0]],[1.1,b[1],b[0]],[-1.1,b[1],b[0]]]);}
  k.poly(0xd99e00,pr.map(p=>[-1.1,p[1],p[0]]).reverse()).poly(0xd99e00,pr.map(p=>[1.1,p[1],p[0]]));
  for(let i=0;i<5;i++){const x=-1.02+i*.44;[1,-1].forEach(s=>{
    const q=[[x,1.16,s*(zf(1.16)+.005)],[x+.2,1.16,s*(zf(1.16)+.005)],[x+.36,1.52,s*(zf(1.52)+.005)],[x+.16,1.52,s*(zf(1.52)+.005)]];k.poly(D,s>0?q:q.reverse());});}
  [-.86,.86].forEach(x=>k.a(box(.3,.08,.46),0xc78f00,[x,1.04,0]));
  [-.72,.72].forEach(x=>{
    k.a(box(.16,.07,.12),G,[x,1.58,0]);
    for(let i=0;i<9;i++)k.a(tor(.07,.019,5,8),i%2?G:0xb4bcc8,[x,1.69+i*.135,0],[.75,1.1,.75],[0,i%2?Math.PI/2:0,0]);
    k.a(box(.22,.17,.17),0x5b6270,[x,2.93,0]);
  });
  k.rod(0x4a505c,[-1.9,2.98,0],[1.9,2.98,0],.035);
},VD));

const banTex=()=>tex('banner',256,192,(g,w,h)=>{
  g.fillStyle='#d9232e';g.fillRect(0,0,w,h);g.fillStyle='#f8f4ee';g.fillRect(0,h*.37,w,h*.27);
  for(let i=0;i<7;i++){const x=i/7*w+10,gr=g.createLinearGradient(x,0,x+26,0);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(.5,'rgba(60,0,0,.2)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x,0,26,h);}
  g.strokeStyle='#8f1019';g.lineWidth=8;g.strokeRect(4,4,w-8,h-8);
});
made.banner=()=>{
  const geo=new THREE.PlaneGeometry(2.1,1.36,12,4);geo.translate(0,.7,0);
  const cloth=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map:banTex(),side:THREE.DoubleSide,emissive:0x330404}));
  const base=geo.attributes.position.array.slice();
  anim(cloth,t=>{const p=geo.attributes.position;for(let i=0;i<p.count;i++){const x=base[i*3],y=base[i*3+1];p.setZ(i,Math.sin(x*3.6+t*6)*.07*(1.2-y*.4));}p.needsUpdate=true;});
  return grp(cloth,mesh('ropes',k=>{
    const R=0xa9824f,G=0xd7b25a;
    k.rod(R,[-1.5,1.47,0],[1.5,1.47,0],.025);k.rod(R,[-1.05,.03,0],[-1.32,-.02,0],.022);k.rod(R,[1.05,.03,0],[1.32,-.02,0],.022);
    [[-.99,1.35],[.99,1.35],[-.99,.08],[.99,.08]].forEach(([x,y])=>k.a(tor(.045,.017,5,10),G,[x,y,.09]));
    [-.99,.99].forEach(x=>{k.a(tor(.06,.022,5,10),R,[x,1.47,0],0,[0,Math.PI/2,0]);k.rod(R,[x,1.47,0],[x,6,0],.018);});
  }));
};

const billTex=()=>tex('bill',256,288,(g,w,h)=>{
  const s=g.createLinearGradient(0,0,0,130);s.addColorStop(0,'#4aa8ee');s.addColorStop(1,'#bfe6fb');g.fillStyle=s;g.fillRect(0,0,w,h);
  [[60,62],[74,56],[88,64],[190,40],[204,46]].forEach(p=>circ(g,p[0],p[1],14,'#fff'));
  [52,204].forEach(x=>{g.fillStyle='#59606e';g.fillRect(x-3,70,6,50);g.fillStyle='#39404c';g.fillRect(x-24,60,48,24);for(let i=0;i<4;i++)for(let j=0;j<2;j++)circ(g,x-17+i*11.5,66+j*11,4,'#fffbe0');});
  g.fillStyle='#7c8595';g.beginPath();g.moveTo(0,118);g.quadraticCurveTo(w/2,88,w,118);g.lineTo(w,196);g.quadraticCurveTo(w/2,170,0,196);g.fill();
  const cs=['#e63946','#ffd166','#4cc9f0','#f1faee','#90be6b','#f4a261'];
  for(let y=0;y<6;y++)for(let i=0;i<34;i++){const x=i*8+(y%2)*3,yy=128+y*9-Math.sin(x/w*Math.PI)*22;circ(g,x,yy,3,cs[(i*5+y*3)%6]);}
  g.fillStyle='#2f9e44';g.beginPath();g.moveTo(0,192);g.quadraticCurveTo(w/2,166,w,192);g.lineTo(w,h);g.lineTo(0,h);g.fill();
  g.fillStyle='#38b24d';for(let i=0;i<4;i+=2){g.beginPath();g.moveTo(i*70,h);g.lineTo(100+i*22,184);g.lineTo(122+i*22,184);g.lineTo(i*70+60,h);g.fill();}
  g.strokeStyle='#eaffea';g.lineWidth=4;g.beginPath();g.ellipse(w/2,238,52,20,0,0,P2);g.stroke();
  [['#e63946',0,0,1,1],['#ffb703',w,0,-1,1],['#7b2cbf',0,h,1,-1],['#e76f51',w,h,-1,-1]].forEach(([c,x,y,a,b])=>{g.fillStyle=c;g.beginPath();g.moveTo(x,y);g.lineTo(x+a*78,y);g.lineTo(x,y+b*40);g.fill();});
});
made.fence=()=>{
  const face=new THREE.Mesh(GEO.billf||(GEO.billf=new THREE.PlaneGeometry(1.88,2.16)),new THREE.MeshLambertMaterial({map:billTex(),emissive:0xffffff,emissiveMap:billTex(),emissiveIntensity:.25}));
  face.position.set(0,1.24,.066);
  return grp(face,mesh('billframe',k=>{
    const F=0x767f8f,L=0xa7b0bf,D=0x454b57;
    k.a(box(2.1,2.28,.1),F,[0,1.26,0]);
    [[-.995,1.26,.11,2.3],[.995,1.26,.11,2.3]].forEach(a=>k.a(box(a[2],a[3],.16),L,[a[0],a[1],0]));
    k.a(box(2.1,.11,.16),L,[0,2.35,0]).a(box(2.1,.13,.16),L,[0,.17,0]);
    [-.85,.85].forEach(x=>{[.55,1.75].forEach(y=>k.a(box(.12,.12,.06),D,[x,y,-.07]));
      k.a(box(.14,.1,.62),D,[x,.05,-.08]);k.rod(F,[x,1.9,-.08],[x,.08,-.78],.045);k.a(box(.2,.07,.2),D,[x,.04,-.78]);});
    k.rod(F,[-.85,.5,-.62],[.85,.5,-.62],.035);
    for(let i=0;i<5;i++)k.a(box(.22,.03,.02),0xffc414,[-.7+i*.35,2.35,.09],0,[0,0,.5]);
  }));
};

made.laser=()=>{
  const g=grp(mesh('pylon',k=>{
    const D=0x454c5a,L=0x8a93a3,K=0x262a33;
    [-1,1].forEach(s=>{const x=s*3.55;
      blobFan(k,0x4fae3a,.5,1,1,s,.015,x,0);
      k.a(box(.46,.14,.5),L,[x,.07,0]).a(box(.3,1.2,.34),D,[x,.74,0]).a(box(.36,.22,.4),L,[x,1.42,0]).a(box(.22,.06,.26),K,[x,1.56,0]);
      k.a(box(.05,.5,.02),0xff4d4d,[x+s*.06,.6,.18]);
      for(let i=0;i<3;i++)k.a(box(.12,.035,.02),[0x52ff7a,0xffd60a,0x52ff7a][i],[x-s*.03,.98+i*.07,.18]);
      [[.3,0xff3b3b],[1.08,0x35d6ff]].forEach(([y,c])=>{k.a(cyl(.13,.13,.12),K,[x-s*.19,y,0],0,[0,0,Math.PI/2]);k.a(sph(.085),c,[x-s*.25,y,0]);});
    });
  },VD));
  const beam=(c,y,key)=>{const m=mesh(key,k=>{k.a(cyl(.028,.028,6.6,8,true),0xffffff,[0,0,0],0,[0,0,Math.PI/2]);k.a(cyl(.085,.085,6.6,8,true),c,[0,0,0],0,[0,0,Math.PI/2]);},add({vertexColors:true,opacity:.15}));m.position.y=y;g.add(m);return m;};
  g.userData.bm=[beam(0xff1f1f,.3,'beamlo'),beam(0x19c8ff,1.08,'beamhi')];return g;
};

const netTex=()=>tex('net',128,128,g=>{g.strokeStyle='rgba(255,255,255,.95)';g.lineWidth=2.5;for(let i=0;i<=128;i+=16){g.beginPath();g.moveTo(i,0);g.lineTo(i,128);g.stroke();g.beginPath();g.moveTo(0,i);g.lineTo(128,i);g.stroke();}},{wrap:1});
function quadGeo(quads){
  const P=[],U=[];
  quads.forEach(([p,su,sv])=>{const uv=[[0,0],[su,0],[su,sv],[0,sv]];[0,1,2,0,2,3].forEach(i=>{P.push(...p[i]);U.push(...uv[i]);});});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.computeVertexNormals();return g;
}
made.goal=()=>{
  const net=new THREE.Mesh(GEO.goalnet||(GEO.goalnet=quadGeo([
    [[[-1.05,1.05,0],[1.05,1.05,0],[1.05,.98,-.38],[-1.05,.98,-.38]],3,.6],
    [[[-1.05,.98,-.38],[1.05,.98,-.38],[1.05,.1,-.85],[-1.05,.1,-.85]],3,1.4],
    [[[-1.05,.1,0],[-1.05,.1,-.85],[-1.05,.98,-.38],[-1.05,1.05,0]],1.2,1.3],
    [[[1.05,.1,0],[1.05,.1,-.85],[1.05,.98,-.38],[1.05,1.05,0]],1.2,1.3]])),basic({map:netTex(),side:THREE.DoubleSide,opacity:.85}));
  return grp(mesh('goalframe',k=>{
    const W=0xf7f9fc,G=0x4caf3a,K=0x2b2f38;
    [-1.05,1.05].forEach(x=>{
      k.rod(W,[x,.1,0],[x,1.05,0],.058,10);k.a(sph(.06,8),W,[x,1.05,0]);
      k.rod(W,[x,1.05,0],[x,.98,-.38],.035);k.rod(W,[x,.98,-.38],[x,.1,-.85],.035);
      k.a(box(.13,.09,1),G,[x,.12,-.42]);
      [.06,-.9].forEach(z=>{k.a(cyl(.095,.095,.08,10),K,[x+Math.sign(x)*.08,.095,z],0,[0,0,Math.PI/2]);k.a(cyl(.035,.035,.1,8),0xb9c0cc,[x+Math.sign(x)*.085,.095,z],0,[0,0,Math.PI/2]);});
    });
    k.rod(W,[-1.05,1.05,0],[1.05,1.05,0],.058,10);k.rod(W,[-1.05,.98,-.38],[1.05,.98,-.38],.035);k.a(box(2.1,.09,.13),G,[0,.12,-.86]);
  }),net);
};

made.drone=()=>{
  const g=grp(mesh('drone',k=>{
    const B=0x2a2e38,L=0x4a515f,K=0x15171d;
    k.a(sph(.27,14),B,[0,0,0],[1.15,.52,1]).a(sph(.2,12),L,[0,.07,-.02],[1,.45,1.1]);
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([x,z])=>{
      const p=[x*.46,.04,z*.38];
      k.rod(L,[x*.18,0,z*.14],p,.05);k.a(cyl(.075,.085,.13,10),B,p);k.a(tor(.23,.028,6,18),B,[p[0],.1,p[2]],0,[Math.PI/2,0,0]);
      k.rod(K,[p[0]-.22,.08,p[2]],[p[0]+.22,.08,p[2]],.012,4);
    });
    k.a(box(.06,.09,.06),K,[0,-.15,.2]).a(box(.17,.14,.15),L,[0,-.23,.22]).a(cyl(.062,.062,.08,12),K,[0,-.23,.32],0,[Math.PI/2,0,0]);
  }),mesh('dronelit',k=>{
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([x,z])=>k.a(sph(.05,8),0x5ff3ff,[x*.46,-.04,z*.38],[1,.5,1]));
    [-.1,.1].forEach(x=>k.a(sph(.03,8),0xff9f1c,[x,0,.285]));k.a(sph(.03,8),0x7fd8ff,[0,-.23,.365]);k.a(sph(.04,8),0xff2d2d,[0,.17,-.05]);
  },VU));
  g.userData.rot=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,z])=>{
    const r=mesh('blade',k=>{k.a(box(.4,.008,.045),0xdff9ff,[0,0,0]).a(box(.045,.008,.4),0x9beeff,[0,0,0]);},basic({vertexColors:true,opacity:.8}));
    r.position.set(x*.46,.125,z*.38);const d=new THREE.Mesh(GEO.disc||(GEO.disc=new THREE.CircleGeometry(.21,18)),add({color:0x2aa7c9,opacity:.35}));
    d.rotation.x=-Math.PI/2;r.add(d);g.add(r);return r;
  });
  g.scale.setScalar(1.05);return g;
};

/* =====================================================================
   3. MASKOT SINGA RAKSASA (selebar 3 jalur, sesuai hitbox)
   ===================================================================== */
made.mascot=()=>{
  const O=0xf4a53c,C=0xffe4b5,M1=0xc8641e,M2=0xa84c16,SH=0x7a4a2b;
  const body=mesh('lion',k=>{
    const n=seg()+6;
    k.a(sph(1,n),O,[0,.9,0],[1.75,.78,.9]).a(sph(1,n),C,[0,.8,.5],[1.08,.6,.47]);
    [-1,1].forEach(s=>{   // lengan terentang menutup jalur samping
      k.rod(O,[s*1.35,1.02,.1],[s*2.75,.95,.15],.27,seg()).a(sph(.34),O,[s*1.4,1.02,.1]);
      k.a(sph(.47),O,[s*2.88,.95,.15],[1,1,.82]);
      k.a(sph(.2),C,[s*2.9,.88,.5],[1,.9,.4]);
      for(let i=0;i<3;i++)k.a(sph(.085,8),C,[s*2.9+(i-1)*.2,1.18-(i===1?-.05:0),.46],[1,1,.5]);
      for(let i=0;i<3;i++)k.a(cone(.1,.34,6),M1,[s*(2.5-i*.04),1.18-i*.22,.12],[1,1,.6],[0,0,s*1.75]);
    });
    // surai: dua lapis helai bulu
    k.a(sph(.72,n),M2,[0,1.66,-.06],[1,1,.8]);
    [[18,.66,.22,.17,.5,M1],[16,.86,-.06,.22,.6,M2]].forEach(([cnt,r,z,w,l,c],j)=>{
      for(let i=0;i<cnt;i++){const a=(i+j*.5)/cnt*P2;k.a(cone(w,l,7),c,[Math.cos(a)*r,1.62+Math.sin(a)*r*.92,z],[1,1,.6],[0,0,a-Math.PI/2]);
        k.a(sph(w,8),c,[Math.cos(a)*(r-l*.45),1.62+Math.sin(a)*(r-l*.45)*.92,z],[1,1,.6]);}});
    for(let i=-1;i<=1;i++)k.a(cone(.14,.46,7),M1,[i*.17,2.34-Math.abs(i)*.06,.38],[1,1,.6],[.35,0,-i*.45]);
    // wajah
    k.a(sph(.6,n),O,[0,1.6,.27],[1.04,.98,.92]);
    [-1,1].forEach(s=>{
      k.a(sph(.2),O,[s*.52,2.13,.24],[1,1,.65]).a(sph(.11,10),0xf08a8a,[s*.52,2.13,.37],[1,1,.4]);
      k.a(sph(.27),C,[s*.18,1.43,.72],[1,.82,.62]);
      k.a(sph(.15),0xffffff,[s*.23,1.78,.75],[.92,1.08,.55]).a(sph(.09,10),0x6a3a17,[s*.215,1.77,.825],[1,1.05,.4]);
      k.a(sph(.05,8),0x14100e,[s*.212,1.77,.862],[1,1,.4]).a(sph(.022,6),0xffffff,[s*.19,1.81,.878]);
      k.a(box(.22,.055,.06),M2,[s*.25,1.98,.79],0,[0,0,-s*.2]);
      for(let i=0;i<3;i++)k.a(sph(.016,6),M2,[s*(.17+i*.075),1.45-(i%2)*.05,.89-i*.025]);
    });
    k.a(sph(.13),0xe56f7d,[0,1.56,.9],[1.2,.75,.8]).a(box(.03,.12,.02),0x8a3a2a,[0,1.44,.9]);
    k.a(sph(.28),0x6e1a22,[0,1.22,.68],[1.15,.75,.55]).a(sph(.15),0xef7a86,[0,1.13,.8],[1.3,.55,.4]);
    [-1,1].forEach(s=>k.a(cone(.05,.12,6),0xffffff,[s*.17,1.34,.84],0,[Math.PI,0,0]));
    // ekor
    k.rod(O,[1,.7,-.6],[1.9,.8,-.9],.1).rod(O,[1.9,.8,-.9],[2.1,1.35,-.85],.09);
    k.a(sph(.2),M1,[2.12,1.48,-.85],[1,1.2,1]).a(cone(.14,.32,7),M2,[2.12,1.74,-.85]);
  });
  const g=grp(body);
  g.userData.f=[-1,1].map(s=>{const f=mesh('lionfoot',k=>{k.a(sph(.36),SH,[0,.02,.12],[1,.6,1.35]).a(sph(.24),O,[0,.2,0],[1,.8,1]).a(box(.5,.07,.86),0xd9b08c,[0,-.15,.14]);});f.position.set(s*.85,.18,.35);g.add(f);return f;});
  return g;
};

/* =====================================================================
   4. BOLA & SERANGAN BOS
   ===================================================================== */
const hexTex=(key,bg,line,glow)=>tex(key,256,128,(g,w,h)=>{
  g.fillStyle=bg;g.fillRect(0,0,w,h);const r=17;g.strokeStyle=line;g.lineWidth=4;g.shadowColor=glow;g.shadowBlur=8;
  for(let y=0,j=0;y<h+r;y+=r*1.5,j++)for(let x=(j%2)*r*.866;x<w+r;x+=r*1.732){g.beginPath();for(let i=0;i<7;i++){const a=i/6*P2+Math.PI/6,p=[x+Math.cos(a)*r*.86,y+Math.sin(a)*r*.86];i?g.lineTo(...p):g.moveTo(...p);}g.stroke();}
},{wrap:1});
const streakTex=()=>tex('streak',64,256,(g,w,h)=>{
  for(let i=0;i<5;i++){const x=8+i*12,gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(1,'rgba(255,255,255,'+(i===2?.95:.55)+')');
    g.strokeStyle=gr;g.lineWidth=i===2?12:5;g.beginPath();g.moveTo(x+Math.sin(i)*8,0);g.quadraticCurveTo(32+(i-2)*22,h*.6,32+(i-2)*7,h);g.stroke();}
});
function trail(c,len,w,up){
  const geo=GEO['tr'+len+w]||(GEO['tr'+len+w]=(()=>{const g=new THREE.PlaneGeometry(w,len);g.rotateX(Math.PI/2);g.translate(0,0,-len/2);return g;})());
  const m=add({map:streakTex(),color:c,opacity:.85}),a=new THREE.Mesh(geo,m),b=new THREE.Mesh(geo,m),t=grp(a,b);b.rotation.z=Math.PI/2;
  // ekor menunjuk ke belakang arah terbang (bola datang dari -Z)
  a.scale.z=b.scale.z=1;t.rotation.x=up||0;return t;
}
const ballMesh=(r,map,emis,ei,col)=>new THREE.Mesh(GEO['b'+r]||(GEO['b'+r]=new THREE.SphereGeometry(r,16,12)),new THREE.MeshLambertMaterial({map,color:col||0xffffff,emissive:emis,emissiveIntensity:ei,emissiveMap:map}));
function ballSet(main,...extra){const g=grp(main,...extra);g.userData.ball=main;return g;}
made.stray=()=>{
  const b=ballMesh(.3,hexTex('hexpink','#e0246a','#ffc1dc','#ff7ab8'),0xffffff,.55),h=sprite(0xff3d88,1.3,.65),t=trail(0xff5c9d,1.9,.62,.08),g=ballSet(b,h,t);
  [b,h,t].forEach(o=>o.position.y=.3);return g;
};
made.lob=()=>ballSet(ballMesh(.4,A.bt,0x333333,1),sprite(0xffd34d,1.5,.55),trail(0xffd95e,2.4,.7,-.35));
const flames=()=>anim(mesh('flames',k=>{
  for(let i=0;i<14;i++){const a=i/14*P2,r=.24+(i%2)*.08,l=.5+(i%3)*.22;
    k.a(cone(.11,l,5),[0xff4d00,0xff8c00,0xffc300][i%3],[Math.cos(a)*r,Math.sin(a)*r,-.2-l*.35],0,[-Math.PI/2+Math.sin(a)*.25,-Math.cos(a)*.25,0]);}
},add({vertexColors:true,opacity:.75})),(t,m)=>{m.rotation.z=t*9;m.scale.set(1,1,1+.25*Math.sin(t*37));});
made.ball_boss=()=>ballSet(ballMesh(.32,A.bt,0xff3c00,.55,0xffb366),flames(),sprite(0xff5a14,1.5,.7),trail(0xff7a1a,1.6,.66,0));
made.ball_cross=()=>ballSet(ballMesh(.32,A.bt,0xff3c00,.55,0xffb366),sprite(0xff5a14,1.4,.75));
const arcGeo=()=>{const p=[];for(let i=0;i<9;i++){const u=new V3(rnd()-.5,rnd()-.5,rnd()-.5).normalize();let a=u.clone().multiplyScalar(.33);
  for(let j=0;j<4;j++){const b=u.clone().multiplyScalar(.36+j*.05).add(new V3(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(.16));p.push(a.x,a.y,a.z,b.x,b.y,b.z);a=b;}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));return g;};
made.ball_big=()=>{
  const b=ballMesh(.32,A.bt,0xff8a00,.85,0xffc65c);
  const arc=new THREE.LineSegments(GEO.arcs||(GEO.arcs=arcGeo()),new THREE.LineBasicMaterial({color:0xfff3a0,transparent:true,blending:THREE.AdditiveBlending}));
  anim(arc,(t,m)=>{const s=Math.floor(t*18);m.rotation.set(s*2.3,s*1.7,s*.9);});
  return ballSet(b,arc,sprite(0xffa31a,1.6,.8));
};
made.shock=()=>{
  const wave=mesh('shockwave',k=>{
    for(let i=0;i<58;i++){const x=-3.35+i*.117,h=.16+((i*7)%11)/11*.29;
      k.poly([0xff7a00,0xffb000,0xffe066][i%3],[[x-.09,0,(i%2)*.14-.07],[x+.09,0,(i%2)*.14-.07],[x+((i%5)-2)*.03,h,(i%2)*.14-.07]]);}
  },VU);
  anim(wave,(t,m)=>{m.scale.y=.8+.25*Math.abs(Math.sin(t*17));});
  const glow=mesh('shockglow',k=>{k.a(box(6.8,.1,.3),0xff8c1a,[0,.06,0]).a(box(6.8,.015,1.1),0x8a4300,[0,.02,-.15]);
    [-2.2,0,2.2].forEach(x=>{[.5,.85].forEach(r=>k.a(tor(r,.025,4,24),0xffa31a,[x,.04,0],[1,.6,1],[Math.PI/2,0,0]));});},add({vertexColors:true,opacity:.7}));
  return grp(wave,glow);
};
made.shield=()=>{
  const map=hexTex('hexblue','#0a3f8f','#b9f3ff','#2dd4ff');map.repeat.set(3,2);
  const m=new THREE.Mesh(GEO.dome||(GEO.dome=new THREE.SphereGeometry(.95,20,14)),add({map,color:0x8fd0ff,opacity:.6,side:THREE.FrontSide}));
  return anim(m,(t)=>{map.offset.x=t*.12;m.material.opacity=.48+.16*Math.sin(t*7);});
};

/* =====================================================================
   5. KIT STADION
   ===================================================================== */
const SEG=16,COUNT=10,SPAN=SEG*COUNT;let mods=[],flags=[];
function drawCrowd(t){
  const c=document.createElement('canvas');c.width=512;c.height=96;const g=c.getContext('2d'),cs=['#e63946','#1d7fd1','#ffd166','#2fae6a','#f4733f','#f1faee','#8e5bd0'],sk=['#f2c9a0','#d99b6c','#a86b43','#ffdbb5'];
  g.fillStyle='#b9b4aa';g.fillRect(0,0,512,96);
  for(let i=0;i<16;i++){const x=i*32,k=(i*5+3)%7;
    g.fillStyle=cs[(k+2)%7];g.fillRect(x+4,44,24,40);g.fillStyle='rgba(0,0,0,.18)';g.fillRect(x+4,44,24,8);
    if(i%6===5)continue;
    const up=(i*7)%3===0,y=42+((i*3)%4)*2;
    g.fillStyle=cs[k];g.fillRect(x+7,y,18,28);circ(g,x+16,y-9,9,sk[i%4]);g.fillStyle=['#3a2415','#111','#8a5a2b'][i%3];g.beginPath();g.arc(x+16,y-12,9,Math.PI,P2);g.fill();
    if(up){g.strokeStyle=sk[i%4];g.lineWidth=5;g.beginPath();g.moveTo(x+8,y+5);g.lineTo(x+2,y-17);g.moveTo(x+24,y+5);g.lineTo(x+30,y-17);g.stroke();}
    if(i%8===2){g.fillStyle='#fff';g.fillRect(x+28,y-30,3,34);g.fillStyle=cs[(k+3)%7];g.fillRect(x+31,y-30,18,13);}
  }
  g.fillStyle='#8f8a80';g.fillRect(0,86,512,10);g.fillStyle='#dcd7cc';g.fillRect(0,86,512,3);
  t.image=c;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1,1);t.needsUpdate=true;
}
function drawAds(t){
  const c=document.createElement('canvas');c.width=1024;c.height=64;const g=c.getContext('2d');
  const star=(x,y,r,col)=>{g.fillStyle=col;g.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,q=i%2?r*.45:r;g.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q);}g.fill();};
  const zig=(x0,y,col,w)=>{g.strokeStyle=col;g.lineWidth=w;g.beginPath();for(let x=0;x<=256;x+=32)g.lineTo(x0+x,y+((x/32)%2?-10:10));g.stroke();};
  [['#e63946','#ffd166'],['#f77f00','#fcbf49'],['#1769c0','#4cc9f0'],['#253163','#ef476f']].forEach(([bg,ac],i)=>{
    const x=i*256;g.fillStyle=bg;g.fillRect(x,0,256,64);g.save();g.beginPath();g.rect(x,0,256,64);g.clip();
    if(i===2){zig(x,48,ac,9);circ(g,x+128,30,22,'#fff');star(x+128,30,10,'#1d1f27');for(let j=0;j<5;j++){const a=j/5*P2-Math.PI/2;circ(g,x+128+Math.cos(a)*17,30+Math.sin(a)*17,5,'#1d1f27');}star(x+46,26,13,'#fff');star(x+212,34,10,'#ffd166');}
    else if(i===3){for(let j=-1;j<9;j++){g.fillStyle=j%2?ac:'#ffd166';g.beginPath();g.moveTo(x+j*36,64);g.lineTo(x+j*36+30,0);g.lineTo(x+j*36+46,0);g.lineTo(x+j*36+16,64);g.fill();}}
    else{zig(x,20,ac,10);zig(x,46,'#1d9bd1',7);[40,128,214].forEach((q,j)=>star(x+q,32,j===1?20:12,'#fff'));}
    g.restore();g.strokeStyle='#dfe4ec';g.lineWidth=5;g.strokeRect(x+2,2,252,60);
  });
  t.image=c;t.repeat.set(1,1);t.offset.set(0,0);t.needsUpdate=true;
}
function drawPitch(t){
  const c=document.createElement('canvas');c.width=256;c.height=256;const g=c.getContext('2d');
  g.fillStyle='#27742f';g.fillRect(0,0,256,256);g.fillStyle='#318a39';g.fillRect(0,128,256,128);
  for(let i=0;i<2600;i++){const x=rnd()*256,y=rnd()*256,d=y>=128;g.fillStyle=rnd()<.5?(d?'#3f9c44':'#328639'):(d?'#2a7c33':'#1f6628');g.fillRect(x,y,1.5,3+rnd()*4);}
  t.image=c;t.needsUpdate=true;
}
function tierGeo(){   // 4 baris kursi + penonton (satu tekstur)
  const q=[];
  for(let i=0;i<4;i++){const x=9.1+i*1.15,y=.95+i*1.05,u=i*.31;
    const pts=[[x,y,-SEG/2],[x,y,SEG/2],[x+.35,y+1.15,SEG/2],[x+.35,y+1.15,-SEG/2]];q.push([pts,u,0]);}
  const P=[],U=[];
  q.forEach(([p,u])=>{const uv=[[u,0],[u+2,0],[u+2,1],[u,1]];[0,1,2,0,2,3].forEach(i=>{P.push(...p[i]);U.push(...uv[i]);});});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
function standShell(k){
  const C1=0xcfc8bb,C2=0xa9a398,S=0x7c8595,h=SEG/2;
  k.a(box(.35,.95,SEG),C1,[8.95,.47,0]).a(box(.42,.1,SEG),0xe9e4da,[8.95,.98,0]);
  for(let i=0;i<4;i++){const x=9.45+i*1.15,y=.95+i*1.05;k.a(box(.9,.1,SEG),C2,[x+.25,y+1.1,0]);}
  k.a(box(.3,6.6,SEG),C2,[14.4,3.3,0]);
  // atap lengkung
  [[10.9,6.95,.2],[12.15,7.3,.08],[13.4,7.35,-.07],[14.4,7.12,-.22]].forEach(([x,y,r],i)=>k.a(box(1.35,.14,SEG-.06),i%2?0xd8d2c4:0xe7e1d3,[x,y,0],0,[0,0,r]));
  k.a(box(.16,.32,SEG),S,[10.25,6.78,0]);
  [-h+.1,0].forEach(z=>{k.a(box(.2,7.3,.2),S,[14.15,3.65,z]);k.rod(S,[14.15,5.6,z],[11,6.85,z],.07);k.rod(S,[9.15,1,z],[12.9,4.9,z],.05);});
  // umbul-umbul
  const cs=[0xe63946,0xffd166,0x1d9bd1,0x2fae6a,0xf77f00];
  for(let i=0,n=Math.round(SEG/.8);i<n;i++){const z=-h+i*.8;k.poly(cs[i%5],[[10.18,6.64,z+.05],[10.18,6.64,z+.65],[10.16,6.12+Math.sin(i)*.03,z+.35]]);}
  // pagar kawat rendah di belakang papan iklan
  for(let i=0;i<=5;i++)k.a(box(.08,1.5,.08),0x8a93a3,[8.45,.75,-h+i*SEG/5]);
  k.a(box(.05,.05,SEG),0x9aa3b3,[8.45,1.46,0]).a(box(.05,.04,SEG),0x9aa3b3,[8.45,1.08,0]);
  for(let i=0;i<20;i++){const z=-h+i*.8;k.poly(cs[(i*2+1)%5],[[8.4,1.44,z+.1],[8.4,1.44,z+.62],[8.4,1.12,z+.36]]);}
  // kaki papan iklan
  for(let i=0;i<4;i++)[-1.5,1.5].forEach(d=>k.a(box(.5,.1,.16),0x6d7684,[7.85,.05,-h+2+i*4+d]));
}
function boardGeo(){
  const P=[],U=[];
  for(let i=0;i<4;i++){const z0=-SEG/2+i*4+.06,z1=z0+3.88,u0=i/4,u1=(i+1)/4,p=[[7.68,.08,z0],[7.68,.08,z1],[7.76,1.02,z1],[7.76,1.02,z0]],uv=[[u0,0],[u1,0],[u1,1],[u0,1]];
    [0,1,2,0,2,3].forEach(j=>{P.push(...p[j]);U.push(...uv[j]);});}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.computeBoundingSphere();return g;
}
function cornerFlag(){
  return grp(mesh('flag',k=>{k.a(cyl(.05,.05,1.5,8),0xffc414,[0,.75,0]).a(sph(.07,8),0xffc414,[0,1.52,0]).a(cyl(.16,.2,.06,10),0xffffff,[0,.03,0]);
    k.poly(0xe63946,[[0,1.48,0],[.62,1.28,.06],[0,1.05,0]]);},VD));
}
function tunnel(){
  return grp(mesh('tunnel',k=>{
    const cs=[0xffc414,0xf6efe6,0xef5b3f],n=12,r=1.15;
    for(let i=0;i<n;i++){const a=i/n*Math.PI,b=(i+1)/n*Math.PI,p=(q,x)=>[x,.55+Math.sin(q)*r,Math.cos(q)*r];
      k.poly(cs[Math.floor(i/n*6)%3],[p(a,-.9),p(a,.9),p(b,.9),p(b,-.9)]);k.rod(0x8a93a3,p(a,-.92),p(b,-.92),.055);}
    [-r,r].forEach(z=>{k.a(box(1.9,.55,.22),0xcfc8bb,[0,.27,z]);});
    k.poly(0x23262e,Array.from({length:n+1},(_,i)=>[.5,.55+Math.sin(i/n*Math.PI)*r*.96,Math.cos(i/n*Math.PI)*r*.96]).concat([[.5,0,-r*.96],[.5,0,r*.96]]));
  },VD));
}
function lattice(k){
  const S=0x79828f,L=0xa4adbb,H=12,w=y=>.95-y/H*.55;
  k.a(box(2.4,.4,2.4),0xcfc8bb,[0,.2,0]);
  const cs=[[-1,-1],[1,-1],[1,1],[-1,1]];
  for(let s=0;s<6;s++){const y0=.4+s*(H-.4)/6,y1=.4+(s+1)*(H-.4)/6;
    for(let i=0;i<4;i++){const a=cs[i],b=cs[(i+1)%4],p=(c,y)=>[c[0]*w(y),y,c[1]*w(y)];
      k.rod(L,p(a,y0),p(a,y1),.075,5);k.rod(S,p(a,y1),p(b,y1),.04,4);k.rod(S,p(a,y0),p(b,y1),.032,4);}}
  k.a(box(1.5,.12,3.5),S,[0,H,0]).a(box(.25,2.1,3.5),0x4a515f,[0,H+1.1,0]);
}
function buildStadium(){
  const S=A.S;
  // sembunyikan tribun & papan lama
  S.children.forEach(o=>{let old=false;o.traverse(m=>{const mp=m.material&&m.material.map;if(mp===A.ct||mp===A.at)old=true;});if(old)o.visible=false;});
  drawCrowd(A.ct);drawAds(A.at);drawPitch(A.pt);A.pt.anisotropy=4;A.ct.anisotropy=4;
  const crowdMat=atmos.crowd=new THREE.MeshLambertMaterial({map:A.ct,side:THREE.DoubleSide,emissive:0xffffff,emissiveMap:A.ct,emissiveIntensity:.18});
  const adMat=new THREE.MeshBasicMaterial({map:A.at,side:THREE.DoubleSide});
  const shell=cached('stand',standShell),tg=tierGeo(),bg=boardGeo();
  [-1,1].forEach(sd=>{
    for(let i=0;i<COUNT;i++){
      const g=grp(new THREE.Mesh(shell,VD),new THREE.Mesh(tg,crowdMat),new THREE.Mesh(bg,adMat));
      if(sd<0)g.rotation.y=Math.PI;
      g.position.z=-88+i*SEG;S.add(g);mods.push(g);
    }
  });
  [-1,1].forEach(sd=>{
    for(let i=0;i<5;i++){const f=cornerFlag();f.position.set(sd*6.9,0,-80+i*32+(sd>0?16:0));if(sd<0)f.rotation.y=Math.PI;S.add(f);flags.push(f);}
    const t=tunnel();t.position.set(sd*8.15,0,-30-(sd>0?40:0));if(sd<0)t.rotation.y=Math.PI;t.scale.set(.75,.85,.85);S.add(t);flags.push(t);
  });
  // tiang lampu rangka baja
  const tw=cached('tower',lattice),lamps=cached('lamps',k=>{for(let i=0;i<5;i++)for(let j=0;j<3;j++)[-1,1].forEach(s=>k.a(cyl(.24,.24,.06,10),0xfffbe6,[s*.15,12.5+j*.62,-1.36+i*.68],0,[0,0,Math.PI/2]));});
  A.towers.forEach(g=>{
    g.children.forEach(c=>c.visible=false);const sd=Math.sign(g.position.x)||1;g.position.x=sd*15.8;
    g.add(new THREE.Mesh(tw,VM),new THREE.Mesh(lamps,VU));
    const gl=sprite(0xfff3c4,7,.9,true);gl.position.set(-sd*.4,13.1,0);g.add(gl);atmos.glows.push(gl);
    const beam=new THREE.Mesh(GEO.beamcone||(GEO.beamcone=new THREE.CylinderGeometry(.6,3.6,13,12,1,true)),night({color:0x9fc4ff,opacity:.08}));
    beam.position.set(-sd*3.6,7.2,0);beam.rotation.z=-sd*.6;g.add(beam);atmos.glows.push(beam);
  });
}

/* =====================================================================
   6. EMPAT SUASANA
   ===================================================================== */
const atmos={glows:[],sky:null,rain:null,wet:[],name:'SIANG'};
const SKY={SIANG:['#2f86e0','#8fc7f0',0xfff2d0,.7],SENJA:['#6d4b8f','#f4a261',0xffa24d,.85],MALAM:['#03060f','#0b132b',0x8fb0ff,.45],HUJAN:['#3b4454','#6b7a8f',0xc6d2e4,.45]};
function skyTex(n){
  return tex('sky'+n,1024,512,(g,W,H)=>{
    const s=SKY[n],gr=g.createLinearGradient(0,120,0,256);gr.addColorStop(0,s[0]);if(n==='SENJA')gr.addColorStop(.55,'#d9657a');gr.addColorStop(1,s[1]);
    g.fillStyle=s[0];g.fillRect(0,0,W,120);g.fillStyle=gr;g.fillRect(0,120,W,136);g.fillStyle=s[1];g.fillRect(0,256,W,256);
    const cloud=(x,y,r,c)=>{[[0,0,1],[-1.1,.25,.7],[1.1,.2,.75],[.45,-.4,.65],[-.5,-.3,.6],[2,.4,.45]].forEach(p=>circ(g,x+p[0]*r,y+p[1]*r,p[2]*r,c));};
    if(n==='SIANG')for(let i=0;i<22;i++)cloud((i*149)%W,158+(i*37)%46,4+(i*13)%6,'rgba(255,255,255,.93)');
    if(n==='SENJA'){const x=768,y=232,r=g.createRadialGradient(x,y,6,x,y,90);r.addColorStop(0,'rgba(255,247,200,1)');r.addColorStop(.2,'rgba(255,205,90,.9)');r.addColorStop(1,'rgba(255,150,60,0)');g.fillStyle=r;g.fillRect(x-90,y-90,180,180);circ(g,x,y,17,'#fff3bd');
      for(let i=0;i<18;i++)cloud((i*181)%W,160+(i*29)%50,7+(i*11)%9,i%2?'rgba(255,150,110,.75)':'rgba(190,85,120,.7)');}
    if(n==='MALAM'){for(let i=0;i<420;i++){g.fillStyle='rgba(255,255,255,'+(.3+rnd()*.7)+')';const q=rnd()<.04?1.6:.9;g.fillRect(rnd()*W,110+rnd()*120,q,q);}}
    if(n==='HUJAN')for(let i=0;i<60;i++)cloud((i*97)%W,130+(i*41)%85,13+(i*17)%16,['rgba(86,96,112,.75)','rgba(122,133,150,.65)','rgba(62,70,84,.6)'][i%3]);
    // tribun ujung di cakrawala
    g.globalAlpha=n==='HUJAN'?.55:.85;
    const dim=n==='MALAM';
    for(let x=0;x<W;x+=4){const h=14+7*Math.abs(Math.sin(x*.012));g.fillStyle=dim?'#141d38':n==='SENJA'?'#8a5566':'#8d97a8';g.fillRect(x,256-h,4,h);
      for(let y=0;y<h-5;y+=3){g.fillStyle=['#e63946','#ffd166','#4cc9f0','#f1faee','#90be6b'][(x/4*3+y*7)%5|0];g.fillRect(x+(y%2),256-h+4+y,2,2);}
      g.fillStyle=dim?'#28345c':'#e4ded2';g.fillRect(x,254-h,4,2);}
    for(let x=96;x<W;x+=192){g.fillStyle=dim?'#3a466b':'#6f7887';g.fillRect(x-1,212,3,28);g.fillStyle=dim?'#dfe8ff':'#545c6b';g.fillRect(x-9,206,18,9);
      if(dim||n==='SENJA'){const r=g.createRadialGradient(x,210,1,x,210,24);r.addColorStop(0,'rgba(255,255,235,.95)');r.addColorStop(1,'rgba(160,190,255,0)');g.fillStyle=r;g.fillRect(x-24,186,48,48);}}
    g.globalAlpha=1;
  });
}
function buildAtmos(){
  const S=A.S;
  atmos.sky=new THREE.Mesh(new THREE.SphereGeometry(100,32,24),new THREE.MeshBasicMaterial({map:skyTex('SIANG'),side:THREE.BackSide,fog:false,depthWrite:false,depthTest:false}));
  atmos.sky.renderOrder=-10;atmos.sky.frustumCulled=false;S.add(atmos.sky);
  const n=600,p=new Float32Array(n*6);
  for(let i=0;i<n;i++){const x=(rnd()-.5)*22,y=rnd()*11,z=8-rnd()*36;p.set([x,y,z,x+.04,y+.55,z],i*6);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
  atmos.rain=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xdceaff,transparent:true,opacity:.5,depthWrite:false}));atmos.rain.frustumCulled=false;atmos.rain.visible=false;S.add(atmos.rain);
  const wm=basic({color:0xbcd3e6,opacity:.26}),wg=new THREE.CircleGeometry(1,18);
  for(let i=0;i<16;i++){const m=new THREE.Mesh(wg,wm);m.rotation.x=-Math.PI/2;m.scale.set(.5+rnd()*1.1,.35+rnd()*.7,1);m.position.set((rnd()-.5)*12,.02,8-i*4.5);m.visible=false;S.add(m);atmos.wet.push(m);}
}

/* ---------- karakter musuh & bos (musuh-v1.glb) ---------- */
const CH={},ROLEID={def:'def',tackle:'def',wall:'def',rush:'rush',keeper:'keeper',ref:'ref',boss_keeper:'boss_keeper',boss_striker:'boss_striker',boss_coach:'boss_coach'};
let chMat=null;
function charMat(){
  const m=new THREE.MeshLambertMaterial({vertexColors:true,skinning:true,side:THREE.DoubleSide,color:0xc2c2c2,emissive:0x585858});
  // bos meng-clone materialnya; hook shader harus ikut tersalin
  const keep=o=>{o.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=vColor.rgb;');};
    o.clone=function(){return keep(THREE.Material.prototype.clone.call(this));};return o;};
  return keep(m);
}
function charRunner(c,role){
  const keep=RAKA.bones;let r;
  RAKA.bones=c.bones;
  try{r=rakaRunner(0,c.geo,chMat||(chMat=charMat()));}finally{RAKA.bones=keep;}
  r.mus=1;r.role=role;r.g.userData.r=r;
  r.k=role==='boss_striker'?.84:role.indexOf('boss')===0?.9:.92;r.body.scale.setScalar(r.k);
  if(role==='tackle'){r.L[1].rotation.x=.7;r.L[0].rotation.x=.35;r.K[0].rotation.x=-1.9;r.K[1].rotation.x=-.1;r.A[0].rotation.z=-1.3;r.A[1].rotation.z=1.3;r.E[0].rotation.x=r.E[1].rotation.x=.5;r.H.rotation.x=.9;}
  else if(role.indexOf('boss')===0)bossPose(r,role,0,0);
  else if(role==='ref')refPose(r,0,0);
  else if(role!=='rush')foeIdle(r,0);
  return r;
}
const bump=(x,a,b)=>x<=a||x>=b?0:Math.sin((x-a)/(b-a)*Math.PI);
function stance(r,wide,bend){for(let i=0;i<2;i++){const d=i?-1:1;r.L[i].rotation.set(bend,0,-d*wide);r.K[i].rotation.x=-2*bend;r.F[i].rotation.x=bend;}}
function setArm(r,i,x,z,e){const d=i?-1:1;r.A[i].rotation.set(x,0,d*z);r.E[i].rotation.set(e,0,0);}
/* k: 0..1 = jalannya gerakan serangan (0 = tidak menyerang) */
function bossPose(r,role,T,k){
  rakaReset(r);r.body.scale.setScalar(r.k);
  const br=Math.sin(T*2.6),sw=Math.sin(T*1.3),hit=k>0?bump(k,0,1):0;
  r.C.rotation.x=.025*br;r.H.rotation.set(-.04*br,.16*sw*(1-hit),0);
  if(role==='boss_keeper'){
    stance(r,.16,.14+.03*br);r.body.position.y=-.03+.025*br;r.body.position.x=.07*sw;
    setArm(r,0,.15+.08*br,.34,.55+.1*br);setArm(r,1,.15-.08*br,.34,.55-.1*br);
    if(k>0){const wind=bump(k,0,.45),thr=bump(k,.25,1);                    // lempar: angkat ke belakang lalu ayun ke depan
      setArm(r,1,-1.0*wind+1.9*thr+.15,.34+.5*wind,.55+1.1*wind-.3*thr);
      setArm(r,0,1.3*hit,.5,.4);r.C.rotation.set(-.3*thr+.12*wind,.45*wind-.35*thr,0);}
  }else if(role==='boss_striker'){
    stance(r,.07,.05);r.body.position.y=.02*Math.abs(Math.sin(T*3.2));r.P.rotation.z=.05*sw;
    setArm(r,0,.1*br,.16,.35);setArm(r,1,-.1*br,.16,.35);
    if(k>0){const back=bump(k,0,.42),kick=bump(k,.25,1);                   // tendang: ayun kaki kanan
      r.L[1].rotation.x=-.9*back+1.5*kick;r.K[1].rotation.x=-1.5*back-.15;r.F[1].rotation.x=-.3*kick;
      r.L[0].rotation.x=.12*hit;r.K[0].rotation.x=-.3*hit;
      setArm(r,0,1.0*kick,.16+1.1*hit,.4);setArm(r,1,-.8*kick,.16+.8*hit,.5);
      r.C.rotation.set(.18*kick-.22*back,.3*back-.35*kick,0);r.H.rotation.x=.15*kick;}
  }else{
    stance(r,.09,.06);r.body.position.y=.012*br;r.body.position.x=.04*sw;
    setArm(r,0,.35,.12,.95);setArm(r,1,.05*br,.14,.25);                   // tangan kiri memegang papan taktik
    if(k>0){const p=Math.min(1,hit*1.8);                                  // menunjuk dan berteriak
      setArm(r,1,.25+1.35*p,.14+.1*p,.25-.15*p);r.C.rotation.x=-.24*p;r.H.rotation.set(.12*p,0,0);
      r.L[1].rotation.x=.3*p;r.K[1].rotation.x=-.45*p;r.body.position.y=-.06*p;}
  }
}
function refPose(r,T,k){
  rakaReset(r);r.body.scale.setScalar(r.k);
  const br=Math.sin(T*3);
  stance(r,.1,.08);r.body.position.y=-.01+.015*br;
  setArm(r,0,.1+2.75*k,.18,.25);setArm(r,1,.05*br,.16,.35);      // tangan kiri mengangkat kartu merah
  r.C.rotation.set(-.12*k,0,-.06*k);r.H.rotation.set(-.08*k+.03*br,0,0);
}
let chT=0;
function charTick(dt){
  chT+=dt;
  if(typeof boss!=='undefined'&&boss&&boss.r&&boss.r.mus){
    const r=boss.r;
    if(boss.busy&&!r.wasBusy&&!(r.atk>0))r.atk=.75;
    r.wasBusy=boss.busy;
    if(r.atk>0)r.atk=Math.max(0,r.atk-dt);
    bossPose(r,r.role,chT,r.atk>0?Math.max(.001,1-r.atk/.75):0);
  }
  if(typeof refs!=='undefined')for(const o of refs)if(o.r&&o.r.mus){o.r.up=Math.min(1,(o.r.up||0)+dt*2.2);const u=o.r.up;refPose(o.r,chT,u*u*(3-2*u));}
}
function installChars(){
  if(!THREE.GLTFLoader||typeof window.runner!=='function')return;
  const oRun=window.runner,oIdle=window.foeIdle;
  window.runner=function(jer,sho,skn,role){
    const id=ROLEID[role],c=id&&(CH[id+(QL()===1?'_lo':'')]||CH[id]);
    if(!c||typeof RAKA==='undefined'||!RAKA)return oRun.apply(this,arguments);
    try{return charRunner(c,role);}catch(e){console.error('karakter '+role,e);return oRun.apply(this,arguments);}
  };
  window.foeIdle=function(r,T){
    if(!r.mus)return oIdle(r,T);
    if(r.role==='boss_keeper'||r.role==='boss_striker'||r.role==='boss_coach'||r.role==='ref')return;
    oIdle(r,T);
    if(r.role==='keeper'){
      const lean=r.g.rotation.z,k=Math.min(1,Math.abs(lean)/1.1);
      if(k>0){for(let i=0;i<2;i++){const d=i?-1:1;                          // terbang menepis: lengan terentang ke atas
          r.A[i].rotation.set(.35*k,0,-d*(1.75+.9*k));r.E[i].rotation.x=.45-.35*k;r.L[i].rotation.set(.3-.5*k*(i?1:-.4),0,-d*.24*(1-.5*k));r.K[i].rotation.x=-.6-(i?.5:0)*k;}
        r.H.rotation.z=-lean*.35;}
      else r.H.rotation.x=.1;
    }
  };
  // serangan bos memicu gerakan lempar, tendang, atau tunjuk
  ['shoot','whistle'].forEach(n=>{const f=window[n];if(typeof f!=='function')return;
    window[n]=function(){if(typeof boss!=='undefined'&&boss&&boss.r&&boss.r.mus&&!(boss.r.atk>.35))boss.r.atk=.75;return f.apply(this,arguments);};});
  new THREE.GLTFLoader().load(BASE_URL+'musuh-v1.glb',g=>{
    g.scene.traverse(o=>{
      if(!o.isSkinnedMesh)return;
      const b=o.skeleton.bones;
      CH[o.name]={geo:o.geometry,bones:b.map(x=>({name:x.name.replace(/_\d+$/,''),pos:x.position.clone(),parent:b.indexOf(x.parent)}))};
    });
  },undefined,e=>console.warn('musuh-v1.glb gagal dimuat, memakai musuh lama',e));
}

/* ---------- API untuk game ---------- */
window.SRP={
  install(api){
    try{
      A=api;
      buildAtmos();buildStadium();
      const OB=A.OB,set=(k,id)=>{if(OB[k]&&made[id])OB[k].mk=safe(id,OB[k].mk);};
      ['cone','puddle','mud','grass','flare','board','banner','fence','laser','goal','drone','mascot','stray','shock'].forEach(k=>set(k,k));
      set('stray2','stray');set('lobL','lob');set('lobH','lob');
      okInstall=true;this.pal(A.pal);
    }catch(e){console.error('props gagal dipasang',e);}
    try{A=api;installChars();}catch(e){console.error('karakter gagal dipasang',e);}
  },
  make(id){if(!okInstall||!made[id])return null;try{return made[id]();}catch(e){console.error('props '+id,e);return null;}},
  bubble(m){if(!okInstall)return;const map=hexTex('hexgreen','#062b1c','#8affd0','#06d6a0');map.repeat.set(2,1);m.material=add({map,color:0xbfffe6,opacity:.42,side:THREE.FrontSide});anim(m,t=>{map.offset.x=t*.15;});m.frustumCulled=true;},
  pal(p){
    if(!okInstall)return;const n=p[0],s=SKY[n]||SKY.SIANG;atmos.name=n;
    atmos.sky.material.map=skyTex(SKY[n]?n:'SIANG');
    A.sun.color.set(s[2]);A.sun.intensity=s[3];
    atmos.glows.forEach(o=>o.visible=(n==='MALAM'||(n==='SENJA'&&o.isSprite)));
    if(atmos.crowd)atmos.crowd.emissiveIntensity=n==='MALAM'?.06:.18;
    const rain=n==='HUJAN';atmos.rain.visible=rain;atmos.wet.forEach(m=>m.visible=rain);
  },
  scroll(dx){
    if(!okInstall)return;
    A.ct.offset.x=0;A.at.offset.x=0;
    mods.forEach(g=>{g.position.z+=dx;if(g.position.z>72)g.position.z-=SPAN;});
    flags.forEach(g=>{g.position.z+=dx;if(g.position.z>60)g.position.z-=160;});
    atmos.wet.forEach(m=>{m.position.z+=dx;if(m.position.z>12)m.position.z-=72;});
  },
  tick(dt,cam){
    try{charTick(dt);}catch(e){console.error('karakter',e);}
    if(!okInstall)return;
    atmos.sky.position.copy(cam.position);
    if(atmos.rain.visible){
      const a=atmos.rain.geometry.attributes.position,p=a.array,n=QL()===1?220:QL()===2?400:600;
      atmos.rain.geometry.setDrawRange(0,n*2);
      for(let i=0;i<n;i++){const j=i*6;let y=p[j+1]-14*dt;if(y<0)y+=11;p[j+1]=y;p[j+4]=y+.55;}
      a.needsUpdate=true;
    }
  }
};
function safe(id,old){return function(){try{return made[id]();}catch(e){console.error('props '+id,e);return old();}};}
})();
