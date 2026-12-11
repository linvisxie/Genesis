precision highp float;
uniform vec2 res,center;
uniform float t,spin,star,galaxy,hole,blast,age,scale,light,wind,planet,hue;
float hash(vec2 p){return fract(sin(dot(mod(p,1300.),vec2(127.1,311.7)))*43758.54);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fog(vec2 p){return .53*n(p)+.27*n(p*2.1)+.13*n(p*4.4)+.07*n(p*9.1);}
uniform float kind;
uniform float tide,angle,flare,grip;
void main(){vec2 uv=(2.*gl_FragCoord.xy-res)/min(res.x,res.y),p=(uv-center)/scale;
vec2 axis=vec2(cos(angle),sin(angle));p-=axis*max(0.,dot(p,axis))*tide*.72;
float r=max(length(p),.001),a=atan(p.y,p.x);
vec3 col=vec3(0);
float opacity=hole*(1.-smoothstep(.222,.231,r))+star*(1.-smoothstep(.15,.16,r));
vec2 q=mat2(.974,-.225,.225,.974)*p;
vec3 gold=vec3(1.,.52,.18),ice=vec3(.38,.54,1.);
if((planet>.999 && star+hole+galaxy+blast<.00001 && r>1.2) || (hole>.999 && abs(q.y)>.92 && r>1.)){
 gl_FragColor=vec4(0.);return;
}
if(galaxy>.00001){
 vec2 disk=q*vec2(1.,2.15);
 float radius=length(disk);
 float phi=atan(disk.y,disk.x)-spin/(.5+radius)-4.*radius;
 vec2 gas=radius*vec2(cos(phi),sin(phi));
 float clouds=fog(gas*12.)+.25*n(gas*68.);
 float spiral=pow(.5+.5*cos(3.*phi+2.*clouds-1.),3.);
 vec3 hueArm=mix(vec3(1.,.74,.47),vec3(.29,.50,1.),smoothstep(.12,.76,radius));
 col+=galaxy*(hueArm*(.33+2.7*spiral)*clouds*clouds*exp(-radius*2.3)
       +vec3(1.,.85,.69)*exp(-radius*14.)*3.5);
}
if(hole>.00001){
 float edge=r-.23;
 float outer=smoothstep(-.002,.004,edge);
 float side=clamp(q.x/max(r,.01),-1.,1.);
 float shift=1.-.48*side;
 // Back of the disk bends up over the horizon. The near edge sweeps
 // through the lower hemisphere, with a fainter inverted secondary image.
 float lens=exp(-q.x*q.x*6.);
 float nearY=q.y+.061*lens;
 float diskR=length(vec2(q.x,nearY*8.5));
 float azimuth=atan(nearY*8.5,q.x);
 float streak=diskR*89.+.74*sin(azimuth*3.+spin*1.5);
 float plasma=n(vec2(streak,sin(azimuth)*2.+spin*2.))*.61+
              n(vec2(streak*2.6,sin(azimuth)*5.-spin*3.))*.27+.12;
 float gate=smoothstep(.21,.40,diskR)*(1.-smoothstep(.91,1.44,diskR));
 float incline=exp(-abs(nearY)*14.);
 float ringR=length(q*vec2(1.,q.y>0.?.95:1.19));
 float path=ringR-.259;
 float filaments=n(vec2(260.*path,5.*sin(a+spin*.45)));
 float corona=outer*(exp(-abs(path)*46.)*(.4+filaments*1.4)+.45*exp(-abs(path)*13.));
 float planeRatio=exp(-abs(nearY)*200.)*(1.-smoothstep(.18,1.55,abs(q.x)));
 float streaks=gate*plasma*plasma*exp(-1.85*diskR)*6.6;
 float heated=exp(-abs(edge)*410.)*2.2+outer*exp(-abs(edge)*110.)*.72;
 float haze=exp(-abs(edge)*9.8)*outer*.40+incline*exp(-abs(q.x)*1.8)*.51;
 float streams=(q.y<.0?1.:outer)*streaks;
 vec3 amber=vec3(1.,.39,.104);
 vec3 white=vec3(1.,.78,.50);
 vec3 energy=amber*(haze+corona+streams*.72)+white*(heated+streams*.6+planeRatio*1.18);
 col+=hole*energy*shift*(1.+flare*.88);
}
if(star>.00001){
float surface=sqrt(max(0.,1.-r*r/.024));float fire=fog(p*27.+vec2(t*.24,surface*5.));
col+=star*mix(gold,vec3(.38,.72,1.),hue)*(exp(-r*7.)*1.4+exp(-abs(r-.155)*95.)+step(r,.155)*(.8+2.*fire+surface));
if(kind<0.){
   vec2 spikes=abs(p);
   float beam=exp(-spikes.y*76.-spikes.x*1.8)+.64*exp(-spikes.x*84.-spikes.y*3.);
   col+=star*vec3(.38,.68,1.)*(beam*2.+exp(-r*2.)*.58);
 }
 if(kind==0. && star>.001){
 float filament=fog(vec2(cos(a),sin(a))*10.+vec2(r*19.-t*.24,0.));
 col+=star*vec3(1.,.30,.045)*exp(-abs(r-.165)*mix(16.,76.,filament))*(.3+filament);
}
}
if(blast>.00001){
 // Two shock fronts with an outward-moving turbulent shell and hot core.
 float wave=.48*age;
 float fade=1.-smoothstep(3.4,6.2,age);
 vec2 shell=p/(.09+wave);
 float billow=fog(shell*6.+sin(shell*4.)*.2);
 float plume=fog(shell*17.+billow*3.);
 float density=pow(max(0.,billow*.75+plume*.65-.36),2.);
 float ray=n(vec2(103.*cos(a),103.*sin(a)));
 float front=exp(-abs(r-wave)*72.)*2.6+exp(-abs(r-wave)*13.)*.42;
 float remnant=exp(-abs(r-wave*(.76+billow*.32))*12.)*density*12.;
 float core=exp(-age*2.1)*(exp(-r*3.)*13.+exp(-abs(p.y)*58.-r)*4.);
 float gas=exp(-abs(r-wave*.7)*3.)*density*(.3+ray*2.);
 col+=blast*fade*(vec3(1.,.74,.39)*(front+core)+vec3(1.,.28,.06)*remnant+
                   vec3(.38,.43,.95)*gas+gold*exp(-r*4.)*pow(ray,5.));
 // A fading white dwarf remains grabbable after the outer shell has dispersed.
 col+=blast*ice*(exp(-r*19.)*.8+exp(-r*86.)*3.);
}
if(planet>.001){
 vec2 sphere=p/.4;
 float depth=sqrt(max(0.,1.-dot(sphere,sphere)));
 vec3 normal=normalize(vec3(sphere,depth));
 vec3 sunDirection=kind<0.?vec3(.86,.47,-.25):vec3(-.7,.48,.44);
 float lit=max(0.,dot(normal,normalize(sunDirection)));
 float lat=dot(normal.xy,vec2(-.225,.974));
 float eddy=fog(normal.xy*vec2(8.,15.)+vec2(t*.014,0.));
 float band=.65*sin(23.*lat+eddy*2.)+.24*sin(110.*lat+eddy)+.11*sin(282.*lat);
 vec3 bands=mix(vec3(.28,.13,.075),vec3(.93,.72,.48),.52+.33*band+.15*sin(83.*lat));
 float face=1.-smoothstep(.395,.402,r);
 float rings=length(vec2(q.x,q.y/.25));
 float ring= smoothstep(.50,.54,rings)*(1.-smoothstep(.86,.90,rings))*(.62+.23*sin(rings*166.)+.15*sin(rings*426.));
 ring*=1.-.86*exp(-abs(rings-.74)*140.);
 ring*=max(1.-face,step(q.y,0.));
 if(kind<0.)ring*=.13+.87*smoothstep(-.49,.24,q.x);
 // Rotating spherical surface coordinates for markings fixed to the globe.
 float lon=atan(normal.x,normal.z)+t*.035;
 vec2 ground=vec2(lon,asin(clamp(normal.y,-1.,1.)));
 if(kind==1.){
   vec2 cell=ground*7.;
   vec2 offset=fract(cell)-.5-(vec2(hash(floor(cell)),hash(floor(cell)+31.))-.5)*.38;
   float crater=length(offset),rimRadius=.09+.18*hash(floor(cell)+11.);
   float relief=.13*exp(-abs(crater-rimRadius)*58.)-.12*(1.-smoothstep(.0,rimRadius,crater));
   float tone=.21+.49*fog(ground*5.)+relief+.12*n(ground*120.);
   bands=vec3(tone)*vec3(1.,.98,.94);ring=0.;
 }else if(kind==2.){
   bands=mix(vec3(.22,.66,.70),vec3(.66,.90,.85),.48+.28*normal.x+.08*band);
   vec2 tilted=mat2(.40,-.916,.916,.40)*p;
   float orbitR=length(vec2(tilted.x,tilted.y/.36));
   ring=.24*exp(-abs(orbitR-.64)*160.)*max(1.-face,step(tilted.y,0.));
 }else if(kind==3.){
   bands=mix(vec3(.035,.09,.45),vec3(.13,.51,.92),.5+.28*band+.17*fog(ground*9.));
   vec2 vortex=vec2(atan(sin(lon-.5),cos(lon-.5))*2.8,(ground.y+.28)*8.);
   bands*=1.-.68*exp(-dot(vortex,vortex));ring=0.;
 }else if(kind==4.){
   bands=mix(vec3(.35,.10,.045),vec3(.88,.42,.15),fog(ground*7.)+.15*n(ground*45.));
   bands=mix(bands,vec3(.81,.76,.68),smoothstep(.88,.98,abs(normal.y)));ring=0.;
 }
 vec3 rimLight=mix(vec3(.12,.24,.51),vec3(1.,.68,.35),smoothstep(0.,.62,lit));
 vec3 sphereColor=bands*(.014+lit*1.46)+rimLight*pow(1.-depth,3.)*(.42+lit);
 col+=planet*(face*sphereColor+ring*vec3(.82,.71,.54));
 col+=planet*rimLight*(1.-face)*exp(-abs(r-.4)*90.)*(.08+lit*.55);
 opacity=max(opacity,planet*max(face,ring));
 // An inclined satellite orbit carries the moon behind and across the rings.
 float orbit=t*.16+.8;
 vec2 moon=p-vec2(.99*cos(orbit),.38*sin(orbit)+.16*cos(orbit));
 float mr=length(moon)/.065;
 if((kind<0.||kind==5.) && mr<1. && (sin(orbit)<0. || (face<.01 && ring<.01))){
   vec3 mn=vec3(moon/.065,sqrt(max(0.,1.-mr*mr)));
   float sunlight=max(0.,dot(mn,normalize(vec3(.83,.48,-.18))));
   float cover=planet*(1.-smoothstep(.92,1.,mr));
   col=mix(col,vec3(.57,.54,.51)*(.05+sunlight)*(.55+.65*fog(mn.xy*10.)),cover);
   opacity=max(opacity,cover);
 }
}
float grabRadius=mix(.46,.29,grip)+planet*.22;
float arc=exp(-abs(r-grabRadius)*210.)*smoothstep(.25,.85,cos(2.*a-t*.65));
col+=grip*arc*mix(vec3(.65,.87,1.),vec3(1.,.63,.23),smoothstep(.12,.75,tide));

col=1.-exp(-col*light);
gl_FragColor=vec4(pow(col,vec3(.81)),clamp(opacity,0.,1.));}
