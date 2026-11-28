// Meter the brighter region as a proxy for the hand in front of a dark background.
export function exposureLevel(pixels) {
  const bins=new Uint32Array(32);
  let count=0;
  for(let i=0;i<pixels.length;i+=4){
    const luminance=(54*pixels[i]+183*pixels[i+1]+19*pixels[i+2])>>8;
    bins[luminance>>3]++;count++;
  }
  let sum=0;
  for(let i=0;i<bins.length;i++){
    sum+=bins[i];
    if(sum>=count*.88)return i*8+4;
  }
  return 255;
}
export function shadowCurve(level) {
  const gamma=1-.46*Math.max(0,Math.min(1,(100-level)/80));
  return Uint8Array.from({length:256},(_,i)=>Math.round(255*(i/255)**gamma));
}
export function prepareExposure(makeCanvas) {
  let meter,output,measured=-Infinity,level=128,table,disabled=false;
  return (source,time)=>{
    if(disabled)return {image:source,dark:false};
    try{
      if(time-measured>330){
        meter??=makeCanvas(32,24).getContext('2d',{willReadFrequently:true});
        meter.drawImage(source,0,0,32,24);
        const sample=exposureLevel(meter.getImageData(0,0,32,24).data);
        level=Number.isFinite(measured)?level*.35+sample*.65:sample;
        measured=time;table=shadowCurve(level);
      }
      if(level>=96)return {image:source,dark:false};
      output??=makeCanvas(1,1).getContext('2d',{willReadFrequently:true});
      const w=source.videoWidth||source.width,h=source.videoHeight||source.height;
      const ratio=Math.min(1,480/Math.max(w,h));
      const width=Math.max(1,Math.round(w*ratio)),height=Math.max(1,Math.round(h*ratio));
      if(output.canvas.width!==width||output.canvas.height!==height){output.canvas.width=width;output.canvas.height=height}
      output.drawImage(source,0,0,width,height);
      const frame=output.getImageData(0,0,width,height),data=frame.data;
      for(let i=0;i<data.length;i+=4){data[i]=table[data[i]];data[i+1]=table[data[i+1]];data[i+2]=table[data[i+2]]}
      output.putImageData(frame,0,0);
      return {image:output.canvas,dark:level<48};
    }catch{disabled=true;return {image:source,dark:false}}
  };
}
