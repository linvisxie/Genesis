attribute vec3 seed;
uniform vec2 res,center;
uniform float t,spin,star,galaxy,hole,blast,age,scale,light,wind;
uniform float tide,angle,reach,rim,hue;
varying vec3 tint;
void main(){
 float r=pow(seed.x,.64)*1.55;
 float a=seed.y*6.283+spin/(.5+r)+r*4.;
 float arm=floor(seed.y*3.)*2.094+r*4.+spin/(.5+r)+(fract(seed.y*3.)-.5)*(.32+r);
 a=mix(a,arm,galaxy);
 r*=mix(1.,.20+.48*fract(seed.x-t*.09),star);
 r=mix(r,.245+r*.72,hole);
 vec2 p=r*vec2(cos(a),sin(a)*mix(.46,.105,hole));
 p.y+=(seed.z-.5)*.12*exp(-r)-hole*.061*exp(-p.x*p.x*6.);
 p=mat2(.974,.225,-.225,.974)*p;
 p+=wind*.1*vec2(sin(a+t),cos(r*6.+t));
 float shell=sqrt(max(0.,1.-(seed.z*2.-1.)*(seed.z*2.-1.)));
 p=mix(p,(.08+age*(.18+seed.x*.62))*vec2(cos(a),sin(a))*shell,blast);
 bool stream=tide>.001 && seed.y<tide*.78;
 if(stream){
   float f=fract(seed.x+t*(.34+.07*seed.z));
   vec2 axis=vec2(cos(angle),sin(angle)),side=vec2(-axis.y,axis.x);
   vec2 end=axis*reach-rim*vec2(cos(angle+f*2.5),sin(angle+f*2.5));
   vec2 trail=end*f+side*(sin(f*3.14159)*reach*.23+(seed.z-.5)*.08*sin(f*3.14159));
   p=mix(p,trail,smoothstep(0.,.24,tide));
 }
 gl_Position=vec4((p*scale+center)*min(res.x,res.y)/res,0,1);
 gl_PointSize=clamp(min(res.x,res.y)/760.*(1.+2.*pow(seed.z,14.)),1.,4.);
 vec3 c=mix(vec3(.40,.61,1.),vec3(1.,.65,.30),clamp(hole+blast+1.-r,0.,1.));
 c=mix(c,mix(vec3(1.,.56,.19),vec3(.43,.76,1.),hue),star);
 float intensity=galaxy*.55+hole*.16+blast+star*.23;
 if(stream)intensity+=tide*.8;
 tint=c*light*intensity*(.15+.95*seed.z)*mix(1.,smoothstep(.23,.25,length(p)),hole*step(0.,p.y));
}
