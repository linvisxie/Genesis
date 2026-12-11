precision highp float;
uniform vec2 res,center;
uniform float t,depth,scale,hole,light;

// The same sky is sampled through a deflected viewing direction near the lens.
float hash(vec2 p){
 vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
            mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float cloud(vec2 p){
 float value=0.,gain=.5;
 for(int i=0;i<6;i++){
   value+=gain*noise(p);
   p=mat2(1.6,1.26,-1.26,1.6)*p+vec2(8.2,3.7);
   gain*=.52;
 }
 return value;
}
void main(){
 float unit=min(res.x,res.y);
 vec2 screen=2.*gl_FragCoord.xy/res-1.;
 vec2 uv=screen*res/unit;
 vec2 p=(uv-center)/scale;
 float r=length(p);
 vec2 warp=p*hole*.063/(r*r+.004);
 vec2 sky=uv/depth-warp+vec2(.026*sin(.052*t),.019*cos(.056*t));
 vec2 q=sky*1.34;
 float smoke=cloud(q*1.45+9.);
 float gas=cloud(q*2.55+smoke*3.);
 float lace=cloud(q*6.+gas*4.);
 float lane=q.y-.46*q.x+.32*sin(q.x*2.+.6)+.8*(smoke-.5);
 float dust=exp(-abs(lane)*1.82);
 float ridges=pow(max(0.,1.-abs(gas-.56)*2.),3.)*lace;
 vec3 ink=mix(vec3(.11,.19,.40),vec3(.33,.16,.44),smoothstep(.37,.76,smoke));
 vec3 col=vec3(.003,.005,.014)+ink*(.12*gas+.46*dust)*(.25+ridges);
 col+=vec3(.30,.52,.83)*dust*pow(max(0.,gas+lace*.44-.48),2.4)*1.58;
 col*=.62+.38*smoothstep(.23,.47,lace);
 for(int i=0;i<4;i++){
   float layer=float(i),density=10.+layer*layer*6.5;
   vec2 v=sky*density+layer*23.;
   vec2 id=floor(v);
   float h=hash(id);
   vec2 d=fract(v)-.14-.72*vec2(hash(id+9.),hash(id-3.));
   float size=max(.58,density*1.0/unit*5.);
   vec2 pixel=d*unit/density*.5;
   float power=pow(h,16.)*(1.-.20*layer);
   float glow=exp(-length(pixel)*.78);
   float core=exp(-dot(pixel,pixel)/(size*size*.34));
   vec3 tint=mix(vec3(.50,.71,1.),vec3(1.,.80,.60),hash(id+81.));
   col+=tint*power*(.81+.19*sin(t*1.4+h*354.))*(core*2.1+glow*.37)*(1.+dust*.6);
   if(i==0 && h>.964){
     vec2 line=abs(pixel);
     col+=tint*power*(.22*exp(-length(line)*.17)+.52*exp(-min(line.x,line.y)*3.-length(line)*.14));
   }
 }
 col*=1.-.55*smoothstep(.57,1.42,length(screen));
 gl_FragColor=vec4(1.-exp(-col*light),1.);
}
