import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
const {PI,cos,sin,sqrt,abs,pow,max,min,exp}=Math, clamp=(x,a=0,b=1)=>max(a,min(b,x)),v=(...a)=>new T.Vector3(...a)
const sides=[-1,1],c3=a=>new T.Color(a).convertLinearToSRGB()
export function build(canvas){
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
renderer.setSize(canvas.width,canvas.height,false)
renderer.setClearColor(0,0)
const sc=new T.Scene(),cam=new T.OrthographicCamera(-1.855,1.855,1.855,-1.855,.1,45)
cam.position.set(+.023,1.856,8);cam.lookAt(+.023,1.504,0)
function node(p,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);p.add(g);return g
}
const settings={angle:0,reference:false,headphones:true,headRatio:.95}
const model=node(sc)
function setDisplay(options={}){Object.assign(settings,options)}
// Projected ink lines follow actual depth breaks rather than the UVs.
const W=canvas.width,H=canvas.height
const rt=new T.WebGLRenderTarget(W,H,{samples:4,depthBuffer:true,depthTexture:new T.DepthTexture(W,H,T.UnsignedIntType)})
const plate=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,2)
const contourPass=new T.ShaderMaterial({
 depthTest:false,depthWrite:false,
 uniforms:{paper:{value:rt.texture},zz:{value:rt.depthTexture},px:{value:new T.Vector2(1/W,1/H)},size:{value:Math.max(.82,W/715)}},
 vertexShader:`varying vec2 t;void main(){t=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 t;uniform sampler2D paper; uniform sampler2D zz;uniform vec2 px;uniform float size;
 void main(){
   vec4 a=texture2D(paper,t);
   if(a.a<.02){gl_FragColor=vec4(0.);return;}
   float z=texture2D(zz,t).x;
   vec2 d=px*size;
   // Resolve depth breaks with a short eight-tap footprint. A local violet
   // half-tone follows the colour of each surface instead of black inking.
   float inner=0., outer=0.;
   for(int i=0;i<8;i++){
     float phase=float(i)*.78539816;
     vec2 dir=vec2(cos(phase),sin(phase))*d*(i%2==1?.91:1.12);
     float sampleZ=texture2D(zz,t+dir).r;
     outer+=smoothstep(.84,.993,sampleZ);
     inner+=smoothstep(.0018,.0064,sampleZ-z);
   }
   vec3 c=a.rgb/max(.001,a.a);
   vec3 shade=c*vec3(.59,.54,.77)+vec3(.043,.018,.056);
   float softInk=.51*smoothstep(.11,4.73,inner)+.23*smoothstep(.01,3.3,outer);
   c=mix(c,shade,softInk);
   gl_FragColor=vec4(c*a.a,a.a);
 }`})
plate.add(new T.Mesh(new T.PlaneGeometry(2,2),contourPass))
function draw(){
 renderer.setRenderTarget(rt);renderer.render(sc,cam)
 renderer.setRenderTarget(null);renderer.render(plate,lens)
}
// A single strand atlas is shared by every lock. Fibres have stable root
// groups and varying tips. Mip levels preserve their combined sheen at inset
// size, instead of turning grazing strands into shimmering, one-pixel stripes.
function strandAtlas(){
 const width=1024,height=512,plane=new Float32Array(width*height*3)
 let seed=447763
 const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
 function stroke(channel,base,spread,phase,twist,start,end,r,power,tilt){
   const first=max(0,Math.floor(start*height)),last=min(height,Math.ceil(end*height))
   for(let j=first;j<last;j++){
     const t=j/height,f=clamp((t-start)/(end-start))
     const bell=sin(f*PI),pressure=bell*(2-bell)
     const middle=base+spread*(.51+.49*sin(PI*t))+
        sin(4.8*t+phase)*twist+3*sin(9.4*t+phase*.65)+tilt*(t-.5)
     const radius=r*(.27+.73*pressure)
     for(let u=Math.floor(middle-radius);u<=middle+radius;u++){
       const d=abs(u-middle)/radius
       if(d>1)continue
       const i=(width*j+((u+width)&(width-1)))*3+channel
       plane[i]+=power*pressure*(1-d*d)*(1-d*d)
     }
   }
 }
 for(let n=0;n<48;n++){
   const x=(n+random()*.63)*width/48,phase=6.28*random()
   const twist=4+random()*7,tilt=(random()-.5)*18
   stroke(2,x,0,phase,twist,-.24,1.29,8+13*random(),(random()-.51)*.98,tilt)
   for(let k=0;k<10;k++){
     const d=(random()-.5)*30,w=.87+random()*1.41
     const hue=(random()-.46)*1.37,offset=phase+random()*.26
     const a=-.29+random()*.58,b=.58+random()*.78
     stroke(0,x,d,offset,twist,a,b,w,hue,tilt)
     stroke(0,x,d+w*1.5,offset,twist,a,b,w*.93,-hue*.61,tilt)
     if(k%3===0){
       const t=random()*.94
       stroke(1,x,d,offset,twist,t-.08,t+.135+random()*.211,w*(.8+random()),.49+random()*.76,tilt)
     }
   }
 }
 const data=new Uint8Array(width*height*4)
 for(let i=0;i<width*height;i++){
   data[i*4]=255*clamp(.5+plane[3*i]*.62)
   data[i*4+1]=255*clamp(plane[3*i+1])
   data[i*4+2]=255*clamp(.5+.7*plane[3*i+2])
   data[i*4+3]=255
 }
 const map=new T.DataTexture(data,width,height,T.RGBAFormat)
 map.wrapS=T.RepeatWrapping;map.magFilter=T.LinearFilter
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
 map.anisotropy=4;map.needsUpdate=true
 return map
}
const fibres=strandAtlas()
const cache={}
function mat(color,shine=.14,density=1,map=null){
 const k=[color,shine,density].join(',')
 if(!map&&cache[k])return cache[k]
 const m=new T.ShaderMaterial({uniforms:{dye:{value:c3(color)},gloss:{value:shine},amp:{value:density},skin:{value:map},groom:{value:(!map&&shine>.0359&&shine<.0392)?fibres:null}},side:T.DoubleSide,
 vertexShader:`varying vec3 n;varying vec3 posL;varying vec3 tint;varying vec2 tex;attribute vec3 color;
 void main(){posL=position;n=normalize(normalMatrix*normal);tex=uv;tint=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 n;varying vec3 posL;varying vec3 tint;varying vec2 tex;uniform vec3 dye;uniform float gloss;uniform float amp;uniform sampler2D skin;uniform sampler2D groom;
 void main(){
  vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
  vec3 L=normalize(vec3(.62,.9,.52));
  float l=dot(N,L);
  float sky=.76*smoothstep(-.9,1.,l)+.24*smoothstep(-.33,.18,l);
  float edge=1.-smoothstep(.0,.69,abs(N.z));
  float gleam=pow(max(0.,dot(N,normalize(vec3(.43,.49,.827)))),38.);
  float rim=smoothstep(.43,1.,dot(N,normalize(vec3(-.8,.54,-.19))));
  vec3 pigment=dye*tint;${map?'pigment*=texture2D(skin,tex).rgb;':''}
  vec3 v=pigment*mix(vec3(.635,.614,.79),vec3(1.033,.984,1.009),sky)
       +vec3(.07,.034,.068)*max(0.,-N.y)
       +vec3(.08,.075,.1)*smoothstep(.4,.95,l)*sqrt(pigment)
       +vec3(.163,.201,.345)*rim*(.45+edge*.9)
       +vec3(.176,.103,.164)*edge*max(0.,N.x)*(.36+.64*sky)
       +gloss*(gleam*vec3(1.,.92,.83)+.25*pow(max(0.,dot(N,normalize(vec3(-.62,.60,.5)))),12.));
  v=mix(v,v*(.79+.18*sky)+vec3(.044,.019,.048),.37);
  v+=gloss*max(0.,1.-abs(l-.79)*12.)*vec3(.46,.42,.38)*(.45+edge*.3);
  bool silkFibre=gloss>.0359&&gloss<.0361;
  bool down=gloss>.0389&&gloss<.0392;
  if (silkFibre||down){
    float t=tex.y;
    // Offset each lock in its own UV coordinates. Short filaments gather
    // around guides, spanning a smaller fraction of the lock at the ends.
    vec2 uv=vec2(tex.x+.006*sin(6.28*tex.x*3.+t*4.6)+.008*t,t);
    vec3 strand=texture2D(groom,uv).rgb;
    vec3 fine=texture2D(groom,vec2(uv.x*2.+.337,t*.93+.037)).rgb;
    float lightBar=exp(-pow(abs(t-.42+.026*sin(18.*tex.x))*5.,2.));
    float edgeLight=pow(1.-clamp(abs(N.z),0.,1.),2.1);
    float groupTone=(strand.b-.5)*.064;
    float thread=(strand.r-.5)*.027+(fine.r-.5)*.006;
    float h=(strand.g+.18*fine.g)*(.014+.016*lightBar+.008*edgeLight);
    vec3 soft=pigment*mix(vec3(.817,.779,.956),vec3(1.077,1.059,1.055),smoothstep(-.45,.55,l));
    v=mix(v,soft,.58);
    // A broad cool plane and a narrow turned-away plane describe a whole
    // lock. The pink ends keep their own hue on both sides of a turn.
    float violet=1.-smoothstep(.11,.34,pigment.r-pigment.g);
    float fold=smoothstep(-.22,.08,l);
    v+=violet*vec3(.018,.061,.056)*(.6+.4*sky);
    v+=vec3(.071,.065,.063)*(fold-.59);
    v+=vec3(.044,.055,.064)*smoothstep(.57,.81,l);
    v+=vec3(.134,.117,.172)*edgeLight*(.43+.51*sky);
    v+=vec3(.039,.029,.073)*pow(max(0.,dot(N,normalize(vec3(-.36,.58,.81)))),4.);
    if(down) v=mix(v,pigment*vec3(1.015,1.01,1.031),.74);
    v+=(down?.38:1.)*(vec3(.84,.89,.68)*(thread+groupTone)+vec3(.99,.89,1.)*h);
  }
  if (gloss>.03601 && gloss<.03609 && posL.z>.18) {
    // Broad reflected sky on the crown, broken into locks by the hair part.
    float x=posL.x, h=posL.y-.335-.228*x*x-.013*sin(x*19.);
    float X=x-.18*h;
    float w=.091*exp(-pow(abs((X+.123)/.084),4.))+.031*exp(-pow(abs((X+.025)/.087),4.))
       +.048*exp(-pow(abs((X-.033)/.031),4.))+.043*exp(-pow(abs((X-.182)/.029),4.))
       +.041*exp(-pow(abs((X-.307)/.055),4.))+.034*exp(-pow(abs((X-.393)/.021),4.))
       +.056*exp(-pow(abs((X-.657)/.041),4.))+.023*exp(-pow(abs((X-.749)/.024),4.));
    float bounce=smoothstep(-.014,.028,w-.006-abs(h+.009*cos(X*65.)))+.12*exp(-92.*h*h);
    v=mix(v,vec3(.82,.888,1.),bounce*.445);
    v+=.052*vec3(.82,.5,.36)*smoothstep(.42,.98,1.-posL.y);
  }
  float outline=1.-smoothstep(.026,.29,abs(N.z));
  float softer=1.-smoothstep(.01,.48,abs(N.z));
  float boundary=down?.043:(silkFibre?.455:.45);
  v=mix(v,v*vec3(.59,.49,.67)+vec3(.021,.01,.047),boundary*(outline*.56+softer*.44));
  if(gloss<.084&&!silkFibre&&!down)
    v+=vec3(.074,.054,.083)*softer*(.33+sky*.54);
  ${map?'v=mix(v,pigment,.77);':''}
  gl_FragColor=vec4(v*amp,1.);
 }`})
 m.defaultAttributeValues={color:[1,1,1],uv:[0,0]}
 if(!map)cache[k]=m;return m
}
function mesh(p,geo,m,x=0,y=0,z=0){
 const o=new T.Mesh(geo,typeof m==='string'?mat(m):m);p.add(o);o.position.set(x,y,z);return o
}
const sphere=new T.SphereGeometry(1,36,22)
function ball(p,m,x,y,z,a,b=a,c=a){const o=mesh(p,sphere,m,x,y,z);o.scale.set(a,b,c);return o}
function box(p,m,x,y,z,w,h,d,r=.04){return mesh(p,new RoundedBoxGeometry(w,h,d,4,r),m,x,y,z)}
function grid(p,m,n,h,f){
 const pts=[],col=[],tex=[],ix=[]
 for(let j=0;j<=h;j++)for(let i=0;i<=n;i++){
  const [x,y,z,c,u,w]=f(i/n,j/h,i,j);pts.push(x,y,z);col.push(...(c||[1,1,1]));tex.push(u??i/n,w??j/h)
  let a=i+j*(n+1)
  if(i<n&&j<h)ix.push(a,a+1,a+n+1,a+n+1,a+1,a+n+2)
 }
 const geo=new T.BufferGeometry()
 for(const [id,data,size]of [['position',pts,3],['color',col,3],['uv',tex,2]])geo.setAttribute(id,new T.Float32BufferAttribute(data,size))
 geo.setIndex(ix);geo.computeVertexNormals()
 return mesh(p,geo,m)
}
function line(p,m,pts,r=.01,nn=24){
 const c=new T.CatmullRomCurve3(pts.map(a=>v(...a)))
 return mesh(p,new T.TubeGeometry(c,nn,r,10,false),m)
}
function sweep(p,m,pts,deep=.64,front=[0,0,1],colors=[],n=24,h=14){
 const path=new T.CatmullRomCurve3(pts.map(q=>v(...q.slice(0,3))))
 const rad=new T.CatmullRomCurve3(pts.map((q,i)=>v(i,q[3],q[4]??q[3]*deep)),'','catmullrom',.38)
 const palette=colors.map(a=>c3(a))
 let pos,R,U,W,D,hue
 return grid(p,m,h,n,(s,t,i,j)=>{
   if(!i){
    const T=path.getTangent(t).normalize()
    R=v(...front).cross(T).normalize();U=T.clone().cross(R).normalize()
    const width=rad.getPoint(t);W=max(.0001,width.y);D=max(.0001,width.z)
    pos=path.getPoint(t)
    if(palette.length){const a=t*(palette.length-1),b=min(palette.length-2,Math.floor(a));hue=palette[b].clone().lerp(palette[b+1],a-b)}
   }
   const a=(s*2+1.5)*PI
   const q=pos.clone().addScaledVector(R,W*cos(a)).addScaledVector(U,D*sin(a))
   let rgb=hue?.clone().multiplyScalar(.955+.045*sin(a)+.011*sin(a*9+.6*t)+.005*cos(a*17-1.1*t)).toArray()
   if(rgb && m===silk){
     const highlight=exp(-pow((q.y-.481+.022*sin(21*q.x)+.071*cos(q.x*6))/.048,2))*max(0,sin(a))*.124
     rgb=rgb.map((c,j)=>c+highlight*(j===2?1.5:1))
   }
   return [...q.toArray(),rgb,s+pts[0][0]*.69+pts[1][1]*.47,t]
 })
}
const gold=mat('#f8b765',.62),light=mat('#fff4ea',.105),ink=mat('#34234e',.13),lilac=mat('#aa8dea',.21),grape=mat('#65509f',.14),violet=mat('#8264cb',.18),plush=mat('#d4c7f5',.076),pink=mat('#ffb3e2',.18)
function star(p,x,y,z,r,gems=false){
 const g=node(p,x,y,z)
 // Bevel, setting and stone share their edges.
 const colors=['#ffeafd','#f998ec','#70e0ff','#eaffff','#cda8e8','#8472d3','#c271db','#ffe0fd']
 const rim=['#f6e5c4','#ffcf84','#ffd47a','#fff4c7','#efa960','#f4bf7d','#e8a866','#fff3db']
 const vertices=[],swatches=[]
 const P=(i,u,d)=>{
  const a=i*PI*.25,s=u*(i%2?.39:1)
  return [r*s*cos(a),r*s*sin(a)*1.07,d*r]
 }
 function tri(a,b,c,colour){
  vertices.push(...a,...b,...c)
  const rgb=c3(colour).toArray()
  swatches.push(...rgb,...rgb,...rgb)
 }
 for(let i=0;i<8;i++){
  const j=(i+1)%8
  for(const [start,end,low,high,color] of [[1.057,1,-.011,.031,'#513467'],[1,.865,.031,.087,rim[i]],[.865,.81,.087,.106,'#ffedcc']]){
   tri(P(i,start,low),P(j,start,low),P(j,end,high),color)
   tri(P(i,start,low),P(j,end,high),P(i,end,high),color)
  }
  tri(P(i,.81,.106),P(j,.81,.106),[0,0,r*.375],gems?colors[i]:rim[i])
  tri(P(j,1.057,-.011),P(i,1.057,-.011),[0,0,-.09*r],'#644c84')
 }
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geom.setAttribute('color',new T.Float32BufferAttribute(swatches,3))
 geom.computeVertexNormals()
 mesh(g,geom,mat('#ffffff',.061,1.07))
 return g
}
const chair=node(model,0,0,-.065),hips=node(model,0,.225,0)
const torso=node(hips,0,.08,0),neck=node(torso,0,.668,.065),head=node(neck,0,.749,.061)
head.scale.set(.901,.932,.951)
const floaters=[],pendants=[],ears=[],hands=[],tresses=[]

