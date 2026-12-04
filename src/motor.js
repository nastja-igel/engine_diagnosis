const B=batch('block'),H=batch('head'),G=batch('gasket'),P=batch('pan'),K=batch('cover'),O=batch('cap'),ET=batch('exhaust'),IN=batch('intake'),TH=batch('throttle'),F=batch('fuel'),A=batch('alternator'),D=batch('drive'),W=batch('pump'),M=batch('filter'),J=batch('stick'),U=batch('starter'),L=batch('belt');
// Nominal model dimensions in mm. The scene uses 80 mm per unit.
const unit=80, bore=.525, linerOD=.56, crankAngles=[0,1,3,2], valveTilt=Math.atan2(.317,.79);
const timing=[{start:-10,end:218,lift:8.4},{start:498,end:730,lift:7.8}];
const radians=PI/180;
function liftAt(theta,side,idx){
 const f=timing[side>0?1:0],a=((theta/radians+180*crankAngles[idx]-f.start)%720+720)%720;
 if(a>=f.end-f.start)return 0;
 const t=a/(f.end-f.start);
 return f.lift/unit*(.5-.5*C(TAU*t));
}
const springs=[],guides=batch('guide'),shells=batch('liner'),caps=batch('bearing'),pickup=batch('pickup'),studs=batch('stud');
function shaped(g,c,points,x=0,y=0,z=0,rx=0,ry=0,rz=0,n=40){
 let profile=points.map(p=>new T.Vector2(...p));let a=new T.LatheGeometry(profile,n);
 geom(g,a,c,x,y,z,rx,ry,rz)
}
function hollow(g,c,w,h,d,y,wall=.08,rad=.14){
 let f=rect(w,d,rad);f.holes.push(rect(w-2*wall,d-2*wall,Math.max(.02,rad-wall)));plate(g,c,f,0,y,0,h,'y',.007,5)
}
function castBlock(){
 // Wet liners with matching upper registers and physical voids down to the crankcase.
 hollow(B,iron,4.94,1.31,1.65,.64,.119,.17);
 for(let x of xs){
  ring(shells,metal,x,.663,0,linerOD,bore,1.434,'y',.002,22);
  ring(shells,shine,x,1.396,0,.58,bore,.059,'y',.002,26);
  ring(B,iron,x,.668,0,.59,.563,1.305,'y',.003,20);
  for(let k of sides)for(let u of sides)box(B,iron,x+.382*u,.59,.599*k,.066,1.33,.283,.014,0,u*k*.36);
  for(let k of sides)box(B,iron,x,.57,k*.784,.642,1.38,.228,.098);
 }
 deck(B,metal,1.368,.097,5.05,1.88,.583,true);
 for(let i=-2;i<=2;i++)for(let k of sides){
 let x=i*1.17;ring(B,iron,x,.666,.69*k,.122,.057,1.29,'y',.003,9);
 cyl(studs,steel,x,1.456,k*.69,.047,1.396,'y',12);cyl(studs,shine,x,2.144,k*.69,.09,.035);bolt(studs,x,2.162,k*.69,'y',.071);
 for(let j=0;j<9;j++)tor(studs,metal,x,.777+.022*j,k*.69,.046,.006,'y',8)
 }
 hollow(B,steel,4.968,1.467,1.795,-.77,.115,.168);hollow(B,iron,5.08,.23,2.02,-1.46,.192,.14);
 for(let j=-2;j<=2;j++){
 let x=j*1.2;
 for(let s of sides){
  box(B,iron,x,-.512,.472*s,.178,.9,.344,.064);
  box(B,iron,x,-.203,.274*s,.182,.315,.48,.042);
  box(caps,iron,x,cy-.143,.343*s,.231,.279,.24,.049);
  bolt(caps,x,cy-.288,.345*s,'y',.077,-1)
 }
 ring(caps,iron,x,cy,0,.316,.207,.224,'x',.006);ring(caps,shine,x,cy,0,.204,.184,.219,'x',.001);
 for(let s of sides)box(caps,dark,x,cy,.337*s,.233,.012,.232)
 }
 for(let s of sides){
 let f=rect(1.69,2.61,.078);hole(f,0,-.93,.255);plate(B,iron,f,s*2.49,-.12,0,.086,'x',.006);
 ring(B,steel,s*2.542,cy,0,.308,.213,.06,'x',.004);
 for(let z of [-.56,.56])box(B,metal,s*2.544,-.148,z,.051,2.465,.067,.01);
 for(let y of [-1.3,-.49,.45,1.24])for(let z of [-.71,.71])bolt(B,s*2.557,y,z,'x',.069,s)
 }
}
function sump(){
 hollow(P,seal,5.06,.039,2.02,-1.602,.149,.11);hollow(P,iron,5.145,.098,2.094,-1.681,.185,.15);hollow(P,steel,4.92,.329,1.918,-1.891,.074,.148);
 hollow(P,dark,3.237,.409,1.897,-2.244,.077,.16);
 box(P,dark,-.005,-2.446,0,3.237,.081,1.894,.04);
 for(let s of sides){box(P,steel,2.007*s,-2.036,0,.88,.083,1.878,.03);for(let i=-4;i<=4;i++)box(P,steel,i*.313,-2.26,s*.938,.062,.397,.062,.021)}
 bolt(P,-1.282,-2.488,.47,'y',.114,-1,gold);
 path(pickup,metal,[[-.74,-2.23,.06],[-.728,-1.995,.065],[-.504,-1.89,.332],[1.812,-1.802,.555],[2.202,-1.46,.462],[2.33,-1.199,.233]],.065,23,12);
 cyl(pickup,iron,-.74,-2.262,.06,.147,.123,'y',28,.354);
 ring(pickup,shine,-.74,-2.345,.06,.36,.321,.045,'y',.005);
 for(let i=-5;i<=5;i++){let d=.055*i,r=Math.sqrt(.321**2-d*d);box(pickup,metal,-.74+d,-2.342,.06,.009,.008,r*2);box(pickup,metal,-.74,-2.338,.06+d,r*2,.008,.009)}
}
function headCasting(){
 // The combustion face has distinct seats and drilled spark plug wells.
 let face=rect(5.08,1.928,.153);
 for(let x of xs){
 hole(face,x,0,.502);ring(H,alu,x,1.515,0,.519,.48,.059,'y',.003);
 let f=new T.Shape();f.absarc(0,0,.486,0,TAU,false);hole(f,0,0,.088);
 for(let k of sides)for(let j of sides){
  let X=x+.221*j;
  hole(f,j*.221,-k*.275,.157);
  let rx=k*valveTilt;
  geom(H,new T.TorusGeometry(.155,.018,6,28),metal,X,1.572,.291*k,PI/2+rx);
  between(guides,gold,[X,1.712,k*.348],[X,1.94,k*.439],.055);
  geom(guides,new T.CylinderGeometry(.069,.067,.055,16),dark,X,1.956,k*.446,rx);
  let pts=[[X,1.578,k*.294],[X,1.689,k*.38],[x+.215*j,1.797,k*.585],[x+.147*j,1.859,k*.776],[x,1.867,1.035*k]];
  path(H,iron,pts,.142,14,14);let channel=new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new V(...p))),14,.127,14,false);
 let order=channel.index.array;for(let h=0;h<order.length;h+=3){let v=order[h];order[h]=order[h+2];order[h+2]=v}channel.computeVertexNormals();geom(H,channel,steel,0,0,0)
 }
 plate(H,alu,f,x,1.592,0,.039,'y',.003,14);
 ring(H,metal,x,1.914,0,.154,.119,.584,'y',.003,16);
 }
 for(let i=-2;i<=2;i++){for(let s of sides)hole(face,i*1.17,s*.69,.056);
 box(H,metal,i*1.17,1.867,0,.105,.574,1.45,.027)}
 for(let x of xs)for(let s of sides)hole(face,x,.718*s,.074);
 plate(H,alu,face,0,1.554,0,.137,'y',.009,15);
 
 let ports=rect(4.984,.561,.065);for(let x of xs)hole(ports,x,-.024,.193);
 for(let k of sides){
  plate(H,metal,ports,0,1.891,k*.906,.13,'z',.006,14);
  box(H,metal,k*2.427,1.891,0,.137,.561,1.724,.035)
 }
 hollow(H,alu,5.13,.12,2.029,2.18,.154,.085);
 for(let s of sides)for(let i=-2;i<=2;i++){
 let x=i*1.18;
 ring(H,metal,x,camY,s*camZ,.194,.151,.132,'x',.004);
 for(let j of sides){box(H,alu,x,2.306,s*camZ+j*.185,.14,.151,.117,.023);bolt(H,x,2.384,s*camZ+j*.185,'y',.042)}
 }
}
function pistonAssembly(p,r,q,b){
 // Holes cut through both cheek bosses. The hollow skirt clears the small end.
 let crown=new T.Shape();crown.absarc(0,0,.5228,0,TAU,false);
 for(let k of sides)for(let j of sides)hole(crown,.213*j,k*.237,.143);
 plate(p,alu,crown,0,.352,0,.043,'y',.0015,24);
 cyl(p,metal,0,.299,0,.491,.066,'y',48);
 for(let k of sides)for(let j of sides)cyl(p,iron,.213*j,.329,k*.237,.142,.009,'y',24);
 for(let [y,h] of [[.311,.037],[.235,.039],[.164,.035],[.083,.04]])ring(p,alu,0,y,0,.521,.403,h,'y',.0015,20);
 ring(p,metal,0,.18,0,.489,.398,.278,'y',.002,20);
 for(let j=0;j<3;j++){
 let y=.275-.074*j;
 for(let u of j===2?[-1,1]:[0])ring(r,j===2?iron:shine,0,y+u*.012,0,.5247,.493,j===2?.009:.025,'y',.001,19);
 if(j===2)tor(r,steel,0,y,0,.505,.008)
 }
 for(let k of sides){
 let wall=new T.Shape();wall.absarc(0,0,.52,k>0?.34:PI+.34,k>0?PI-.34:TAU-.34,false);
 wall.absarc(0,0,.458,k>0?PI-.34:TAU-.34,k>0?.34:PI+.34,true);wall.closePath();
 plate(p,metal,wall,0,-.103,0,.359,'y',.003,17);
 let cheek=rect(.442,.366,.064);hole(cheek,0,-.026,.118);plate(p,alu,cheek,k*.332,.026,0,.263,'x',.006,12);
 ring(p,metal,k*.469,0,0,.153,.111,.04,'x',.002);ring(p,iron,k*.471,0,0,.112,.102,.037,'x',.001);
 tor(p,steel,k*.489,0,0,.105,.007,'x',24)
 }
 ring(q,shine,0,0,0,.101,.059,.94,'x',.002,20);
 // Forged I-section connecting rod, pressed bush, split bearing and cap bolts.
 ring(b,iron,0,0,0,.246,.17,.316,'x',.007);ring(b,alu,0,0,0,.168,.152,.312,'x',.001);
 ring(b,metal,0,rodL,0,.164,.118,.233,'x',.006);ring(b,gold,0,rodL,0,.117,.102,.23,'x',.001);
 const stem=new T.Shape();stem.moveTo(-.167,.177);stem.quadraticCurveTo(-.077,.26,-.073,.41);stem.lineTo(-.054,1.36);stem.quadraticCurveTo(-.051,1.433,-.128,1.524);stem.lineTo(.128,1.524);stem.quadraticCurveTo(.051,1.433,.054,1.36);stem.lineTo(.073,.41);stem.quadraticCurveTo(.077,.26,.167,.177);stem.closePath();
 plate(b,iron,stem,0,0,0,.085,'x',.006,8);
 for(let k of sides){
 box(b,alu,0,.837,k*.091,.199,1.324,.046,.018,-k*.023);
 box(b,metal,0,-.025,k*.227,.26,.22,.09,.03);
 box(b,steel,0,-.024,k*.232,.266,.016,.099);
 bolt(b,0,-.143,k*.223,'y',.05,-1);cyl(b,shine,0,.098,k*.217,.04,.093,'y',12)
 }
}
function valveTrain(m,X,k,i){
 const beta=k*valveTilt,base=.151,reach=Math.hypot(.79,.317);
 // Sample each cam around its own axis from the same law that moves its follower.
 let f=new T.Shape();for(let j=0;j<=84;j++){
  const a=TAU*j/84,dist=base+liftAt(2*(PI+beta-a),k,i);
  if(!j)f.moveTo(-dist*S(a),dist*C(a));else f.lineTo(-dist*S(a),dist*C(a))
 }
 f.closePath();plate(m,metal,f,X,0,0,.144,'x',.002,6);
 let v=batch('valves',X,1.55,k*.283),t=batch('follower',X,1.55,k*.283),spring=batch('valves',X,1.55+.267*C(beta),k*.283+.267*S(beta));
 v.rotation.x=t.rotation.x=spring.rotation.x=beta;
 valves.push([v,k,i,t,spring]);springs.push(spring);
 let r=k<0?.163:.149;
 shaped(v,shine,[[0,-.015],[r-.012,-.015],[r,-.004],[r,.01],[r-.022,.03],[.085,.046],[.046,.085],[.034,.134],[.034,.635],[0,.635]],0,0,0,0,0,0,24);
 let h=[];for(let j=0;j<=70;j++){let u=j/70;h.push([.093*C(12*PI*u),u*.319,.093*S(12*PI*u)])}path(spring,steel,h,.0165,71,6);
 cyl(v,metal,0,.598,0,.12,.023);cyl(v,iron,0,.618,0,.077,.02);
 let y=reach-base;
 ring(t,iron,0,y-.054,0,.141,.121,.096,'y',.002,14);
 cyl(t,shine,0,y-.011,0,.145,.022);cyl(t,metal,0,y-.044,0,.079,.067)
}
function valvesAt(a){
 for(let [v,k,i,t,spr] of valves){
 const lift=liftAt(a,k,i);for(const g of [v,t]){g.position.y-=lift*C(valveTilt);g.position.z-=k*lift*S(valveTilt)}
 spr.scale.y=(.319-lift)/.319
 }
}

