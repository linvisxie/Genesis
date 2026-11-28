precision highp float;
uniform vec2 res,center;
uniform float t,spin,star,galaxy,hole,blast,age,scale,light,wind;
float hash(vec2 p){return fract(sin(dot(mod(p,1300.),vec2(127.1,311.7)))*43758.54);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fog(vec2 p){return .53*n(p)+.27*n(p*2.1)+.13*n(p*4.4)+.07*n(p*9.1);}
void main(){vec2 uv=(2.*gl_FragCoord.xy-res)/min(res.x,res.y),p=(uv-center)/scale;
float r=max(length(p),.001),a=atan(p.y,p.x);
vec2 sky=uv+hole*.045*p/(r*r+.007)+vec2(.008*t,.003*t);
float cloud=fog(sky*2.+fog(sky*3.));
vec3 col=vec3(.009,.014,.032)+pow(cloud,3.)*vec3(.27,.17,.48);
for(int i=0;i<3;i++){float k=float(i);vec2 v=sky*(46.+k*55.)+k*83.;float h=hash(floor(v));vec2 d=fract(v)-vec2(hash(floor(v)+3.),hash(floor(v)+7.));col+=step(.91,h)*exp(-dot(d,d)*(70.+k*60.))*mix(vec3(.42,.63,1),vec3(1,.86,.64),h*h)*(.35+.65*n(floor(v)+t*.18));}
vec2 q=mat2(.974,-.225,.225,.974)*p;
vec2 disc=vec2(q.x,q.y/mix(.39,.14,hole));float dr=max(length(disc),.001),an=atan(disc.y,disc.x);
float arms=.5+.5*cos(an*3.-dr*11.+spin+2.*fog(disc*5.));
float dust=fog(vec2(dr*34.,sin(an+spin*.15)*7.))+n(disc*140.)*.22;
float disk=exp(-dr*2.3)*smoothstep(.04,.22,dr)*pow(dust,2.)*(.2+2.8*arms*arms);
vec3 gold=vec3(1.,.52,.18),ice=vec3(.38,.54,1.);
col+=galaxy*disk*mix(gold,ice,smoothstep(.22,.87,dr))*3.;
float rim=.23,edge=r-rim;
float bend=length(vec2(q.x,q.y*1.15))-.25;
col*=1.-hole*(1.-smoothstep(-.008,.003,edge));
col+=hole*gold*(exp(-abs(edge)*205.)*1.9+exp(-abs(bend)*42.)*(.4+.7*dust)+disk*5.*smoothstep(.18,.25,dr)*max(step(0.,-q.y),smoothstep(.22,.25,r)));
float surface=sqrt(max(0.,1.-r*r/.024));float fire=fog(p*27.+vec2(t*.24,surface*5.));
col+=star*gold*(exp(-r*7.)*1.4+exp(-abs(r-.155)*95.)+step(r,.155)*(.8+2.*fire+surface));
float wave=age*.48;col+=blast*gold*(exp(-abs(r-wave)*47.)*2.+exp(-r*2.)*exp(-age*2.)*6.)*(.6+fog(p*13.));
col=1.-exp(-col*light);gl_FragColor=vec4(pow(col,vec3(.81)),1);}
