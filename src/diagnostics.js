// The adapter, file player and manual controls use the same diagnostic rules.
const Signals=createSignalModel();
const dx={
  tab:true,source:'manual',manual:Signals.normal(),frame:Signals.normal(),
  limits:{...Signals.defaults},alerts:[],flags:new Set(),rows:[],time:0,
  idx:-1,name:'',stale:false,ended:false,integral:[],liveLast:-1,expires:0
};
const dxHeat=materials.map(m=>{const v=m.clone();v.emissive.setHex(0xff3a17);v.emissiveIntensity=.9;return v});
const dText=(id,value)=>{const n=$(id);if(n.textContent!==value)n.textContent=value};
const dFmt=(n,f=1)=>n==null?'—':n.toLocaleString('ru-RU',{maximumFractionDigits:f});
const dxRate=PI*.63/850;
const dxRecording=()=>dx.source==='record'&&dx.rows.length>0;
const dxCurrent=()=>mode===3&&!iso;
const dxFault=(k)=>dxCurrent()&&dx.flags.has(k);
const dxMissed=i=>dxFault('misfire_'+(i+1))&&dx.frame.rpm>0;
const dxColors={coolant:0xff512d,oil:0xff385c};
function diagnosticPart(mesh) {
  if(!dxCurrent()||!dx.alerts.length)return false;
  const g=mesh.parent;
  if(g===crank&&dx.flags.has('rpm'))return true;
  if(g.userData.id==='alternator'&&dx.flags.has('voltage_v'))return true;
  return false;
}
function dxDisplay(){
  const enabled=dxCurrent(),view=enabled&&dx.tab&&!selected;
  $('diagnostics').hidden=!view;
  $('diagnosticTab').classList.toggle('active',view);
  if(view){
    $('monitor').hidden=$('catalog').hidden=true;
    for(const id of ['monitorTab','partsTab'])$(id).classList.remove('active');
  }
  $('dxBadge').hidden=!enabled;
}
function dxOpen(){
  $('side').dispatchEvent(new Event('show-panel'));dx.tab=true;
  monitorMode=true;closePart();$('side').scrollTop=0;syncMonitor();dxPaint();
}
function dxPaint(){
  const manual=dx.source==='manual',live=dx.source==='live',record=dxRecording();
  const f=dx.frame;
  const previous=dx.flags;
  dx.alerts=Signals.faults(f,dx.limits);dx.flags=new Set(dx.alerts.map(x=>x.key));
  const unknown=Signals.names.filter(k=>f[k]==null);
  const title=dx.stale?'Данные устарели':dx.alerts.length?'Отклонений: '+dx.alerts.length:
    unknown.length===Signals.names.length?'Нет данных':f.rpm===0?'Двигатель остановлен':
    unknown.length?'Неполные данные':'В пределах профиля';
  const signal=dx.stale?'old':dx.alerts.length?'bad':unknown.length||f.rpm===0?'old':'ok';
  const source=manual?'Вручную':live?'Поток':dx.name||'Запись';
  $('dxManual').setAttribute('aria-pressed',manual);
  $('dxRecord').setAttribute('aria-pressed',!manual);
  $('dxPresets').hidden=!manual;$('dxSource').hidden=manual;
  $('dxPlayback').hidden=!record;
  $('dxResult').dataset.state=signal;
  $('dxResult').textContent=title;
  const detail=unknown.length?'Нет показаний: '+unknown.length+' из '+Signals.names.length+'. ':'';
  const missingRPM=f.rpm==null?'Без оборотов движение приостановлено.':f.rpm===0?'При остановке пороги давления и напряжения не применяются.':'';
  const info=detail+missingRPM;
  if(info){let p=document.createElement('p');p.textContent=info;$('dxResult').append(p)}
  $('dxBadge').dataset.state=signal;
  const sourceLabel=manual?'Модель':live?'Поток':dx.name==='Демозапись'?'Демо':'Запись';
  const alertLabel=dx.alerts.length?dx.alerts[0].title+(dx.alerts.length>1?' +'+(dx.alerts.length-1):''):'';
  $('dxBadge').textContent=sourceLabel+' · '+(f.rpm==null?'нет об/мин':dFmt(f.rpm,0)+' об/мин')+(alertLabel?'\n'+alertLabel:dx.stale?' · нет связи':'');
  $('dxBadge').title='Открыть диагностику';
  $('dxAlerts').replaceChildren();
  for(const a of dx.alerts){
    const item=document.createElement('button');item.className='dx-alert';
    const head=document.createElement('b');head.textContent=a.title;
    const note=document.createElement('span');note.textContent=a.note;
    if(!a.key.startsWith('misfire_')){
      const readout=document.createElement('span');
      readout.className='dx-compare';
      const above=['rpm','coolant_c'].includes(a.key);
      readout.textContent=dFmt(f[a.key],2)+' '+Signals.fields[a.key][1]+' · '+(above?'макс. ':'мин. ')+dFmt(dx.limits[a.key],2);
      item.append(head,readout,note)
    }else item.append(head,note);
    item.title='Показать на модели';
    item.onclick=()=>{
      reset();if(a.cylinder!=null){tracked=a.cylinder;shownState='';shown=-1;syncMonitor();syncCycle()}
      if(a.key==='voltage_v'){yaw=.87;pitch=.28}
      if(a.key==='coolant_c'){yaw=-.28;pitch=.35}
      if(a.key==='oil_bar'){yaw=.22;pitch=.07}
      if(opacity>.3){$('opacity').value=84;$('opacity').oninput()}
      draw();
    };
    $('dxAlerts').append(item)
  }
  for(const [k,[label,u]] of Object.entries(Signals.fields)){
    const slider=$('set_'+k),val=f[k],line=$('field_'+k);
    slider.hidden=!manual;slider.value=val??0;
    line.classList.toggle('fault',dx.flags.has(k));
    const txt=val==null?'Нет данных':dFmt(val,k==='rpm'?0:2)+' '+u;
    dText('read_'+k,txt);slider.setAttribute('aria-valuetext',txt);
  }
  let count=0;
  Signals.flags.forEach((k,i)=>{
    const b=$('mis_'+i),miss=f[k]===1;
    b.disabled=!manual;b.setAttribute('aria-pressed',miss);b.textContent=f[k]==null?'—':String(i+1);
    b.setAttribute('aria-label','Цилиндр '+(i+1)+(f[k]==null?' без данных':' · пропуски'));
    cylLabels[i].classList.toggle('dx-flagged',miss);
    cylBtns[i].b.classList.toggle('dx-flagged',miss);
    if(miss)count++;
  });
  dText('dxMissValue',count?count+' из 4':Signals.flags.some(k=>f[k]==null)?'—':'Нет');
  dText('dxMissHelp',manual?'Выберите цилиндры для моделирования пропусков.':'Красный цвет обозначает пропуски. Прочерк означает отсутствие данных.');
  $('dxRecord').textContent=live?'Поток':'Запись';
  $('dxName').textContent=source;$('dxName').title=source;
  if(record)dxPosition();
  if(previous.size!==dx.flags.size||[...previous].some(k=>!dx.flags.has(k))){
    shownState='';shown=-1;syncCycle();mark()
  }else draw();
}
function dxTabManual(){
  const resume=running||dx.stale||dx.ended||(!dxRecording()&&dx.source==='record');
  dxDisconnect();dx.source='manual';dx.stale=false;dx.ended=false;
  dx.frame=dx.manual;$('dxError').hidden=true;dxPaint();
  if(resume&&!running&&!reduceMotion)startMotion()
}
function dxPosition(){
  if(!dxRecording())return;
  const duration=dx.rows.at(-1).time_ms-dx.rows[0].time_ms;
  $('dxSeek').value=dx.time;
  $('dxSeek').disabled=!duration;
  $('dxCursor').setAttribute('x1',duration?dx.time/duration*280:0);
  $('dxCursor').setAttribute('x2',duration?dx.time/duration*280:0);
  dText('dxTime',dFmt(dx.time/1000,1)+' / '+dFmt(duration/1000,1)+' с');
  $('dxPrev').disabled=dx.idx===0;$('dxNext').disabled=dx.idx===dx.rows.length-1;
  dxPlayLabel();
}
function dxPlayLabel(){
  dText('dxPlay',running?'Пауза':dx.ended?'Сначала':'Пуск')
}
function dxGraph(){
  if(!dx.rows.length)return;
  const start=dx.rows[0].time_ms,duration=dx.rows.at(-1).time_ms-start;
  const max=dx.rows.reduce((acc,f)=>Math.max(acc,f.rpm||0),1000);
  const svg=$('dxPlot');let intervals='',path='',pen=false;
  const group=Math.max(1,Math.ceil(dx.rows.length/420));
  for(let i=0;i<dx.rows.length;i+=group){
    const item=dx.rows[i],x=(item.time_ms-start)/(duration||1)*280;
    const next=dx.rows[i+group],end=next?(next.time_ms-start)/(duration||1)*280:280;
    let has=false;
    for(let j=i;j<Math.min(dx.rows.length,i+group);j++)if(Signals.faults(dx.rows[j],dx.limits).length){has=true;break}
    if(has)intervals+='<rect x="'+Math.min(279,x)+'" width="'+Math.max(1,end-x)+'" height="48" fill="#ec6843" opacity=".24"/>';
    if(item.rpm==null){pen=false;continue}
    const y=43-37*item.rpm/max;
    path+=(pen?' L':' M')+x+' '+y+' H'+end;pen=true;
  }
  svg.innerHTML=intervals+'<path fill="none" stroke="#bad5f6" stroke-width="1.5" d="'+path+'"/><line id="dxCursor" x1="0" x2="0" y1="0" y2="48" stroke="white" stroke-width="2"/>';
}
function dxSeekTo(ms,reposition=true){
  const rows=dx.rows,first=rows[0].time_ms,duration=rows.at(-1).time_ms-first;
  dx.time=clamp(ms,0,duration);
  const i=Signals.indexAt(rows,first+dx.time),f=rows[i],changed=i!==dx.idx;
  dx.idx=i;dx.frame=f;dx.ended=dx.time>=duration&&duration>0;
  if(reposition){
    const total=.84+dx.integral[i]+(dx.time-(f.time_ms-first))*.001*(f.rpm??0)*dxRate;
    rounds=Math.floor(total/(4*PI));angle=total%(4*PI);
  }
  if(changed)dxPaint();else dxPosition();
  syncCycle();if(!running)draw()
}
function dxLoad(rows,name){
  stop();dxDisconnect();dx.stale=false;dx.source='record';dx.rows=rows;dx.name=name;dx.idx=-1;
  dx.integral=[0];for(let i=1;i<rows.length;i++){
    dx.integral.push(dx.integral[i-1]+(rows[i].time_ms-rows[i-1].time_ms)*.001*(rows[i-1].rpm??0)*dxRate);
  }
  $('dxSeek').max=rows.at(-1).time_ms-rows[0].time_ms;
  $('dxError').hidden=true;dxGraph();dxSeekTo(0);
}
function dxAdvance(dt){
  if(dxCurrent()&&dxRecording()&&dx.rows.length>1){
    dxSeekTo(dx.time+dt*speed*1000);
    if(dx.ended)stop();
    return;
  }
  const rpm=dxCurrent()?dx.frame.rpm:850;
  let v=(rpm??0)*dxRate;
  if(dxCurrent()&&dx.source==='manual'&&rpm>0){
    // Teaching-only torque ripple. A measured rpm signal is never modulated.
    if(dxMissed(phaseOffset.findIndex((_,i)=>phaseOf(i)===2)))v*=1-.28*Math.sin(angle%PI);
  }
  angle+=dt*speed*v;
  if(angle>=4*PI){angle-=4*PI;rounds++}
  syncCycle()
}
function dxDisconnect(){clearTimeout(dx.expires);dx.liveLast=-1}
function dxPush(raw){
  const frame=Signals.sample(raw,dx.source==='live'?dx.liveLast:-1);
  const reconnect=dx.stale||dx.source!=='live';
  dxDisconnect();dx.liveLast=frame.time_ms;dx.source='live';dx.frame=frame;dx.stale=false;dx.ended=false;
  dx.expires=setTimeout(()=>{
    dx.stale=true;dx.frame={};if(dxCurrent())stop();dxPaint()
  },3000);
  if(reconnect&&dxCurrent()&&!running&&!reduceMotion)startMotion();
  dxPaint()
}
function dxSetup(){
  const tools=$('dxFields');
  for(const [k,[label,u,min,max,step,,manualMax]] of Object.entries(Signals.fields)){
    const lo=k==='coolant_c'?-30:0;
    tools.insertAdjacentHTML('beforeend','<div class="dx-field" id="field_'+k+'"><div class="row"><label for="set_'+k+'">'+label+'</label><output id="read_'+k+'"></output></div><input id="set_'+k+'" type="range" min="'+lo+'" max="'+manualMax+'" step="'+step+'"></div>');
    $('set_'+k).oninput=e=>{dx.manual[k]=+e.target.value;dx.frame=dx.manual;dxPaint()};
    const sign=['rpm','coolant_c'].includes(k)?'макс.':'мин.';
    $('dxLimits').insertAdjacentHTML('beforeend','<label class="row">'+label+' · '+sign+' '+u+'<input type="number" min="'+min+'" max="'+max+'" step="any" required id="limit_'+k+'" value="'+dx.limits[k]+'"></label>');
  }
  Signals.flags.forEach((k,i)=>{
    const b=document.createElement('button');b.id='mis_'+i;
    b.onclick=()=>{dx.manual[k]=1-dx.manual[k];dx.frame=dx.manual;dxPaint()};$('dxCylinder').append(b)
  });
  $('dxManual').onclick=dxTabManual;
  $('dxRecord').onclick=()=>{
    if(dx.source==='record')return;
    stop();dxDisconnect();dx.source='record';dx.stale=false;
    if(dx.rows.length){dx.idx=-1;dxSeekTo(dx.time)}else{dx.frame={};dxPaint()}
  };
  $('dxReset').onclick=()=>{
    dx.manual=Signals.normal();dx.limits={...Signals.defaults};
    for(const k in dx.limits)$('limit_'+k).value=dx.limits[k];
    $('dxLimitsError').textContent='';dx.rows=[];dx.idx=-1;dx.time=0;dx.name='';dxTabManual()
  };
  $('dxApply').onclick=()=>{
    const limits={};
    for(const k in dx.limits){
      const n=$('limit_'+k);
      if(!n.reportValidity())return;
      limits[k]=n.valueAsNumber
    }
    dx.limits=limits;dxGraph();dxPaint();$('dxProfile').open=false;$('side').scrollTop=0
  };
  all('[data-case]').forEach(b=>b.onclick=()=>{
    dx.manual=Signals.normal();
    Object.assign(dx.manual,{heat:{coolant_c:116},oil:{oil_bar:.3},miss:{misfire_3:1}}[b.dataset.case]);
    dxTabManual();if(!running&&!reduceMotion)startMotion();
    if(b.dataset.case==='miss'){tracked=2;syncMonitor();syncCycle()}
  });
  $('dxExample').onclick=()=>{dxLoad(Signals.demo(),'Демозапись');if(!reduceMotion)startMotion()};
  $('dxLoad').onclick=()=>$('dxFile').click();
  $('dxFile').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    e.target.value='';
    try{
      if(file.size>8*1024*1024)throw Error('Файл больше 8 МБ.');
      const rows=Signals.parse(await file.text());
      if(dx.source==='record')dxLoad(rows,file.name)
    }catch(err){$('dxError').hidden=false;$('dxError').textContent='Запись не загружена. '+err.message}
  };
  $('dxPlay').onclick=()=>$('play').click();
  $('dxSeek').oninput=e=>{stop();dxSeekTo(+e.target.value)};
  for(const [id,delta] of [['dxPrev',-1],['dxNext',1]]){
    $(id).onclick=()=>{stop();dxSeekTo(dx.rows[dx.idx+delta].time_ms-dx.rows[0].time_ms)}
  }
  $('dxSave').onclick=()=>{
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(Signals.demo(),null,2)],{type:'application/json'}));a.download='TAKT-demo.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
  };
  $('diagnosticTab').onclick=$('dxBadge').onclick=dxOpen;
  window.TaktTelemetry=Object.freeze({push:dxPush,disconnect:dxTabManual,load:rows=>dxLoad(Signals.parse(JSON.stringify(rows)),'Запись адаптера')});
  dx.frame=dx.manual;dxPaint()
}
