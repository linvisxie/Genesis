import {prepareExposure} from './exposure.js';
// Only one camera frame may be in flight. Shutdown invalidates pending results.
export function trackVideo(video, onHands, onFailure, onStatus) {
  let stopped=false, worker, model, timer, deadline, lastFrame=-1, lastChange=performance.now(), interval=75, sampledAt=0;
  const adjust=prepareExposure((width,height)=>Object.assign(document.createElement("canvas"),{width,height}));
  function stop() {
    stopped=true;
    clearTimeout(timer);clearTimeout(deadline);
    worker?.terminate();worker=null;
    model?.close();model=null;
  }
  function fail(error) {if(!stopped){stop();onFailure(error)}}
  function schedule(delay=interval) {if(!stopped)timer=setTimeout(processFrame,delay)}
  function accept(hands,dark) {
    clearTimeout(deadline);
    if(stopped)return;
    onHands(hands,performance.now()/1000,dark);
    schedule(Math.max(12,interval-(performance.now()-sampledAt)));
  }
  async function fallback() {
    clearTimeout(deadline);worker?.terminate();worker=null;
    if(stopped)return;
    onStatus('正在启动兼容识别…');
    try {
      const {FilesetResolver,HandLandmarker}=await import('./vendor/vision_bundle.mjs');
      const instance=await HandLandmarker.createFromOptions(await FilesetResolver.forVisionTasks('./vendor/wasm'),{
        baseOptions:{modelAssetPath:'./vendor/hand.task'},runningMode:'VIDEO',numHands:2
      });
      if(stopped){instance.close();return}
      model=instance;interval=160;lastChange=performance.now();schedule(0);
    } catch(error){fail(error)}
  }
  async function processFrame(){
    if(stopped)return;
    if(document.hidden){lastChange=performance.now();schedule(300);return}
    if(video.readyState<2||lastFrame===video.currentTime){
      if(performance.now()-lastChange>6000){fail(new Error('摄像头停止提供画面'));return}
      schedule(80);return;
    }
    lastFrame=video.currentTime;lastChange=performance.now();sampledAt=lastChange;
    try {
      if(worker){
        const bitmap=await createImageBitmap(video);
        if(stopped){bitmap.close();return}
        worker.postMessage({frame:bitmap,time:performance.now()},[bitmap]);
        deadline=setTimeout(fallback,6000);
      }else {const time=performance.now(),{image,dark}=adjust(video,time);accept(model.detectForVideo(image,time).landmarks,dark)}
    }catch(error){if(worker)fallback();else fail(error)}
  }
  try{
    if(typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined'){fallback();return stop}
    worker=new Worker(new URL('./hand-worker.js',import.meta.url));
    worker.onmessage=({data})=>{
      clearTimeout(deadline);
      if(data.error){fallback();return}
      if(data.ready){lastChange=performance.now();schedule(0)}else accept(data.hands,data.dark);
    };
    worker.onerror=event=>{event.preventDefault();fallback()};
    deadline=setTimeout(fallback,20000);
    worker.postMessage({});
  }catch{fallback()}
  return stop;
}
