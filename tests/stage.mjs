// Exercise the actual app loop against deterministic DOM, time and GL substitutes.
// Run with Node 22.7+ and optionally a path to the deployed source directory.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
const dir = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../',import.meta.url));
const read = path => readFileSync(resolve(dir,path),'utf8');
const source = read('app.js').replace(/^import .+?;$/gm,'');
const html = read('index.html');
const {tides} = await import(pathToFileURL(resolve(dir,'tides.js')));
const gl = new Proxy({getProgramParameter:()=>true,getShaderParameter:()=>true},{get:(o,k)=>o[k]??(()=>0)});
const nodes = new Map();
const get = selector=>{
  if(!nodes.has(selector)){
    if(selector.startsWith('#'))assert(html.includes('id="'+selector.split(' ')[0].slice(1)+'"'),selector);
    const classes = new Set();
    classes.toggle=(c,v)=>v??!classes.has(c)?classes.add(c):classes.delete(c);
    classes.remove=classes.delete;
    classes.contains=classes.has;
    nodes.set(selector,{
      getContext:()=>gl,classList:classes,dataset:{},style:{},value:selector==='#mode'?'mouse':'',
      selectedIndex:0,textContent:'',setAttribute(k,v){this[k]=v},
      addEventListener(){},dispatchEvent(){this.onchange()},setPointerCapture(){},add(){},
      get clientWidth(){return parseFloat(this.style.width)||390},
      get clientHeight(){return parseFloat(this.style.height)||844},
      getBoundingClientRect:()=>({left:0,top:0,width:390,height:844})
    });
  }
  return nodes.get(selector);
};
const all = selector=>{
  const key=selector.slice(6,-1);
  return [...html.matchAll(new RegExp('data-'+key+'="([^"]+)"','g'))].map(m=>{
    const item=get(key+m[1]);item.dataset[key]=m[1];return item;
  });
};
let now=1000,nextFrame;
const ctx = vm.createContext({document:{querySelector:get,querySelectorAll:all,addEventListener(){}},
  Option:class{},Event,innerWidth:390,innerHeight:844,fetch:async path=>({text:()=>read(path)}),
  performance:{now:()=>now},requestAnimationFrame:f=>nextFrame=f,tides});
const state = await vm.runInContext('(async()=>{'+source+'\nreturn ()=>({cast,active,portrait});})()',ctx);
function tick(seconds){for(let i=0;i<Math.round(seconds*60);i++){now+=1000/60;nextFrame(now)}}
const sky=get('#sky');
function tap(x,y){
  const e={clientX:x,clientY:y,isPrimary:true,pointerType:'touch',timeStamp:now};
  sky.onpointerdown(e);sky.onpointerup(e);tick(.1);
}
tick(20);
assert.equal(state().cast.length,4);
assert.equal(state().cast[1].x,.67);
assert.equal(get('#subjectName').textContent,'黑洞');
console.log('PASS undisturbed opening orbit and initial focus');
assert.equal(all('[data-kind]').length,6);
for(let i=0;i<6;i++){
  get('kind'+i).onclick();
  assert.equal(get('kind'+i)['aria-pressed'],'true');
  tap(52+i*51,125);tap(52+i*51,125);tick(.2);
  assert.equal(state().active.kind,i);
  assert.equal(state().cast.length,5+i);
}
console.log('PASS all six selectors and touch double-tap creation');
const original=state();
get('modefilm').onclick();tick(.25);
assert.equal(get('#title').textContent,'Genesis');
for(const [seconds,phase] of [[4,'star'],[5,'galaxy'],[6,'blast'],[5,'hole']]){
  tick(seconds);assert.equal(state().active.phase,phase);
}
tick(10);
assert.equal(get('#title').textContent,'CREATE. CONTROL. DESTROY.');
assert.equal(get('progress').value,30);
get('#replay').onclick();tick(.2);assert.equal(get('#title').textContent,'Genesis');
get('modemouse').onclick();tick(.2);
assert.equal(state().cast,original.cast);
assert.equal(state().active,original.active);
console.log('PASS 30-second sequence, replay, restoration of universe and focus');
for(const expected of ['16:9','9:16','自适应']){
  get('#ratio').onclick();tick(.2);assert.equal(get('#ratio span').textContent,expected);
  assert.equal(state().portrait,expected!=='16:9');
}
get('#hide').onclick();
assert(get('main').classList.has('clean'));
tap(25,495);
assert(!get('main').classList.has('clean'));
console.log('PASS aspect cycle, hide and tap to restore');
const [star,hole]=state().cast.slice(1,3);
const drag={clientX:(1+star.cx)*195,clientY:(1-star.cy)*422,timeStamp:now,isPrimary:true};
sky.onpointerdown(drag);
sky.onpointermove({...drag,clientX:(1+hole.cx)*195,clientY:(1-hole.cy)*422});
tick(.35);sky.onpointerup(drag);tick(2);
assert(!state().cast.includes(star));
assert.equal(state().active,hole);
console.log('PASS tidal capture after dragging the blue star');
get('modehands').onclick();await new Promise(resolve=>setImmediate(resolve));tick(.2);
assert.equal(get('#mode').value,'mouse');
assert(get('#hint').textContent.includes('摄像头'));
console.log('PASS camera unavailable restores exploration');
