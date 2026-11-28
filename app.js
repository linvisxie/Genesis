import { tides } from './tides.js';
const $=s=>document.querySelector(s),main=$('main'),canvas=$('#sky'),mode=$('#mode'),video=$('video'),aside=$('aside'),bones=$('#bones'),hint=$('#hint');
const gl=canvas.getContext('webgl',{alpha:false,antialias:false});
if(!gl){hint.textContent='请在浏览器中启用硬件加速';throw Error('WebGL unavailable')}
function program(v,f){const p=gl.createProgram();for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p}
const src=async path=>(await fetch(path)).text(),bg=program('attribute vec2 pos;void main(){gl_Position=vec4(pos,0,1);}',await src('scene.glsl')),pt=program(await src('particles.glsl'),'precision mediump float;varying vec3 tint;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(tint*exp(-d*d*12.),1);}');
function buffer(data){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);return b}
const backdrop=program('attribute vec2 pos;void main(){gl_Position=vec4(pos,0,1);}',await src('sky.glsl'));
const quad=buffer([-1,-1,3,-1,-1,3]),seeds=buffer(Array.from({length:180000},Math.random));
let film=performance.now()/1000,quality=1,dtAvg=.017,last=film,adapt=film,portrait=false,ctx,show=false;
function body(phase,x,y,size,hue=0){
 const weights={star:0,galaxy:0,hole:0,blast:0,planet:0};
 weights[phase]=1;
 return {phase,x,y,size,hue,weights,cx:x,cy:y,zoom:size,start:last,spin:hue*4,speed:.45,wind:0,vx:0,vy:0};
}
const universe=[body('galaxy',-.68,.45,.38,.8),body('star',.67,.42,.24,.95),body('hole',.13,.05,.88),body('planet',-.57,-.42,.73)];
let active=universe[2],cast=universe;
const phases={star:'恒星',hole:'黑洞',planet:'环状行星',galaxy:'星系',blast:'超新星',dark:'星空'};
function nearestAt(x,y){
 let closest=null,score=Infinity;
 for(const b of cast){const d=Math.hypot((b.cx-x)*main.clientWidth/Math.min(main.clientWidth,main.clientHeight),(b.cy-y)*main.clientHeight/Math.min(main.clientWidth,main.clientHeight));if(d<Math.max(.17,b.zoom*.65)&&d<score){closest=b;score=d}}
 
 return closest;
}
function createAt(x,y){
 if(cast.length>=18){hint.textContent='已达 18 个天体，可抓取已有天体继续演化';return}
 active=body('dark',x,y,.42,Math.random());delete active.weights.dark;cast.push(active);event('star');
}
function event(p){if(p===active.phase)return;active.phase=p;active.start=performance.now()/1000;if(ctx&&ctx.state==='running'){let o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=p==='blast'?180:82;o.frequency.exponentialRampToValueAtTime(30,ctx.currentTime+1.2);g.gain.value=.14;g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+1.5);o.connect(g).connect(ctx.destination);o.start();o.stop(ctx.currentTime+1.5)}}
const guide=$('#guide'), guideStar=universe[1], toolsButton=$('#tools'), footer=$('footer');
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
}
refreshTabs();
function openTools(open){
 footer.classList.toggle('open',open);toolsButton.setAttribute('aria-expanded',String(open));
}
toolsButton.onclick=()=>openTools(!footer.classList.contains('open'));
document.addEventListener('pointerdown',e=>{if(!footer.contains(e.target))openTools(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&footer.classList.contains('open')){openTools(false);toolsButton.focus()}});
$('#sound').onclick=async e=>{
 const button=e.currentTarget,enable=button.getAttribute('aria-pressed')==='false';
 ctx??=new AudioContext();
 if(enable)await ctx.resume();else await ctx.suspend();
 button.setAttribute('aria-pressed',String(enable));
};
function updateGuide(){
 const teaching=!introduced&&cast.includes(guideStar)&&guideStar.phase==='star'&&cast.some(b=>b.phase==='hole');
 const tidal=active.phase==='star'&&active.tide>.2&&!active.capture;
 const visible=mode.value!=='film'&&(tidal||teaching);
 guide.classList.toggle('visible',visible);
 if(!visible)return;
 const target=tidal?active:guideStar;
 const right=tidal?Math.cos(target.angle)<0:target.cx<0;
 const side=right&&target.cx<.45||target.cx<-.45;
 guide.classList.toggle('right',side);
 guide.style.left='clamp('+ (side?'8px':'7em')+',calc('+((target.cx+1)*50)+'% + '+(side?20:-20)+'px),'+(side?'calc(100% - 7em)':'calc(100% - 8px)')+')';
 guide.style.top='clamp(36px,calc('+((1-target.cy)*50)+'% - 22px),95%)';
 guide.textContent=tidal?'潮汐拉伸':mode.value==='mouse'?'拖向黑洞':'捏住，移向黑洞';
}
function layout(){main.classList.toggle("portrait",portrait);const a=portrait?9/16:16/9,w=Math.min(innerWidth,innerHeight*a);main.style.width=w+'px';main.style.height=w/a+'px'}onresize=layout;layout();$('#ratio').onclick=e=>{portrait=!portrait;openTools(false);e.target.textContent=portrait?'9:16':'16:9';layout()};
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():main.requestFullscreen();$('#pip').onclick=()=>{show=!show;$('#pip').setAttribute('aria-pressed',String(show));aside.hidden=!video.srcObject||!(show||mode.value==='debug')};
function point(e){const r=canvas.getBoundingClientRect();return [2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height]}
let held=null,hover=null,lastMove=0,offsetX=0,offsetY=0,field=1;
function release(){
 if(held && performance.now()-lastMove>130){held.vx=0;held.vy=0}
 held=null;
}
function grip(x,y){
 release();held=nearestAt(x,y);
 if(!held||held.capture){held=null;return}
 if(held===guideStar)introduced=true;active=held;offsetX=held.cx-x;offsetY=held.cy-y;held.vx=held.vy=0;lastMove=performance.now();
}
function drag(x,y){
 if(!held||held.capture)return;
 const now=performance.now(),dt=Math.max(.016,(now-lastMove)/1000);
 x=Math.max(-.98,Math.min(.98,x+offsetX));y=Math.max(-.98,Math.min(.98,y+offsetY));
 held.vx=.45*held.vx+.55*Math.max(-1,Math.min(1,(x-held.x)/dt));
 held.vy=.45*held.vy+.55*Math.max(-1,Math.min(1,(y-held.y)/dt));
 held.x=x;held.y=y;lastMove=now;
}
canvas.onpointerdown=e=>{if(mode.value==='mouse'){grip(...point(e));canvas.setPointerCapture(e.pointerId)}};
canvas.onpointerup=canvas.onpointercancel=release;
canvas.onpointerleave=()=>hover=null;
canvas.ondblclick=e=>{if(mode.value==='mouse')createAt(...point(e))};
canvas.onpointermove=e=>{if(mode.value==='mouse'){const pos=point(e);hover=nearestAt(...pos);active.wind=Math.min(1,active.wind+Math.hypot(e.movementX,e.movementY)*.003);drag(...pos)}};
canvas.onwheel=e=>{if(mode.value==='mouse')active.size=Math.max(.18,Math.min(2,active.size-e.deltaY*.001))};
onkeydown=e=>{if(manual.open)return;if(e.key.toLowerCase()==='h')main.classList.toggle('clean');if(mode.value==='film'&&e.code==='Space')film=performance.now()/1000;if(mode.value!=='mouse')return;const p=['star','galaxy','blast','hole'][+e.key-1];if(p){if(p==='blast')active.phase='';event(p)}if(e.key==='5'){active.size=.38;event('hole')}if(e.key==='ArrowLeft')active.speed-=.25;if(e.key==='ArrowRight')active.speed+=.25};
let detector,loading,token=0,stamp=-1,tracked='',candidate='',since=0,cool=0,closed=0,previous=null,handTime=0,count=0;
mode.onchange=async()=>{refreshTabs();openTools(false);$('#pip').hidden=true;release();hover=null;field=1;const id=++token;video.srcObject?.getTracks().forEach(t=>t.stop());video.srcObject=null;aside.hidden=true;hint.textContent='';film=performance.now()/1000;if(mode.value==='film'){cast=universe.map(b=>({...b,weights:{...b.weights}}));active=cast.find(b=>b.phase==="hole")||cast[0]}else if(cast!==universe){cast=universe;active=cast.find(b=>b.phase==="hole")||cast[0]}previous=null;closed=0;candidate=tracked='';if(!['hands','debug'].includes(mode.value))return;
try{hint.textContent='正在启动本地手部追踪…';loading??=(async()=>{const {FilesetResolver,HandLandmarker}=await import('./vendor/vision_bundle.mjs');return HandLandmarker.createFromOptions(await FilesetResolver.forVisionTasks('./vendor/wasm'),{baseOptions:{modelAssetPath:'./vendor/hand.task'},runningMode:'VIDEO',numHands:2})})();detector=await loading;if(id!==token)return;let stream=await navigator.mediaDevices.getUserMedia({video:{width:640,height:480},audio:false});if(id!==token){stream.getTracks().forEach(t=>t.stop());return}video.srcObject=stream;await video.play();if(id!==token)return;$('#pip').hidden=mode.value==='debug';$('#pip').setAttribute('aria-pressed',String(show));aside.hidden=!(show||mode.value==='debug');hint.textContent=''}catch(e){if(id===token){if(!detector)loading=null;mode.value='mouse';await mode.onchange();hint.textContent='摄像头启动失败，已切换鼠标键盘 · '+e.name}}};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function hands(t){if(!video.srcObject||video.readyState<2||stamp===video.currentTime||t-handTime<.05)return;handTime=t;stamp=video.currentTime;let hs=detector.detectForVideo(video,performance.now()).landmarks.sort((a,b)=>a[9].x-b[9].x);count=hs.length;let c=bones.getContext('2d');bones.width=video.videoWidth;bones.height=video.videoHeight;if(mode.value==='debug')for(const h of hs){c.strokeStyle='#9ce4e5';for(const chain of [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]]){c.beginPath();chain.forEach((i,j)=>c[j?'lineTo':'moveTo'](h[i].x*bones.width,h[i].y*bones.height));c.stroke()}}
if(!count){release();hover=null;previous=null;closed=0;candidate=tracked='';return}let h=hs[0],p=h[9],span=dist(h[0],p),open=[8,12,16,20].filter(i=>dist(h[i],h[0])>dist(h[i-2],h[0])*1.15).length,g='idle';
if(count===2){release();hover=null;let b=hs[1][9],d=dist(p,b),a=Math.atan2(b.y-p.y,b.x-p.x);if(d<.19){g='close';if(tracked==='close')closed=t}else if(d>.31&&closed&&t-closed<2){g='hole'}else if(previous?.d){if(d-previous.d>.004)g='expand';if(d-previous.d<-.004||active.size<.55)g='compress';active.speed=Math.max(-3,Math.min(3,active.speed+(a-previous.a)*2));field=Math.max(.62,Math.min(1.4,field-(d-previous.d)*1.2));active.size=Math.max(.28,Math.min(1.7,active.size+(d-previous.d)*2))}previous={d,a}}
else{if(dist(h[4],h[8])<span*.32){g='pinch';const px=1-2*h[8].x,py=1-2*h[8].y;if(candidate!==g)grip(px,py);drag(px,py)}else {release();hover=nearestAt(1-2*h[8].x,1-2*h[8].y);g=open===0?'blast':open>=3?'star':'idle'}if(previous?.p&&dist(p,previous.p)>.04)active.wind=1;previous={p}}
if(candidate!==g){candidate=g;since=t}if(t-since>.12&&tracked!==g&&t>cool){tracked=g;if(g==='compress'&&active.size<.72)event('hole');if(['star','blast','hole','expand'].includes(g)){if(g==='blast')active.phase='';if(g==='star')createAt(1-2*p.x,1-2*p.y);else event(g==='expand'?'galaxy':g);cool=t+.65;if(g==='hole')closed=0}}}
const names=['res','center','t','spin','star','galaxy','hole','blast','planet','hue','tide','angle','reach','rim','flare','grip','depth','age','scale','light','wind'];
const programs=[backdrop,bg,pt].map((p,i)=>({p,attr:gl.getAttribLocation(p,i===2?'seed':'pos'),loc:Object.fromEntries(names.map(k=>[k,gl.getUniformLocation(p,k)]))}));
function draw(index,w,h,x,y,values,count){
 const {p,attr,loc}=programs[index];gl.useProgram(p);gl.uniform2f(loc.res,w,h);gl.uniform2f(loc.center,x,y);
 for(const key in values)gl.uniform1f(loc[key],values[key]);
 gl.bindBuffer(gl.ARRAY_BUFFER,index===2?seeds:quad);gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,index===2?3:2,gl.FLOAT,false,0,0);
 gl.drawArrays(index===2?gl.POINTS:gl.TRIANGLES,0,count);gl.disableVertexAttribArray(attr);
}
function frame(ms){let t=ms/1000,dt=Math.min(.15,t-last);last=t;dtAvg+=.05*(dt-dtAvg);if(t-adapt>2){quality=Math.min(1.35,Math.max(.48,quality+(dtAvg>.023?-.13:dtAvg<.018?.05:0)));adapt=t}hands(t);let light=1,title='',s=t-film;
if(mode.value==='film'){event(s<3?'dark':s<8?'star':s<14?'galaxy':s<19?'blast':'hole');title=s<3?'Genesis':s>27?'CREATE. CONTROL. DESTROY.':'';light=s<3?.015+s*.065:s>26?Math.max(0,(30-s)/4):1;active.size=s<8?.62+Math.min(s,8)*.055:s<14?1+(s-8)*.085:s<19?1.2:1.15;active.x=.25*Math.sin(s*.32);active.y=.14*Math.cos(s*.4)}
$('#title').textContent=title;$('#title').style.opacity=s<3&&mode.value==='film'?Math.min(1,s):1;const smooth=1-Math.exp(-dt*4);let w=Math.round(main.clientWidth*quality),h=Math.round(main.clientHeight*quality);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
const unit=Math.min(w,h),lens=cast.reduce((a,b)=>b.weights.hole*b.zoom>a.weights.hole*a.zoom?b:a);
if(mode.value!=='film'){
 const lost=tides(cast,dt,w/unit,h/unit,portrait?.83:1,held);
 for(const star of lost){
   if(active===star)active=star.capture;
   if(held===star)release();
   if(hover===star)hover=null;
   cast.splice(cast.indexOf(star),1);
 }
}
gl.disable(gl.BLEND);draw(0,w,h,lens.cx*w/unit,lens.cy*h/unit,{t,depth:field,scale:lens.zoom,hole:lens.weights.hole,light},3);
gl.enable(gl.BLEND);
for(const b of cast){
 for(const k in b.weights)b.weights[k]+=((b.phase===k?1:0)-b.weights[k])*smooth;
 if(b!==held&&!b.capture){b.x=Math.max(-.98,Math.min(.98,b.x+b.vx*dt));b.y=Math.max(-.98,Math.min(.98,b.y+b.vy*dt));b.vx*=Math.exp(-dt*3);b.vy*=Math.exp(-dt*3)}
 b.cx+=(b.x-b.cx)*smooth;b.cy+=(b.y-b.cy)*smooth;b.zoom+=(b.size-b.zoom)*smooth;b.spin+=b.speed*dt;b.wind*=Math.exp(-dt*1.7);
 const camera=mode.value==='film'&&b!==active?1+.16*Math.sin(s*.36+b.size):1;
 const scale=b.zoom*(portrait?.83:1)*camera, px=b.cx*w/unit*camera,py=b.cy*h/unit*camera;
 const vals={...b.weights,t,spin:b.spin,light,wind:b.wind,age:Math.max(0,t-b.start),scale,hue:b.hue,tide:b.tide||0,angle:b.angle||0,reach:(b.reach||0)/scale,rim:(b.rim||0)/scale,flare:b.flare||0,grip:b.capture?0:held===b?1:!held&&hover===b?.5:0};
 const radius=scale*(b.weights.blast>.01?Math.max(2,vals.age*.5+.4):2.6)*unit/2;
 const left=Math.max(0,Math.floor(w/2+px*unit/2-radius)),bottom=Math.max(0,Math.floor(h/2+py*unit/2-radius));
 gl.enable(gl.SCISSOR_TEST);gl.scissor(left,bottom,Math.max(0,Math.ceil(w/2+px*unit/2+radius)-left),Math.max(0,Math.ceil(h/2+py*unit/2+radius)-bottom));
 gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);draw(1,w,h,px,py,vals,3);
 gl.disable(gl.SCISSOR_TEST);
 if(b.weights.planet<.99&&b.phase!=='dark'){gl.blendFunc(gl.ONE,gl.ONE);draw(2,w,h,px,py,{...vals,light:light*(1-b.weights.planet)},Math.floor(quality*(b===active?33000:Math.min(10000,48000/cast.length))))}
}
updateGuide();
const caption='当前焦点  /  '+cast.length+' 个天体';
if($('#selection').textContent!==caption)$('#selection').textContent=caption;
const name=phases[active.phase]||'星空';
if($('#subjectName').textContent!==name)$('#subjectName').textContent=name;
$('pre').textContent=mode.value==='debug'?Math.round(1/dtAvg)+' FPS · '+w+'×'+h+'\n'+count+' hands · '+tracked:'';requestAnimationFrame(frame)}requestAnimationFrame(frame);
