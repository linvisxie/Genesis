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
if(planet>.999 && star+hole+galaxy+blast<.00001 && r>1.2){
 gl_FragColor=vec4(0.);return;
}
if(hole+galaxy>.00001){
vec2 disc=vec2(q.x,q.y/mix(.39,.14,hole));float dr=max(length(disc),.001),an=atan(disc.y,disc.x);
float arms=.5+.5*cos(an*3.-dr*11.+spin+2.*fog(disc*5.));
float dust=fog(vec2(dr*34.,sin(an+spin*.15)*7.))+n(disc*140.)*.22;
float disk=exp(-dr*2.3)*smoothstep(.04,.22,dr)*pow(dust,2.)*(.2+2.8*arms*arms);
col+=galaxy*disk*mix(gold,ice,smoothstep(.22,.87,dr))*3.;
float rim=.23,edge=r-rim;
float bend=length(vec2(q.x,q.y*1.15))-.25;
col*=1.-hole*(1.-smoothstep(-.008,.003,edge));
col+=hole*gold*(exp(-abs(edge)*205.)*1.9+exp(-abs(bend)*42.)*(.4+.7*dust)+disk*5.*smoothstep(.18,.25,dr)*max(step(0.,-q.y),smoothstep(.22,.25,r)));
col+=hole*flare*gold*(exp(-abs(edge)*48.)+.85*disk);
}
if(star>.00001){
float surface=sqrt(max(0.,1.-r*r/.024));float fire=fog(p*27.+vec2(t*.24,surface*5.));
col+=star*mix(gold,vec3(.38,.72,1.),hue)*(exp(-r*7.)*1.4+exp(-abs(r-.155)*95.)+step(r,.155)*(.8+2.*fire+surface));
if(kind==0. && star>.001){
 float filament=fog(vec2(cos(a),sin(a))*10.+vec2(r*19.-t*.24,0.));
 col+=star*vec3(1.,.30,.045)*exp(-abs(r-.165)*mix(16.,76.,filament))*(.3+filament);
}
}
if(blast>.00001){
float wave=age*.48;col+=blast*gold*(exp(-abs(r-wave)*47.)*2.+exp(-r*2.)*exp(-age*2.)*6.)*(.6+fog(p*13.));

}
if(planet>.001){
 vec2 sphere=p/.4;
 float depth=sqrt(max(0.,1.-dot(sphere,sphere)));
 vec3 normal=normalize(vec3(sphere,depth));
 float lit=max(0.,dot(normal,normalize(vec3(-.72,.50,.38))));
 float band=sin(26.*normal.y+3.*fog(normal.xy*5.+t*.015));
 vec3 bands=mix(vec3(.28,.13,.075),vec3(.93,.72,.48),.52+.33*band+.15*sin(83.*normal.y));
 float face=1.-smoothstep(.395,.402,r);
 float rings=length(vec2(q.x,q.y/.25));
 float ring= smoothstep(.50,.54,rings)*(1.-smoothstep(.86,.90,rings))*(.62+.23*sin(rings*166.)+.15*sin(rings*426.));
 ring*=1.-.86*exp(-abs(rings-.74)*140.);
 ring*=max(1.-face,step(q.y,0.));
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
 col+=planet*(face*(bands*(.035+lit*1.4)+vec3(.44,.64,.8)*pow(1.-depth,4.)*(.1+lit))+ring*vec3(.8,.67,.51));
 opacity=max(opacity,planet*max(face,ring));
 // An inclined satellite orbit carries the moon behind and across the rings.
 float orbit=t*.16+.8;
 vec2 moon=p-vec2(.99*cos(orbit),.38*sin(orbit)+.16*cos(orbit));
 float mr=length(moon)/.065;
 if((kind<0.||kind==5.) && mr<1. && (sin(orbit)<0. || (face<.01 && ring<.01))){
   vec3 mn=vec3(moon/.065,sqrt(max(0.,1.-mr*mr)));
   float sunlight=max(0.,dot(mn,normalize(vec3(-.72,.50,.38))));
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
