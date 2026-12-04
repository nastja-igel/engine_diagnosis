// UI START
const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)],icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>',ico=k=>'<i>'+icon(k)+'</i>';
all('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i));
const canvas=$('view'),stage=$('stage'),scene=new T.Scene(),camera=new T.OrthographicCamera(-5,5,5,-5,.01,150),ray=new T.Raycaster(),pics={},baseYaw=.695,basePitch=.429;
let mode=0,selected='',hover='',iso=false,running=false,angle=.84,scale=1,yaw=baseYaw,pitch=basePitch,panX=0,panY=0,amount=0,target=0,from=0,start=0,frame=0,last=0,speed=1,width=0,height=0,modelSize=1,ready=false,renderer,light,shadow,focusCenter=new V(),focusSize=1;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v)),norm=s=>s.trim().toLowerCase().replaceAll('ё','е'),toRad=PI/180;
const highlight=materials.map(m=>{let n=m.clone();n.emissive.setHex(0x6ca9ff);n.emissiveIntensity=.38;return n});
function mark(){
 let pick=hover||selected;
 for(let m of rays){applyFinish(m,pick)}
 all('.item').forEach(el=>el.classList.toggle('lit',hover===el.dataset.part));draw()
}
function visible(){for(let g of items)g.visible=iso?g.userData.id===selected:mode!==2||inside.has(g.userData.id)}
function cam(y,p,center,span,w,h,dx=0,dy=0){
 camera.position.set(S(y)*C(p),S(p),C(y)*C(p)).multiplyScalar(40).add(center);camera.lookAt(center);
 camera.top=span*(.5+dy/h);camera.bottom=camera.top-span;camera.left=-span*(.5*w+dx)/h;camera.right=camera.left+span*w/h;camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
function bounds(id,axis=false){
 let box=new T.Box3(),v=new V();for(let m of byId[id]){
 let a=m.geometry.attributes.position,mat=m.parent.matrixWorld;
 for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(mat);if(axis)v.applyMatrix4(camera.matrixWorldInverse);box.expandByPoint(v)}
 }return box
}
function thumbnail(id){
 for(let g of items)g.visible=g.userData.id===id;
 let center=bounds(id).getCenter(new V());cam(.63,.46,center,5,240,154);let b=bounds(id,true),s=b.getSize(new V()),c=b.getCenter(new V());
 let span=Math.max(s.y,s.x*154/240)*1.06;
 cam(.63,.46,center,span,240,154,-c.x*154/span,c.y*154/span);
 renderer.render(scene,camera);pics[id]=canvas.toDataURL('image/png')
}
function init(){
 renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});renderer.setClearColor(0,0);renderer.setSize(240,154,false);
 prepareSurfaces();scene.add(root);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;let pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment();scene.environment=pm.fromScene(room,.038).texture;scene.environmentIntensity=.54;scene.environmentRotation.y=.48;pm.dispose();room.dispose();
 light=new T.DirectionalLight(0xeff5ff,2.43);light.position.set(-4,8,5);scene.add(light);
 let fill=new T.DirectionalLight(0xc8dcff,2.51);fill.position.set(5,2,-4);scene.add(fill);let kick=new T.DirectionalLight(0xffead7,.97);kick.position.set(5,2,4);scene.add(kick);scene.add(new T.HemisphereLight(0xf4f7ff,0x85909d,.13));
 root.updateMatrixWorld(true);for(let id of Object.keys(parts))thumbnail(id);
 visible();renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;light.castShadow=true;light.shadow.mapSize.set(1536,1536);
 Object.assign(light.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.1,far:24});light.shadow.camera.updateProjectionMatrix();light.shadow.normalBias=.014;light.shadow.bias=-.00035;light.shadow.intensity=.78;
 const c=document.createElement('canvas');c.width=c.height=256;let ctx=c.getContext('2d'),grad=ctx.createRadialGradient(128,128,0,128,128,128);for(let [p,a] of [[0,.96],[.35,.8],[.65,.42],[1,0]])grad.addColorStop(p,'rgba(0,1,3,'+a+')');ctx.fillStyle=grad;ctx.fillRect(0,0,256,256);
 shadow=new T.Mesh(new T.PlaneGeometry(9.35,5.8),new T.MeshBasicMaterial({transparent:true,map:new T.CanvasTexture(c),depthWrite:false}));shadow.rotation.x=-PI/2;shadow.position.set(-.085,-2.539,0);scene.add(shadow);ready=true;setupSimulation();dxSetup();drafting();studioPanel();resize();catalog();$('loading').hidden=true;new ResizeObserver(resize).observe(stage);
}
function resize(){width=stage.clientWidth;height=stage.clientHeight;renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt(2100000/(width*height))));renderer.setSize(width,height,false);draw()}
function draw(){if(!frame&&ready)frame=requestAnimationFrame(render)}
function render(t){
 frame=0;const elapsed=last?Math.max(0,(t-last)/1000):0;last=t;
 const dt=dxCurrent()&&dxRecording()&&dx.rows.length>1?elapsed:Math.min(.075,elapsed);
 if(amount!==target){let k=clamp((t-start)/650,0,1);amount=from+(target-from)*k*k*(3-2*k);if(k===1)amount=target}
 if(running)dxAdvance(dt);
 let e=iso?0:amount;expansion=e;pose(angle+rounds*4*PI);root.updateMatrixWorld(true);
 let narrow=width<660,advanced=mode!==0&&!iso,small=height<560;
 let top=small?(advanced?42:77):height<730?77:100,bottom=advanced?(small?121:155):(small?65:98);
 if(mode===3&&!iso){top=small?60:105;bottom=small?120:148}if(mode===2&&!iso)top=small?77:height<730?95:130;let vh=Math.max(height-top-bottom,height*.46);
 let span=Math.max((mode===2?5.94:6.43)/vh,(mode===2?7.48:mode===3?7.95:8.17)/(width*(narrow?.93:.91)))*height;
 let blown=Math.max(14.88/vh,16.1/(width*.94))*height;
 if(iso)span=Math.max(focusSize/vh,focusSize/(width*.83))*height;else span+=(blown-span)*e;
 let center=iso?focusCenter:new V(.09+.35*e,(mode===2?.49:.22)+1.15*e,-.06+.37*e);
 modelSize=span/scale;cam(yaw,pitch,center,modelSize,width,height,panX,panY+(top-bottom)/2+(advanced?0:small?0:12));
 shadow.visible=!iso&&mode!==2&&e<.33&&pitch>.02;shadow.material.opacity=clamp(1-e*3,0,1);light.castShadow=!iso&&mode===0&&!e;renderer.shadowMap.needsUpdate=light.castShadow&&(!light.shadow.map||light.userData.changed);light.userData.changed=false;
 if(mode===2&&!iso){
 let pix=new V(0,.035,.51).applyMatrix4(pistons[0][0].matrixWorld).project(camera);
 $('marker').style.left=((pix.x+1)*width/2)+'px';$('marker').style.top=((1-pix.y)*height/2)+'px'
 }
 drawing.visible=!iso&&pitch>0&&e<.75;drawing.material.uniforms.gain.value=clamp(pitch*5.5,0,1)*(1-e);animateSim();renderFinish();gizmo();
 const moving=!dxCurrent()||dx.frame.rpm>0||(dxRecording()&&dx.rows.length>1);
 if((running&&moving)||amount!==target)draw()
}
let prevView;function gizmo(){let view=yaw+":"+pitch;if(view===prevView)return;prevView=view;let s='';let vectors=[[C(yaw),S(pitch)*S(yaw),'X','#db603a'],[0,-C(pitch),'Y','#399771'],[-S(yaw),S(pitch)*C(yaw),'Z','#467dbe']];
 for(let [x,y,k,c]of vectors)s+='<path d="M0 0L'+x*26+' '+y*26+'" stroke="'+c+'" stroke-width="1.8"/><circle cx="'+x*26+'" cy="'+y*26+'" r="3.2" fill="'+c+'"/><text text-anchor="middle" dominant-baseline="middle" fill="'+c+'" x="'+x*36+'" y="'+(y*36+1)+'" font-size="11" font-weight="650">'+k+'</text>';
 $('gizmo').firstElementChild.innerHTML=s+'<circle r="3" fill="#626b75"/>'
}
const opened=new Set([0]);
function entry(p){return '<button class="item" data-part="'+p.id+'"><img class="thumb" alt="" src="'+(pics[p.id]||'')+'"><span>'+p.name+'</span></button>'}
function catalog(){
 let q=norm($('search').value).replace(/поршень|поршня|поршней/g,'поршн').replace(/свеча|свечей/g,'свеч').replace(/коленчатого/g,'коленчат').replace(/головки/g,'головк').replace(/кольцо/g,'кольц').replace(/шатуна/g,'шатун').replace(/палец/g,'пальц').replace(/масло$/g,'масл'),html='',n=0;
 categories.forEach(([cat,ic],idx)=>{let a=Object.values(parts).filter(p=>p.cat===idx&&q.split(/\s+/).every(w=>norm(p.name+' '+p.alias+' '+cat).includes(w)));if(!a.length)return;n+=a.length;let show=q||opened.has(idx);
 html+='<div class="section"><button class="group" data-cat="'+idx+'" aria-expanded="'+!!show+'">'+ico(ic)+'<span>'+cat+'</span>'+ico('ChevronDown')+'</button><div class="entries" '+(show?'':'hidden')+'>'+a.map(entry).join('')+'</div></div>'
 });$('list').innerHTML=html||'<div class="empty">Ничего не найдено. Попробуйте «поршень», «ГРМ» или «клапан».</div>';$('count').textContent=n;$('clear').hidden=!q;
}
function showPart(id){
 if(!id)return closePart();$('side').dispatchEvent(new Event('show-panel'));clearHover();let staying=iso;iso=false;selected=id;let p=parts[id];stop();
 if(mode===3){dx.tab=false;monitorMode=false;}if(!staying){if(mode===2&&!inside.has(id))switchTo(['liner','stud','guide','pickup','bearing','gasket','fuel','pump','starter','intake','throttle'].includes(id)?1:0,true);else if(mode===0&&inside.has(id)&&!['fly','belt'].includes(id))switchTo(2,true);else if(mode===0&&['liner','stud','guide','pickup','bearing','gasket','fuel','pump','starter','intake','throttle'].includes(id))switchTo(1,true)}
 $('catalog').hidden=true;$('detail').hidden=false;$('detail').innerHTML='<div class="row"><button class="crumb" id="back">'+ico('Layers')+'Все детали</button><button class="square" aria-label="Закрыть" id="closePart">'+ico('X')+'</button></div><img alt="" class="partPic" src="'+pics[id]+'"><div class="category">'+categories[p.cat][0]+'</div><h2 class="partTitle">'+p.name+'</h2><p>'+p.short+' '+p.desc+'</p><button id="isolate" class="primary"></button><p>'+p.more+'</p><div class="more">Связанные детали</div>'+p.links.map(k=>entry(parts[k])).join('');
 $('side').scrollTop=0;$('back').onclick=$('closePart').onclick=closePart;$('isolate').onclick=()=>isolate(!iso);
 isolate(staying);
}
function isolate(v){
 iso=v;clearHover();if(v){stop();move(0);pose(angle);root.updateMatrixWorld(true);let b=bounds(selected);focusCenter=b.getCenter(new V());let s=b.getSize(new V());focusSize=Math.max(s.x,s.y,s.z)*1.19;reset()}else if($('leave').hidden===false)reset();
 $('leave').hidden=!v;if(selected)$('isolate').innerHTML=ico(v?'Shrink':'Focus')+(v?'Вернуть в модель':'Рассмотреть отдельно');visible();syncUI();mark()
}
function closePart(){selected='';$('catalog').hidden=false;$('detail').hidden=true;isolate(false);$('side').scrollTop=0}
$('side').addEventListener('click',ev=>{let b=ev.target.closest('[data-cat]');if(b){let i=+b.dataset.cat;let show=b.getAttribute('aria-expanded')!=='true';if(show)opened.add(i);else opened.delete(i);b.setAttribute('aria-expanded',show);b.nextElementSibling.hidden=!show;if(show)b.scrollIntoView({block:'nearest'});return}
 let btn=ev.target.closest('[data-part]');if(btn)showPart(btn.dataset.part)});