const face=document.createElement("canvas");face.width=1024;face.height=896
const g=face.getContext("2d"),map=new T.CanvasTexture(face)
const blush=(x,y,w,h,c)=>{g.save();g.translate(x,y);g.scale(w,h);const d=g.createRadialGradient(0,0,0,0,0,1);d.addColorStop(0,c);d.addColorStop(1,c.substring(0,7)+'00');g.fillStyle=d;g.fillRect(-1,-1,2,2);g.restore()}
function path(d,c,st,w){const a=new Path2D(d);if(c){g.fillStyle=c;g.fill(a)}if(st){g.strokeStyle=st;g.lineCap='round';g.lineWidth=w;g.stroke(a)}}
function oval(x,y,w,h,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,2*PI);g.fill()}
function fall(y,b,colors){
 const d=g.createLinearGradient(0,y,0,b)
 colors.forEach((c,i)=>d.addColorStop(i/(colors.length-1),c));return d
}
const eyeSight=new T.Vector3(),eyeBasis=new T.Quaternion()
// The lids belong to the skin. The iris is round in its own plane. Sample
// the actual eye socket to undo the different UV slopes at its top and
// bottom, preserving the foreshortening through its horizontal diameter.
// Work in head space so a nod or head tilt still carries the whole eye.
function eyeProjection(k,focus,side,stretch,width){
 const {position:xyz,uv}=skull.geometry.attributes,stride=meridians.length
 const front=eyeSight.z*head.scale.x,lateral=k*eyeSight.x*head.scale.z
 const middleY=648-.937*stretch*(15+side)
 const middleX=151+.716*focus
 const ux=.716*width/65,vy=.937*stretch
 function rowAt(y){
   const row=1-(middleY+y*vy)/896
   let l=0,r=faceRows.length-1
   while(r>l+1){
     const i=(l+r)>>1
     if(uv.getY(i*stride)<row)l=i;else r=i
   }
   const base=l*stride,b=uv.getY(base)
   return l+clamp((row-b)/(uv.getY(base+stride)-b))
 }
 function sample(i,u){
   let l=i+(stride>>1),r=i+Math.floor(stride*.75)
   while(r>l+1){
     const j=(l+r)>>1
     if(uv.getX(j)<u)l=j;else r=j
   }
   const t=clamp((u-uv.getX(l))/(uv.getX(r)-uv.getX(l)))
   return front*((1-t)*xyz.getX(l)+t*xyz.getX(r))-lateral*((1-t)*xyz.getZ(l)+t*xyz.getZ(r))
 }
 function project(x,row){
   const j=Math.floor(row),t=row-j,u=.5+(middleX+x*ux)/1024
   return (1-t)*sample(j*stride,u)+t*sample((j+1)*stride,u)
 }
 const center=rowAt(0),axis=project(0,center)
 const unit=(project(65,center)-project(-65,center))/130
 // At the far silhouette only a sliver of sclera survives. Ease out
 // before the surface folds away and the inverse stops being unique.
 const visible=clamp((unit-.00006)/.00042)
 const weight=visible*visible*(3-2*visible)
 return (x,y)=>{
   if(!weight)return x
   const row=rowAt(y),target=axis+unit*x
   let lo=x-46,hi=x+46
   for(let i=0;i<11;i++){
     const mid=(lo+hi)*.5
     if(project(mid,row)<target)lo=mid;else hi=mid
   }
   return x+weight*((lo+hi)*.5-x)
 }
}
function paint(amp,round,joy,wow,blink,quiet,turn,P){
 g.fillStyle=fall(258,933,['#b96482','#fec8b5','#ffebdc','#ffecdf','#ffe3cf','#fcbcb1']);g.fillRect(0,0,1024,896)
 g.save();g.translate(512,648)
 // Read the live head orientation, including the lean in a seated pose.
 eyeSight.set(0,0,1).applyQuaternion(cam.quaternion)
    .applyQuaternion(head.getWorldQuaternion(eyeBasis).invert())
 const sideDot=eyeSight.x
 for(const k of sides){
  g.save()
  g.translate(k*151,0);g.scale(k*.716,.937)
  blush(102,117,122,103,'#ff9694ad')
  for(let i=0;i<4;i++)path('M'+(9+i*23)+' 101l-11 24',null,'#f38c9352',3)
  const lift=wow*26+joy*10-quiet*18-P.squint*44+k*P.think*8
  g.save();g.translate(-19,-82-lift);g.scale(.90,.94)
  path('M-94 -148Q-25 -191 64 -158Q-11 -173 -94 -143Z','#805478')
  g.restore()
  const o=1-clamp(max(blink,k<0?P.wink:0))
  g.save()
  if(P.squint>.001) {
    g.beginPath();g.rect(-152,-208+P.squint*209,319,340);g.clip()
  }
  if(o>.065){
   g.save();g.translate(0,(1-o)*22);g.scale(1,o*(1+.102*wow-.07*quiet))
   // Keep the lid level over the iris. The outer quarter rolls downward
   // after the lash crest, without pulling the pupil or brow down with it.
   const contour='M-116 12 C-109 -61 -76 -98 -24 -100 C-4 -101 28 -102 47 -97 C91 -89 116 -41 114 21 C113 60 70 87 9 89 C-53 91 -111 68 -116 12Z'
   path(contour,fall(-99,66,['#b880ac','#fff9fd','#fffdfb']))
   g.save();g.clip(new Path2D(contour))
   // Preserve the forward focus in profile without pulling the far eye
   // inwards as well. Keep catchlights and the lower tint inside the iris.
   const uSide=clamp((k*sideDot-.15)/.85),side=uSide*uSide*(3-2*uSide)
   const focus=-14-9*side+k*clamp(turn,-14,16)*(.84-.27*side)
   const irisWidth=62+6*side
   const stretch=1+.102*wow-.07*quiet
   // The eyelids close over a stationary iris. Undo the blink only
   // after clipping to the animated aperture, so gaze stays continuous.
   g.scale(1,1/o)
   g.translate(0,-(1-o)*22/stretch)
   const correct=eyeProjection(k,focus,side,stretch,irisWidth)
   g.translate(focus,-15-side)
   g.scale(irisWidth/65,1)
   function ink(x,y,rx,ry,color){
     g.beginPath()
     const n=rx>=38?72:36
     for(let i=0;i<n;i++){
       const a=2*PI*i/n,v=y+ry*sin(a),u=correct(x+rx*cos(a),v)
       if(!i)g.moveTo(u,v);else g.lineTo(u,v)
     }
     g.closePath()
     if(color){g.fillStyle=color;g.fill()}
   }
   ink(0,0,65,89,k===1?'#853a20':'#651b50')
   ink(0,0,60,84);g.clip()
   g.fillStyle=fall(-84,83,k===1?['#5a302e','#955132','#e59843','#ffce5f']:['#501836','#932959','#d74388','#ff8cbd'])
   g.fillRect(-116,-90,232,180)
   ink(-2,0,18,33,k===1?'#7c3b22':'#741743')
   ink(-2,0,12,26,k===1?'#af6631':'#b73674')
   ink(5,66,39,39,k===1?'#ffdf75':'#ffa2c8')
   blush(correct(0,74),74,41,23,k===1?'#ffed97':'#ffbddb')
   ink(-k*25,-41,17,19,'#fffafd')
   ink(-k*46,-22,5.3,5.7,'#fffcf4')
   ink(k*46,40,5.5,5.9,'#ffdeeee8')
   ink(k*37,55,2.9,3,'#fff5ff')
   g.translate(correct(0,65),0)
   path('M-30 58Q-7 80 28 56Q5 90 -30 58Z',k===1?'#fff3b7a8':'#ffdaeaa3')
   g.restore()
   path('M-116 13 C-110 -60 -75 -112 -17 -115 C4 -116 20 -116 33 -116 Q40 -119 41 -136 Q46 -127 49 -115 Q64 -114 76 -107 Q92 -108 96 -126 Q101 -110 95 -96 Q116 -76 144 -78 Q139 -68 125 -63 Q134 -51 153 -50 C142 -43 130 -36 126 -20 Q124 23 101 47 C112 7 101 -35 76 -61 C54 -81 34 -86 8 -87 C-54 -87 -94 -75 -116 13Z','#371c37')
   path('M-88 -104 C-63 -128 -15 -143 26 -135 C-14 -136 -60 -121 -88 -99Z','#985e70')
   path('M77 76 Q94 68 103 46',null,'#a06b78',3.1)
   g.restore()
  }else{
   path(joy>.38||P.wink>.1?'M-94 28 Q-14 -66 115 14 Q133 21 152 10':'M-103 7 Q-4 74 113 10 L138 4',null,'#52233d',17)
  }
  g.restore()
  if(P.squint>.001){g.save();g.globalAlpha=P.squint
   g.translate(0,-208+P.squint*209)
   path('M-109 -6 Q2 9 126 -10 l18 -11',null,'#42213b',14);g.restore()
  }
  g.restore()
 }
 blush(0,68,7,6,'#e69982cc')
 // The mouth shares one fixed point on the muzzle at every yaw.
 // Let the far corner dip behind the silhouette like the jaw itself.
 g.save();g.translate(0,123)
 // Keep a short near-side lip line readable when its centre rolls out
 // of sight. Extend only the stroke, never translate its anchor.
 g.scale(1+.84*pow(abs(sideDot),16),1)
 const a=clamp((amp-.046)*1.15),w=38+joy*9-round*13-wow*7
 if (P.squint>.69&&a<.055){path('M-33 8 Q0 -3 33 8',null,'#9f3d58',7)}else if(a<.055&&wow<.6){
   path('M-30 0 Q-15 12 0 0 Q15 13 30 -1',null,'#934b54',4.7)
 }else{
   const h=9+65*a+wow*11
   g.scale((wow>.64?.72:1)*w/50,h/60)
   const lip='M-50 0 Q0 -20 50 0 C49 81 -43 81 -50 0Z'
   path(lip,'#87273d','#87273d',5)
   g.clip(new Path2D(lip));oval(1,59,43,33,'#ff8293')
   if(a>.41)oval(0,-8,47,13,'#ffefdd')
 }
 g.restore();g.restore();map.needsUpdate=true
}
// Sectional skull: separate mandibular width, projection of the front,
// and recession under the chin. The angular map stops cheeks warping the eye line.
const skullProfile=[
 // y, half width, front z, back z
 [-.775,0,.504,.504],[-.769,.16,.583,.37],[-.753,.284,.672,.222],
 [-.727,.407,.725,.041],[-.681,.526,.784,-.139],[-.604,.62,.814,-.286],
 [-.508,.68,.83,-.411],[-.416,.749,.819,-.55],[-.321,.782,.818,-.671],
 [-.175,.798,.818,-.738],[.032,.822,.806,-.812],[.282,.789,.777,-.789],
 [.491,.693,.66,-.684],[.652,.512,.473,-.536],[.775,.274,.279,-.318],[.825,0,0,0]
]
const outline=new T.CatmullRomCurve3(skullProfile.map(([y,w,f])=>v(w,y,f)),false,'catmullrom',.43)
const occiput=new T.CatmullRomCurve3(skullProfile.map(([y,w,f,b])=>v(w,y,b)),false,'catmullrom',.43)
// The designed silhouette is the final centreline, after the eye sockets.
// Positive h points downwards. Tangents are dz/dh. The short turn at the
// tip is followed by a single, longer arc into the upper lip and chin.
const bridgeProfile=[
 [.178,.8024,-.154],[.245,.7906,-.188],[.312,.7771,-.138],
 [.347,.7747,.0],[.381,.7776,.19],[.411,.7871,.49],
 [.432,.8022,1.02],[.448,.8255,2.04],[.453,.8357,1.83],
 [.46,.8441,.63],[.473,.8473,.087],[.506,.8485,0],
 [.546,.846,-.136],[.589,.837,-.297],[.632,.8194,-.53],
 [.678,.786,-.888],[.706,.7574,-1.17]
]
function profileZ(h){
 let k=1
 while(k<bridgeProfile.length-1 && bridgeProfile[k][0]<h)k++
 const [a,p,m]=bridgeProfile[k-1],[b,q,n]=bridgeProfile[k]
 const s=clamp((h-a)/(b-a)),u=1-s
 return p+(q-p)*s*s*(1+2*u)+(b-a)*s*u*(m*u-n*s)
}
function bridgeDepth(x,y,f){
 const h=-y
 if(h<=.178||h>=.706||abs(x)>.46)return 0
 const fade=s=>{const a=clamp(s);return a*a*(3-2*a)}
 const blend=fade((h-.178)/.093)*fade((.706-h)/.051)
 const z=f-.037*exp(-pow((y+.337)/.172,2))+.009*exp(-pow((y+.559)/.031,2))
 const width=.139+.085*fade((h-.43)/.158)
 return (profileZ(h)-z)*blend*exp(-pow(x/width,2))*fade((.46-abs(x))/.093)
}
// Keep the frontal widths and heights. Only redistribute depth across the
// lower rings. The lip-to-chin arc has a vertical tangent at its top and
// turns through a horizontal tangent beneath the chin.
function chinSurface(y,ca,front,back){
 const h=-y
 if(h<=.477)return front
 const fade=t=>{t=clamp(t);return t*t*(3-2*t)}
 const s=clamp((h-.497)/.278)
 const low=.592
 const lip=low+(.8485-low)*sqrt(max(0,1-s*s))
 const underside=back+(low-.504)*fade((h-.626)/.149)
 const target=underside+(lip-underside)*(.5+.5*ca)
 return front+(target-front)*fade((h-.477)/.141)
}
// More rings only where the profile rolls over. Retain every original row
// and every original meridian elsewhere, including the eye and jaw seams.
const faceRows=[]
for(let i=0;i<=112;i++){
 const steps=i>=44&&i<54?6:i>=37&&i<58?2:i<30?2:1
 for(let j=0;j<steps;j++)faceRows.push((i+j/steps)/112)
}
const meridians=[]
for(let i=0;i<=184;i++){
 const steps=i>=84&&i<100?3:1
 for(let j=0;j<steps;j++)meridians.push((i+j/steps)/184)
}
const skull=grid(head,mat('#ffffff',.012,1.016,map),meridians.length-1,faceRows.length-1,(_u,_t,i,j)=>{
 const u=meridians[i],t=faceRows[j]
 const a=(u-.5)*2*PI,sa=sin(a),ca=cos(a),{x:hw,y,z:f}=outline.getPoint(t),rear=occiput.getPoint(t).z
 const x=hw*sa
 const nose=bridgeDepth(x,y,f)
 const cheeks=.012*exp(-pow((abs(x)-.463)/.177,2)-pow((y+.523)/.103,2))
 const eyeWell=.037*exp(-pow(x/.47,2)-pow((y+.337)/.172,2))
 const orbit=.057*exp(-pow((y+.35)/.24,2))*sa*sa
 const lip=.009*exp(-pow(x/.11,2)-pow((y+.559)/.031,2))
 // Keep a little cheek between the visible eye and the bridge in profile.
 const orbitTurn=.058*(1-exp(-pow(x/.169,2)))*exp(-pow(x/.591,4)-pow((y+.318)/.194,4))
 const zSurface=(f+rear)*.5+(f-rear)*.5*ca+(nose+lip+cheeks-eyeWell-orbit-orbitTurn)*max(0,ca)
 const z=chinSurface(y,ca,zSurface,rear)
 const submental=.161*pow(clamp((.475-zSurface)/.941),1.18)*clamp((-y-.382)/.329)
 // Round the lower return into the throat behind the visible jawline.
 // This changes only the underside, preserving the frontal face contour.
 const falloff=r=>{r=clamp(r);return r*r*(3-2*r)}
 const under=falloff((-ca-.03)/.97)*falloff((-y-.561)/.143)
 const curve=-.775+.245*pow(max(0,.592-z),2.71)
 const jaw=y+submental+.87*under*min(0,curve-y-submental)
 return [x,jaw,z,[1,1,1],clamp(.5+x*(.322+.029*clamp((y+.476)/.367))+.033*a,.002,.998),clamp(.5+y*.669,.001,.999)]
})

