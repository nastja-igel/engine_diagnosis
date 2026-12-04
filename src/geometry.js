const V=T.Vector3,PI=Math.PI,TAU=2*PI,S=Math.sin,C=Math.cos,root=new T.Group(),groups={},items=[],byId={},rays=[];
const metal=0xb7b8b7, alu=0xd2d6d8, shine=0xe3e4e6, iron=0x81878a,steel=0x53585d,dark=0x272b31,black=0x13161a,seal=0x0b0e12,red=0x485261,rim=0x222933,gold=0xd4a054,copper=0xb46131,hot=0xb4a999,yellow=0xffb409;
const beltPaths=[];
const materials=[new T.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.78}),new T.MeshStandardMaterial({vertexColors:true,roughness:.63,metalness:.17}),new T.MeshStandardMaterial({vertexColors:true,roughness:.31,metalness:.32}),new T.MeshStandardMaterial({vertexColors:true,roughness:.21,metalness:.86})];
function batch(id,x=0,y=0,z=0){
 let g=new T.Group();g.userData={id,home:new V(x,y,z),bins:[]};g.position.copy(g.userData.home);(groups[id]??=[]).push(g);items.push(g);root.add(g);return g
}
function geom(g,geo,color,x,y,z,rx=0,ry=0,rz=0,kind){
 let k=kind??([dark,black,seal,yellow].includes(color)?1:[red,rim].includes(color)?2:color===shine?3:0);
 const finishType=color===hot?[.31,.88,.041]:color===shine?[.205,.94,.013]:color===metal?[.36,.81,.079]:color===alu?[.32,.84,.048]:color===iron?[.49,.74,.133]:color===steel?[.388,.8,.084]:color===gold||color===copper?[.28,.88,.035]:k===1?[.60,.028,.063]:k===2?[.305,.56,.064]:[.35,.7,.05];
 const bin=g.userData.bins[k]??={p:[],n:[],c:[],i:[],f:[]},off=bin.p.length/3;
 const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz));m.setPosition(x,y,z);geo.applyMatrix4(m);
 const {position:p,normal:n}=geo.attributes,col=new T.Color(color);
 for(let i=0;i<p.count;i++){
 bin.f.push(...finishType);bin.p.push(p.getX(i),p.getY(i),p.getZ(i));bin.n.push(n.getX(i),n.getY(i),n.getZ(i));
 let f=1-.095*(1-n.getY(i));bin.c.push(col.r*f,col.g*f,col.b*f)
 }
 let idx=geo.index;for(let i=0;i<(idx?idx.count:p.count);i++)bin.i.push(off+(idx?idx.getX(i):i));geo.dispose();
}
function finish(){for(let g of items){let {bins,id}=g.userData;bins.forEach((b,i)=>{
 let geo=new T.BufferGeometry();for(let [a,k]of [['position','p'],['color','c'],['normal','n'],['finishData','f']])geo.setAttribute(a,new T.Float32BufferAttribute(b[k],3));geo.setIndex(b.i);geo.computeBoundingBox();geo.computeBoundingSphere();let mesh=new T.Mesh(geo,materials[i]);mesh.userData={id,base:materials[i]};mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);rays.push(mesh);(byId[id]??=[]).push(mesh)
 });delete g.userData.bins}}