$('side').onpointerover=ev=>{if(ev.pointerType==='touch'||iso)return;let id=ev.target.closest('[data-part]')?.dataset.part||'';if(id!==hover){hover=id;mark()}};
$('side').onpointerleave=()=>clearHover();$('search').oninput=catalog;$('clear').onclick=()=>{$('search').value='';catalog();$('search').focus()};
function syncUI(){
 syncMonitor();
 $('heading').hidden=mode>=2&&!iso;$('lesson').hidden=$('marker').hidden=mode!==2||iso;
 all('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.mode===mode));$('spread').hidden=mode!==1||iso;$('cycle').hidden=mode<2||iso;stage.classList.toggle('advanced',mode!==0&&!iso);syncCycle()
}
function spread(v,animated){from=amount;target=v;start=performance.now();if(!animated||matchMedia('(prefers-reduced-motion: reduce)').matches)amount=v;$('val').value=Math.round(v*100)+'%';$('amount').value=Math.round(v*100);draw()}
function switchTo(m,keep=false){stop();clearHover();if(!keep)closePart();mode=m;monitorMode=m===3;reset();spread(m===1?1:0,m!==3);visible();syncUI();light.userData.changed=true;mark();if(m===3&&!reduceMotion)startMotion()}
all('[data-mode]').forEach(b=>b.onclick=()=>switchTo(+b.dataset.mode));$('amount').oninput=ev=>spread(+ev.target.value/100,false);
function stop(){running=false;dxPlayLabel();draw();$('play').innerHTML=ico('Play');$('play').title='Запустить';$('play').setAttribute('aria-label','Запустить')}
let shown=-1;
function syncCycle(){let j=phaseOf(mode===3?tracked:0);$('clock').value=Math.floor(angle/toRad+1e-7);if(j===shown)return;shown=j;
 let label=['Впуск','Сжатие','Рабочий ход','Выпуск'][j];$('phase').lastElementChild.textContent=label;
 $('lesson').querySelector('h2').textContent=label;
 $('lesson').querySelector('p').textContent=['Поршень идёт вниз. Через впускные клапаны в цилиндр поступает смесь воздуха и бензина.','Поршень поднимается. После закрытия впускных клапанов смесь сжимается. Перед верхней точкой появляется искра.','Смесь сгорает. Расширяющиеся газы толкают поршень вниз, а шатун передаёт усилие на коленвал.','Поршень выталкивает газы. К концу выпуска начинают открываться и впускные клапаны.'][j]
}
$('play').onclick=()=>{if(running)return stop();startMotion()};function startMotion(){if(dxCurrent()&&dxRecording()&&dx.ended)dxSeekTo(0);running=true;dxPlayLabel();last=0;$('play').innerHTML=ico('Pause');$('play').title='Пауза';$('play').setAttribute('aria-label','Пауза');draw()};
$('clock').oninput=e=>{stop();angle=+e.target.value*toRad;syncCycle();draw()};$('phase').onclick=()=>{stop();let step=Math.floor(angle/PI)+1.5;if(step>=4)rounds++;angle=(step%4)*PI;syncCycle();draw()};$('speed').onclick=()=>{speed=speed===1?.5:speed===.5?.25:1;$('speed').textContent=String(speed).replace('.',',')+'×'};
function reset(){scale=1;panX=panY=0;yaw=mode===3&&!iso?.437:mode===2&&!iso?.26:baseYaw;pitch=mode===3&&!iso?.237:mode===2&&!iso?.17:basePitch;draw()}
function zoom(d){scale=clamp(scale*d,.5,4.5);draw()}
$('plus').onclick=()=>zoom(1.2);$('minus').onclick=()=>zoom(1/1.2);$('reset').onclick=reset;$('leave').onclick=()=>isolate(false);
$('help').onclick=()=>{$('guide').showModal()};$('close').onclick=()=>$('guide').close();
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{document.body.classList.toggle('expanded');$('full').innerHTML=ico(document.body.classList.contains('expanded')?'Minimize':'Maximize')}};
document.onfullscreenchange=()=>{$('full').innerHTML=ico(document.fullscreenElement?'Minimize':'Maximize');$('full').title=document.fullscreenElement?'Выйти из полноэкранного режима':'На весь экран'};
function at(ev){let r=canvas.getBoundingClientRect();return [ev.clientX-r.left,ev.clientY-r.top]}
function hit(x,y){ray.setFromCamera({x:x/width*2-1,y:1-y/height*2},camera);return ray.intersectObjects(rays.filter(m=>m.parent.visible&&m.visible&&(!m.material.transparent||m.material.opacity>.48)),false)[0]?.object.userData.id||''}
function clearHover(){if(hover){hover='';mark()}$('tip').hidden=true;canvas.style.cursor='grab'}
let pointers=new Map(),drag=false,initial=[0,0],pending=0,latest;
function distance(){let [a,b]=[...pointers.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,at(e));drag=pointers.size>1;initial=at(e);clearHover();canvas.style.cursor='grabbing'};
canvas.onpointermove=e=>{
 const [x,y]=at(e);if(pointers.has(e.pointerId)){
 let [a,b]=pointers.get(e.pointerId),d=pointers.size===2?distance():0;pointers.set(e.pointerId,[x,y]);if(Math.hypot(x-initial[0],y-initial[1])>4)drag=true;
 if(d){zoom(distance()/d);return}if(!drag)return;
 if(e.buttons===2||e.shiftKey){panX+=x-a;panY+=y-b}else{yaw-=(x-a)*.009;pitch=clamp(pitch+(y-b)*.008,-1.52,1.52)}draw();return
 }
 if(e.pointerType==='touch'||iso)return;latest=[x,y];if(!pending)pending=requestAnimationFrame(()=>{pending=0;if(pointers.size||!latest)return;let [x,y]=latest,id=hit(x,y);if(!id)return clearHover();if(id!==hover){hover=id;mark()}
 canvas.style.cursor='pointer';let p=parts[id],t=$('tip');t.hidden=false;t.innerHTML='<b>'+p.name+'</b><span>'+p.short+'</span>';t.style.left=clamp(x+18+t.offsetWidth>width?x-t.offsetWidth-16:x+18,8,width-t.offsetWidth-9)+'px';t.style.top=clamp(y>t.offsetHeight+20?y-t.offsetHeight-14:y+18,8,height-t.offsetHeight-8)+'px'})
};
canvas.onpointerleave=()=>{latest=null;clearHover()};canvas.onpointerup=e=>{if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);canvas.style.cursor='grab';if(!drag&&!iso&&e.button===0)showPart(hit(...at(e)))};
canvas.onpointercancel=e=>pointers.delete(e.pointerId);canvas.oncontextmenu=e=>e.preventDefault();canvas.onwheel=e=>{e.preventDefault();clearHover();zoom(Math.exp(-e.deltaY*.0014))};
document.onkeydown=e=>{if($('guide').open||e.target.tagName==='INPUT')return;if(e.code==='Space'&&mode>=2&&!iso&&e.target.tagName!=='BUTTON'){e.preventDefault();$('play').click();return}if(e.key==='Escape')return iso?isolate(false):closePart();if(e.target.tagName==='BUTTON')return;
 switch(e.key){case 'ArrowRight':yaw+=.12;break;case 'ArrowLeft':yaw-=.12;break;case 'ArrowUp':pitch+=.1;break;case 'ArrowDown':pitch-=.1;break;case '+':case '=':zoom(1.15);break;case '-':zoom(.87);break;case '0':reset();break;default:return}pitch=clamp(pitch,-1.52,1.52);e.preventDefault();draw()};
function boot(){try{init();switchTo(3)}catch(err){console.error(err);$('loading').textContent='Не удалось включить 3D. Откройте страницу в браузере с поддержкой WebGL 2. '+err.message;catalog()}

}