skull.position.y=-.072
// Upholstered chair, frame and seated body
chair.rotation.y=.736;chair.scale.set(1.195,1.096,1.067)
const leather=mat('#302948',.085),sideC=mat('#615882',.108),seam=mat('#a294d2',.09)
// Chair space is shared by the cushions, the hair support plane and the tail exit.
const back=node(chair,0,.136,-.935);back.rotation.x=-.267
box(back,leather,0,.955,0,1.38,2.19,.256,.19)
box(back,sideC,0,1,-.017,1.404,2.13,.188,.15)
box(back,mat('#544670',.042),0,.949,.121,1.14,1.93,.177,.132)
line(back,seam,[[-.62,.002,.072],[-.682,.71,.103],[-.682,1.843,.103],[-.638,1.98,.116],[-.453,2.038,.116],[.24,2.035,.116]],.012)
box(back,leather,0,1.72,.212,1.08,.47,.187,.11)
for(const k of sides){
 const a=node(back,k*.596,.8,.122);a.rotation.y=-k*.31
 box(a,leather,0,0,0,.29,1.72,.293,.12)
 line(a,seam,[[k*.111,-.75,.097],[k*.135,-.23,.082],[k*.135,.4,.086],[k*.11,.766,.074],[k*.067,.84,.04]],.012)
 box(chair,leather,.726*k,.113,.174,.109,.44,.133)
 box(chair,sideC,.72*k,.316,.242,.193,.11,.565,.048)
 box(chair,leather,.72*k,.351,.242,.201,.086,.562,.038)
}
box(chair,sideC,0,.003,-.331,1.386,.237,1.476,.114)
box(chair,leather,0,.071,-.331,1.391,.17,1.457,.081)
// Inset back panel and contrast piping, visible during rotation.
box(back,sideC,0,.954,-.121,1.285,2.077,.032,.016)
box(back,mat('#3f3961',.033),0,.956,-.138,1.232,2.023,.017,.008)
for (const k of sides){
 line(back,seam,[[.006*k,1.881,-.149],[.398*k,1.88,-.149],[.527*k,1.836,-.149],[.547*k,1.741,-.149],[.548*k,1.23,-.149],[.544*k,.655,-.149],[.527*k,.519,-.149],[.407*k,.418,-.149],[0,.345,-.149]],.007,44)
 line(back,sideC,[[.396*k,1.327,-.15],[.218*k,1.313,-.15],[.101*k,1.247,-.15],[.004*k,1.085,-.15]],.013)
 line(back,sideC,[[.396*k,1.327,-.15],[.214*k,1.348,-.15],[.09*k,1.439,-.15],[.004*k,1.634,-.15]],.012)
}

// Short swivel base with an inset metal rim directly below the padded seat.
const baseSteel=mat('#615584',.254),edgeSteel=mat('#c8acd9',.313)
function support(y,top,bottom,height,paint){
 return mesh(chair,new T.CylinderGeometry(top,bottom,height,64),paint,0,y,-.073)
}
support(-.153,.248,.18,.094,leather)
support(-.244,.116,.113,.161,edgeSteel)
support(-.268,.148,.165,.087,baseSteel)
support(-.348,.2,.53,.095,baseSteel)
support(-.391,.528,.532,.021,edgeSteel)
support(-.415,.532,.5,.039,leather)

const navy=mat('#2e2a5b',.066),blue=mat('#4e447b',.054),trim=mat('#ffce92',.24),ruff=mat('#fff4ff',.026),skin=mat('#ffe5d8',.01)
const ribbon=mat('#a368e2',.14),night=mat('#2a2649',.07)
const standing=node(hips),apron=node(torso),seated=node(torso)
const legs=[]
// Bodice, sash and skirt are fitted in the same torso coordinates.
function satin(parent,m,rows,zscale=.837,pleat=0,n=80){
 return grid(parent,m,n,rows.length-1,(u,w,i,j)=>{
  const a=u*PI*2,[y,r,skew=0,c=1]=rows[j],t=1+(cos(a*16)-.3*cos(a*32))*pleat*(1-w)
  return [sin(a)*r*t,y+skew*cos(a*16),cos(a)*r*t*zscale,[c,c,c]]
 })
}
function arcPath(parent,m,fun,r=.009,n=35){
 const data=Array.from({length:n},(_,i)=>fun(i/(n-1)))
 return line(parent,m,data,r,n*2)
}
function diamond(parent,m,x,y,z,w,h,d=.04){
 const pos=new T.OctahedronGeometry(1)
 const o=mesh(parent,pos,m,x,y,z);o.scale.set(w,h,d);return o
}
ball(torso,skin,0,.683,.064,.157,.157,.161)

