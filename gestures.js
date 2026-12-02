// Image landmarks use image width for x and z and image height for y.
// Measure joint bends in the same coordinate system even on a portrait camera.
export function readPose(hand, aspect, pinching=false) {
  const points=hand.map(p=>[p.x*aspect,p.y,(p.z||0)*aspect]);
  const distance=(a,b)=>Math.hypot(...points[a].map((v,i)=>v-points[b][i]));
  const palm=Math.max(.015,distance(0,9),distance(5,17));
  // A single fingertip/wrist distance confuses bent fingers and foreshortening.
  // Require both a straight finger chain and extension away from the wrist.
  const fingers=[8,12,16,20].map(tip=>{
    const base=tip-3, joint=tip-2;
    const length=distance(base,joint)+distance(joint,tip-1)+distance(tip-1,tip);
    const straightness=distance(base,tip)/Math.max(.001,length);
    const reach=(distance(0,tip)-distance(0,joint))/palm;
    return {up:straightness>.80 && reach>.105,
            down:straightness<.76 || reach<.055};
  });
  const raised=fingers.filter(f=>f.up).length;
  const folded=fingers.filter(f=>f.down).length;
  // Occlusion makes fingertip depth noisier than the two image coordinates.
  const thumb=points[4],index=points[8];
  const gap=Math.hypot(thumb[0]-index[0],thumb[1]-index[1],.55*(thumb[2]-index[2]))/palm;
  const thumbTucked=Math.min(distance(4,5),distance(4,9))<palm*.70;
  const closedFingers=folded>=3 && raised===0;
  // Thumb-up and curled fingers are common resting poses between commands.
  if(closedFingers && distance(0,8)<palm*1.10 && distance(8,9)<palm*.86){
    return thumbTucked?'fist':'aim';
  }
  if(gap<(pinching?.48:.33))return 'pinch';
  if(fingers[0].up && fingers[1].up && fingers[2].down && fingers[3].down &&
     distance(8,12)>palm*.21)return 'choose';
  if(raised>=3 && fingers[0].up && gap>.52)return 'open';
  return 'aim';
}

const dwell={aim:.12,pinch:.035,open:.145,fist:.14,choose:.19};
// Elapsed time plus two observations works with both fast and slow cameras.
// Hold the accepted action through isolated ambiguous observations.
export function confirmPose(state, pose, time) {
  if(state.last==null || time-state.last>.45 || state.candidate!==pose){
    state.candidate=pose; state.since=time; state.samples=0;
  }
  state.last=time;
  state.samples++;
  const duration=dwell[pose];
  const progress=Math.min(1,(time-state.since)/duration);
  const changed=state.pose!==pose && state.samples>=2 && progress>=1;
  if(changed)state.pose=pose;
  return {pose:state.pose,changed,progress};
}

function palmMetrics(hand,aspect){
  const center=[0,5,9,13,17].reduce((p,i)=>({x:p.x+hand[i].x/5,y:p.y+hand[i].y/5}),{x:0,y:0});
  const length=(a,b)=>Math.hypot((hand[a].x-hand[b].x)*aspect,hand[a].y-hand[b].y);
  return {...center,size:Math.max(.025,length(0,9),length(5,17))};
}
// A resting or intermittently detected second hand should not take over a drag.
// Confirm two open palms once, then tolerate fingers turning edge-on as the pair moves.
export function controlHands(state, hands, aspect, time, closingPair=false) {
  if(hands.length===2) {
    const continuing=state.paired && (closingPair || time-state.pairSeen<.65);
    const bothOpen=continuing || hands.every(h=>readPose(h,aspect)==='open');
    if(bothOpen) {
      if(!continuing){
        if(state.openSince==null || time-state.openSeen>.35)state.openSince=time;
        state.openSeen=time;
        if(time-state.openSince<.10)return {mode:'pending'};
      }
      state.paired=true;
      state.pairSeen=time;
      state.wrist=null;
      return {mode:'pair'};
    }
    state.openSince=null;
    // Follow the same wrist when an idle hand enters while using one hand.
    if(!state.wrist || time-state.singleSeen>.35)return {mode:'waiting'};
    const distance=h=>Math.hypot((h[0].x-state.wrist.x)*aspect,h[0].y-state.wrist.y);
    const lead=distance(hands[0])<=distance(hands[1])?hands[0]:hands[1];
    if(distance(lead)>.29)return {mode:'waiting'};
    state.singleSeen=time;state.wrist=lead[0];
    return {mode:'single',hand:lead};
  }
  state.openSince=null;
  if(!hands.length)return {mode:'lost'};
  if(state.paired && (closingPair || time-state.pairSeen<.25))return {mode:'pending'};
  state.paired=false;
  state.wrist=hands[0][0];
  state.singleSeen=time;
  return {mode:'single',hand:hands[0]};
}
export function pairMotion(state, hands, aspect, time) {
  const [a,b]=hands.map(h=>palmMetrics(h,aspect));
  const dx=(b.x-a.x)*aspect,dy=b.y-a.y;
  const palm=(a.size+b.size)/2;
  const separation=Math.hypot(dx,dy)/palm,angle=Math.atan2(dy,dx);
  const dt=time-state.time;
  if(!state.ready || (dt>.55 && !(state.armedUntil>time))){
    Object.assign(state,{ready:true,low:separation,high:separation,d:separation,angle,
      time,nearSince:null,armedUntil:0,direction:''});
    return {delta:0,twist:0,action:'',close:false};
  }
  const gain=1-Math.exp(-Math.max(.001,dt)/.085);
  const d=state.d+gain*(separation-state.d);
  const delta=(d-state.d)*palm;
  // The connecting line is unoriented; swapping hand IDs adds no half-turn.
  const turn=angle-state.angle;
  const twist=.5*Math.atan2(Math.sin(2*turn),Math.cos(2*turn))*gain;
  const safeTwist=d<1.35?0:Math.max(-.36,Math.min(.36,twist));
  state.angle+=d<1.35?0:twist;
  if(d<1.65){
    state.nearSince??=time;
    if(time-state.nearSince>=.10)state.armedUntil=time+2;
  }else state.nearSince=null;
  if(time>state.armedUntil)state.armedUntil=0;
  let action='';
  if(state.armedUntil && d>2.05 && d-state.low>.60){
    action='summon';state.direction='out';state.armedUntil=0;
  }else if(!state.armedUntil && state.direction!=='out' && d-state.low>.64){
    action='expand';state.direction='out';
  }else if(!state.armedUntil && state.direction!=='in' && state.high-d>.72 && d<state.high*.83){
    action='collapse';state.direction='in';
  }
  if(action){state.high=d;state.low=d}
  state.high=Math.max(state.high,d);state.low=Math.min(state.low,d);
  state.d=d;state.time=time;
  return {delta:Math.max(-.16,Math.min(.16,delta)),twist:safeTwist,action,close:!!state.armedUntil};
}
