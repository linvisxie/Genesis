// A classic worker lets the MediaPipe loader import its own WASM glue.
let detector,adjust;
onmessage = async ({data}) => {
  const {frame, time} = data;
  try {
    if (!frame) {
      const {FilesetResolver, HandLandmarker} = await import('./vendor/vision_bundle.mjs');
      const {prepareExposure}=await import("./exposure.js");
      adjust=prepareExposure((w,h)=>new OffscreenCanvas(w,h));
      const model = new URL('./vendor/hand.task', location.href).href;
      const wasm = new URL('./vendor/wasm', location.href).href;
      detector = await HandLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(wasm), {
        canvas: new OffscreenCanvas(1, 1),
        baseOptions: {modelAssetPath: model}, runningMode: 'VIDEO', numHands: 2
      });
      postMessage({ready:true});
    } else {
      const {image,dark}=adjust(frame,time);
      postMessage({hands:detector.detectForVideo(image,time).landmarks,dark});
    }
  } catch (error) {
    postMessage({error:String(error)});
  } finally {
    frame?.close();
  }
};