function box(g,c,x,y,z,w,h,d,r=0,rx=0,ry=0,rz=0){geom(g,r?new RoundedBoxGeometry(w,h,d,r>.085?2:1,Math.min(r,w*.49,h*.49,d*.49)):new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz)}
function cyl(g,c,x,y,z,r,h,axis='y',n=28,r2=r){geom(g,new T.CylinderGeometry(r,r2,h,n),c,x,y,z,axis==='z'?PI/2:0,0,axis==='x'?-PI/2:0)}
function tor(g,c,x,y,z,r,t,axis='y',n=36){geom(g,new T.TorusGeometry(r,t,t<.016?5:8,n),c,x,y,z,axis==='y'?PI/2:0,axis==='x'?PI/2:0)}
function hole(shape,x,y,r){let p=new T.Path();p.absarc(x,y,r,0,TAU,true);shape.holes.push(p)}
function ring(g,c,x,y,z,r,ri,d,axis='x',bevel=.009,n=20){
 let f=new T.Shape();f.absarc(0,0,r,0,TAU,false);hole(f,0,0,ri);plate(g,c,f,x,y,z,d,axis,bevel,n)
}
function plate(g,c,shape,x,y,z,d,axis='y',bevel=.016,n=12){
 const a=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:!!bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:Math.max(5,Math.round(n*.78))});a.translate(0,0,-d/2);geom(g,a,c,x,y,z,axis==='y'?-PI/2:0,axis==='x'?PI/2:0)
}
function path(g,c,points,r,seg=18,n=12,closed=false){let curve=new T.CatmullRomCurve3(points.map(p=>new V(...p)),closed);geom(g,new T.TubeGeometry(curve,seg,r,n,closed),c,0,0,0)}
function between(g,c,a,b,r,r2=r,n=16){let v=new V(...b).sub(new V(...a)),m=new V(...a).addScaledVector(v,.5),geo=new T.CylinderGeometry(r2,r,v.length(),n);geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),v.normalize()));geom(g,geo,c,m.x,m.y,m.z)}
function bolt(g,x,y,z,axis='y',r=.066,sign=1,col=shine){
 let p=t=>[x+(axis==='x'?t*sign:0),y+(axis==='y'?t*sign:0),z+(axis==='z'?t*sign:0)];
 cyl(g,steel,...p(.09*r),r*1.38,r*.23,axis,14);cyl(g,col,...p(.55*r),r,r*.82,axis,6);cyl(g,steel,...p(.97*r),r*.48,r*.02,axis,6)
}
function rect(w,d,r=.11){let f=new T.Shape(),a=w/2,b=d/2;f.moveTo(-a+r,-b);f.lineTo(a-r,-b);f.quadraticCurveTo(a,-b,a,-b+r);f.lineTo(a,b-r);f.quadraticCurveTo(a,b,a-r,b);f.lineTo(-a+r,b);f.quadraticCurveTo(-a,b,-a,b-r);f.lineTo(-a,-b+r);f.quadraticCurveTo(-a,-b,-a+r,-b);return f}
const xs=[-1.8,-.6,.6,1.8],sides=[-1,1],cy=-1.05,camY=2.34,camZ=.6,stroke=.49,rodL=1.62;
function deck(g,c,y,h,w,d,r,small=false){let s=rect(w,d,.16);for(let x of xs){hole(s,x,0,r);if(small)for(let k of sides){hole(s,x,.718*k,.076)}}if(small)for(let i=-2;i<=2;i++)for(let k of sides)hole(s,i*1.17,.69*k,.059);plate(g,c,s,0,y,0,h,'y',.008,16)}
function radial(n,cb,offset=0){for(let i=0;i<n;i++){let a=TAU*i/n+offset;cb(a,C(a),S(a),i)}}
function gear(g,x,y,z,r,teeth,spokes=6){
 ring(g,iron,x,y,z,r-.033,r*.73,.19);ring(g,shine,x+.105,y,z,r-.051,r*.79,.018);
 cyl(g,iron,x,y,z,r*.37,.235,'x');cyl(g,metal,x+.135,y,z,r*.305,.048,'x');bolt(g,x+.16,y,z,'x',r*.18);
 radial(spokes,(a,u,v)=>{box(g,metal,x,y+u*r*.54,z+v*r*.54,.125,r*.57,.105,.018,a)});
 radial(teeth,(a,u,v)=>box(g,metal,x,y+u*(r-.012),z+v*(r-.012),.205,.044,PI*r/teeth,0,a))
}
function beltLoop(g,x,circles,width,thick){
 let pts=[];for(let i=0;i<circles.length;i++){let [y,z,r,a,b]=circles[i];for(let j=0;j<=14;j++){let t=a+(b-a)*j/14;pts.push([y+r*C(t),z+r*S(t)])}}
 beltPaths.push({pts,x,width,thick});for(let i=0;i<pts.length;i++){let [y,z]=pts[i],[b,d]=pts[(i+1)%pts.length],a=Math.atan2(d-z,b-y),len=Math.hypot(b-y,d-z);box(g,black,x,(y+b)/2,(z+d)/2,width,len+.008,thick,0,a);for(let k of [-1,1])box(g,steel,x+k*(width*.5+.001),(y+b)/2,(z+d)/2,.005,len+.004,thick*.55,0,a)}
}