const skirtPendants=[]
{
 const lace=mat('#fff6fa',.053), midnight=mat('#302958',.077), satinBlue=mat('#494482',.09)
 const seamGold=mat('#eabd8b',.167), lavender=mat('#8f7ac4',.108), orchid=mat('#ae71e5',.089)
 const ring=(p,q,r,tilt=0)=>{const loop=mesh(p,new T.TorusGeometry(r,.0042,6,14),seamGold,...q);loop.rotation.y=tilt;return loop}
 const curve=(a,b,s)=>a+(b-a)*s
 const wrap=(a)=>Math.atan2(sin(a),cos(a))
 const wrapSide=a=>min(1,abs(wrap(a))/1.24)
 const point=(a,y,l=0)=>{
   const upper=clamp((y-.467)/.218),low=clamp((.232-y)/.318)
   const w=.322+.031*exp(-pow((y-.443)/.111,2))+.057*low*low*(3-2*low)-.122*upper*upper
   const z=.89*w+.021*exp(-pow((y-.107)/.101,2))*max(0,cos(a))+.006
   return [(w+l)*sin(a),y,(z+l)*cos(a)]
 }
 // The same smooth section defines the body, neckline, diamond inlay and sash.
 const mid=a=>.218-.136*pow(sin(wrapSide(a)*PI*.5),1.12)
 const belt=a=>-.034+.156*pow(sin(wrapSide(a)*PI*.5),1.16)
 const band=(paint,low,high,d,n=18)=>grid(torso,paint,112,n,(s,f)=>{
   const a=(s-.5)*2*PI,y=curve(low(a),high(a),f)
   return point(a,y,d)
 })
 grid(torso,skin,120,68,(s,f)=>{
   const a=(s-.5)*2*PI,y=-.101+.767*f
   const navel=exp(-pow(a/.018,2)-pow((y-.045)/.014,2))
   const hem=exp(-pow((y-mid(a)+.037)/.035,2))*.081
   return [...point(a,y,-.006*navel),[1-.23*navel-hem,.989-.43*navel-hem,1-.36*navel-hem]]
 })
 band(navy,a=>mid(a)-.006,()=>.654,.009)
 // Low stand behind two turned leaves. Each point overlaps the top edge
 // of the vest and lifts clear of the white inlay, under the chin.
 band(night,a=>.573+.033*min(1,abs(a)),()=>.684,.012,7)
 const foldedSilk=mat('#383165',.076), welt=mat('#615491',.074)
 for(const k of sides){
   const leaf=(u,f,layer=0)=>{
     const turn=clamp((u-.64)/.36)
     const a=curve(.045+.972*u,.077+.952*u,f)
     const top=.579+.119*sin(1.57*u)-.023*u
     const tip=.569-.157*u+.179*turn
     const lift=.015+.01*f+.017*sin(PI*f)*(.23+.77*sin(PI*u))+.018*exp(-pow((u-.64)/.198,2))*f
     return point(k*a,curve(top,tip,f),lift+layer)
   }
   grid(torso,foldedSilk,25,10,(u,f)=>{
      const l=.68+.34*f+.18*sin(PI*u)
      return [...leaf(u,f),[l,l,l]]
   })
   grid(torso,night,25,2,(u,f)=>leaf(u,1,-.024*f))
   grid(torso,night,10,2,(u,f)=>leaf(0,u,-.013*f))
   grid(torso,night,10,2,(u,f)=>leaf(1,u,-.021*f))
   arcPath(torso,welt,u=>leaf(u,.971,.001),.003,26)
 }
 const inlay=(s,f)=>{
   const y=.284+.284*f, width=.646*(1-.986*abs(f*2-1))
   return point(width*(2*s-1),y,.019)
 }
 grid(torso,lace,28,32,inlay)
 for(const k of sides){
   const end=(k+1)*.5
   arcPath(torso,seamGold,u=>inlay(end,u),.0065)
   arcPath(torso,welt,u=>point(k*(.65+.295*u),.426+.128*u,.013),.003)
   arcPath(torso,seamGold,u=>point(k*(.65+.59*u),.426-.195*u,.014),.005)
   arcPath(torso,seamGold,u=>point(k*(.65-.074*u),.426-.239*u,.015),.004)
 }
 grid(torso,orchid,136,10,(u,f)=>{
   const a=(u-.5)*2*PI, gleam=.787+.17*f+.076*cos(a*9)*sin(PI*f)
   return [...point(a,mid(a)+(f-.5)*.089,.021+.008*sin(PI*f)),[gleam,gleam,.994]]
 })
 for(const k of sides){
   arcPath(torso,seamGold,u=>{const a=(u-.5)*2*PI;return point(a,mid(a)+.044*k,.024)},.0057,84)
 }
 // Small brass fittings join the two breast ornaments to the collar and sash.
 arcPath(torso,seamGold,u=>point(0,.238+.326*u,.022),.005)
 ring(torso,point(0,.568,.025),.014)
 ball(torso,seamGold,...point(0,.416,.021),.023,.023,.014)
 star(torso,...point(0,.416,.037),.086,true)
 diamond(torso,seamGold,...point(0,.28,.034),.026,.034,.013)
 ball(torso,seamGold,...point(0,.207,.028),.021,.021,.014)
 star(torso,...point(0,.216,.044),.074,true)
 // A light drop hangs from the sash, just clear of the natural waist.
 ring(torso,point(0,.134,.041),.011)
 star(torso,...point(0,.095,.038),.036,true)

 // A continuous, pleated volume supports the ivory ruffle, silk panels and chain.
 const skirtPoint=(a,f,l=0,pleat=1)=>{
   const start=point(a,belt(a),.006)
   const folds=pleat*(.011*cos(18*a)-.004*cos(36*a))
   const x=.67+folds,y=-.409+.014*pleat*cos(18*a),z=.558+.91*folds
   const spread=f*(1.176-.176*f)
   const layer=l*(.26+.74*clamp(f*5.9))
   return [curve(start[0],x*sin(a),spread)+layer*sin(a),curve(start[1],y,f),curve(start[2],z*cos(a),spread)+layer*cos(a)]
 }
 const hem=(p,m,fn,a,b,low,high,offset,n=120,h=12)=>grid(p,m,n,h,(u,f)=>{
   const t=curve(a,b,u),s=curve(low(t),high(t),f)
   return fn(t,s,offset)
 })
 const all=[-PI,PI]
 hem(apron,midnight,skirtPoint,...all,()=>0,()=>.916,0,180,19)
 const laceAt=(a,f,l=0)=>{
   const roll=clamp((f-.81)/.19)
   const p=skirtPoint(a,f,l+.012+.015*sin(PI*roll)+.012*roll*cos(28*a))
   p[1]+=.011*roll*cos(28*a)
   return p
 }
 hem(apron,lace,laceAt,...all,()=>.686,()=>1,0,252)
 arcPath(apron,plush,u=>laceAt(u*PI*2,.976,.002),.008,198)
 function pendant(p,anchor,k,size=1){
   ball(p,seamGold,...anchor,.014)
   const tassel=node(p,...anchor)
   tassel.scale.setScalar(size)
   skirtPendants.push({tassel,k})
   ring(tassel,[0,-.016,0],.015,k*.32)
   line(tassel,seamGold,[[0,0,0],[0,-.108,0],[0,-.163,0]],.0046)
   star(tassel,0,-.06,0,.053,true)
   ring(tassel,[0,-.134,0],.012,k*.31)
   star(tassel,0,-.231,0,.089,true)
 }
 // The ivory pleats continue behind a small suspended purse. The pocket has a
 // smooth front, a tucked gusset on each side and a seam under the pointed hem.
 const gusset=mat('#211d45',.052), flap=mat('#342e63',.073)
 function pouch(parent,sitting){
   // u from left to right, f from opening to hem, d from back to face.
   const bag=(u,f,d=1)=>{
     const s=abs(u),a=u*curve(.393,.294,f)
     const t=curve(.112-.011*s,.868-.117*s,f)
     const bulge=.018*(1-s)*sin(PI*f)+.016*(1-s)
     if(sitting){
       const q=lap(a,.78*t,0)
       return [u*(.151+.046*f),q[1]+.022+d*(.025+.32*bulge),q[2]+.024+d*.021]
     }
     return skirtPoint(a,t,.054+.011*f+d*(.041+bulge+.011*f),0)
   }
   grid(parent,gusset,32,12,(u,f)=>bag(u*2-1,f,0))
   grid(parent,flap,32,24,(u,f)=>{
     const face=.86+.13*f+.085*u+.18*clamp((u-.49)*38)
     const d=face*(1-.21*exp(-pow((f-.217)/.086,2)))
     return [...bag(2*u-1,f),[d,d,d]]
   })
   // Turn over the mouth of the purse, with a shallow overlap at the clasp.
   const lip=(u,t,d=1.096)=>bag(.996*u,t*(.222-.087*abs(u)),d)
   grid(parent,midnight,32,5,(u,f)=>lip(2*u-1,f))
   grid(parent,gusset,32,2,(u,f)=>lip(2*u-1,1,1+.096*f))
   for(const side of sides){
     grid(parent,midnight,8,16,(d,f)=>bag(side*(1-.054*sin(PI*d)*sin(PI*f)),f,d))
     grid(parent,gusset,4,2,(u,f)=>lip(side,u,1+.096*f))
     arcPath(parent,seamGold,f=>bag(side*.978,f,1.014),.005,20)
     arcPath(parent,seamGold,f=>bag(side*.899,.677+.226*f,1.016),.0031,12)
     const anchor=sitting?lap(side*.315,0,.018):skirtPoint(side*.315,.008,.037)
     const to=bag(side*.76,.084,1.18)
     const tab=(w,t)=>{
       const q=to.map((x,i)=>curve(anchor[i],x,t))
       q[0]+=.017*w
       q[sitting?1:2]+=.013*sin(PI*t)
       return q
     }
     grid(parent,night,4,12,(w,t)=>tab(2*w-1,t))
     ball(parent,seamGold,...to,.0085)
   }
   grid(parent,gusset,32,4,(u,d)=>bag(u*2-1,1,d))
   grid(parent,gusset,32,4,(u,d)=>bag(u*2-1,0,1.096*d))
   arcPath(parent,seamGold,u=>bag(1.96*u-.98,.989,1.012),.006,29)
   arcPath(parent,seamGold,u=>bag(1.8*u-.9,.902,1.018),.0032,29)
   const clasp=diamond(parent,seamGold,...bag(0,.128,1.207),.027,.034,.012)
   if(sitting)clasp.rotation.x=-1.4
 }
 pouch(apron,false)
 for(const k of sides){
   // Cast a soft shadow into the pleats behind the pouch.
   const white=(a,f,l)=>skirtPoint(k*a,f,l)
   hem(apron,ruff,(a,f,l)=>{
     const d=clamp((.544-.115*f-a)/.195)*clamp((f-.028)/.122)
     return [...white(a,f,l),[1-.34*d,1-.36*d,1-.202*d]]
   },0,1.285,()=>.021,()=>.792,.03,72)
   arcPath(apron,seamGold,u=>white(1.281*u,.792,.033),.0061)
   for(const a of [.38,.58,.8,1.04])arcPath(apron,plush,u=>white(a,.051+.73*u,.032),.0064)
   // Two curved outer panels. Their lower ends relax vertically beyond the hem.
   const drape=(a,f,l=0)=>{
     const angle=k*(1.111+.308*a+.113*sin(PI*f)+.03*sin(PI*2*f))
     const dy=.017*(1-a*a)-.009*a
     const t=f*(1+.061*a-.031*(1-a*a))
     const reach=clamp(t/.671), slack=max(0,(t-.671)/.329)
     const bias=.018*sin(a*4.8+f*1.62)
     const q=skirtPoint(angle,reach,(.071+bias)*(.68+.32*reach)+l)
     q[0]+=k*(.118*slack-.055*slack*slack)
     q[1]+=-.191*slack+dy*slack
     q[2]+=.046*sin(PI*slack*.59)
     return q
   }
   grid(apron,satinBlue,30,42,(u,f)=>drape(u*2-1,f))
   grid(apron,midnight,21,30,(u,f)=>drape((u*2-1)*.8,.011+.932*f,.006))
   for(const edge of [-.83,.83])arcPath(apron,seamGold,u=>drape(edge,u,.008),.0058)
   arcPath(apron,seamGold,u=>drape(u*2-1,.952,.01),.0062)
   for(const col of [-1,1]){
     arcPath(apron,lavender,u=>drape(col*.52*(1-abs(2*u-1)),.50+.42*u,.011),.004)
     arcPath(apron,seamGold,u=>drape(col*(.74-.27*u),.879-.061*u,.011),.004)
   }
   // The chain is attached to the low outside corner. Its axis stays vertical.
   pendant(apron,drape(.916,.995,.004),k)
 }
 arcPath(apron,seamGold,u=>skirtPoint((u-.5)*2*PI,.01,.046),.007,128)
 // The two pins stay at the same points on the belt. The chain passes
 // over the lifted face of the pouch before returning to the second pin.
 const chainAt=a=>{
   const x=a/.698
   return skirtPoint(a,.172+.206*(1-x*x),.058+.089*(1-pow(abs(x),1.37)),0)
 }
 arcPath(apron,seamGold,u=>chainAt((u*2-1)*.698),.0047,38)
 for(let i=-12;i<=12;i++)ball(apron,seamGold,...chainAt(.698*i/12),.0085)
 // Curved offsets follow the local slope of the skirt, including at the sides.
 function pin(p,fn,a,f,r,offset){
   const q=v(...fn(a,f,offset))
   const across=v(...fn(a+.014,f,offset)).sub(v(...fn(a-.014,f,offset))).normalize()
   const up=v(...fn(a,f-.022,offset)).sub(v(...fn(a,f+.022,offset))).normalize()
   const normal=across.clone().cross(up).normalize()
   const g=node(p,...q.toArray())
   g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(across,normal.clone().cross(across),normal))
   ball(g,midnight,0,0,-.015,r*.142,r*.142,.019)
   star(g,0,0,.004,r,true)
 }
 for(const k of sides)pin(apron,skirtPoint,k*.692,.17,.058,.047)
 pin(apron,skirtPoint,.758,.571,.104,.039)
 pin(apron,skirtPoint,-.865,.548,.058,.043)
 arcPath(apron,seamGold,u=>skirtPoint(-.692-u*.173,.17+.378*u,.059),.004)
 // One rolled edge closes all the layers against the actual waist.
 grid(apron,midnight,128,4,(u,f)=>{
   const a=(u-.5)*PI*2
   return point(a,belt(a)+.004*sin(PI*f),curve(-.004,.018,f))
 })
 satin(seated,midnight,[[-.202,.438,.003],[-.159,.47,.004],[-.086,.454,.004],[.043,.404],[.068,.389]],1,.014)
 // Seated folds slide forward over the thighs and turn up above the cushion.
 const lap=(a,f,l=0)=>{
   const q=point(a,belt(a),.026),front=max(0,cos(a))
   const bow=.013*cos(16*a)*f
   const x=(.523+bow)*sin(a),z=(.443+.205*front+bow)*cos(a)
   const y=-.18+.23*front*front+.008*cos(16*a)
   const w=1-pow(1-clamp(f),2)
   return [curve(q[0],x,w)+l*sin(a),curve(q[1]+.119*front*front*front,y,f)+l*front,curve(q[2],z,w)+l*cos(a)]
 }
 hem(seated,midnight,lap,...all,()=>0,()=>.97,.005,128)
 hem(seated,lace,lap,...all,()=>.853,()=>1,.013,156)
 hem(seated,ruff,lap,-1.118,1.118,()=>0,()=>.82,.014,72)
 pouch(seated,true)
 arcPath(seated,seamGold,u=>lap(u*PI*2,.78,.018),.006,104)
 for(const k of sides){
   // In a chair, the silk ribbons are folded forward over the outside of the knees.
   const folded=(u,f)=>{
     const q=lap(k*(.827+.457*u),.31,.021)
     return [curve(q[0],k*(.503+.067*u),f)+k*.044*sin(PI*f),
       curve(q[1],-.144-.043*u,f)+.013*cos(2*PI*u)*f,
       curve(q[2],.621-.108*u,f)+.061*sin(PI*f)]
   }
   grid(seated,satinBlue,12,18,folded)
   for(const a of [.06,.94])arcPath(seated,seamGold,u=>folded(a,u),.004)
   arcPath(seated,seamGold,u=>folded(u,.973),.005)
   pendant(seated,folded(.822,.995),k,.83)
 }
}
for(const sgn of sides){
 const leg=node(standing,.257*sgn,0,-.002);leg.scale.set(1.161,1,1.157)
 legs.push(leg)
 satin(leg,skin,[[-.768,.134],[-.621,.143],[-.44,.157],[-.27,.172],[-.058,.162]],.96)
 if(sgn<0){
   satin(leg,navy,[[-.514,.159],[-.506,.163],[-.47,.165],[-.463,.157]],.995)
   star(leg,.011,-.486,.166,.042,true)
   line(leg,gold,[[.011,-.494,.162],[.01,-.552,.16]],.004)
   diamond(leg,trim,.01,-.551,.164,.016,.026,.011)
 }
 // Both stances share the same shoe last. The cuff compresses independently.
 if(!standing.userData.dressFoot)standing.userData.dressFoot=(parent,sign,sitting)=>{
   const boot=node(parent,0,sitting?-.524:-1.102,sitting?.357:0)
   boot.name="platform-shoe"
   boot.scale.set(sitting?1.03:1,sitting?.91:1,sitting?.939:1)
   boot.rotation.y=sign*(sitting?.06:.082)
   const enamel=mat('#312a60',.46),piping=mat('#ffdfb8',.45)
   const wool=mat('#fff7fa',.013),satinBlue=mat('#302957',.104)
   // Rounded toe, pinched waist and flat heel. The rainbow foil has a view-
   // dependent pair of soft reflections, on a dark welt and separate outsole.
   const shape=(p,y,r,l,z)=>{
     const a=(p-.5)*2*PI,s=sin(a),t=cos(a),toe=max(0,t)
     const x=r*s*(.951+.091*t+.19*t*t-.074*exp(-pow((t+.258)/.302,2)))
     const reach=.052*pow(toe,1.7)*clamp((.257-y)/.062)
     return [x,y+toe*toe*.008,z+l*t+reach]
   }
   function last(m,rows){
     return grid(boot,m,68,rows.length-1,(u,f,i,j)=>shape(u,...rows[j]))
   }
   last(mat('#201d41',.145),[[0,.001,.001,.065],[0,.148,.216,.067],[.008,.168,.244,.068],[.023,.175,.249,.068],[.039,.174,.249,.068]])
   const foil=mat('#8b82d7',.262).clone()
   foil.defaultAttributeValues={color:[1,1,1],uv:[0,0]}
   foil.fragmentShader=foil.fragmentShader.replace('gl_FragColor=vec4(v*amp,1.);',`
     float a=atan(N.x,N.z)+.12;
     float pearl=pow(.5+.5*cos(5.*a),4.);
     vec3 film=mix(vec3(.44,.335,.75),vec3(.795,.563,.896),.5+.5*cos(4.*a+2.*tex.y));
     film=mix(film,vec3(.605,.85,1.),pearl*.97);
     float band=pow(.5+.5*cos(a*12.+.2),9.)*.267+.195*pow(.5+.5*cos(a*4.-.46),3.);
     v=mix(v,film,.716)+band*vec3(.714,.815,.97)+.1*vec3(.9,.51,.28)*tex.y;
     gl_FragColor=vec4(v*amp,1.);`)
   last(foil,[[.024,.172,.248,.068],[.031,.178,.253,.068],[.046,.18,.254,.068],[.087,.18,.254,.068],[.098,.177,.252,.068],[.105,.171,.245,.068]])
   last(piping,[[.099,.173,.249,.068],[.105,.177,.253,.068],[.111,.173,.249,.068]])
   // The toe flattens before the instep rises. Shorten the last towards the
   // ankle so the sock has a sloping surface to rest on, not a flat ledge.
   const upper=[
     [.104,.174,.25,.068],[.121,.178,.249,.068],[.143,.177,.245,.066],
     [.159,.175,.238,.061],[.171,.173,.227,.054],[.182,.17,.212,.044],
     [.191,.167,.195,.034],[.203,.164,.182,.024],[.217,.159,.167,.014],
     [.234,.151,.148,.007],[.251,.143,.138,.004],[.276,.134,.123,0],
     [.292,.117,.11,0]]
   last(enamel,upper)
   const leather=mat('#886bc9',.29)
   // Strap follows each cross section including the drop over the edges.
   grid(boot,leather,56,10,(u,t)=>{
     const q=2*u-1,f=4.97+2.21*t-1.21*q*q,j=Math.floor(f)
     const [y,r,l,z]=upper[j].map((v,i)=>v+(upper[j+1][i]-v)*(f-j))
     const lift=.002+.004*sin(PI*t)
     return shape(.5+.193*q,y+lift,r+lift,l+lift,z)
   })
   for(const d of [-1,1]){
     const pt=shape(.5+d*.189,.17,.179,.227,.054)
     const pin=node(boot,...pt)
     pin.rotation.y=d*.89;pin.rotation.x=-.26
     diamond(pin,piping,0,0,0,.011,.016,.008)
   }
   // Asymmetric bias folds wind around the ankle, open out above the vamp
   // and disappear gradually into the finely ribbed cuff.
   grid(boot,wool,96,59,(u,f,i,j)=>{
     const t=max(0,(j-4)/55),hem=clamp((4-j)*.25)
     const a=(u-.5)*2*PI,front=cos(a),s=sin(a),h=sin(a*sign+.28)
     const crown=pow(max(0,front),3)
     const fold0=.124+.065*sin(a+.163*sign)
     const fold1=.352-.111*h+.038*sin(a*2)
     const fold2=.581+.079*h+.021*sin(a*3+.6)
     const bell=(b,w)=>exp(-pow((t-b)/w,2))
     const rib=(cos(a*27)+.21*cos(a*54))*(.16+.84*clamp((t-.58)*3.15))
     const folds=.028*bell(fold0,.092)+.022*bell(fold1,.084)+.017*bell(fold2,.087)
     const shadow=.15*bell(fold0-.087,.052)+.128*bell(fold1-.09,.051)+.112*bell(fold2-.092,.047)
     const lip=.013*bell(.869,.062)-.022*bell(1,.041)
     const r=.157-.037*hem*hem+.003*cos(PI*t*2)+folds*.84+lip+.0026*rib+.0029*sin(a*4+t*3)
     const foot=pow(1-t,2.35),sole=.204+.034*crown+.003*s+.003*h
     const y=sole-.013*sin(PI*hem)+t*((sitting?.451:.538)-sole)
              +t*t*(.009*sin(3*a-.7)+.008*s)
     const tone=.967-.203*hem-.025*sin(a*3+t*5)+.018*rib-shadow
     return [s*r,y,front*r*.951+.059*foot*crown,[tone,tone,tone+.052]]
   })
   // Two independent ties. Ivory grosgrain is tied low on the instep.
   // The dark ribbon and gem are fastened to the *outside* of the ankle.
   function tie(bow,cloth,side){
     for(const d of [-1,1]){
       grid(bow,cloth,24,23,(u,f)=>{
         const a=2*PI*u,b=sin(a),c=cos(a)
         const cap=sqrt(1-pow(clamp((f-.838)/.162),2))
         const w=(.016+.031*sin(1.83*f))*cap,roll=.025*sin(f*PI)
         const y=.023*f+w*b-.004
         const x=d*(.008+f*.09+.004*b*b*f*cap)
         const z=roll+.021*c*cap-(side?.018:.031)*f*f-.006*cos(6*b)*cap
         const tone=.8+.19*sin(f*PI)+.103*cos(a*2)-.034*d*sign
         return [x,y,z,[tone,tone,tone+.028]]
       })
       grid(bow,cloth,14,17,(u,t)=>{
         const s=2*u-1,edge=.016+.012*t,dip=t*t*(.012*abs(s)-.008)
         const twist=side?t*.97:0,near=sign*d<0
         const flare=side?(near?.029:.065):.012
         return [d*(.009+.054*t+s*edge*cos(twist)),
           -.007-(side?(near?.127:.092):.06)*t+dip,
           (side?.017:.004)+flare*t+.012*sin(t*PI)-.007*s*s+s*edge*sin(twist)]
       })
     }
     box(bow,cloth,0,0,.013,.053,.061,.051,.018)
   }
   const white=node(boot,0,.253,.214)
   white.rotation.x=-.49
   tie(white,mat('#fffefc',.047),false)
   const dark=node(boot,.179*sign,sitting?.297:.328,-.021)
   dark.rotation.order='YXZ'
   dark.rotation.y=1.304*sign;dark.rotation.x=-.112;dark.rotation.z=-.057*sign
   dark.scale.set(.94,1.07,1)
   ball(dark,satinBlue,0,0,-.009,.028,.025,.028)
   tie(dark,satinBlue,true)
   star(dark,0,0,.041,.047,true)
 }
 standing.userData.dressFoot(leg,sgn,false)
}

const controller=node(torso,0,.332,.769)
controller.rotation.x=-.22
box(controller,ink,0,0,0,.627,.224,.172,.078)
box(controller,grape,0,.024,.038,.602,.172,.144,.068)
star(controller,0,.029,.124,.064)
for(const k of sides){
 const leg=node(seated,k*.21,-.148,.339)
 ball(leg,grape,0,0,.1,.193,.191,.333)
 ball(leg,ruff,0,-.054,.332,.171,.176,.188)
 standing.userData.dressFoot(leg,k,true)
 // articulated shoulders, elbow, cuff and grip contact
 const root=node(torso,.356*k,.468,.015)
 const elbow=v(.543*k,.236,.297),upper=node(torso),fore=node(torso)
 ball(upper,skin,0,.224,0,.142,.456,.145)
 ball(upper,navy,0,.714,0,.189,.484,.195)
 ball(upper,ruff,0,.422,0,.196,.256,.184)
 for(let j=0;j<16;j++){
   const t=j*PI*.125
   ball(upper,ruff,.151*sin(t),.418+.019*cos(8*t),.16*cos(t),.045,.143,.044)
 }
 ball(upper,plush,0,.624,0,.201,.124,.193)
 star(upper,.095*k,.689,.194,.059,true)
 ball(upper,night,0,.056,0,.14,.154,.146)
 ball(upper,trim,0,.315,0,.151,.031,.152)
 ball(fore,plush,0,.14,0,.187,.643,.192)
 ball(fore,navy,0,.323,0,.204,.754,.203)
 ball(fore,navy,0,.733,0,.194,.361,.193)
 ball(fore,trim,0,.561,0,.17,.036,.171);star(upper,.132*k,.721,.163,.067,true)
 for(let i=0;i<12;i++){
  const a=i*PI/6
  ball(fore,navy,.141*cos(a),.796,.141*sin(a),.031,.114,.032)
 }

 satin(fore,ruff,[[.84,.167],[.899,.177],[.992,.159],[1.04,.119]],.988,.022)
 satin(fore,night,[[.959,.17],[.99,.17],[1.01,.15]],.998)
 const grip=ball(controller,ink,.228*k,-.053,.007,.118,.196,.093);grip.rotation.z=k*.39
 const hand=node(torso),fingers=[]
 ball(hand,skin,0,0,0,.133,.136,.132)
 for(let i=0;i<3;i++){
  const finger=ball(hand,skin,-.042*k,.027-.048*i,.087,.076-i*.004,.039,.051)
  fingers.push(finger)
 }
 const thumb=ball(hand,skin,-.06*k,.088,-.044,.074,.067,.07)
 hands.push({hand,root,elbow,upper,fore,k,leg,thumb,fingers})
}