castBlock();
deck(G,steel,1.454,.03,5.025,1.85,.536,true);
for(let x of xs)tor(G,alu,x,1.474,0,.544,.009);
for(let s of sides){
 for(let x of xs){cyl(B,steel,x,.49,s*.925,.192,.027,'z');cyl(B,metal,x,.49,s*.942,.159,.016,'z');cyl(B,iron,x,.49,s*.953,.129,.012,'z')}
 for(let i=-2;i<=2;i++){let x=i*1.17;box(B,iron,x,-.03,s*.897,.18,2.64,.17,.042);cyl(B,iron,x,.97,s*.858,.136,.735);box(B,metal,x,-.56,s*.98,.056,1.625,.065,.014);bolt(B,x,.28,s*1.003,'z',.071,s);bolt(B,x,-1.1,s*1.01,'z',.079,s)}
 for(let i=0;i<4;i++){box(B,iron,0,-.14-i*.35,s*.891,4.89,.065,.114,.018)}
 for(let x of xs)for(let k of sides)box(B,iron,x+k*.25,-.77,s*.922,.078,1.32,.073,.012,0,0,k*.34);
 box(B,metal,0,1.185,s*.884,4.92,.091,.138,.024);
 for(let x of xs)for(let t of sides)bolt(B,x+t*.349,1.185,s*.951,'z',.046,s)
}
sump();headCasting();
for(let s of sides){
 for(let x of xs){let flange=rect(.984,.481,.081);hole(flange,0,0,.193);plate(H,iron,flange,x,1.867,s*.997,.126,'z',.006,14);ring(H,dark,x,1.871,s*1.078,.218,.176,.054,'z',.004);for(let t of sides)bolt(H,x+t*.423,1.915,s*1.072,'z',.06,s)}
 for(let i=-2;i<=2;i++){box(H,alu,i*1.185,1.91,s*.971,.112,.492,.116,.026);bolt(H,i*1.18,2.239,s*.86,'y',.069)}
 for(let z of [-.73,0,.73]){cyl(H,iron,s*2.514,1.902,z,.155,.053,'x');bolt(H,s*2.551,1.902,z,'x',.076,s)}
}
hollow(K,seal,5.17,.063,2.072,2.271,.117,.17);hollow(K,rim,5.192,.108,2.112,2.354,.15,.152);
hollow(K,red,5.057,.266,2.034,2.477,.102,.156);
let lid=rect(4.98,1.986,.162);for(let x of xs)hole(lid,x,0,.154);plate(K,red,lid,0,2.634,0,.048,'y',.018,13);
for(let s of sides){
 box(K,red,0,2.756,s*.613,5.027,.257,.839,.124);
 for(let i=-2;i<=2;i++){let x=i*1.17;box(K,red,x,2.466,s*.97,.244,.236,.222,.054);cyl(K,rim,x,2.594,s*.972,.103,.04);bolt(K,x,2.612,s*.972,'y',.068)}
 for(let i=0;i<4;i++){box(K,red,0,2.885,s*(.387+i*.132),4.63,.051,.047,.019)}
 for(let j=0;j<2;j++)box(K,rim,0,2.442+j*.091,s*1.018,4.918,.029,.028,.009)
}

