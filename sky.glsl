precision highp float;
uniform vec2 res,center;
uniform float t,spin,star,galaxy,hole,blast,age,scale,light,wind;
float hash(vec2 p){return fract(sin(dot(mod(p,1300.),vec2(127.1,311.7)))*43758.54);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fog(vec2 p){return .53*n(p)+.27*n(p*2.1)+.13*n(p*4.4)+.07*n(p*9.1);}
uniform float depth;
void main(){vec2 uv=(2.*gl_FragCoord.xy-res)/min(res.x,res.y),p=(uv-center)/scale;
float r=max(length(p),.001),a=atan(p.y,p.x);
vec2 sky=uv/max(.5,depth)+hole*.045*p/(r*r+.007)+vec2(.11*sin(t*.034),.07*cos(t*.031));
float cloud=fog(sky*2.+fog(sky*3.));
vec3 col=vec3(.009,.014,.032)+pow(cloud,3.)*vec3(.27,.17,.48);
for(int i=0;i<3;i++){float k=float(i);vec2 v=sky*(46.+k*55.)+k*83.;float h=hash(floor(v));vec2 d=fract(v)-vec2(hash(floor(v)+3.),hash(floor(v)+7.));col+=step(.91,h)*exp(-dot(d,d)*(70.+k*60.))*mix(vec3(.42,.63,1),vec3(1,.86,.64),h*h)*(.35+.65*n(floor(v)+t*.18));}

float ridge=sky.y-.38*sin(sky.x*1.4)-.22*sky.x;
float gas=fog(sky*4.+fog(sky*6.));
float veil=exp(-abs(ridge+gas*.48-.45)*3.)*pow(gas,2.8);
col+=veil*mix(vec3(.20,.42,.62),vec3(.70,.24,.16),cloud);
gl_FragColor=vec4(pow(1.-exp(-col*light),vec3(.81)),1.);
}