box(controller,lilac,-.145,.025,.123,.113,.034,.019,.01)
box(controller,lilac,-.145,.025,.123,.034,.113,.019,.01)
for(let i=0;i<4;i++) ball(controller,[gold,lilac,pink,lilac][i],.153+.05*cos(i*PI/2),.021+.045*sin(i*PI/2),.122,.019)
function limb(obj,a,b){
 const d=b.clone().sub(a)
 obj.position.copy(a);obj.scale.y=d.length()
 obj.quaternion.setFromUnitVectors(v(0,1,0),d.normalize())
}
function gripPose(t,P,beat,lean,stress){
 const lift=P.think+P.shrug
 controller.rotation.z=.049*beat+.053*lean+.013*sin(t*2.34)-.26*lift+.102*P.hot
 controller.rotation.x=-.207+.065*stress-.121*lift
 controller.position.set(.111*lift,.257+.048*beat+.01*sin(3*t)-.074*lift+.087*P.hot+.057*P.pride,.765-.057*lift)
 controller.updateMatrix()
 for(const {root,elbow,hand,upper,fore,k,leg,thumb,fingers} of hands){
  const p=v(k*.332,.004,-.031).applyMatrix4(controller.matrix)
  const e=elbow.clone();e.y+=-.036+.04*beat+.05*P.hot
  let turn=0
  if(k<0){
   p.lerp(v(-.551,.729,.703),P.think)
   p.lerp(v(-1.014,.572,.502),P.shrug)
   p.z+=sin(lift*PI)*.16
   e.x-=.159*P.shrug+.029*P.think;e.y+=.094*P.think+.056*P.shrug;e.z+=.153*lift
   turn=P.think*.29+P.shrug*.932
   for(let i=0;i<3;i++){
    const part=fingers[i],lift=P.shrug
    part.position.set(.042+.039*P.think,.027-.048*i+.036*P.think,.087)
    part.position.lerp(v((i-1)*.062,.111+(i===1?.014:0),.046),lift)
    part.rotation.z=lift*(1.57-(i-1)*.135)
    part.scale.set(.076-i*.004,.039,.051)
    part.scale.y-=lift*.005
   }
   thumb.position.set(.06,.088+P.think*.013,-.044)
   thumb.position.lerp(v(.101,.028,.054),P.shrug)
   thumb.scale.set(.074-.031*P.shrug,.067,.064)
   thumb.rotation.z=-.36*P.shrug
   hand.scale.set(1,1,.99-.32*P.shrug)
  }
  if(settings.reference){
   p.set(.618*k,.077,.566);e.set(.635*k,.042,.192)
   turn=0
  }
  hand.position.copy(p);hand.rotation.order='YXZ'
  hand.rotation.set(-.11-.21*P.hot,turn*.27-(k<0?1.05*P.shrug:0),controller.rotation.z+turn)
  if(settings.reference)hand.rotation.set(.28,k*2.88,-k*.14)
  const wrist=p.clone().addScaledVector(e.clone().sub(p).normalize(),.095)
  limb(upper,root.position,e);limb(fore,e,wrist)
  leg.rotation.x=-.024*sin(t*3.56+k*.85)*P.kick-.12*P.hot
 }
}