for(let x of xs){ring(K,dark,x,2.699,0,.225,.148,.081,'y',.004);let Q=batch('coil',x,0,0);cyl(Q,dark,0,2.42,0,.121,.607);box(Q,dark,0,2.779,0,.437,.183,.423,.056);box(Q,black,0,2.877,0,.329,.043,.321,.019);box(Q,steel,-.256,2.763,0,.177,.102,.2,.026);bolt(Q,.14,2.855,.135,'y',.037);let E=batch('plug',x,0,0);cyl(E,alu,0,1.924,0,.075,.388);for(let i=0;i<5;i++)tor(E,shine,0,1.974+i*.03,0,.073,.011);cyl(E,gold,0,1.639,0,.079,.278);for(let i=0;i<8;i++)tor(E,metal,0,1.524+i*.026,0,.078,.008);cyl(E,shine,0,1.797,0,.122,.134,'y',6);cyl(E,steel,0,1.489,0,.029,.062)}
path(K,black,[[-2.47,2.729,0],[-2.69,2.706,.04],[-2.71,2.524,.28],[-2.66,2.13,.445],[-2.587,1.97,.62]],.065);
cyl(O,rim,-1.819,2.916,.622,.32,.102);cyl(O,black,-1.819,2.999,.622,.307,.129,'y',40);cyl(O,dark,-1.819,3.071,.622,.246,.023);radial(16,(a,u,v)=>box(O,dark,-1.819+.3*u,3.002,.622+.3*v,.049,.12,.067,.009,0,-a));
function capLine(ax,az,bx,bz){between(O,yellow,[-1.819+ax,3.089,.622+az],[-1.819+bx,3.089,.622+bz],.012)}
for(const ln of [[-.098,.059,.058,.059],[.058,.059,.135,-.05],[.135,-.05,.064,-.019],[.064,-.019,-.106,-.019],[-.106,-.019,-.098,.059],[-.025,-.02,-.025,-.078],[-.078,-.078,.029,-.078]])capLine(...ln);
for(let [i,x] of xs.entries()){
 let t=[-.84,-.44,-.055,.326][i],z=1.81+(i===0||i===3?.07:.34);
 let flangeET=rect(.93,.45,.047);hole(flangeET,0,0,.17);plate(ET,steel,flangeET,x,1.865,1.114,.083,'z',.006,13);for(let s of sides)bolt(ET,x+s*.361,1.866,1.174,'z',.071,1,metal);
 ring(ET,iron,x,1.859,1.238,.248,.165,.175,'z',.005);tor(ET,gold,x,1.859,1.319,.198,.024,'z');
 path(ET,hot,[[x,1.86,1.27],[x,1.86,1.47],[x*.967,1.788,z-.095],[x*.848,1.502,z+.035],[.53*x+t*.47,.924,z],[t,.363,1.989],[t*.68-.08,.057,1.942]],.193,32,20);
 tor(ET,steel,x,1.86,1.394,.194,.013,'z');
 let flangeIN=rect(.923,.467,.051);hole(flangeIN,0,0,.196);plate(IN,dark,flangeIN,x,1.873,-1.106,.082,'z',.006,13);
 path(IN,dark,[[x,1.87,-1.111],[x,1.838,-1.401],[x,1.548,-1.841],[x,1.427,-2.201],[x,1.599,-2.476],[x,2.008,-2.524],[x,2.254,-2.226]],.263,26,18);
 for(let r of [-1,1]){tor(IN,black,x,1.841,-1.29+r*.052,.259,.025,'z');tor(IN,steel,x,1.89+r*.057,-2.545,.26,.016)}
 between(F,steel,[x,2.296,-1.505],[x,1.882,-1.158],.086);cyl(F,metal,x,2.293,-1.48,.114,.173);box(F,black,x,2.22,-1.595,.184,.154,.217,.025)
}
box(ET,iron,-.262,.045,1.95,1.333,.245,.554,.109);
for(let t of [-.608,.079])path(ET,hot,[[t,.054,1.948],[t,-.24,1.94],[-.31+(t+.26)*.722,-.55,1.863],[-.333,-.863,1.802]],.248,17,20);
cyl(ET,iron,-.331,-1.072,1.798,.315,.585,'y',32,.286);tor(ET,hot,-.331,-.838,1.798,.309,.036);ring(ET,steel,-.331,-1.42,1.798,.418,.243,.114,'y');cyl(ET,seal,-.331,-1.373,1.798,.244,.014);
box(IN,black,0,2.372,-2.106,4.947,.727,.847,.259);for(let i=-6;i<=6;i++)box(IN,dark,i*.363,2.375,-2.115,.064,.754,.87,.031);
cyl(F,metal,0,2.366,-1.456,.096,4.646,'x');for(let x of xs)tor(F,gold,x,2.366,-1.456,.102,.026,'x');
ring(TH,metal,-2.767,2.369,-2.111,.398,.296,.612);ring(TH,shine,-3.064,2.369,-2.111,.416,.306,.072);cyl(TH,gold,-2.888,2.369,-2.111,.293,.04,'x');between(TH,iron,[-2.922,2.077,-2.11],[-2.922,2.661,-2.11],.038);
box(TH,steel,-2.773,2.129,-1.784,.407,.489,.381,.07);
path(J,metal,[[-2.055,-1.31,.88],[-2.073,-.761,1.116],[-2.162,.016,1.31],[-2.277,.827,1.38],[-2.344,1.298,1.461]],.042);
cyl(J,yellow,-2.34,1.36,1.46,.09,.269);tor(J,yellow,-2.34,1.595,1.46,.148,.056,'z');
cyl(M,iron,-1.614,-.478,1.072,.407,.351,'z');cyl(M,black,-1.614,-.478,1.606,.379,.776,'z',40);cyl(M,dark,-1.614,-.478,2.023,.329,.108,'z',14,.378);
for(let i=0;i<2;i++)tor(M,metal,-1.614,-.478,1.255+i*.055,.378,.012,'z');
for(let i=0;i<3;i++)tor(M,0xf1ede1,-1.614,-.478,1.72+i*.041,.38,.012,'z');
cyl(U,dark,-1.972,-.684,-1.451,.328,1.315,'x');cyl(U,metal,-2.52,-.684,-1.451,.351,.298,'x');cyl(U,iron,-1.988,-.292,-1.379,.19,.773,'x');cyl(U,gold,-1.588,-.292,-1.379,.062,.126,'x');cyl(U,metal,-1.282,-.684,-1.451,.331,.088,'x');
const ax=1.635,ay=-.479,az=1.63;
cyl(A,steel,ax+.286,ay,az,.551,1.198,'x',40);cyl(A,copper,ax+.312,ay,az,.562,.81,'x',40);
for(let s of sides){let x=ax+.302+s*.447;cyl(A,metal,x,ay,az,.605,.156,'x',40);ring(A,alu,x+s*.103,ay,az,.571,.442,.076);cyl(A,steel,x+s*.117,ay,az,.345,.119,'x');radial(16,(a,u,v)=>{box(A,metal,x+s*.145,ay+.408*u,az+.408*v,.068,.334,.064,.015,a+.23);box(A,alu,x-s*.167,ay+.573*u,az+.573*v,.311,.056,.088,.009,a);})}
for(let i=0;i<6;i++)tor(A,copper,1.671+i*.11,ay,az,.554,.012,'x');
radial(4,(a,u,v)=>{box(A,iron,1.929,ay+.583*u,az+.583*v,1.018,.114,.122,.028,a);bolt(A,2.442,ay+.583*u,az+.583*v,'x',.069)},.69);
const rotor=batch('alternator',0,ay,az);cyl(rotor,shine,2.728,0,0,.121,.65,'x');
radial(11,(a,u,v)=>box(rotor,metal,2.641,u*.251,v*.251,.07,.242,.041,.01,a+.23));
box(A,iron,1.964,ay,.999,.817,.362,.655,.082);
cyl(W,metal,2.57,.759,-1.122,.465,.662,'x');cyl(W,steel,2.819,.759,-1.122,.368,.298,'x');cyl(W,shine,2.99,.759,-1.122,.157,.341,'x');
path(W,dark,[[2.424,.759,-1.29],[2.289,.731,-1.731],[1.96,.689,-1.933],[1.641,.334,-1.946],[1.501,.009,-1.535],[1.422,.069,-.819]],.149);
const impeller=batch('pump',0,.759,-1.122);
radial(8,(a,u,v)=>box(impeller,metal,2.731,.211*u,.211*v,.094,.234,.062,.016,a+.37));
const spinners=[[rotor,.652/.308],[impeller,.652/.414]];
const crank=batch('crank',0,cy,0),fly=batch('fly',0,cy,0),pistons=[],rods=[],cams=[],valves=[],wheels=[];
for(let j=-2;j<=2;j++){cyl(crank,shine,1.2*j,0,0,.183,.472,'x');for(let k of sides)tor(crank,steel,j*1.2+k*.182,0,0,.184,.014,'x')}
for(let [i,x] of xs.entries()){
 let k=(i===0||i===3)?1:-1;
 cyl(crank,shine,x,stroke*k,0,.151,.466,'x');
 for(let s of sides){let X=x+s*.296;box(crank,iron,X,k*.189,0,.216,.981,.409,.094);cyl(crank,iron,X,k*.478,0,.207,.207,'x');cyl(crank,steel,X,-k*.196,0,.345,.218,'x',24);box(crank,steel,X,-k*.328,0,.221,.357,.754,.103);bolt(crank,X+s*.112,-k*.282,0,'x',.075,s)}
 let p=batch('piston',x),r=batch('rings',x),q=batch('pin',x),b=batch('rod',x);pistons.push([p,r,q]);rods.push(b);
 pistonAssembly(p,r,q,b);
}
// Offset index marks make rotating shafts and rims visible from the side.
for(const s of [-1,1]){box(fly,gold,-2.789+s*.115,1.21,0,.028,.258,.065,.01);box(fly,gold,-2.789+s*.115,1.21,.107,.028,.22,.036,.005)}
box(crank,gold,-.93,-.34,0,.086,.065,.8,.02);
cyl(crank,steel,2.716,0,0,.179,.91,'x');cyl(crank,steel,-2.651,0,0,.231,.678,'x');
cyl(fly,iron,-2.789,0,0,1.405,.22,'x',64);ring(fly,shine,-2.922,0,0,1.322,.801,.043,'x',.008,36);
for(let k of [1.025,1.06,1.11,1.25])tor(fly,metal,-2.952,0,0,k,.008,'x',60);
cyl(fly,metal,-2.939,0,0,.461,.13,'x');radial(8,(a,u,v)=>bolt(fly,-3.009,.329*u,.329*v,'x',.073,-1));radial(88,(a,u,v)=>box(fly,steel,-2.808,1.421*u,1.421*v,.192,.092,.059,0,a));
for(let k of sides){
 let m=batch('cam',0,camY,k*camZ);cams.push(m);
 cyl(m,shine,0,0,0,.102,5.328,'x');for(let x of [-2.39,-1.2,0,1.2,2.39])cyl(m,iron,x,0,0,.148,.144,'x');
 for(let [i,x]of xs.entries()){
 for(let j of sides)valveTrain(m,x+j*.221,k,i);
 }
 let wheel=batch('belt',2.739,camY,k*camZ);gear(wheel,0,0,0,.536,36,7);wheels.push(wheel)
}
let low=batch('belt',2.739,cy,0);gear(low,0,0,0,.268,18);
beltLoop(L,2.739,[[camY,-camZ,.555,-1.831,0],[camY,camZ,.555,0,1.831],[cy,0,.287,1.831,TAU-1.831]],.249,.055);
for(let k of sides){let roller=batch('belt',0,.537,k*.461);spinners.push([roller,.268/.224]);cyl(roller,steel,2.737,0,0,.224,.234,'x');cyl(roller,metal,2.865,0,0,.165,.038,'x');bolt(roller,2.898,0,0,'x',.082);cyl(roller,dark,2.885,.118,0,.022,.024,'x',10)}
for(let [y,z,r] of [[cy,0,.652],[ay,az,.308],[.759,-1.122,.414]]){
 const wheel=batch('drive',0,y,z);spinners.push([wheel,.652/r]);
 cyl(wheel,dark,3.082,0,0,r,.291,'x',48);for(let j=0;j<5;j++)tor(wheel,steel,2.958+j*.054,0,0,r,.014,'x',40);
 ring(wheel,iron,3.237,0,0,r*.975,r*.796,.043);cyl(wheel,steel,3.263,0,0,r*.442,.111,'x');bolt(wheel,3.327,0,0,'x',.101);
 radial(6,(a,u,v)=>{box(wheel,iron,3.248,u*r*.611,v*r*.611,.054,r*.449,.057,.011,a);if(r>.6)bolt(wheel,3.318,u*r*.342,v*r*.342,'x',.041)})
}
function loopOutside(CS){return CS.map(([y,z,r],i)=>{function edge(i){let [y,z,r]=CS[i],[a,b,d]=CS[(i+1)%CS.length];return Math.atan2(b-z,a-y)-Math.acos((r-d)/Math.hypot(b-z,a-y))}let a=edge((i+CS.length-1)%CS.length),b=edge(i);while(b<a)b+=TAU;return[y,z,r+.025,a,b]})}
beltLoop(D,3.081,loopOutside([[.759,-1.122,.414],[ay,az,.308],[cy,0,.652]]),.245,.056);
// Raised lettering on the painted cam cover
const font={D:['11110','10001','10001','10001','10001','10001','11110'],O:['01110','10001','10001','10001','10001','10001','01110'],H:['10001','10001','10001','11111','10001','10001','10001'],C:['01111','10000','10000','10000','10000','10000','01111'],1:['00100','01100','00100','00100','00100','00100','01110'],6:['01110','10000','10000','11110','10001','10001','01110'],V:['10001','10001','10001','10001','10001','01010','00100']};
box(K,rim,.37,2.925,.616,2.37,.053,.409,.025);
box(K,dark,.37,2.954,.616,2.305,.023,.352,.011);
// Braided leads, the breather elbow, crimped bands and stamped edges.
path(K,dark,[[-2.18,2.75,-.13],[-2.46,2.79,-.24],[-2.61,2.73,-.59],[-2.595,2.425,-.915],[-2.469,2.254,-1.236],[-2.19,2.143,-1.68]],.085,24);
for(let x of xs){path(K,black,[[x-.17,2.774,0],[x-.282,2.746,-.069],[x-.32,2.728,-.123],[x-.445,2.734,-.134]],.034,10,8);box(K,steel,x-.23,2.812,-.017,.081,.039,.124,.008)}
between(K,black,[-2.21,2.735,-.135],[1.586,2.735,-.135],.061);
for(let i=0;i<26;i++)tor(K,steel,-2.158+i*.14,2.735,-.135,.06,.008,'x',12);
for(let i=0;i<4;i++){let x=xs[i];tor(ET,iron,x,1.86,1.337,.197,.012,'z');tor(ET,hot,x,1.86,1.371,.2,.012,'z');
for(let j=0;j<25;j++){let a=TAU*j/25;box(ET,metal,x+.199*C(a),1.86+.199*S(a),1.354,.021,.048,.026,.007,0,0,a+.14)}}
for(let j=0;j<3;j++){tor(TH,iron,-2.704-j*.081,2.369,-2.111,.395,.017,'x')}
for(let i=0;i<10;i++)tor(M,steel,-1.614,-.478,1.87+i*.009,.377,.004,'z');
for(let k of [-1,1]){
 box(B,steel,.65,-.57,k*.973,.747,.258,.031,.021);
 for(let j=0;j<18;j++)box(B,metal,.353+j*.033,-.577,k*.991,.013,j%3===0?.145:.096,.008);
 for(let j of [-1,1])bolt(B,.65+j*.335,-.58,k*.992,'z',.024,k)
}
let cursor=-.662;
for(const ch of 'DOHC 16V'){
 if(ch===' '){cursor+=.094;continue}
 font[ch].forEach((line,j)=>{for(let i=0;i<5;i++)if(line[i]==='1')box(K,alu,cursor+i*.046,2.972,.501+j*.038,.047,.013,.039)});
 cursor+=.288
}
finish();
let expansion=0;
function move(e){expansion=e;for(let g of items){let {id,home}=g.userData;g.position.copy(home).addScaledVector(g.userData.displacement??=new V(...parts[id].offset),e)}}
function pose(a){
 move(expansion);
 for(const [g,speed] of spinners)g.rotation.x=a*speed;
 crank.rotation.x=fly.rotation.x=low.rotation.x=a;for(let g of [...cams,...wheels])g.rotation.x=a*.5;
 for(let i=0;i<4;i++){
 let t=a+(i===0||i===3?0:PI),y=cy+stroke*C(t),z=stroke*S(t),py=y+Math.sqrt(rodL**2-z*z);
 for(let p of pistons[i])p.position.y+=py;
 rods[i].position.y+=y;rods[i].position.z+=z;rods[i].rotation.x=-Math.asin(z/rodL)
 }
 valvesAt(a);
}
move(0);pose(.84);

