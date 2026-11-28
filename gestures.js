// Distances are measured in units of the hand, with the camera aspect restored.
export function readPose(hand, aspect, pinching) {
  const distance=(a,b)=>Math.hypot((hand[a].x-hand[b].x)*aspect,hand[a].y-hand[b].y);
  const palm=Math.max(.015,distance(0,9),distance(5,17));
  const tips=[8,12,16,20];
  const straight=tips.map(i=>distance(0,i)>distance(0,i-2)+palm*.13);
  const extended=straight.filter(Boolean).length;
  const folded=tips.filter(i=>distance(i,9)<palm*.8).length;
  if(extended===0 && folded>=3) return 'fist';
  if(distance(4,8)<palm*(pinching?.46:.34)) return 'pinch';
  if(extended===2 && straight[0] && straight[1] && distance(8,12)>palm*.21)return 'choose';
  if(extended>=3)return 'open';
  return 'aim';
}
export function pairMotion(state, hands, aspect, time) {
  const [a,b]=hands.map(h=>h[9]);
  const dx=(b.x-a.x)*aspect,dy=b.y-a.y;
  const d=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
  const palm=hands.reduce((sum,h)=>sum+Math.hypot((h[0].x-h[9].x)*aspect,h[0].y-h[9].y),0)/2;
  if(!state.ready)Object.assign(state,{ready:true,low:d,high:d,d,angle,armedUntil:0});
  const delta=d-state.d;
  // Hand order can flip across vertical. The connecting line is unoriented.
  const twist=.5*Math.atan2(Math.sin(2*(angle-state.angle)),Math.cos(2*(angle-state.angle)));
  const travel=Math.max(.055,palm*.55);
  let action='';
  if(d<Math.max(.085,palm*1.35))state.armedUntil=time+1.8;
  if(state.summoned && state.high-d>travel)state.summoned=false;
  if(state.armedUntil>time && d>Math.max(.15,palm*2.1)){
    action='summon';state.summoned=true;state.armedUntil=0;
  }else if(d-state.low>travel && !state.armedUntil && !state.summoned)action='expand';
  else if(state.high-d>travel && d<state.high*.77)action='collapse';
  if(state.armedUntil<=time)state.armedUntil=0;
  if(action){state.high=d;state.low=d}
  state.high=Math.max(state.high,d);state.low=Math.min(state.low,d);
  state.d=d;state.angle=angle;
  return {delta,twist,action,close:state.armedUntil>time};
}
