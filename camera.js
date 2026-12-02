import {prepareExposure} from './exposure.js';

// Consume live frames as they arrive. When inference is busy, skip straight
// to the newest frame instead of queuing history behind the user's hand.
export function trackVideo(video, onHands, onFailure, onStatus) {
  let stopped = false, busy = false, startingFallback = false;
  let worker, model, deadline, pollTimer, frameCallback;
  let lastMediaTime = -1, sampledAt = -Infinity, lastChange = performance.now();
  let lastSubmitted = -1, minimumPeriod = 35, fallbackCost = 0;

  const adjust = prepareExposure((width, height) =>
    Object.assign(document.createElement('canvas'), {width, height}));

  function pauseSampling() {
    clearTimeout(pollTimer);
    if (frameCallback != null) video.cancelVideoFrameCallback(frameCallback);
    frameCallback = null;
  }

  function stop() {
    stopped = true;
    pauseSampling();
    clearTimeout(deadline);
    worker?.terminate();
    worker = null;
    model?.close();
    model = null;
  }

  function fail(error) {
    if (!stopped) {
      stop();
      onFailure(error);
    }
  }

  function accept(hands, dark) {
    clearTimeout(deadline);
    busy = false;
    if (!stopped && !document.hidden) onHands(hands, sampledAt / 1000, dark);
  }

  async function infer(mediaTime, now) {
    if (stopped || startingFallback) return;
    if (document.hidden) {
      lastChange = now;
      return;
    }
    if (video.readyState >= 2 && mediaTime !== lastMediaTime) {
      lastChange = now;
      lastMediaTime = mediaTime;
    }
    if (now - lastChange > 6000) {
      fail(new Error('摄像头停止提供画面'));
      return;
    }
    if (video.readyState < 2 || busy || lastSubmitted === mediaTime ||
        now - sampledAt < minimumPeriod) return;

    sampledAt = now;
    lastSubmitted = mediaTime;
    busy = true;
    const currentWorker = worker;
    try {
      if (currentWorker) {
        deadline = setTimeout(fallback, 6000);
        const bitmap = await createImageBitmap(video);
        if (stopped || currentWorker !== worker) {
          bitmap.close();
          return;
        }
        currentWorker.postMessage({frame: bitmap, time: sampledAt}, [bitmap]);
      } else {
        const {image, dark} = adjust(video, sampledAt);
        const result = model.detectForVideo(image, sampledAt);
        const cost = performance.now() - sampledAt;
        fallbackCost = Math.max(cost, fallbackCost * .8);
        // Leave time on the UI thread for rendering and input on slower phones.
        minimumPeriod = Math.max(48, fallbackCost * 2);
        accept(result.landmarks, dark);
      }
    } catch (error) {
      if (currentWorker && currentWorker === worker) fallback();
      else if (!currentWorker) fail(error);
    }
  }

  function startSampling() {
    lastChange = performance.now();
    lastMediaTime = lastSubmitted = -1;
    sampledAt = -Infinity;
    busy = false;
    function poll() {
      if (stopped || startingFallback) return;
      // Some browsers throttle presentation callbacks for a concealed video.
      pollTimer = setTimeout(poll, document.hidden ? 250 : 24);
      infer(video.currentTime, performance.now());
    }
    function presented(now, metadata) {
      if (stopped || startingFallback) return;
      frameCallback = video.requestVideoFrameCallback(presented);
      clearTimeout(pollTimer);
      pollTimer = setTimeout(poll, 100);
      infer(metadata.mediaTime, now);
    }
    if (video.requestVideoFrameCallback && video.cancelVideoFrameCallback) {
      frameCallback = video.requestVideoFrameCallback(presented);
    }
    poll();
  }

  async function fallback() {
    if (stopped || startingFallback || model) return;
    startingFallback = true;
    clearTimeout(deadline);
    pauseSampling();
    worker?.terminate();
    worker = null;
    onStatus('正在启动兼容识别…');
    try {
      const {FilesetResolver, HandLandmarker} = await import('./vendor/vision_bundle.mjs');
      const instance = await HandLandmarker.createFromOptions(
        await FilesetResolver.forVisionTasks('./vendor/wasm'), {
          baseOptions: {modelAssetPath: './vendor/hand.task'},
          runningMode: 'VIDEO', numHands: 2
        });
      if (stopped) { instance.close(); return; }
      model = instance;
      minimumPeriod = 48;
      startingFallback = false;
      startSampling();
    } catch (error) { fail(error); }
  }

  try {
    if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') {
      fallback();
    } else {
      worker = new Worker(new URL('./hand-worker.js', import.meta.url));
      const currentWorker = worker;
      worker.onmessage = ({data}) => {
        if (worker !== currentWorker || stopped) return;
        if (data.error) { fallback(); return; }
        clearTimeout(deadline);
        if (data.ready) startSampling();
        else {
          try { accept(data.hands, data.dark); }
          catch (error) { fail(error); }
        }
      };
      worker.onerror = event => { event.preventDefault(); fallback(); };
      deadline = setTimeout(fallback, 20000);
      worker.postMessage({});
    }
  } catch { fallback(); }
  return stop;
}
