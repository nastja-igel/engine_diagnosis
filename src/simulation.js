const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches,strokes=['Впуск','Сжатие','Рабочий ход','Выпуск'],colors=['#55b8fc','#aa94eb','#ff8840','#98a8ba'],phaseOffset=[0,1,3,2];
let rounds=0,tracked=0,monitorMode=true,opacity=.16,shownState='',depthPass,grain,depthMat,grainUniforms,ghost=[],simFX=new T.Group(),fogMats=new Map();
const rotorParts=new Set([...inside,'drive']);
function phaseOf(i){return (Math.floor(angle/PI)+phaseOffset[i])%4}
function prepareSurfaces(){
 // Fine cast grain, faint longer tool marks and variable roughness in object space.
 let seed=71623;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const n=256,data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++){let line=rand();for(let x=0;x<n;x++){let j=(x+y*n)*4;data[j]=rand()*255;data[j+1]=rand()*255;data[j+2]=(line*.63+rand()*.37)*255;data[j+3]=255}}
 grain=new T.DataTexture(data,n,n,T.RGBAFormat);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;grain.generateMipmaps=true;grain.needsUpdate=true;
 depthPass=new T.WebGLRenderTarget(2,2,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});depthPass.depthTexture=new T.DepthTexture(2,2,T.UnsignedIntType);depthMat=new T.MeshDepthMaterial();depthMat.colorWrite=false;
 grainUniforms={microMap:{value:grain},depthMapMotor:{value:depthPass.depthTexture},texelMotor:{value:new T.Vector2(1,1)},aoRadius:{value:0}};
 for(const m of [...materials,...highlight]){
 m.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,grainUniforms);
 shader.vertexShader='attribute vec3 finishData;varying vec3 finishV;varying vec3 localMotor;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfinishV=finishData;localMotor=position;');
 shader.fragmentShader='uniform sampler2D microMap;uniform sampler2D depthMapMotor;uniform vec2 texelMotor;uniform float aoRadius;varying vec3 finishV;varying vec3 localMotor;\n'+shader.fragmentShader
 .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
 vec2 muv=vec2(localMotor.x+.433*localMotor.z,localMotor.y+.757*localMotor.z);
 vec3 pits=texture2D(microMap,muv*.24).rgb-.5;
 vec3 casting=texture2D(microMap,muv*.078).rgb-.5;
 vec3 stain=texture2D(microMap,muv*.012).rgb-.5;
 float turned=1.-smoothstep(.21,.32,finishV.x);
 float grainMix=(pits.x*.68+casting.x*.49+stain.x*.32);
 float streaks=texture2D(microMap,muv*vec2(.022,.48)).b-.5;
 roughnessFactor=clamp(finishV.x+grainMix*.175+streaks*turned*.15,.145,.79);
 diffuseColor.rgb*=1.+(grainMix*1.05+stain.g*.22)*finishV.z*2.7+turned*streaks*.14;
 if(finishV.x>.305&&finishV.x<.315&&finishV.y>.87){
 float tint=smoothstep(1.4,1.82,localMotor.y+stain.x*.105);
 diffuseColor.rgb*=mix(vec3(.88,.88,.9),vec3(1.04,.81,.67),tint);
 }`)
 .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=finishV.y;')
 .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 vec3 ditherN=vec3(pits.xy+casting.xy*.44,casting.z)*finishV.z;
 normal=normalize(normal+mat3(viewMatrix)*ditherN);`)
 .replace('#include <opaque_fragment>',`if(aoRadius>0.){
 vec2 st=gl_FragCoord.xy*texelMotor;
 float ao=0.;
 for(int j=0;j<8;j++){
 float phi=float(j)*2.399963;
 vec2 dv=vec2(cos(phi),sin(phi))*(.13+.115*float(j))*aoRadius*texelMotor;
 float z1=(gl_FragCoord.z-texture2D(depthMapMotor,st+dv).x)*150.;
 float z2=(gl_FragCoord.z-texture2D(depthMapMotor,st-dv).x)*150.;
 float s1=smoothstep(.005,.044,z1)*(1.-smoothstep(.09,.56,z1));
 float s2=smoothstep(.005,.044,z2)*(1.-smoothstep(.09,.56,z2));
 ao+=s1*smoothstep(-.045,.0,z2)+s2*smoothstep(-.045,.0,z1);
 }
 outgoingLight*=max(.27,1.-ao*.086);
 }
 #include <opaque_fragment>`)
 };
 m.customProgramCacheKey=()=> 'motor-metal-v3';
 }
}
function renderFinish(){
 let useDepth=!running&&(iso||mode===0||mode===1&&amount===target||mode===2);
 grainUniforms.aoRadius.value=0;
 if(useDepth){
 let w=canvas.width,h=canvas.height;depthPass.setSize(w,h);grainUniforms.texelMotor.value.set(1/w,1/h);
 let sv=shadow.visible;shadow.visible=false;scene.overrideMaterial=depthMat;renderer.setRenderTarget(depthPass);renderer.render(scene,camera);renderer.setRenderTarget(null);scene.overrideMaterial=null;shadow.visible=sv;
 grainUniforms.aoRadius.value=clamp(.18*h/modelSize,6,35);
 }
 renderer.render(scene,camera)
}
function applyFinish(m,pick){
 const id=m.userData.id,base=m.userData.base,idx=materials.indexOf(base),lit=!iso&&pick===id;
 let shell=mode===3&&!iso&&!rotorParts.has(id)&&m.parent!==rotor&&m.parent!==impeller;
 m.visible=true;
 if(!lit&&diagnosticPart(m)){m.material=dxHeat[idx];return}
 if(!shell||lit||opacity>.995){m.material=lit?highlight[idx]:base;return}
 if(opacity<.001){m.visible=false;return}
 const weight=({cover:1.12,cam:1,head:.57,gasket:.64,liner:.46,guide:.64,bearing:.72,block:.45,pan:1.22,intake:.59,exhaust:.68,alternator:.62,pump:.69,coil:.94,cap:1.48,stick:1.35,filter:1.18})[id]||.79;
 let key=id+'-'+idx;
 if(!fogMats.has(key)){const mat=base.clone();mat.transparent=true;mat.depthWrite=false;mat.roughness=.48;mat.metalness=.36;mat.onBeforeCompile=fadeGhost;fogMats.set(key,mat)}
 let ghost=fogMats.get(key);ghost.opacity=clamp(opacity*weight*(1-opacity)+opacity*opacity,0,1);m.material=ghost
}
const chambers=[],flows=[],cylLabels=[],cylBtns=[],traces=[],particles=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({toneMapped:false}),380);
particles.frustumCulled=false;const dummy=new T.Object3D(),pc=new T.Color(),tempV=new V(),effectC=new T.Color();
function setupSimulation(){
 scene.add(simFX);simFX.visible=false;simFX.add(particles);
 for(const [i,x] of xs.entries()){
  let mat=new T.ShaderMaterial({uniforms:{gas:{value:new T.Color()},heat:{value:0},density:{value:0}},transparent:true,depthWrite:false,
  vertexShader:'varying vec2 vUv;varying vec3 N;void main(){vUv=uv;N=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 vUv;varying vec3 N;uniform vec3 gas;uniform float heat;uniform float density;void main(){
   float edge=pow(1.-abs(normalize(N).z),2.);
   float grad=.55+.45*vUv.y;
   vec3 col=gas*grad+vec3(.13,.16,.21)*edge;
   col=mix(col,vec3(1.,.79,.21),heat*(.45+.55*vUv.y));
   gl_FragColor=vec4(col,clamp(density+.18*edge,.15,.91));
   #include <colorspace_fragment>
  }`});
  let gas=new T.Mesh(new T.CylinderGeometry(.499,.499,1,42),mat);gas.renderOrder=3;simFX.add(gas);
  let flash=new T.Mesh(new T.SphereGeometry(1,18,10),new T.MeshBasicMaterial({color:0xffec91,transparent:true,depthWrite:false}));flash.renderOrder=4;simFX.add(flash);flash.position.set(x,1.453,0);
  let glow=new T.Mesh(new T.TorusGeometry(.498,.014,6,44),new T.MeshBasicMaterial({color:0xffb837,transparent:true,opacity:.76,depthWrite:false}));glow.rotation.x=PI/2;glow.renderOrder=4;simFX.add(glow);chambers.push({gas,flash,glow});
  let tag=document.createElement('button');tag.textContent=i+1;tag.setAttribute('aria-label','Следить за цилиндром '+(i+1));tag.onclick=()=>follow(i);$('pistonTags').append(tag);cylLabels.push(tag);
  let b=document.createElement('button');b.innerHTML='<svg viewBox="0 0 48 60" aria-hidden="true"><path d="M5 54V5H43V54" fill="none" stroke="#818792" stroke-width="2.2" stroke-linejoin="round"/><rect x="8" y="8" width="32" height="13" fill="currentColor" fill-opacity=".64"/><g><rect x="8" width="32" height="12" rx="2" fill="#454d58"/><path d="M9 3H39M9 6H39" stroke="#a7afba" stroke-width="1.2"/><path d="M24 12V49" stroke="#808997" stroke-width="5"/></g><path d="M14 2V10M34 2V10" stroke="#434952" stroke-width="3" stroke-linecap="round"/></svg><b>'+(i+1)+'</b>';b.onclick=()=>follow(i);$('cyls').append(b);cylBtns.push({b,p:b.querySelector('g'),g:b.querySelector('rect')});
  const t=[-.84,-.44,-.055,.326][i],z=1.81+(i===0||i===3?.07:.34);
  stream('intake',i,0x008fef,[[x,2.39,-2.14],[x,2,-2.52],[x,1.56,-2.49],[x,1.43,-2.21],[x,1.58,-1.8],[x,1.87,-1.12],[x,1.83,-.74],[x,1.5,-.284],[x,1.35,-.179]]);
  stream('exhaust',i,0xc3cad5,[[x,1.39,.19],[x,1.54,.32],[x,1.86,.73],[x,1.86,1.28],[x,1.86,1.47],[x*.967,1.788,z-.095],[x*.848,1.502,z+.035],[.53*x+t*.47,.924,z],[t,.363,1.989],[t*.68-.08,.057,1.942],[t*.59-.105,-.235,1.94],[-.333,-.863,1.802],[-.331,-1.42,1.798]]);
 }
 // Coloured paths are teaching overlays. External hoses and the radiator are omitted.
 stream('oil',-1,0xe69308,[[-.85,-2.22,.17],[-1.7,-1.96,.26],[-1.99,-1.31,.52],[-1.61,-.48,1.62],[-1.22,-.37,.78],[.04,-.4,.71],[1.41,-.35,.68],[2.2,-.21,.61],[2.22,1.6,.59],[2.18,2.31,.59],[.6,2.31,.59],[-1.6,2.31,.59],[-2.23,1.88,.7],[-2.2,.32,.77],[-2.1,-1.56,.68],[-.85,-2.22,.17]]);
 for(let x of [-1.2,0,1.2])stream('oil',-1,0xf4a019,[[x,-.4,.72],[x,-.61,.27],[x,cy,.15],[x,-1.6,.23],[x,-2.11,.17]]);
 stream('coolant',-1,0x009c88,[[2.73,.76,-1.12],[2.22,.68,-.72],[.17,.45,-.66],[-1.98,.61,-.69],[-2.39,.77,0],[-1.95,.75,.71],[0,.69,.75],[1.92,.82,.74],[2.22,1.32,.72],[1.75,1.66,.71],[-.34,1.76,.74],[-2.52,1.83,.65]]);
 for(let [i,{pts,x,width,thick}] of beltPaths.entries()){
 let lengths=[0];pts.forEach(([y,z],j)=>{let [a,b]=pts[(j+1)%pts.length];lengths.push(lengths.at(-1)+Math.hypot(a-y,b-z))});
 const mesh=new T.InstancedMesh(new T.BoxGeometry(width+.019,.055,thick+.015),new T.MeshStandardMaterial({color:i?0xc8a45b:0xe8dbc1,metalness:.2,roughness:.4}),10);mesh.frustumCulled=false;simFX.add(mesh);traces.push({mesh,pts,x,lengths,rate:i?.652:.268})
 }
 $('opacity').oninput=()=>{opacity=1-Number($('opacity').value)/100;$('opacityValue').value=$('opacity').value+'%';mark()};
 for(let id of ['oil','coolant','gases'])$(id).onchange=()=>{notes();draw()};
 $('monitorTab').onclick=()=>{dx.tab=false;monitorMode=true;closePart();syncMonitor()};
 $('partsTab').onclick=()=>{dx.tab=false;monitorMode=false;closePart();syncMonitor()};
}
function stream(type,index,color,pts){
 let curve=new T.CatmullRomCurve3(pts.map(p=>new V(...p)));let points=curve.getSpacedPoints(192);
 let line=new T.Mesh(new T.TubeGeometry(curve,60,type==='oil'?.024:.034,6,false),new T.MeshBasicMaterial({color,transparent:true,opacity:.38,depthWrite:false}));
 line.renderOrder=5;simFX.add(line);flows.push({type,index,color,points,line})
}
function notes(){
 let a=[];if($('oil').checked)a.push('Золотистый путь показывает подачу масла от поддона через фильтр к валам и его возврат.');if($('coolant').checked)a.push('Бирюзовый путь идёт от помпы через блок и головку к выходу в радиатор.');$('flowsNote').textContent=a.length?a.join(' ')+' Каналы показаны условно.':'Выберите цилиндр на схеме, чтобы проследить за его тактами.'
}
function follow(i){dx.tab=false;$('side').dispatchEvent(new Event('show-panel'));tracked=i;$('side').scrollTop=0;shown=-1;shownState='';if(selected)closePart();monitorMode=true;syncMonitor();syncCycle();draw()}
function syncMonitor(){
 let sim=mode===3&&!iso;$('simTitle').hidden=$('pistonTags').hidden=!sim;$('side').classList.toggle('simulation',mode===3);$('simTabs').hidden=mode!==3;
 $('monitor').hidden=mode!==3||!monitorMode||!!selected;$('catalog').hidden=!!selected||!$('monitor').hidden;
 $('monitorTab').classList.toggle('active',monitorMode);$('partsTab').classList.toggle('active',!monitorMode);
 $('phase').querySelector('small').textContent=(sim?tracked+1:1)+'-й цилиндр';shown=-1;shownState='';dxDisplay();
}
function animateSim(){
 let active=mode===3&&!iso;simFX.visible=active;if(!active)return;
 let a=angle+rounds*4*PI,deg=Math.floor(angle/toRad+1e-7),doGas=$('gases').checked,mask=opacity>.85;
 let state=tracked+'-'+Math.floor(angle/PI);
 if(state!==shownState){
  shownState=state;
  for(let i=0;i<4;i++){
   let j=phaseOf(i),{b,g}=cylBtns[i];
   let msg='Цилиндр '+(i+1)+' · '+strokes[j];b.title=msg;b.setAttribute('aria-label',msg);b.setAttribute('aria-pressed',i===tracked);cylLabels[i].setAttribute('aria-pressed',i===tracked);cylLabels[i].style.backgroundColor='#121921e8';cylLabels[i].style.borderColor=colors[j];cylLabels[i].style.color=colors[j];g.setAttribute('fill',colors[j]);
  }
  $('follow').textContent='Цилиндр '+(tracked+1);let j=phaseOf(tracked);
  $('strokeName').textContent=strokes[j];$('strokeName').style.setProperty('--stroke',colors[j]);$('explainText').textContent=dxMissed(tracked)&&j===2?'Сигнал пропуска. В этом цилиндре смесь не даёт нормального рабочего хода. Поршень продолжает двигаться вместе с коленвалом.':$('lesson').querySelector('p').textContent;
  $('valveState').innerHTML='<div><span>Впуск</span><b id="vIn"></b></div><div><span>Выпуск</span><b id="vOut"></b></div><span id="overlap"></span>';
 }
 let inlet=liftAt(angle,-1,tracked)*unit,outlet=liftAt(angle,1,tracked)*unit;
 for(let [n,len] of [['vIn',inlet],['vOut',outlet]]){let label=len>.00001?'Подъём '+(len<.05?'< 0,1':len.toFixed(1).replace('.',','))+' мм':'Закрыт';if($(n).textContent!==label)$(n).textContent=label;$(n).classList.toggle('open',len>.00001)}
 let both=inlet>.00001&&outlet>.00001;let message=both?'Перекрытие клапанов':inlet>.00001?'Впускные клапаны открыты':outlet>.00001?'Выпускные клапаны открыты':'Оба ряда закрыты';if($('overlap').textContent!==message)$('overlap').textContent=message;
 $('simAngle').textContent=deg+'° / 720°';$('crankAngle').textContent=deg+'°';$('camAngle').textContent=Math.floor(deg/2)+'°';
 for(let [i,{gas,flash,glow}] of chambers.entries()){
 let j=phaseOf(i),f=angle/PI%1,base=pistons[i][0].position.y+.378,h=Math.max(.04,1.495-base);
 const missed=dxMissed(i);gas.visible=doGas&&dx.frame.rpm>0;glow.visible=gas.visible||missed;gas.position.set(xs[i],base+h/2,0);gas.scale.y=h;
 let uniforms=gas.material.uniforms;uniforms.gas.value.set(colors[j]);uniforms.density.value=[.56,.52+.29*f,.82-.26*f,.54][j];uniforms.heat.value=j===2?Math.pow(1-f,2):0;
 let spark=j===1&&f>.94444?(f-.94444)/.05556:j===2&&f<.145?1-f/.145:0;
 if(missed&&j===2){uniforms.heat.value=0;uniforms.gas.value.set(0x657486);uniforms.density.value=.27}
 flash.visible=gas.visible&&!missed&&spark>.001;flash.material.opacity=spark;flash.scale.set(.45*spark,.056+spark*.05,.45*spark);
 glow.position.set(xs[i],base+.008,0);glow.material.color.set(missed?0xff4825:colors[j]);glow.scale.setScalar(missed?1.13:1);
 let p=tempV.set(xs[i],pistons[i][0].position.y+.018,0).project(camera),u=(p.x+1)*width*.5,v=(1-p.y)*height*.5,tag=cylLabels[i];
 tag.hidden=mask||Math.abs(C(yaw))<.26||v<65||v>height-116||u<10||u>width-10;
 tag.style.transform='translate('+u.toFixed(1)+'px,'+v.toFixed(1)+'px) translate(-50%,-50%)';
 let y=(9+(1.06-pistons[i][0].position.y)*27);cylBtns[i].p.setAttribute('transform','translate(0 '+y.toFixed(1)+')');cylBtns[i].g.setAttribute('height',Math.max(1,y-8).toFixed(1))
 }
 let count=0;
 for(let {type,index,color,points,line} of flows){
  const liquid=index<0,side=type==='intake'?-1:1;
  const issue=liquid&&dxFault(type==='oil'?'oil_bar':'coolant_c');
  const now=liquid?($(type).checked||issue):doGas&&dx.frame.rpm>0&&liftAt(angle,side,index)>.0001;
  if(liquid){line.material.color.set(issue?dxColors[type]:color);line.material.opacity=issue?.9:.38}
  if(issue)color=dxColors[type];
  line.visible=now;if(!now||dx.frame.rpm==null||dx.frame.rpm===0||type==='oil'&&dx.frame.oil_bar===0)continue;
  const event=timing[side>0?1:0],t=liquid?a/(4*PI):((angle/radians+180*crankAngles[index]-event.start+720)%720)/(event.end-event.start),number=liquid?(points[0].y===-.4?5:31):14;
  pc.set(color);for(let i=0;i<number;i++){
   let f=liquid?(t+i/number)%1:t*1.8-i*.073;if(f<0||f>=1)continue;
   let q=f*192,k=Math.floor(q);dummy.position.lerpVectors(points[k],points[k+1],q-k);dummy.scale.setScalar(liquid?.049:.059);
   dummy.updateMatrix();particles.setMatrixAt(count,dummy.matrix);particles.setColorAt(count++,pc)
  }
 }
 particles.count=count;particles.instanceMatrix.needsUpdate=true;if(particles.instanceColor)particles.instanceColor.needsUpdate=true;
 for(let {mesh,pts,x,lengths,rate} of traces){
  let total=lengths.at(-1);
  for(let i=0;i<mesh.count;i++){
   let pos=(a*rate+i*total/mesh.count)%total,k=0;while(lengths[k+1]<=pos)k++;
   let [y,z]=pts[k],[b,d]=pts[(k+1)%pts.length],f=(pos-lengths[k])/(lengths[k+1]-lengths[k]);
   dummy.position.set(x,y+(b-y)*f,z+(d-z)*f);dummy.scale.setScalar(1);dummy.rotation.x=Math.atan2(d-z,b-y);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)
  }
  mesh.instanceMatrix.needsUpdate=true
 }
}

// Faint dimension lines and component outlines on the studio datum plane.
let drawing;
function drafting(){
 const v=[],c=[];let tone=.46;
 function segment(x,y,a,b,m=tone){v.push(x,0,y,a,0,b);c.push(m,m)}
 function poly(p,m=tone,close=false){for(let i=1;i<p.length;i++)segment(...p[i-1],...p[i],m);if(close)segment(...p.at(-1),...p[0],m)}
 function arc(x,y,r,m=tone,a=0,b=TAU){let n=Math.ceil(r*14+19),p=[];for(let k=0;k<=n;k++){let t=a+k/n*(b-a);p.push([x+r*C(t),y+r*S(t)])}poly(p,m)}
 function cross(x,y,r){segment(x-r,y,x+r,y,.46);segment(x,y-r,x,y+r,.46)}
 function flange(x,y,r){
  for(let a of [.27,.31,.74,.91,1])arc(x,y,r*a,a===1?.78:.43);
  for(let j=0;j<12;j++){let a=j*PI/6;arc(x+C(a)*r*.83,y+S(a)*r*.83,r*.034,.72);
   segment(x+C(a)*r*.97,y+S(a)*r*.97,x+C(a)*r*1.07,y+S(a)*r*1.07,.58)}
  cross(x,y,r*1.13)
 }
 function contour(x,z,w,h,r,m){let a=w*.5,b=h*.5;poly([[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]].map(([u,v])=>[x+u,z+v]),m,true)}
 contour(0,0,7.9,5.8,.75,.75);contour(0,0,8.09,5.99,.8,.37);contour(0,0,7.55,5.5,.69,.44);
 for(let s of [-1,1]){
  for(let t of [-1,1]){arc(3.36*s,2.32*t,.112,.88);arc(3.36*s,2.32*t,.17,.57);cross(3.36*s,2.32*t,.27)}
  for(let x of [3.17,3.81,5.55,7.75])segment(x*s,-15,x*s,13,x===3.81?.45:.22);
  for(let y of [2.44,3.35,4.73,6.92])segment(-14,y*s,14,y*s,y===3.35?.47:.28);
  for(let j=-19;j<=19;j++)segment(j*.2,s*3.35,j*.2,s*(3.35+(j%5?.045:.15)),.5);
  for(let x of [-3.81,3.81])cross(x,3.35*s,.16);
  for(let j=0;j<28;j++)segment(j*.17-2.38,2.69*s,j*.17-2.27,2.57*s,.23)
 }
 flange(-5.93,-.39,1.4);flange(5.86,1.87,1.05);flange(7.47,-3.19,2.37);
 contour(-1.56,5.39,5.53,1.97,.27,.51);contour(-1.56,5.39,5.37,1.84,.25,.38);
 for(let x of xs){arc(x-1.56,5.39,.54,.55);arc(x-1.56,5.39,.48,.49);cross(x-1.56,5.39,.65)}
 segment(-11,0,12,0,.38);segment(0,-11,0,12,.37);
 for(let x of [-4,-2,0,2,4]){arc(x,-5.68,.73,.39);arc(x,-5.68,.55,.35);segment(x,-4.7,x,-6.99,.34)}
 for(let z of [-5.68,-5.76,-6.55])segment(-10,z,11,z,.56);
 for(let x of [4.78,4.99,5.22])poly([[x,7],[x,4.2],[x-.72,3.48],[x-.72,-1.37],[x+1.74,-3.83],[x+1.74,-10]],.44);
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('strength',new T.Float32BufferAttribute(c,1));
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{gain:{value:1}},vertexShader:'attribute float strength;varying float weight;varying vec2 plane;void main(){weight=strength;plane=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying float weight;varying vec2 plane;uniform float gain;void main(){float d=length(plane);float fade=(1.-smoothstep(3.5,10.8,d))*smoothstep(1.4,3.4,d);gl_FragColor=vec4(.62,.71,.84,gain*weight*.375*fade);}`});
 drawing=new T.LineSegments(geo,mat);drawing.position.y=-2.56;drawing.renderOrder=-5;scene.add(drawing);
}
function studioPanel(){
 const btn=$('panelBt');btn.onclick=()=>toggleSide(!document.body.classList.contains('wide'));
 function toggleSide(v){document.body.classList.toggle('wide',v);btn.querySelector('span').textContent=v?'Показать панель':'Скрыть панель';btn.title=btn.querySelector('span').textContent;btn.setAttribute('aria-label',btn.title)}
 $('side').addEventListener('show-panel',()=>toggleSide(false));
 document.addEventListener('keydown',ev=>{if(ev.code==='KeyH'&&ev.target.tagName!=='INPUT'&&!ev.ctrlKey&&!ev.altKey&&!ev.metaKey&&!$('guide').open)btn.click()});
}
function fadeGhost(s){
 s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`float rimAmt=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),3.);
  outgoingLight=mix(outgoingLight*.59,vec3(.56,.7,.88),.19+rimAmt*.60);
  diffuseColor.a*=.64+1.42*rimAmt;
  #include <opaque_fragment>`);
}

boot();