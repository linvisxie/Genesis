import {readPose,confirmPose,controlHands,pairMotion} from './gestures.js';
import {trackVideo} from './camera.js';
import { tides } from './tides.js';
const $=s=>document.querySelector(s),main=$('main'),canvas=$('#sky'),mode=$('#mode'),video=$('video'),aside=$('aside'),bones=$('#bones'),hint=$('#hint');
const gl=canvas.getContext('webgl',{alpha:false,antialias:false});
if(!gl){main.style.width='100vw';main.style.height='100dvh';hint.textContent='请在浏览器中启用硬件加速';throw Error('WebGL unavailable')}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();hint.textContent='显卡正在恢复，请稍候'});
canvas.addEventListener('webglcontextrestored',()=>location.reload());
function program(v,f){const p=gl.createProgram();for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p}
const src=async path=>(await fetch(path)).text(),bg=program('attribute vec2 pos;void main(){gl_Position=vec4(pos,0,1);}',await src('scene.glsl')),pt=program(await src('particles.glsl'),'precision mediump float;varying vec3 tint;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(tint*exp(-d*d*12.),1);}');
function buffer(data){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);return b}
const backdrop=program('attribute vec2 pos;void main(){gl_Position=vec4(pos,0,1);}',await src('sky.glsl'));
const quad=buffer([-1,-1,3,-1,-1,3]),seeds=buffer(Array.from({length:180000},Math.random));
let film=performance.now()/1000,quality=innerWidth<600?1.25:1,dtAvg=.017,last=film,adapt=film,portrait=innerHeight>innerWidth,ctx,show=false;
function body(phase,x,y,size,hue=0){
 const weights={star:0,galaxy:0,hole:0,blast:0,planet:0};
 weights[phase]=1;
 return {phase,x,y,size,hue,weights,cx:x,cy:y,zoom:size,start:last,spin:hue*4,speed:.45,wind:0,vx:0,vy:0};
}
const universe=[
 body('galaxy',-.68,.45,.35,.8),body('star',.67,.42,.21,.95),
 body('hole',.09,.08,1.18),body('planet',-.59,-.40,.52)
];
// Leave the tutorial star in its orbit until either object is manipulated.
universe[1].orbiting=universe[2];
let active=universe[2],cast=universe;
const phases={star:'恒星',hole:'黑洞',planet:'环状行星',galaxy:'星系',blast:'超新星',dark:'星空'};
function nearestAt(x,y){
 let closest=null,score=Infinity;
 for(const b of cast){const d=Math.hypot((b.cx-x)*main.clientWidth/Math.min(main.clientWidth,main.clientHeight),(b.cy-y)*main.clientHeight/Math.min(main.clientWidth,main.clientHeight));if(d<Math.max(.17,b.zoom*.65)&&d<score){closest=b;score=d}}
 
 return closest;
}
const kinds=[
 {name:'太阳',phase:'star',size:.66}, {name:'月球',phase:'planet',size:.38},
 {name:'天王星',phase:'planet',size:.55}, {name:'海王星',phase:'planet',size:.57},
 {name:'火星',phase:'planet',size:.43}, {name:'土星',phase:'planet',size:.62}
];
const picker=$('#species');
for(const [index,kind] of kinds.entries())picker.add(new Option(kind.name,String(index)));
const choices=[...document.querySelectorAll('[data-kind]')];
function syncChoice(){
 for(const choice of choices)choice.setAttribute('aria-pressed',String(+choice.dataset.kind===picker.selectedIndex));
}
for(const choice of choices)choice.onclick=()=>{
 picker.selectedIndex=+choice.dataset.kind;
 syncChoice();
 if(mode.value==='mouse')$('#instruction').textContent='双击空处，创造'+kinds[picker.selectedIndex].name;
};
syncChoice();
function bodyName(b){
 const kind=kinds[b.kind];
 return kind&&kind.phase===b.phase?kind.name:phases[b.phase];
}
function createAt(x,y){
 if(cast.length>=18){hint.textContent='已达 18 个天体，可抓取已有天体继续演化';return}
 const index=picker.selectedIndex,kind=kinds[index];
 active=body('dark',x,y,kind.size,0);active.kind=index;delete active.weights.dark;cast.push(active);event(kind.phase);
}
function event(p){if(p===active.phase)return;active.phase=p;active.start=performance.now()/1000;if(ctx&&ctx.state==='running'){let o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=p==='blast'?180:82;o.frequency.exponentialRampToValueAtTime(30,ctx.currentTime+1.2);g.gain.value=.14;g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+1.5);o.connect(g).connect(ctx.destination);o.start();o.stop(ctx.currentTime+1.5)}}
const guide=$('#guide'), guideStar=universe[1];
let introduced=false;
const manual=$('#manual'),tabs=[...document.querySelectorAll('[data-mode]')];
$('#help').onclick=()=>manual.showModal();
manual.addEventListener('click',e=>{if(e.target===manual)manual.close()});
for(const tab of tabs)tab.onclick=()=>{
 if(mode.value===tab.dataset.mode)return;
 mode.value=tab.dataset.mode;mode.dispatchEvent(new Event('change'));
};
function refreshTabs(){
 for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.mode===mode.value));
 main.classList.toggle('screening',mode.value==='film');
 main.classList.toggle('tracking',mode.value==='hands'||mode.value==='debug');
 if(mode.value==='debug')$('#cameraStart').setAttribute('aria-pressed','true');
 $('#instruction').textContent='选择天体，双击空处创造';
}
refreshTabs();
$('#sound').onclick=async e=>{
 const button=e.currentTarget,enable=button.getAttribute('aria-pressed')==='false';
 ctx??=new AudioContext();
 if(enable)await ctx.resume();else await ctx.suspend();
 button.setAttribute('aria-pressed',String(enable));
};
function updateGuide(){
 const teaching=!introduced&&cast.includes(guideStar)&&guideStar.phase==='star'&&cast.some(b=>b.phase==='hole');
 const tidal=active.phase==='star'&&active.tide>.2&&!active.capture;
 const visible=mode.value!=='film'&&(tidal||(teaching&&last-guideStar.start<14));
 guide.classList.toggle('visible',visible);
 if(!visible)return;
 const target=tidal?active:guideStar;
 const right=tidal?Math.cos(target.angle)<0:target.cx<0;
 const side=right&&target.cx<.45||target.cx<-.45;
 guide.classList.toggle('right',side);
 guide.style.left='clamp('+ (side?'8px':'7em')+',calc('+((target.cx+1)*50)+'% + '+(side?20:-20)+'px),'+(side?'calc(100% - 7em)':'calc(100% - 8px)')+')';
 guide.style.top='clamp(36px,calc('+((1-target.cy)*50)+'% - 22px),95%)';
 const message=tidal?'潮汐拉伸':mode.value==='mouse'?'拖向黑洞':'捏住，移向黑洞';
 if(guide.textContent!==message)guide.textContent=message;
}
const aspects=[0,16/9,9/16];
let aspectIndex=0;
function layout(){
 const a=aspects[aspectIndex]||innerWidth/innerHeight;
 const w=Math.min(innerWidth,innerHeight*a);
 portrait=a<1;
 main.classList.toggle('portrait',portrait);
 main.style.width=w+'px';main.style.height=w/a+'px';
 $('#ratio span').textContent=['自适应','16:9','9:16'][aspectIndex];
}
onresize=layout;layout();
$('#ratio').onclick=()=>{aspectIndex=(aspectIndex+1)%aspects.length;layout()};
$('#hide').onclick=()=>main.classList.add('clean');
$('#full').onclick=async()=>{
 try{
   if(document.fullscreenElement)await document.exitFullscreen();
   else await document.documentElement.requestFullscreen();
 }catch{main.classList.add('clean')}
};
function playFilm(){
 film=performance.now()/1000;
 active=body('dark',0,0,.34);
 delete active.weights.dark;
 cast=[active];
}
$('#replay').onclick=playFilm;
function point(e){const r=canvas.getBoundingClientRect();return [2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height]}
let held=null,hover=null,lastMove=0,offsetX=0,offsetY=0,field=1;
function release(at=performance.now()){
 if(held && at-lastMove>130){held.vx=0;held.vy=0}
 held=null;
}
function grip(x,y,target=nearestAt(x,y),at=performance.now()){
 release();held=target;
 if(!held||held.capture){held=null;return}
 if(held===guideStar)introduced=true;active=held;offsetX=held.cx-x;offsetY=held.cy-y;held.vx=held.vy=0;lastMove=at;
}
function drag(x,y,now=performance.now()){
 if(!held||held.capture)return;
 const dt=Math.max(.016,(now-lastMove)/1000);
 x=Math.max(-.98,Math.min(.98,x+offsetX));y=Math.max(-.98,Math.min(.98,y+offsetY));
 held.vx=.45*held.vx+.55*Math.max(-1,Math.min(1,(x-held.x)/dt));
 held.vy=.45*held.vy+.55*Math.max(-1,Math.min(1,(y-held.y)/dt));
 if(held===guideStar||held===guideStar.orbiting)guideStar.orbiting=null;
 held.x=x;held.y=y;lastMove=now;
}
let tap=null,lastTap=null;
canvas.onpointerdown=e=>{
 if(!e.isPrimary)return;
 tap={x:e.clientX,y:e.clientY,t:e.timeStamp};
 if(mode.value==='mouse')grip(...point(e));
 canvas.setPointerCapture(e.pointerId);
};
canvas.onpointerup=e=>{
 if(!e.isPrimary)return;
 release();
 if(tap&&Math.hypot(tap.x-e.clientX,tap.y-e.clientY)<10&&e.timeStamp-tap.t<420){
   if(main.classList.contains('clean')){
     main.classList.remove('clean');lastTap=null;
   }else if(mode.value==='mouse'){
     if(lastTap&&tap.t-lastTap.t<355&&Math.hypot(lastTap.x-tap.x,lastTap.y-tap.y)<26){
       createAt(...point(e));lastTap=null;
     }else lastTap=tap;
   }
 }else lastTap=null;
 tap=null;
 if(e.pointerType!=='mouse')hover=null;
};
canvas.onpointercancel=()=>{tap=lastTap=null;release()};
canvas.onpointerleave=()=>hover=null;
canvas.onpointermove=e=>{if(mode.value==='mouse'&&e.isPrimary){
 const pos=point(e);hover=nearestAt(...pos);
 active.wind=Math.min(1,active.wind+Math.hypot(e.movementX||0,e.movementY||0)*.003);
 drag(...pos);
}};
canvas.onwheel=e=>{if(mode.value==='mouse')active.size=Math.max(.18,Math.min(2,active.size-e.deltaY*.001))};
onkeydown=e=>{if(manual.open)return;if(e.key.toLowerCase()==='h')main.classList.toggle('clean');if(e.key==='Escape')main.classList.remove('clean');
 if(mode.value==='film'&&e.code==='Space'){e.preventDefault();playFilm()}if(mode.value!=='mouse')return;const p=['star','galaxy','blast','hole'][+e.key-1];if(p){if(p==='blast')active.phase='';event(p)}if(e.key==='5'){active.size=.38;event('hole')}if(e.key==='ArrowLeft')active.speed-=.25;if(e.key==='ArrowRight')active.speed+=.25};
