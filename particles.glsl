attribute vec3 seed;uniform vec2 res,center;uniform float t,spin,star,galaxy,hole,blast,age,scale,light,wind;varying vec3 tint;
uniform float tide,angle,reach,rim;
void main(){float r=pow(seed.x,.64)*1.55,a=seed.y*6.283+spin/(.5+r)+r*4.;float arm=floor(seed.y*3.)*2.094+r*4.+spin/(.5+r)+(fract(seed.y*3.)-.5)*(.45+r);a=mix(a,arm,galaxy);r*=mix(1.,.24+.5*fract(seed.x-t*.09),star);r=mix(r,.245+r*.62,hole);vec2 p=r*vec2(cos(a),sin(a)*mix(.39,.14,hole));p.y+=(seed.z-.5)*.16*exp(-r);p=mat2(.974,.225,-.225,.974)*p;p+=wind*.1*vec2(sin(a+t),cos(r*6.+t));p=mix(p,(.08+age*(.18+seed.x*.62))*vec2(cos(a),sin(a))*sqrt(1.-pow(seed.z*2.-1.,2.)),blast);if(tide>.001 && seed.y<tide*.78){
 float f=fract(seed.x+t*(.34+.07*seed.z));
 vec2 axis=vec2(cos(angle),sin(angle)),side=vec2(-axis.y,axis.x);
 vec2 end=axis*reach-rim*vec2(cos(angle+f*2.5),sin(angle+f*2.5));
 vec2 stream=end*f+side*(sin(f*3.14159)*reach*.23+(seed.z-.5)*.08*sin(f*3.14159));
 p=mix(p,stream,smoothstep(0.,.24,tide));
}
gl_Position=vec4((p*scale+center)*min(res.x,res.y)/res,0,1);gl_PointSize=clamp(res.y/720.*(1.+2.*pow(seed.z,10.)),1.,4.);tint=mix(vec3(.42,.59,1),vec3(1,.68,.34),clamp(star+hole+blast+1.-r,0.,1.))*light*(.22+.78*seed.z)*mix(1.,smoothstep(.23,.25,length(p)),hole*step(0.,p.y));}