// Sculpted layers. The bang profiles are lofts, not projected image planes.
const frontSilk=mat('#ffffff',.036054),silk=mat('#ffffff',.036),locks=['#5456ad','#797ed1','#9478df','#c487f2']
const periwinkle=['#5254a7','#7d81cc','#888add','#9987e3','#ad85e8']
const long=['#454895','#6064b5','#757edd','#9289ef','#da92fc','#faa7ff','#feaafa','#cf85ff']
const pearl=mat('#fff6ff',.06),royal=mat('#514992',.05),frost=mat('#c1c9ff',.034)
const devices=[],backLocks=[],cheekFalls=[],trigger=mat('#6976cb',.048)
function lock(p,points,colors=locks,d=.63,fac=[0,0,1],h=30){return sweep(p,silk,points,d,fac,colors,h,18)}
// Small, tapered clumps follow the surface of a lock. Each ring carries
// the same longitudinal coordinate as its parent for coherent tail motion.
// Tips vary locally but never get re-randomized when the actor turns.
const nap=mat('#ffffff',.03907)
function comb(base,seed,start,end,n,length,height,width,fluff=0){
 const grid=base.geometry.attributes,columns=19,rows=grid.position.count/columns-1
 const pos=[],tint=[],uv=[],faces=[],K=5
 function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
 function point(attr,u,t){
   u=(u-Math.floor(u))*(columns-1);t=clamp(t,0,.999999)*rows
   const l=Math.floor(u),h=Math.floor(t),q=l+h*columns,r=q+columns
   const pt=i=>v().fromBufferAttribute(attr,i)
   return pt(q).lerp(pt(q+1),u-l).lerp(pt(r).lerp(pt(r+1),u-l),t-h)
 }
 for(let i=0;i<n;i++){
   const u=i*.618033989+rand()*.026,a=start+(end-start)*rand()
   const dist=length*(.66+.55*rand()),curl=rand()-.5
   const lift=height*(.47+.69*rand()),w=width*(.52+.78*rand())
   const drift=(.32+rand())*curl*.145,am=.965+.085*rand()
   const first=pos.length/3
   for(let j=0;j<=5;j++){
     const f=j/5,t=min(.978,a+dist*f),s=u+drift*f
     const axis=point(grid.normal,s,t).normalize()
     const lateral=point(grid.position,s+.006,t).sub(point(grid.position,s-.006,t)).normalize()
     const c=point(grid.position,s,t)
     const ht=lift*(-.297+1.14*f+.252*sin(f*PI))
     const r=w*(.005+pow(sin(PI*(.149+.851*f)),.863))*(1-.35*f)
     c.addScaledVector(axis,ht).addScaledVector(lateral,curl*lift*f*f)
     const col=point(grid.color,s,t).multiplyScalar(am+.055*f)
     col.lerp(v(.996,.884,1.),(.018+.178*f*f)*fluff)
     for(let k=0;k<K;k++){
       const theta=k*PI*2/K
       const p=c.clone().addScaledVector(lateral,r*cos(theta)).addScaledVector(axis,.49*r*sin(theta))
       pos.push(p.x,p.y,p.z);uv.push(k/K,t);tint.push(col.x,col.y,col.z)
       if(j<5){
         const q=first+j*K+k,h=first+j*K+(k+1)%K
         faces.push(q,h,q+K,h,h+K,q+K)
       }
     }
   }
 }
 const geom=new T.BufferGeometry()
 for(const [name,x,d] of [['position',pos,3],['color',tint,3],['uv',uv,2]])geom.setAttribute(name,new T.Float32BufferAttribute(x,d))
 geom.setIndex(faces);geom.computeVertexNormals()
 return mesh(base,geom,nap)
}
// Tapered strands on the curved surface, stored as a single indexed mesh
// per parent lock. The same UV parameter drives the base and tail wisps.
const wispMat=new T.ShaderMaterial({side:T.DoubleSide,
 vertexShader:`attribute vec3 color; varying vec3 strand; void main(){
   strand=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,fragmentShader:`varying vec3 strand;void main(){gl_FragColor=vec4(strand,1.);}`})
function hairs(base,columns,seed,count,mode){
 const {position:pos,normal,color}=base.geometry.attributes,rows=pos.count/columns-1
 let xyz=[],rgb=[],uv=[],idx=[]
 const rng=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
 const locks=mode==='lock',coil=mode==='coil',plumed=mode==='tail',inner=mode==='ear'
 // Preserve a soft edge on fur. The hair silhouette is carried by whole
 // locks, with a few short, aligned accents tucked against their surface.
 count=Math.max(2,Math.round(count*(locks?.19:coil?.12:plumed?.46:.72)))
 const steps=locks?21:coil?18:6
 function sample(B,u,t,out){
   const uu=(u-Math.floor(u))*(columns-1),vv=clamp(t,0,.999999)*rows
   const l=uu|0,h=vv|0,du=uu-l,dv=vv-h,a=(h*columns+l)*3,b=a+columns*3
   const p=B.array
   for(let c=0;c<3;c++)out.setComponent(c,(1-dv)*((1-du)*p[a+c]+du*p[a+3+c])+dv*((1-du)*p[b+c]+du*p[b+3+c]))
   return out
 }
 const N=v(),C=v(),across=v(),temp=v(),width=v(),dye=v()
 for(let i=0;i<count;i++){
   const rim=locks&&i%3!==1
   const wave=rng()*PI*2
   const edge=locks?(i%2===0?.002:.498):0
   const U=rim?edge+.039*(rng()-.5):locks?.026+rng()*.445:rng()
   const first=xyz.length/3
   const dist=locks?.29+.43*rng():coil?.21+.32*rng():plumed?.039+.063*rng():.04+.112*rng()
   const start=plumed?.08+(.94-dist)*sqrt(rng()):.032+rng()*(.938-dist)
   const h=(.35+.721*rng())*(rim?.007:locks?.004:coil?.007:plumed?.025:.02)
   const r=(.66+.76*rng())*(locks?.00151:coil?.0015:plumed?.00154:.00165)
   const hue=.875+.193*rng(),curv=(rng()-.5)*(locks||coil?.008:.043)
   const angle=rim?.91+.23*rng():.13+1.35*rng()
   for(let j=0;j<=steps;j++){
     const f=j/steps,t=start+f*dist,s=U+curv*f+.008*sin(wave+f*3.76)
     const bell=pow(max(.000001,sin(f*PI)),.665)
     const lift=h*(bell*(.81+.181*cos(PI*2*f+wave))-.177+(locks||coil?0:f*f*.795))
     sample(normal,s,t,N).normalize()
     sample(pos,s,t,C).addScaledVector(N,lift)
     sample(pos,s+.004,t,across).sub(sample(pos,s-.004,t,temp)).normalize()
     C.addScaledVector(across,.44*lift*sin(2.15*f+wave))
     width.copy(N).multiplyScalar(sin(angle)).addScaledVector(across,cos(angle)).normalize().multiplyScalar(r*bell)
     sample(color,s,t,dye).multiplyScalar(hue+.045*bell)
     if(!inner)dye.lerp(temp.set(.991,.851,1),(.078+.12*f)*(hue>.96?1:.19))
     for(const k of [-1,1]){
       xyz.push(C.x+width.x*k,C.y+width.y*k,C.z+width.z*k)
       rgb.push(dye.x,dye.y,dye.z);uv.push(.5+.5*k,t)
     }
     if(j<steps){const a=first+j*2;idx.push(a,a+1,a+2,a+2,a+1,a+3)}
   }
 }
 const geo=new T.BufferGeometry()
 for(const [key,arr,n] of [['position',xyz,3],['color',rgb,3],['uv',uv,2]])geo.setAttribute(key,new T.Float32BufferAttribute(arr,n))
 geo.setIndex(idx)
 return mesh(base,geo,wispMat)
}
let lockSerial=490
const crown=ball(head,mat('#666bc1',.085),0,.195,-.137,.971,.832,.925)
ball(head,royal,0,.104,-.27,.886,.606,.746)
const edgeInk=mat('#6b60ae',.018)
function blade(p,pts,colors,lightAt=-1,lines=true){
 if(p.userData.fringe)pts=pts.map(([x,y,z,...rest])=>{
   const crest=.051*exp(-pow((y-.407)/.427,2))
   return [x,y-.038*clamp((1.03-y)/1.066),z+crest-.033*clamp((.12-y)/.249),...rest]
 })
 if(p.userData.fringe && pts.some(q=>q[0]>.48)){
    pts=pts.map(([x,y,z,...dims])=>{
      const side=clamp((x-.503)/.231)
      const temple=clamp((.169-y)/.378)*clamp((y+.652)/.163)
      return [x,y,z-side*temple*.123,...dims]
    })
 }
 const m=node(p)
 const curve=new T.CatmullRomCurve3(pts.map(r=>v(...r.slice(0,3))),false,'catmullrom',.51)
 const dims=new T.CatmullRomCurve3(pts.map(r=>v(r[3],r[4]??r[3]*.561,r[5]||0)),false,'catmullrom',.46)
 const palette=colors.map(c3)
 function at(s,t){
   const point=curve.getPoint(t),tangent=curve.getTangent(t),side=v(0,0,1).cross(tangent).normalize(),toward=tangent.clone().cross(side).normalize()
   const {x:w,y:d,z:k}=dims.getPoint(t)
   return point.addScaledVector(side,s*max(0,w)).addScaledVector(toward,(sqrt(max(.0001,1-s*s))-.167*pow(1-s*s,2))*max(0,d)-k*s)
 }
 const lockMesh=grid(m,p.userData.fringe&&lightAt>0?frontSilk:silk,32,76,(s,t)=>{
  const u=cos(PI*2*s),a=t*(palette.length-1),ix=min(palette.length-2,Math.floor(a))
  const color=palette[ix].clone().lerp(palette[ix+1],a-ix)
  const q=at(u,t)
  if(s>.5){
    const dim=dims.getPoint(t)
    q.z-=Math.sqrt(max(0,1-u*u))*Math.min(dim.x*1.1,dim.y*1.75)
  }
  const streak=(.032+.011*cos(4*u+.21*t))*(1-u*u)
  color.multiplyScalar(.982+streak-.137*pow(abs(u),6)) 
  return [...q.toArray(),color.toArray(),s+.42*pts[1][0]+.75*pts[1][1],t]
 })
 const broadest=Math.max(...pts.map(a=>a[3]))
 if(broadest>.057)hairs(lockMesh,33,++lockSerial*623,broadest>.17?23:13,'lock')
 if(lines&&p.userData.fringe)for(const k of [-1,1]){
   const coords=Array.from({length:19},(_,j)=>at(k*.999,.09+.91*j/18).toArray())
   line(m,edgeInk,coords,.0028,31)
 }
 return m
}
// Nested locks cover the occiput and fan into the outer ringlets.
const mantle=node(head,0,.111,-.247)
mantle.rotation.y=PI
for (let idx=-3;idx<=3;idx++) {
 const x=idx*.293,h=abs(idx)/3,f=idx*.83
 const a=node(mantle);tresses.push([a,idx<0?-1:1,idx])
 const wave=.127*sin(f*1.3+.9),end=-1.976+.17*h+.104*sin(f*3+.55)
 blade(a,[[.22*x,.908,.21,.085,.047],[.59*x,.747,.613-.188*h,.174,.133],[.86*x,.418,.91-.431*h*h,.242,.134],[x,.082,.969-.417*h*h,.235,.151],[1.03*x+wave*.37,-.438,.913-.414*h*h,.227,.147],[1.02*x-wave,-.991,.794-.285*h*h,.229,.134],[1.089*x+wave,-1.412,.653-.319*h*h,.23,.147],[1.10*x+.076,-1.668,.604-.299*h*h,.189,.122],[x+.144+wave*.37,end+.039,.441,.112,.079],[x-.033+wave,end,.377,.034,.047],[x-.075+wave,end+.159,.386,.002,.002]],['#5957a0','#6a6bc5','#696ccb','#7671cf','#8a7cde','#bc82f2','#ee92f5','#bf7ae9'],.246)
}
for(const k of sides){
 const side=node(head);side.scale.x=k
 const tail=node(side,.685,.197,-.372);tail.rotation.y=.563;tail.scale.set(1.114,1.092,1.122);floaters.push([tail,k])
 // broad back curtain, then flowing curls with open spaces
 for(let i=1;i<4;i++){
   const base=node(tail,-.334+i*.094,.087,-.457+i*.128)
   base.rotation.y=-.23+i*.051;backLocks.push(base)
   const a=i*.83+k*.112
   lock(base,[[.041,.314,.014,.14],[.27,.06,0,.29],[.293,-.43,.006,.326],[.192+.095*sin(a*3),-.893,.092,.301],[.303+.104*cos(a),-1.212,.16,.204],[.373+.073*cos(a*2),-1.634+i*.029,.177,.15],[.443,-1.824+.024*i,.225,.076],[.523,-1.776,.287,.002]],['#4f5195','#6866b5','#8481d6','#8278d4','#9f7de1','#cd83ec'],.79,[0,0,1],42)
 }
 const paths=[
 [[.005,.34,-.007,.041],[.223,-.152,-.037,.18],[.311,-.564,.048,.191],[.498,-.913,.097,.205],[.821,-1.126,.217,.186],[.959,-1.382,.197,.119],[.904,-1.595,.192,.072],[.747,-1.651,.253,.055],[.632,-1.56,.338,.023],[.671,-1.502,.313,.002]],
 [[.038,.28,.061,.069],[.19,-.096,.161,.177],[.278,-.405,.196,.202],[.247,-.765,.214,.185],[.404,-1.021,.288,.201],[.666,-1.331,.347,.189],[.642,-1.54,.43,.142],[.469,-1.786,.454,.095],[.511,-1.938,.43,.038],[.638,-1.876,.473,.001]],
 [[-.03,.14,.179,.125],[.136,-.222,.341,.244],[.054,-.598,.42,.22],[.166,-.834,.46,.172],[.235,-1.083,.411,.132],[.179,-1.327,.371,.126],[.246,-1.549,.341,.097],[.24,-1.671,.309,.046],[.172,-1.691,.297,.002]],
 [[.225,.037,.078,.077],[.376,-.35,.109,.136],[.483,-.546,.104,.118],[.773,-.734,.143,.057],[.851,-.934,.152,.046],[.801,-1.015,.2,.032],[.695,-.991,.176,.003]],
 [[.121,-.198,.277,.003],[.243,-.624,.344,.088],[.571,-.96,.406,.107],[.654,-1.22,.457,.096],[.568,-1.417,.48,.083],[.365,-1.579,.443,.065],[.312,-1.728,.41,.033],[.376,-1.794,.382,.002]],
 [[.102,-.306,-.033,.002],[.43,-.735,.133,.084],[.885,-.978,.203,.039],[1.015,-1.23,.233,.031],[.92,-1.381,.213,.006]]
 ]
 for(let j=0;j<paths.length;j++){
  const a=node(tail);tresses.push([a,k,j]);if(j===0||j===1)a.scale.x=1.014
  const points=paths[j].map(([x,y,z,w],i)=>[x+(k<0?.019*sin(i):0),y,z,w*(j===0?.744:j===1?.833:j===2?.816:j===4?.728:1)])
  blade(a,points,j===2?['#504b9c','#6066b0','#7c82d6','#a785ed','#de90f6','#bf84f1']:j===3?['#5b54a8','#7e74d9','#c488f0']:long,j<3?.37:-1,j<5)
 }
 // Small, loose curls sit over the long hair with air between them.
 const bounce=node(tail);tresses.push([bounce,k,6])
 blade(bounce,[[.039,-.425,.304,.002,.001],[.081,-.688,.455,.094,.045],[.039,-.887,.527,.089,.048],[.129,-1.075,.569,.076,.054],[.219,-1.284,.561,.089,.058],[.197,-1.398,.572,.067,.034],[.09,-1.426,.589,.032,.02],[.047,-1.379,.565,.001,.001]],['#585aab','#7170bf','#9491dd','#af88eb','#da85f6','#c87cea'],.39)
 for (const j of [0,1]){
   const strand=node(tail);strand.rotation.z=.12*j-.065
   blade(strand,[[.246,-.555,.139,.002,.001],[.323,-.861,.251,.072,.045],[.472,-1.133,.385,.121,.074],[.503,-1.359,.427,.115,.075],[.377,-1.571,.456,.102,.062],[.333,-1.739,.419,.053,.042],[.381,-1.85,.421,.031,.014],[.492,-1.832,.416,.001,.001]],['#6058af','#7469b3','#9b80e1','#c290f7','#e99efa','#da8ef3','#bc7cec'])
 }
 blade(bounce,[[.217,-.619,.297,.002,.001],[.321,-.825,.431,.084,.052],[.323,-1.086,.46,.103,.071],[.494,-1.321,.513,.113,.084],[.446,-1.551,.516,.089,.055],[.38,-1.688,.503,.056,.032],[.489,-1.784,.485,.026,.022],[.581,-1.745,.477,.001,.001]],['#6458b1','#8884df','#ce8df2','#eb99fd','#e48afa'])
 const wisp=node(tail);tresses.push([wisp,k,4])
 wisp.scale.x=1.087
 wisp.rotation.y=.041
 blade(wisp,[[.057,-.187,.161,.026,.034],[.341,-.488,.204,.066,.049],[.443,-.74,.294,.059,.036],[.656,-.908,.283,.046,.036],[.841,-.921,.249,.016,.009],[.914,-.822,.202,.002,.002]],['#6c69b9','#7d77c6','#9884e6','#bc89ef'])
 blade(wisp,[[.417,-1.116,.278,.001,.001],[.665,-1.329,.367,.075,.041],[.713,-1.598,.401,.042,.044],[.568,-1.812,.389,.056,.025],[.593,-1.909,.355,.044,.024],[.716,-1.976,.377,.009,.005],[.78,-1.917,.375,.002,.001]],['#9786eb','#d995fa','#f99bfc','#e192fa','#bc7bfa'])
 blade(wisp,[[.396,-.727,.077,.001,.001],[.626,-1.067,.266,.061,.037],[.839,-1.34,.291,.062,.045],[.87,-1.507,.287,.033,.027],[.817,-1.672,.312,.022,.023],[.902,-1.795,.289,.006,.005],[.963,-1.725,.281,.001,.001]],['#8480dc','#bf92ec','#ef9af4','#fa9af9'])
 // Twisted side buns and outer wisps. Front of buns stays visible above the earcups.
 // The hair gathers behind the ear at a tie, winds as a single continuous
 // coil and tucks back under its last turn. The pin crosses two turns.
 const bun=node(side,1.098,.435,-.464)
 bun.rotation.y=.961;bun.rotation.z=-.116;bun.scale.set(1.084,1.113,1.041)
 for(let i=0;i<3;i++){
   const f=i/2
   const path=[[.311+.117*f,.706-.064*f,-.431,.047],
    [.581+.117*f,.53-.065*f,-.603,.15],
    [.791+.085*f,.312-.076*f,-.573,.172],
    [1.014,.246+.086*f,-.427,.113],[1.087,.346,-.429,.066]]
   const base=lock(side,path,['#6566b1','#8580d1','#766bc0','#494487'],.64,[0,0,-1],41)
   hairs(base,19,426+k+i,12,'coil')
 }
 ball(bun,royal,.003,-.018,0,.32,.326,.246)
 ball(bun,mat('#7974c8',.032),0,0,.165,.246,.233,.129)
 const coilPath=(t,phase=0,offset=0)=>{
   const a=-2.18+t*PI*5.45+.105*sin(4*PI*t)
   const radius=.329-.26*t+.019*cos(2*a+1.1)+.019*sin(3*a+.2)
   const x=radius*cos(a),y=radius*sin(a)
   const z=.009+.306*pow(sin(.54*PI*t),.79)-.104*ramp((t-.932)/.068)+.028*sin(1.8*a)
   const thick=.028+.077*ramp(t/.114)-.028*t-.061*ramp((t-.856)/.144)
   const theta=phase+3.19*t
   return [x+offset*cos(theta)*cos(a),y+offset*cos(theta)*sin(a),z+offset*sin(theta),thick]
 }
 const bundle=lock(bun,Array.from({length:66},(_,i)=>coilPath(i/65)),
   ['#4d498b','#7365ba','#7877cc','#7273c8','#9084df','#7471bb','#6863b0'],.91,[0,0,1],164)
 hairs(bundle,19,251+k,84,'coil')
 for(let j=0;j<5;j++){
   const points=[]
   for(let i=0;i<=60;i++){
     const f=i/60,a=coilPath(f,1.257*j,.072*sin(PI*pow(f,.753)))
     a[3]*=.163+.069*sin(4*f+j)
     points.push(a)
   }
   lock(bun,points,j%2===0?['#5753a0','#7164c4','#8984d7','#7566ae']:['#5a5396','#736bbf','#7b6bc3','#564e92'],.71,[0,0,1],94)
 }
 for(let j=0;j<3;j++){
   const path=[]
   for(let i=0;i<=32;i++){
     const f=i/32,a=-2.18+f*(5.81-.94*j)+1.93*j,r=.317+.158*sin(f*PI)-.072*f
     path.push([r*cos(a),r*sin(a)*.914,.081+.126*f+.07*sin(a+j),.002+.016*sin(PI*f)])
   }
   lock(bun,path,['#534e96','#7970c8','#9a83da','#6860ac'],.77,[0,0,1],60)
 }
 // A free end passes over the outer turn, then tucks below the tie.
 for(const j of [0,1,2]){
   const path=[]
   const start=-.78+j*2.073
   for(let i=0;i<=30;i++){
     const f=i/30,theta=start+f*(2.72+.16*j)
     const w=sin(f*PI),r=.36-.276*f+.062*sin(4.01*f+.62*j)
     path.push([cos(theta)*r,sin(theta)*r,.045+.262*f+.168*w-.178*ramp((f-.73)/.27),.009+.061*w])
   }
   const strand=lock(bun,path,['#574e94','#7368bb','#9288e0','#7772c6','#62589e'],.735,[0,0,1],46)
   hairs(strand,19,435+19*j+k,38,'coil')
 }
 // A partly hidden pin crosses the gathered hair. Both ends are embedded.
 line(bun,gold,[[.286,.321,.228],[.241,.28,.264],[.166,.186,.239],[.088,.107,.117]],.01,22)
 ball(bun,mat('#fbd8d5',.317),.284,.318,.227,.035,.038,.031)
 for(let j=0;j<3;j++){
   const variant=.097*j
   const ends=[[.742,.044,-.175,.024],[.972,.118+variant,-.172,.076],
    [1.161,.228+variant,-.209,.081],[1.241,.353+variant*.58,-.226,.034],[1.225,.434,-.312,.003]]
   const gathering=lock(side,ends,['#605ea8','#7573c9','#6665bc','#544a9e'],.88)
   hairs(gathering,19,4272+14*j+k,24,'coil')
 }

 // Temple and nape locks turn through the cheek plane into the side silhouette.
 lock(side,[[.363,.898,-.062,.109],[.72,.638,-.055,.279],[.804,.162,-.012,.333],[.821,-.268,.038,.306],[.768,-.469,.147,.237],[.611,-.557,.341,.119],[.547,-.531,.468,.001]],['#545baa','#7377c7','#726bca','#a879e3'],.6,[1,0,.07])
 lock(side,[[.632,.735,.11,.002],[.886,.404,.153,.126],[.971,.064,.147,.197],[.967,-.229,.127,.187],[.76,-.518,.225,.156],[.639,-.63,.302,.053],[.595,-.6,.44,.002]],['#5659b1','#7e81de','#8775da','#bd8cf4'],.54,[1,0,.306])
 // The temple falls in three depth planes. The front curl sweeps onto
 // the shoulder, the longer lock turns behind it. The fan has its own roots
 // over the ear and stays on the cheek while the lower locks follow the head.
 const cheekFall=node(side,.75,-.231,.189)
 cheekFalls.push([cheekFall,k])
 const shoulderLocks=[
   [[.021,.529,-.217,.113],[.016,.204,-.066,.167],[-.013,-.116,.004,.191],[-.071,-.324,.065,.177],[-.141,-.518,.102,.143],[-.209,-.644,.165,.109],[-.234,-.778,.216,.081],[-.249,-.858,.216,.039],[-.281,-.946,.15,.001]],
   [[.093,.369,-.278,.1],[.146,.048,-.182,.154],[.14,-.264,-.153,.192],[.101,-.437,-.176,.192],[.038,-.701,-.268,.164],[-.008,-.953,-.335,.14],[.121,-1.193,-.394,.092],[.164,-1.394,-.332,.068],[.088,-1.511,-.25,.037],[.039,-1.458,-.184,.002]]
 ]
 for(let j=0;j<2;j++){
   const section=lock(cheekFall,shoulderLocks[j],j===0?['#494988','#6260af','#796ecd','#9178df','#b587ef']:
     ['#4a4785','#605ba6','#8071d0','#9975e0','#ce88f0','#f59ee9'],j===0?.69:.756,[1,0,.21],57)
   hairs(section,19,4511+11*j+k,j===0?46:32,'coil')
 }
 const tracer=lock(cheekFall,[[.085,-.213,-.017,.003],[.043,-.379,.027,.055],[-.087,-.545,.139,.05],[-.15,-.67,.169,.036],[-.197,-.779,.254,.019],[-.256,-.933,.186,.002]],['#695eb5','#8777cf','#a480e5','#bd89f5'],.59,[1,0,.415],33)
 hairs(tracer,19,741+k,12,'coil')
 // Continuous pinna. The rim rolls toward the viewer above the concave
 // cartilage. Both the inside and outside narrow to the same forward tip.
 const ear=node(side,.847,.703,.121)
 ear.scale.set(1.123,1.032,1.117);ear.rotation.order="YXZ";ear.rotation.y=.406
 ears.push([ear,k])
 const section=new T.CatmullRomCurve3([
   v(-.239,.126,-.133),v(-.106,.302,-.079),v(.035,.389,-.043),
   v(.203,.325,-.021),v(.37,.221,.002),v(.523,.116,.033),
   v(.622,.044,.052),v(.647,.001,.06)],false,'catmullrom',.41)
 const shell=grid(ear,silk,96,57,(s,t)=>{
   const a=(s-.5)*PI*2,X=sin(a),Z=cos(a),r=abs(X)
   const {x:y,y:w,z:root}=section.getPoint(t)
   const wall=clamp(w/.316),seat=ramp((t-.029)/.21)*ramp((.974-t)/.172)
   const lip=exp(-pow((r-.792)/.143,2))
   const dz=Z<0?.229*Z:Z*(.106-.222*Z+.185*lip)
   const c=c3('#5758a4').lerp(c3('#9b93ee'),.25+.67*t)
   c.lerp(c3('#b1affc'),lip*.44*max(Z,0))
   if(Z>0){
     const cavity=c3('#994879').lerp(c3('#ed94bc'),.71*ramp((t-.198)/.523))
     cavity.lerp(c3('#ffbed2'),.44*ramp(.5+X*.85)*seat+.26*Z)
     const zone=ramp((.73-r)/.142)*seat
     c.lerp(cavity,zone)
     c.multiplyScalar(1-.104*exp(-pow((r-.576)/.095,2))*seat)
   }
   const x=X*w+.063*t*t-.016
   return [x,y,root+dz*pow(wall,.77)+.053*X*wall,c.toArray(),s+.194,t]
 })
 // Flyaways remain attached to the ear wall, not a second pink solid.
 hairs(shell,97,7115+k,484,'ear')
 for(const dir of [-1,1]){
   const curve=[]
   for(let i=0;i<=18;i++){
     const t=.207+i*.0419,{x:y,y:w,z}=section.getPoint(t)
     curve.push([dir*w*.805+.063*t*t-.016,y,z+(.093+.042*dir)*pow(clamp(w/.316),.77),.004+.019*sin(PI*i/18)])
   }
   const trimFur=lock(ear,curve,['#6455ae','#9189de','#a49af2','#8277d7'],.75,[0,0,1],36)
   hairs(trimFur,19,96+k*dir,68,'ear')
 }
 // Three main tufts thread out of the lower fold, with finer down between.
 for(let j=0;j<6;j++){
   const f=j/5,x=-.132-.029*f,y=-.041+f*.162,z=.01+.006*f
   const w=.067-.017*f+.007*cos(j*5.8)
   const tuft=lock(ear,[[x-.055,y-.021,z-.051,.046],[x+.012,y+.043,z+.02,w],
       [x+.093,y+.076+.027*f,z+.038,.054-.015*f],
       [x+.21+.058*sin(3.8*j+k*.27),y+.021+.177*f,z+.064-.021*f,.001]],
       ['#8570c1','#dfc5ed','#fff1ff','#fff7ff'],.719,[0,0,1],17)
   hairs(tuft,19,250+29*j+k,101,'ear')
 }

 // headphones
 const phone=node(side,1.047,-.209,-.019);phone.rotation.y=1.301;phone.rotation.z=-.127;phone.scale.setScalar(.982);devices.push(phone)
 ball(phone,ink,0,0,-.045,.379,.409,.147)
 ball(phone,grape,0,0,.019,.364,.402,.134)
 ball(phone,gold,0,0,.108,.338,.377,.121)
 ball(phone,light,0,0,.133,.339,.363,.146)
 ball(phone,blue,0,0,.211,.278,.305,.102)
 ball(phone,navy,0,0,.248,.23,.248,.076)
 ball(phone,mat('#a09afb',.18),0,0,.289,.202,.217,.049)
 star(phone,0,0,.341,.141,true)
 box(phone,ink,0,.373,.086,.164,.244,.113,.038)
 box(phone,gold,0,.365,.107,.115,.213,.097,.028)
}
// Three-dimensional cascades bridge the side buns and the long hair at the nape.
// Local X of each ribbon fans towards the back rather than across the temples.
const cascades=[],fallsAtNeck=[],streamers=[]
for(const k of sides){
 const mirror=node(head);mirror.scale.x=k
 // Hair wrapping around the side of the skull behind each ear.
 const waterfall=node(mirror,.877,.114,-.065)
 waterfall.rotation.y=1.306
 fallsAtNeck.push([waterfall,k])
 // In profile, lead away from the hair tie, trail across the nape, then
 // curl back. One high arc leaves air between the trailing locks.
 const swept=node(mirror,1.015,.314,-.459)
 swept.rotation.order='YXZ';swept.rotation.y=PI/2
 streamers.push([swept,k])
 const blueWash=['#514e9e','#666bbe','#828bdb','#9e91e4','#c393ef','#f7aef7','#c272e5']
 blade(swept,[[.014,.028,-.058,.082,.045],[.013,-.25,.134,.17,.105],
   [.156,-.51,.262,.196,.106],[.416,-.737,.279,.173,.103],
   [.704,-.899,.253,.155,.084],[.886,-1.082,.184,.121,.081],
   [.887,-1.308,.072,.102,.068],[.775,-1.464,.063,.047,.036],[.756,-1.561,.07,.002,.001]],blueWash,-1,false)
 blade(swept,[[-.022,.09,-.043,.032,.024],[.098,-.24,.164,.102,.069],
   [.316,-.435,.268,.099,.064],[.619,-.539,.269,.064,.051],
   [.882,-.568,.217,.046,.036],[1.063,-.693,.171,.033,.024],
   [1.105,-.857,.112,.021,.016],[1.008,-1.005,.075,.001,.001]],blueWash,-1,false)
 blade(swept,[[-.103,.021,-.037,.061,.016],[-.118,-.348,.151,.142,.087],
   [.01,-.679,.268,.206,.133],[.253,-.949,.318,.201,.12],
   [.368,-1.203,.302,.156,.107],[.333,-1.439,.302,.097,.063],
   [.219,-1.571,.269,.056,.037],[.205,-1.681,.221,.002,.001]],blueWash,-1,false)
 for(let j=0;j<3;j++){
   const ax=node(waterfall,.149*j,-.032*j,-.082*j)
   ax.rotation.y=.137*j
   const p=.053*sin(j*2+k)
   blade(ax,[[.003,.374,-.06,.008,.025],[.036,.017,-.011,.173,.09],[.04,-.371,-.027,.175,.098],[.107,-.672,.079,.169,.097],[.241+p,-.951,.155,.151,.094],[.235+p,-1.189,.189,.14,.123],[.087+p,-1.409,.198,.113,.061],[.083,-1.534,.171,.053,.043],[.197,-1.599,.086,.002,.001]],['#5354a4','#666bc5','#7b74c8','#9281e1','#b583f3','#dc8ffa','#c679e9'])
 }
 
 const flow=node(mirror,.471,.208,-.405)
 cascades.push([flow,k])
 for(let i=0;i<5;i++){
   const w=i*.25,f=.57*k+.92*i,r=.102*cos(f)
   const a=node(flow,.203-w*.622,-.05,-.075-.284*w)
   a.rotation.y=1.258+.326*w+.082*cos(4.165*i+k)
   a.scale.y=[.954,.85,1.029,.892,.976][i]
   a.scale.x=[.962,.793,.866,.728,.894][i]
   const end=-1.916+.12*sin(f)
   const bend=.059*cos(i*2.2+k*.61)
   const path=[
    [-.057,.166,-.037,.11,.081],[.146,-.114,.009,.235,.145],
    [.254+.064*w,-.442,.041,.276,.15],[.345+.148*w+r,-.796,.117,.219,.143],
    [.569+.126*w+r,-1.087,.311+bend,.243,.131],[.726+.061*w-r,-1.343,.365+1.82*bend,.206,.137],
    [.713+.031*w-r,-1.553,.401+.57*bend,.17,.108],[.504+.142*w-r,-1.758,.384-1.19*bend,.131,.084],
    [.52+.113*w+r,end,.273-1.24*bend,.09,.064],[.695+w*.126+r,end-.044,.194,.052,.04],[.799+w*.131+r,end+.059,.16,.001,.001]]
   blade(a,path,['#5453a5','#6062af','#7473c4','#847bd6','#9581ed','#c482f3','#eb95fc','#dd89fb','#b975ea'])
 }
 // A shorter inside curl, a visible break, and a thin flyaway on the outer profile.
 const a=node(flow,.32,.009,-.018)
 a.rotation.y=1.411
 blade(a,[[.002,.061,.011,.002,.001],[.027,-.285,.107,.106,.067],[.138,-.612,.177,.158,.079],[.172,-.822,.154,.143,.094],[.034,-1.019,.168,.138,.087],[.004,-1.216,.191,.118,.063],[.111,-1.398,.277,.096,.056],[.092,-1.497,.237,.042,.033],[-.052,-1.547,.207,.001,.001]],['#4f4d99','#645eaf','#8073ce','#927dea','#ba83f3','#e190f8','#b87ee7'])

 blade(a,[[.241,-.47,.112,.001,.002],[.569,-.761,.207,.132,.071],[.874,-.986,.248,.114,.056],[1.07,-1.32,.255,.086,.041],[1.023,-1.559,.218,.089,.05],[.813,-1.774,.278,.078,.04],[.817,-1.929,.304,.055,.043],[.991,-1.955,.307,.034,.022],[1.094,-1.827,.299,.001,.001]],['#6a68c3','#8382dc','#a586f1','#ce88f1','#fea2fc','#e18eef','#b479df'])
}
// Shingled waves break up the even row of short nape curls. They grow
// above the occipital ridge, trailing diagonally over the curl roots.
for(const k of sides){
 const reverse=node(head);reverse.scale.x=k
 for(let j=0;j<3;j++){
   const pass=node(reverse);pass.rotation.y=PI-.253-.284*j
   pass.scale.set(1.064,[1.016,.947,1.077][j],[1.074,1.115,1.003][j])
   const a=.18*j+.17*k, end=-1.39-.1*sin(4.1*a+1.3)
   tresses.push([pass,k,j+2])
   const wave=.072*cos(a*5+k*.36)
   blade(pass,[
     [.018,.895,.391,.053,.023],[-.032,.7,.822,.175,.092],
     [-.102+.05*j,.372,1.027-.021*j,.235,.117],
     [-.108,.037,1.114-.048*j,.255,.135],
     [.018+wave,-.345,1.184-.037*j,.244,.154],
     [.129+wave,-.711,1.22-.026*j,.193,.138],
     [.126,-.938,1.272-.029*j,.162,.11],
     [-.033+wave,-1.14,1.29,.136,.083],
     [-.138+wave,end+.053,1.207,.073,.048],
     [-.035+wave,end,1.16,.029,.019],
     [.028+wave,end+.09,1.13,.001,.002]],
     ['#5859a8','#787acc','#7479cb','#7576d1','#867ddb','#ae82eb','#e092fc','#ca82fe'],-1,false)
 }
}
const band=node(head);devices.push(band)
const bridge=Array.from({length:35},(_,i)=>[1.07*cos(i*PI/34),.034+1.054*sin(i*PI/34),.027])
line(band,ink,bridge,.079,46)
line(band,grape,bridge.map(([x,y,z])=>[x,y+.023,z+.041]),.066,44)
line(band,gold,bridge.map(([x,y,z])=>[x,y+.039,z+.098]),.016,44)
line(band,gold,[[-1.26,-.389,.153],[-1.064,-.646,.519],[-.835,-.737,.814],[-.58,-.726,.889]],.024,25)
ball(band,ink,-.513,-.735,.919,.124,.069,.074).rotation.z=.168
ball(band,lilac,-.512,-.724,.948,.114,.06,.069).rotation.z=.168
for(const k of sides){
 const side=node(head);side.scale.x=k
 side.userData.fringe=true
 // rear side sweep to the jaw
 blade(side,[[.004,1.031,.239,.073,.047],[.43,.909,.341,.247,.155],[.753,.618,.322,.276,.171],[.816,.212,.269,.20,.155],[.81,-.211,.266,.114,.105],[.762,-.45,.293,.082,.07],[.66,-.57,.427,.001,.001]],['#5255a2','#767dc3','#8280d7','#9877dc'],.368)
 // The layered fan opens over the temple and curls in two tapered points.
 // Coordinates use the side plane so that both tips read in full profile.
 const fan=node(side);fan.rotation.y=PI/2
 const fanLock=(rows,pal)=>blade(fan,rows.map(([x,y,z,w,d,s=0])=>[-z,y,x,w,d,s]),pal,-1,false)
 fanLock([[.483,.771,.315,.018,.019],[.681,.534,.279,.181,.123],[.788,.196,.273,.248,.125],
  [.831,-.116,.281,.237,.124,-.024],[.801,-.351,.305,.224,.117,-.034],[.771,-.503,.332,.145,.113,-.042],
  [.693,-.592,.395,.118,.104,-.025],[.595,-.631,.493,.058,.049,-.014],[.515,-.605,.569,.001,.001]],
 ['#5b59a8','#756cc0','#8777da','#a27ce3','#be88ef'])
 fanLock([[.422,.817,.414,.036,.014],[.661,.595,.406,.144,.103],[.817,.356,.376,.197,.114,-.056],
  [.884,.049,.361,.194,.129,-.043],[.889,-.206,.331,.201,.121,-.049],[.838,-.384,.356,.157,.093,-.056],
  [.745,-.481,.417,.086,.078,-.04],[.628,-.517,.468,.04,.041,-.01],[.557,-.495,.549,.001,.001]],
 ['#56589f','#7680d2','#8477d6','#9b79e4','#b07ce9'])
 // Short inner layer faces forward, bridging the brow and the outer fan.
 blade(side,[[.206,.931,.466,.031,.032],[.497,.676,.56,.157,.074],[.664,.353,.607,.155,.101,.072],
  [.741,.093,.569,.121,.101,.057],[.745,-.167,.494,.081,.056,.043],[.737,-.314,.465,.045,.036,.02],
  [.674,-.382,.462,.002,.002]],['#5c5eac','#737eca','#837dda','#9b74db','#b789ed'],.362)
 // layered curtain bangs
 blade(side,[[.054,1.008,.298,.011,.016],[.315,.868,.563,.177,.111],[.542,.551,.688,.248,.112,.072],[.632,.182,.695,.226,.096,.117],[.758,-.128,.566,.091,.068,.062],[.78,-.257,.528,.051,.046,.025],[.756,-.324,.492,.002,.001]],periwinkle,.442)
 blade(side,[[.037,.977,.505,.052,.046],[.221,.808,.71,.176,.1],[.359,.591,.784,.169,.093,.052],[.421,.271,.785,.156,.077,.054],[.52,.052,.752,.116,.073,.043],[.591,-.074,.658,.059,.041,.021],[.68,-.173,.621,.001,.001]],['#4d4896','#7d83d3','#777bcd','#9773dc','#a682f1'],.486)
 // A separate strand follows the parting over the outer brow. Its tip
 // overlaps the shorter temple lock but leaves the eyelids unobstructed.
 blade(side,[[.05,.964,.492,.009,.006],[.274,.834,.721,.094,.085,.014],[.392,.623,.836,.126,.084,.049],
  [.456,.354,.868,.116,.081,.055],[.482,.162,.87,.097,.063,.04],[.48,.055,.858,.069,.044,.022],
  [.455,-.037,.848,.037,.027,.01],[.404,-.125,.826,.001,.001]],
  ['#6264ba','#8283d7','#917edb','#a37ae4','#ac80ec'],.426)
}
head.userData.fringe=true
blade(head,[[.034,.939,.528,.028,.04],[.149,.778,.746,.158,.102],[.131,.488,.856,.197,.096,.038],[.047,.187,.889,.154,.081,.024],[.025,-.11,.879,.098,.044],[.028,-.182,.863,.038,.03],[.061,-.232,.855,.001,.001]],periwinkle,.371)
blade(head,[[-.021,.943,.552,.038,.03],[-.132,.771,.784,.194,.116],[-.193,.459,.858,.139,.082],[-.207,.168,.887,.104,.049],[-.164,-.101,.878,.083,.046],[-.106,-.216,.871,.037,.027],[-.047,-.275,.84,.001,.001]],['#53579c','#7d81cc','#8681df','#ab81e9'],.385)
blade(head,[[.019,.937,.618,.012,.012],[-.062,.804,.784,.153,.098],[-.053,.534,.892,.22,.107],[.003,.173,.911,.233,.076],[.021,-.071,.925,.168,.067],[.082,-.228,.876,.067,.04],[.183,-.312,.784,.001,.001]],['#767ece','#8585d2','#878adc','#9786e1','#b48beb'],.408)
blade(head,[[.003,.884,.656,.011,.016],[.123,.689,.854,.052,.04],[.194,.467,.936,.057,.024],[.203,.158,.919,.038,.026],[.118,-.128,.903,.002,.001]],['#8485d2','#7a7bce','#9277d8'],.48,false)
for (const k of sides){
 const side=node(head);side.scale.x=k
 blade(side,[[.024,.953,.711,.001,.001],[.132,.934,.724,.029,.011],[.245,.85,.794,.018,.012],[.333,.746,.831,.008,.004],[.455,.599,.867,.001,.001]],['#434a94','#414795','#6463b4'],-1,false)

}

const cow=node(head,-.052,.959,.202);cow.rotation.y=-.216;cow.scale.y=.918
// The crest leaves the crown in two planes, so the edge stays rounded during yaw.
const crest=lock(cow,[[.017,-.026,.018,.022,.018],[-.124,.119,.049,.078,.059],[-.134,.265,.116,.083,.079],[-.038,.399,.141,.084,.081],[.164,.438,.147,.066,.072],[.297,.351,.114,.034,.042],[.341,.279,.061,.002,.002]],['#5555a1','#787bd1','#9694e5','#8e8edd','#736ad3'],.9,[.646,0,.755],40)
// The root is anchored into the parting. The tip uses the inertial response
// of the head track, plus a damped after-beat for self-contained preview poses.
const crestFibres=hairs(crest,19,73027,65,'coil')
const crestShapes=[crest,crestFibres].map(o=>{
 const pos=o.geometry.attributes.position,at=o.geometry.attributes.uv
 return {o,pos,at,rest:pos.array.slice()}
})
function curlBounce(P,beat,ref){
 const wave=ref?0:clamp((P.curlPulse||0)-.009*P.nod-.49*P.ahoge+.039*beat-.14*P.squash,-.109,.108)
 for(const {o,pos,at,rest} of crestShapes){
   for(let i=0;i<pos.count;i++){
     const f=at.getY(i),u=f*f*(3-2*f),p=3*i
     pos.setXYZ(i,rest[p]-.41*u*wave,rest[p+1]+u*wave,rest[p+2]-.47*u*wave)
   }
   pos.needsUpdate=true
   if(o===crest)o.geometry.computeVertexNormals()
 }
}
const clip=node(head,.993,.321,.549)
clip.rotation.y=.804;clip.rotation.z=.027;clip.scale.x=1.193
star(clip,0,0,0,.406,true)
ball(clip,royal,.008,0,-.098,.092,.092,.151)
line(clip,gold,[[0,.012,-.011],[-.151,-.032,-.093],[-.215,-.043,-.13]],.017)
for(const k of sides){
 const p=node(clip,k===1?.242:-.211,-.117,.034)
 const a=k===1?.139:.128
 line(p,gold,[[-k*.039,.102,-.114],[0,.043,-.011],[0,-a,.012]],.009);star(p,0,-a,.018,k===1?.085:.119,true);pendants.push(p)
}
const drop=node(clip,.037,-.348,.001)
line(drop,gold,[[0,0,0],[.041,-.143,.009]],.007)
star(drop,.041,-.148,.016,.072,true);drop.scale.y=1.087
line(drop,gold,[[.041,-.148,.016],[.108,-.353,-.032],[.154,-.522,-.053]],.006)
star(drop,.154,-.522,-.053,.079,true).scale.y=1.25
pendants.push(drop)

// Hair, ears & tail are independent 3D meshes. The root-to-tip phase and
// follow-through below adapt KCFindstr's renderer/rig.js (vendor/LICENSE).
const plume=node(hips,0,-.026,-.093)
// The first four knots pass through the gap between the left bolster and
// the rear of the armrest, just above the seat. The distal tuft swings freely.
const wagPath=[[.004,.085,-.219,.055],[-.321,.061,-.314,.076],[-.659,.061,-.348,.093],[-.952,.039,-.371,.108],[-1.169,-.112,-.432,.137],[-1.412,-.262,-.604,.166],[-1.651,-.234,-.726,.219],[-1.774,-.037,-.734,.23],[-1.824,.139,-.658,.166],[-1.851,.319,-.641,.002]]
const fur=lock(plume,wagPath,['#3c377d','#4f4da3','#615acc','#7f6cd6','#aa85f3','#f699f7','#c98bed','#8680ef'],.93,[0,0,1],72)
const plumePile=[
  comb(fur,565,.051,.916,699,.057,.024,.009,.54),
  comb(fur,663,.501,.92,287,.08,.037,.014,.58),
  comb(fur,939,.565,.888,56,.094,.048,.016,.61),
  hairs(fur,19,6694,1932,'tail')
]
const brush=node(standing);brush.rotation.y=.829
const longTail=lock(brush,[[0,-.161,-.209,.062],[.079,-.274,-.349,.091],[.23,-.415,-.397,.114],[.461,-.622,-.346,.158],[.76,-.725,-.251,.201],[.969,-.713,-.203,.193],[1.135,-.603,-.15,.194],[1.179,-.436,-.179,.128],[1.157,-.329,-.158,.001]],['#3c377d','#4f4da3','#615acc','#7f6cd6','#ae8cf3','#f699f7','#ae86f2','#8680ef'],.93,[0,0,1],47)
const brushPile=[
  comb(longTail,878,.14,.868,410,.077,.028,.018,.47),
  comb(longTail,758,.403,.862,163,.089,.046,.021,.68),
  hairs(longTail,19,17983,1596,'tail')
]
const tufts=node(brush)
for(let i=0;i<4;i++){
 const h=i/3
 lock(tufts,[[.681,-.68,-.21,.001],[.88,-.711+h*.073,-.135,.093],[1.067,-.735+h*.194,-.054,.089],[1.194+h*.069,-.723+h*.219,-.062,.058],[1.329+.036*sin(h*5),-.669+h*.346,-.114,.002]],['#8673cd','#a684ed','#ba8ef2','#be92f7','#af86ea'],.75)
}
lock(tufts,[[.716,-.727,-.196,.004],[.852,-.823,-.092,.061],[1.035,-.844,-.034,.061],[1.201,-.789,-.032,.036],[1.272,-.743,-.057,.001]],['#846cd1','#9777e6','#ad8bee','#b692fa'])
lock(tufts,[[.877,-.654,-.196,.004],[.977,-.591,-.122,.057],[1.086,-.429,-.069,.064],[1.158,-.318,-.117,.044],[1.239,-.296,-.139,.001]],['#9f80e4','#b887fb','#ab8cf4','#8e7fe4'])
brush.scale.set(1.194,1.11,1.268);brush.position.set(.045,.113,-.037)
function movingLock(fur){
 const pos=fur.geometry.getAttribute('position'),along=fur.geometry.getAttribute('uv'),rest=pos.array.slice()
 return {fur,pos,along,rest}
}
const tails=[[fur,...plumePile].map(movingLock),[longTail,...brushPile].map(movingLock)]
function animateTail(P){
 tufts.rotation.z=clamp(.55*(P.tailAmp*sin(P.tailPhase-3.02)+P.tailBase+P.tailSpring),-.055,.095)
 for(const {fur,pos,along,rest} of tails[settings.reference?1:0]){
 for(let i=0;i<pos.count;i++){
  const u=along.getY(i),wave=P.tailAmp*sin(P.tailPhase-u*3.2)
  const a=(wave*.72+P.tailBase+P.tailSpring)*u*(.35+u*.65)
  const swinging=ramp((u-.365)/.635)
  const b=settings.reference?clamp(a*.55,-.055,.095):swinging*clamp(.228*a,-.193,.062)
  pos.setXYZ(i,rest[3*i]*cos(b)-rest[3*i+1]*sin(b),rest[3*i]*sin(b)+rest[3*i+1]*cos(b),rest[3*i+2]+(settings.reference?0:(P.tailArc||0)*swinging))
 }
 pos.needsUpdate=true;if(fur.material!==wispMat)fur.geometry.computeVertexNormals()
 }
}
// Deform only the flexible meshes. Each vertex is evaluated from its rest pose
// in seat coordinates every frame. There is no cumulative drift on seek or replay.
const dressHair=[]
head.traverse(o=>{
 if(!o.isMesh||o===skull)return
 for(let n=o;n&&n!==head;n=n.parent)if(devices.includes(n)||n===clip||n===cow||ears.some(([e])=>n===e)||n.userData.fringe&&n!==head)return
 // The bun cores share their original sphere with hands and hardware.
 // Give these soft parts their own vertices before shaping the contact patch.
 if(o.geometry===sphere)o.geometry=sphere.clone()
 const g=o.geometry,attr=g.attributes.position
 g.computeBoundingBox()
 const bounds=g.boundingBox.clone()
 dressHair.push({o,attr,bounds,rest:attr.array.slice(),deformed:false})
})
const toSeat=new T.Matrix4(),relative=new T.Matrix4(),bounds=new T.Box3()
function ramp(t){t=clamp(t);return t*t*(3-2*t)}
// Smooth, non-penetrating support with a finite falloff.
function floorAt(y,limit,span){
 const d=y-limit
 return d>span?y:d<-span?limit:limit+(span+d)*(span+d)/ (4*span)
}
function seatContact(ref){
 if(!ref){
   sc.updateMatrixWorld(true)
   toSeat.copy(chair.matrixWorld).invert()
 }
 const slope=Math.tan(back.rotation.x),z0=back.position.z+.342/cos(back.rotation.x)-back.position.y*slope
 for(const part of dressHair){
   const {o,attr,bounds:bb,rest}=part,xyz=attr.array
   if(!ref){
     relative.multiplyMatrices(toSeat,o.matrixWorld)
     bounds.copy(bb).applyMatrix4(relative)
   }
   if(ref||bounds.min.x>1.31||bounds.max.x< -1.31||
      (bounds.min.y>.66&&bounds.min.z>z0+slope*bounds.min.y+.31)){
     if(part.deformed){xyz.set(rest);attr.needsUpdate=true;part.deformed=false}
     continue
   }
   const m=relative.elements
   // Use only the inverse linear part to return a displacement to mesh space.
   const a=m[0],b=m[4],c=m[8],d=m[1],e=m[5],f=m[9],g=m[2],h=m[6],j=m[10]
   const det=1/(a*(e*j-f*h)-b*(d*j-f*g)+c*(d*h-e*g))
   const dy0=(c*h-b*j)*det,dy1=(a*j-c*g)*det,dy2=(b*g-a*h)*det
   const dz0=(b*f-c*e)*det,dz1=(c*d-a*f)*det,dz2=(a*e-b*d)*det
   for(let i=0;i<rest.length;i+=3){
     const X=rest[i],Y=rest[i+1],Z=rest[i+2]
     const x=abs(a*X+b*Y+c*Z+m[12]),y=d*X+e*Y+f*Z+m[13],z=g*X+h*Y+j*Z+m[14]
     const behind=z0+slope*y
     const w=1-ramp((x-.806)/.499)
     // A broad compression zone keeps individual ringlets from sticking
     // to a flat plane. Long side curls can hang free outside the armrest.
     let z2=z+w*(floorAt(z,behind,.307)-z)
     const arm=ramp((z2+.336)/.27)*ramp((.782-z2)/.221)*ramp((x-.358)/.224)
     // A small roll above the tail exit lifts only the neighbouring hem of hair.
     const tailSide=(a*X+b*Y+c*Z+m[12])<0 && x>.16 && x<1.43 && y<.821
     const lift=tailSide?.319*ramp((x-.16)/.30)*ramp((1.43-x)/.485)*ramp((.821-y)/.203)*ramp((.099-z2)/.182)*ramp((z2+.76)/.2):0
     const minY=.205+max(.242*arm,lift)+.042*cos(8.1*x+z2)*(.7-.46*arm)
     const y2=y+(1-ramp((x-.843)/(tailSide?.476:.303)))*(floorAt(y,minY,.198)-y)
     const dy=y2-y,dz=z2-z
     xyz[i]=X+dy0*dy+dz0*dz;xyz[i+1]=Y+dy1*dy+dz1*dz;xyz[i+2]=Z+dy2*dy+dz2*dz
   }
   attr.needsUpdate=true;part.deformed=true
   o.frustumCulled=false
 }
}
function frame(t,pose,vo,act,P){
 const ref=settings.reference
 model.rotation.y=settings.angle
 controller.visible=chair.visible=seated.visible=!ref;standing.visible=apron.visible=ref
 plume.visible=!ref
 mantle.scale.set(ref?.905:1.029,ref?.932:.826,ref?1.028:1.014)
 const follow=ref?0:clamp(P.follow??(-.017*(P.hairSwayL-P.hairSwayR)), -.27, .27)
 // Keep the roots pinned above the shoulder. The free ends respond to the
 // previous head direction, the brow and the cheek fan stay head-locked.
 const sweep=ref?0:clamp(.17*(P.hairLift-.22)+.0018*P.nod,-.05,.127)
 for(const [wave,k]of streamers){
   wave.rotation.y=PI/2+k*.82*follow
   wave.rotation.z=(ref?-.025:-.028+.014*sin(2.1*t+.44*k))+.73*sweep
   wave.rotation.x=.064+(ref?0:k*follow*.26)
   wave.scale.x=ref?1:.82
   wave.scale.y=ref?1:.897
 }
 for(const [drop,k]of fallsAtNeck){
   drop.rotation.x=(ref?.252:.177+sweep)+k*follow*.26
   drop.rotation.y=1.306+k*follow*.43
 }
 mantle.rotation.y=PI+follow*.41
 for (const b of backLocks){b.scale.y=ref?1:.825;b.scale.x=ref?1:.8}
 for (const [flow,k] of cascades){
   flow.scale.set(ref?1:.938,ref?1:.9,ref?.971:.683)
   flow.rotation.z=.024*k*sin(2.9*t)+P.hairLift*.072
   flow.rotation.y=k*follow*.66
   flow.rotation.x=ref?.066:.031+.52*sweep
 }
 devices.forEach(p=>p.visible=settings.headphones)

 const frameHalf=ref?(settings.zoom===2?.83:settings.zoom===3?.51:settings.zoom?1.466:2.078):2.154+.11*abs(sin(settings.angle))+.08*abs(sin(settings.angle*2))
 cam.left=-frameHalf;cam.right=cam.top=frameHalf;cam.bottom=-frameHalf
 const cy=ref?(settings.zoom===2?1.44:settings.zoom===3?1.303:settings.zoom?1.92:1.056):1.44
 const cx=ref?((settings.zoom===2?.41:settings.zoom===3?.59:-.163)*sin(settings.angle)):-.175*cos(settings.angle)-.261*sin(settings.angle)
 cam.position.set(cx,cy+(ref?.003:.305),8);cam.lookAt(cx,cy,0);cam.updateProjectionMatrix()
 const [idle,wow,joy,quiet]=pose,[lean,beat,tilt,yaw=.417,pitch=0]=act
 const [amp,rnd,stress,lag]=vo
 const f=sin(t*1.81),drift=sin(.971*t+.72)
 const surprise=max(P.startle,wow),blink=max(P.blink,clamp((joy-.42)*2.1)*(1-P.wink))
 const rise=-(P.bob+P.shiftY)*.00106
 hips.position.y=ref?.225:.355
 hips.rotation.y=ref?0:.705+.048*lean+.012*drift
 torso.rotation.x=.043*lean+.013*f-.018*beat-.042*P.pride
 torso.rotation.z=-.034*beat+.029*lean-P.lean*.72-P.rot*.32
 torso.position.set(P.shiftX*.002,.07+.009*P.breath+.017*beat+.01*stress+rise,0)
 // Scale the full head about its neck, keeping the approved jaw and eye placement.
 const ratio=clamp(settings.headRatio,.90,1)
 const height=ref?1.055:1.106
 torso.scale.set(1.046*(1-P.squash*.14),height*(1+.34*P.squash),1.018*(1-P.squash*.12))
 neck.scale.set(ratio/1.046,ratio/height,ratio/1.018)
 neck.position.y=ref?.668:.68
 standing.scale.x=1.04
 plume.rotation.y=chair.rotation.y-hips.rotation.y
 neck.rotation.order='YXZ'
 neck.rotation.y=ref?0:yaw-hips.rotation.y+.014*drift-.09*P.lookX
 neck.rotation.x=ref?0:pitch-.019-.019*f+stress*.032-beat*.046+P.nod*.007-P.pride*.051
 neck.rotation.z=ref?settings.roll||0:tilt+.014*drift+.011*f-P.head*.91+P.think*.059
 for(const [ear,k]of ears){
   const earPose=k===-1?P.earL:-P.earR
   ear.rotation.z=-.386-.878*earPose-.257*P.hot-.11*P.squint+.162*P.startle+.071*P.pride+.031*sin(4.1*t+k)
   ear.rotation.x=.215+.144*P.hot+.046*sin(2.9*t+k)+P.think*.144
 }
 for(const [fall,k] of cheekFalls){
    fall.rotation.x=ref?0:clamp(-pitch*.672+.012*P.hairLift,-.17,.144)
    fall.rotation.y=ref?0:clamp(k*follow*.4,-.12,.12)
    fall.rotation.z=ref?0:clamp(-.29*tilt*k+.012*(k<0?P.hairSwayL:P.hairSwayR),-.073,.073)
 }
 for(const [curl,k]of floaters){
  const lagging=k<0?P.hairSwayL:P.hairSwayR
  curl.rotation.y=.563+follow*k*.48
  curl.rotation.z=k*(.018+.026*sin(2.12*t+k)+.023*beat+lagging*.0074)-tilt*.26+.025*P.hairLift
  curl.rotation.x=ref?.175:.126-.029*sin(t*2.05)-pitch*.68+.032*lean+sweep*.74
 }
 for(const [strand,k,i]of tresses){
  strand.rotation.z=.048*sin(t*2.13+k+.44*i)+P.hairLift*.102+(k===1?P.hairSwayR:-P.hairSwayL)*.008
  strand.rotation.x=.031*sin(t*2.14+k+.35*i)-.066*P.squash+follow*k*.083
 }
 for(const p of pendants)p.rotation.z=-tilt*.84+.13*sin(t*4.1)+.34*beat+P.hairSwayL*.03
 cow.rotation.y=-.094+follow*.48
 cow.rotation.z=sin(3.1*t)*.038+.098*beat-tilt*.33-P.ahoge*.817
 curlBounce(P,beat,ref)
 for(const {tassel,k} of skirtPendants){
   tassel.rotation.set(-torso.rotation.x,0,-torso.rotation.z+.021*sin(t*2.83+.8*k))
 }
 gripPose(t,P,beat,lean,stress);animateTail(P)
 seatContact(ref)
 paint(amp,rnd,joy,surprise,blink,quiet,4+12*(P.gaze||0),P)
 draw()
}
return {frame,setDisplay}
}