let savedFocus,stopTracking,token=0,count=0,tracked='',poseState={},previous=null,cursor=null,pair={};
let lastSeen=-Infinity,lastPair=-Infinity,feedbackUntil=0,suppressOpen=false;
let aimedAt=null,aimTime=-Infinity,routing={},releaseStarted=null;
function resetSingle(){
 release();releaseStarted=null;hover=null;aimedAt=null;previous=null;cursor=null;
 poseState={};tracked='';
}
mode.onchange=async()=>{refreshTabs();release();hover=null;field=1;const id=++token;stopTracking?.();stopTracking=null;count=0;bones.hidden=mode.value!=='debug';$("#finger").hidden=true;$("#palms").hidden=true;video.srcObject?.getTracks().forEach(t=>t.stop());video.srcObject=null;aside.hidden=true;hint.textContent='';film=performance.now()/1000;lastTap=tap=null;
 if(mode.value==='film'){
   savedFocus=active;playFilm();
 }else if(cast!==universe){
   cast=universe;active=universe.includes(savedFocus)?savedFocus:universe[0];
 }
 resetSingle();pair={};lastSeen=lastPair=-Infinity;feedbackUntil=0;suppressOpen=false;routing={};if(!['hands','debug'].includes(mode.value))return;
async function cameraFailed(error){
 if(id!==token)return;
 mode.value='mouse';await mode.onchange();
 hint.textContent=error.name==='NotAllowedError'?'请允许前置摄像头访问，再点「手势控制」':'摄像头识别中断，可点「手势控制」重试';
}
try{
 hint.textContent='请允许前置摄像头权限';
 const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'user'},width:{ideal:480},height:{ideal:360},frameRate:{ideal:20,max:24}},audio:false});
 if(id!==token){stream.getTracks().forEach(track=>track.stop());return}
 video.srcObject=stream;aside.hidden=false;
 video.muted=true;await video.play();if(id!==token)return;

 quality=Math.min(quality,.78);
 hint.textContent='正在加载手势模型…';
 stopTracking=trackVideo(video,hands,cameraFailed,msg=>{if(id===token)hint.textContent=msg});
}catch(error){await cameraFailed(error)}
};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
// Keep precision at the centre. Reach the outer sky while fingertips and wrist
// still have a margin inside the camera frame.
function handAxis(normalized){
 const value=1-2*normalized, magnitude=Math.abs(value);
 return Math.sign(value)*Math.min(.99,magnitude+.45*Math.max(0,magnitude-.45));
}
// These counters stay in the browser and are shown only in debug mode.
let lastSample=0, samplePeriod=0, processingMs=0;
const poseNames={open:'张掌',fist:'握拳',choose:'V 字',pinch:'捏合',aim:'瞄准'};
function hands(landmarks,t,dark=false){
 if(mode.value==='debug'){
   const elapsed=t-lastSample;
   if(elapsed>0 && elapsed<1)samplePeriod=samplePeriod ? .8*samplePeriod+.2*elapsed : elapsed;
   else samplePeriod=0;
   processingMs=Math.max(0,Math.round(performance.now()-1000*t));
   lastSample=t;
 }
 const hs=landmarks.sort((a,b)=>a[9].x-b[9].x);
 count=hs.length;
 const finger=$('#finger');
 const palms=$('#palms');
 const aspect=video.videoWidth/video.videoHeight||1;
 function feedback(message,sticky=false){
   if(sticky||t>=feedbackUntil)hint.textContent=message;
   if(sticky)feedbackUntil=t+.85;
 }
 const gap=t-lastSeen;
 // Brief occlusion is common when the palms meet. Keep an already-confirmed
 // close coherent for its two-second gesture window, even if only one palm is visible.
 const closingPair=pair.armedUntil>t;
 if(gap>.85 && !closingPair){resetSingle();suppressOpen=false;pair={};routing={}}
 const control=controlHands(routing,hs,aspect,t,closingPair);
 finger.hidden=control.mode!=='single';palms.hidden=control.mode!=='pair';
 if(!count){
   if(gap>.24){release();releaseStarted=null;hover=null;aimedAt=null;cursor=null;previous=null}
   feedback(dark?'光线偏暗 · 请让柔光从正面照亮手掌':closingPair?'双掌已合拢 · 请重新张开':'让手掌和手腕一起入镜');return;
 }
 lastSeen=t;
 if(control.mode==='waiting'||control.mode==='pending'){
   if(control.mode==='waiting'){resetSingle();suppressOpen=true}
   feedback(closingPair?'双掌已合拢 · 请重新张开':control.mode==='waiting'?'双掌张开进入双手模式，或只留一只手':'正在确认手势');return;
 }
 if(control.mode==='pair'){
   palms.style.setProperty('--lx',((1+handAxis(hs[0][9].x))*50)+'%');
   palms.style.setProperty('--ly',((1-handAxis(hs[0][9].y))*50)+'%');
   palms.style.setProperty('--rx',((1+handAxis(hs[1][9].x))*50)+'%');
   palms.style.setProperty('--ry',((1-handAxis(hs[1][9].y))*50)+'%');
   resetSingle();suppressOpen=true;
   if(t-lastPair>.65 && !closingPair)pair={};
   lastPair=t;
   const motion=pairMotion(pair,hs,aspect,t);
   active.speed=Math.max(-3,Math.min(3,active.speed+motion.twist*2.6));
   field=Math.max(.62,Math.min(1.4,field-motion.delta*.9));
   active.size=Math.max(.28,Math.min(1.7,active.size+motion.delta*1.7));
   if(motion.action==='summon'||motion.action==='collapse'){
     event('hole');active.flare=motion.action==='summon'?2.4:1.1;
     feedback(motion.action==='summon'?'黑洞已召唤':'天体已坍缩',true);
   }else if(motion.action==='expand'){
     event('galaxy');feedback('旋涡星系已形成',true);
   }else feedback(motion.close?'双掌已合拢 · 再张开召唤黑洞':Math.abs(motion.twist)>.035?'正在旋转星系':'双手已追踪 · 拉开或聚拢');
   return;
 }
 const h=control.hand,p=h[9];
 const rawX=handAxis(h[8].x),rawY=handAxis(h[8].y);
 if(!cursor || gap>.28)cursor={x:rawX,y:rawY};
 else{
   const travel=Math.hypot((rawX-cursor.x)*aspect,rawY-cursor.y);
   const tau=.065/(1+travel*8);
   const alpha=1-Math.exp(-Math.max(.001,gap)/tau);
   cursor.x+=(rawX-cursor.x)*alpha;cursor.y+=(rawY-cursor.y)*alpha;
 }
 const {x:px,y:py}=cursor;
 finger.style.left=(px+1)*50+'%';finger.style.top=(1-py)*50+'%';
 const raw=readPose(h,aspect,poseState.pose==='pinch');
 const prior=poseState.pose;
 const result=confirmPose(poseState,raw,t);
 if(previous && gap<.26 && dist(p,previous)>Math.max(.035,gap*.53))active.wind=1;
 previous=p;
 if(!held && raw!=='pinch'){
   hover=nearestAt(px,py);
   if(hover){aimedAt=hover;aimTime=t}
 }
 if(raw==='pinch' && result.pose==='pinch'){
   if(!held){
     const unit=Math.min(main.clientWidth,main.clientHeight);
     const hit=nearestAt(px,py);
     const offset=aimedAt?Math.hypot((aimedAt.cx-px)*main.clientWidth/unit,(aimedAt.cy-py)*main.clientHeight/unit):Infinity;
     const useAim=result.changed && aimedAt && poseState.since-aimTime<.28 && cast.includes(aimedAt) && offset<Math.max(.24,aimedAt.zoom*.72);
     grip(px,py,useAim?aimedAt:hit,t*1000);
   }
   releaseStarted=null;
   if(held){suppressOpen=true;drag(px,py,t*1000)}
   tracked='pinch';
   finger.dataset.state=held?'locked':'aim';
   feedback(held?'已抓住'+bodyName(held):'已捏合 · 移动光圈靠近天体');return;
 }
 if(held)releaseStarted??=t*1000;
 finger.dataset.state=held?'locked':hover?'target':'aim';
 if(!result.pose || result.pose!==raw){
   if(!result.pose||raw==='choose'||raw==='fist')feedback(
     raw==='choose'?'保持 V 字 · 切换天体':raw==='fist'?'握拳确认中':
     raw==='open'?'张掌确认中':'移动食指瞄准天体');
   return;
 }
 if(prior==='pinch' && result.changed){release(releaseStarted??t*1000);releaseStarted=null}
 finger.dataset.state=hover?'target':'aim';
 tracked=raw;
 if(raw==='aim'||raw==='choose'||raw==='fist')suppressOpen=false;
 if(result.changed){
   if(raw==='choose'){
     picker.selectedIndex=(picker.selectedIndex+1)%kinds.length;syncChoice();
     feedback('已选'+kinds[picker.selectedIndex].name+' · 张掌创造',true);
   }else if(raw==='open' && !suppressOpen){
     if(cast.length>=18){feedback('已达 18 个天体',true);return}
     createAt(handAxis(p.x),handAxis(p.y));feedback(bodyName(active)+'已诞生',true);
   }else if(raw==='fist'){
     active.phase='';event('blast');feedback('超新星已引爆',true);
   }
 }
 if(raw==='open' && suppressOpen)feedback('伸出食指瞄准 · 再张掌创造');
 else if(raw==='open')feedback('已张掌 · 捏合可移动天体');
 else if(raw==='fist')feedback('已握拳 · 张掌可再次造星');
 else if(raw==='choose')feedback('已选'+kinds[picker.selectedIndex].name+' · 张掌创造');
 else feedback(hover?'已瞄准'+bodyName(hover)+' · 捏合抓取':'食指瞄准天体 · 捏合抓取');
}
const names=['res','center','t','spin','star','galaxy','hole','blast','planet','hue','kind','tide','angle','reach','rim','flare','grip','depth','age','scale','light','wind'];
const programs=[backdrop,bg,pt].map((p,i)=>({p,attr:gl.getAttribLocation(p,i===2?'seed':'pos'),loc:Object.fromEntries(names.map(k=>[k,gl.getUniformLocation(p,k)]))}));
function draw(index,w,h,x,y,values,count){
 const {p,attr,loc}=programs[index];gl.useProgram(p);gl.uniform2f(loc.res,w,h);gl.uniform2f(loc.center,x,y);
 for(const key in values)gl.uniform1f(loc[key],values[key]);
 gl.bindBuffer(gl.ARRAY_BUFFER,index===2?seeds:quad);gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,index===2?3:2,gl.FLOAT,false,0,0);
 gl.drawArrays(index===2?gl.POINTS:gl.TRIANGLES,0,count);gl.disableVertexAttribArray(attr);
}
function frame(ms){let t=ms/1000,dt=Math.min(.15,t-last);last=t;dtAvg+=.05*(dt-dtAvg);if(t-adapt>2){quality=Math.min(video.srcObject?.active ? .85 : 1.35,Math.max(.48,quality+(dtAvg>.023?-.13:dtAvg<.018?.05:0)));adapt=t}let light=1,title='',s=t-film;
if(mode.value==='film'){
 s=Math.max(0,Math.min(30,s));
 event(s<3?'dark':s<8?'star':s<14?'galaxy':s<19?'blast':'hole');
 title=s<3?'Genesis':s>27?'CREATE. CONTROL. DESTROY.':'';
 light=s<3?.02+s*.085:s<4?.275+.725*(s-3):s>26?(30-s)/4:1;
 active.size=s<3?.36:s<8?.54+(s-3)*.17:s<14?1.1+(s-8)*.21:s<19?1.33-.16*(s-14):s<26?.54+Math.min(1,(s-19)/2)*.78:1.32-(s-26)*.31;
 active.x=.105*Math.sin(s*.62);active.y=.062*Math.cos(s*.4);
 active.speed=s<14?.68:s<19?.14:.87;
 field=1+Math.max(0,Math.min(1,(s-8)/6))*.34-Math.max(0,s-26)*.19;
 $('progress').value=s;
 const clock='00:'+String(Math.floor(s)).padStart(2,'0');
 if($('#elapsed').textContent!==clock)$('#elapsed').textContent=clock;
}
const card=$('#title');
if(card.textContent!==title){card.textContent=title;card.classList.toggle('ending',s>27)}
if(title)card.style.opacity=s<3?Math.min(1,s,(3-s)*2):Math.min(1,s-27);
const smooth=1-Math.exp(-dt*4);let w=Math.round(main.clientWidth*quality),h=Math.round(main.clientHeight*quality);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
const unit=Math.min(w,h),lens=cast.reduce((a,b)=>b.weights.hole*b.zoom>a.weights.hole*a.zoom?b:a);
if(mode.value!=='film'){
 const lost=tides(cast,dt,w/unit,h/unit,portrait?.81:1,held);
 for(const star of lost){
   if(active===star)active=star.capture;
   if(held===star)release();
   if(hover===star)hover=null;
   cast.splice(cast.indexOf(star),1);
 }
}
gl.disable(gl.BLEND);draw(0,w,h,lens.cx*w/unit,lens.cy*h/unit,{t,depth:field,scale:lens.zoom*(portrait?.81:1),hole:lens.weights.hole,light},3);
gl.enable(gl.BLEND);
for(const b of cast){
 for(const k in b.weights)b.weights[k]+=((b.phase===k?1:0)-b.weights[k])*smooth;
 if(b!==held&&!b.capture){b.x=Math.max(-.98,Math.min(.98,b.x+b.vx*dt));b.y=Math.max(-.98,Math.min(.98,b.y+b.vy*dt));b.vx*=Math.exp(-dt*3);b.vy*=Math.exp(-dt*3)}
 const follow=b===held && video.srcObject?1-Math.exp(-dt*23):smooth;
 b.cx+=(b.x-b.cx)*follow;b.cy+=(b.y-b.cy)*follow;b.zoom+=(b.size-b.zoom)*smooth;b.spin+=b.speed*dt;b.wind*=Math.exp(-dt*1.7);
 const scale=b.zoom*(portrait?.81:1),px=b.cx*w/unit,py=b.cy*h/unit;
 const vals={...b.weights,t,spin:b.spin,light,wind:b.wind,age:Math.max(0,t-b.start),scale,kind:b.kind??-1,hue:b.hue,tide:b.tide||0,angle:b.angle||0,reach:(b.reach||0)/scale,rim:(b.rim||0)/scale,flare:b.flare||0,grip:b.capture?0:held===b?1:!held&&hover===b?.5:0};
 const radius=scale*(b.weights.planet>.999?1.2:b.weights.blast>.01?Math.min(4,Math.max(2.6,vals.age*.5+.8)):2.6)*unit/2;
 const left=Math.max(0,Math.floor(w/2+px*unit/2-radius)),bottom=Math.max(0,Math.floor(h/2+py*unit/2-radius));
 gl.enable(gl.SCISSOR_TEST);gl.scissor(left,bottom,Math.max(0,Math.ceil(w/2+px*unit/2+radius)-left),Math.max(0,Math.ceil(h/2+py*unit/2+radius)-bottom));
 gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);draw(1,w,h,px,py,vals,3);
 gl.disable(gl.SCISSOR_TEST);
 if(b.weights.planet<.99&&b.phase!=='dark'){gl.blendFunc(gl.ONE,gl.ONE);draw(2,w,h,px,py,{...vals,light:light*(1-b.weights.planet)},Math.floor(quality*(b===active?33000:Math.min(10000,48000/cast.length))))}
}
updateGuide();
const caption='当前焦点  ·  '+cast.length+' 个天体';
if($('#selection').textContent!==caption)$('#selection').textContent=caption;
const name=bodyName(active)||'星空';
if($('#subjectName').textContent!==name){
 $('#subjectName').textContent=name;
 $('#latin').textContent=({太阳:'SUN',月球:'MOON',天王星:'URANUS',海王星:'NEPTUNE',火星:'MARS',土星:'SATURN',恒星:'STAR',黑洞:'BLACK HOLE',环状行星:'SATURN',星系:'GALAXY',超新星:'SUPERNOVA'})[name]||'';
}
if(mode.value==='debug'){
 const frequency=t-lastSample<1 && samplePeriod>0 ? Math.round(1/samplePeriod) : 0;
 $('pre').textContent='画面 '+Math.round(1/dtAvg)+' FPS · '+w+'×'+h+
   '\n识别 '+frequency+' 次/秒 · 取帧至结果 '+processingMs+' ms'+
   '\n入镜 '+count+' 只手 · '+(routing.paired?'双掌联动':poseNames[tracked]||'等待手势');
}else if($('pre').textContent)$('pre').textContent='';
requestAnimationFrame(frame)}requestAnimationFrame(frame);
