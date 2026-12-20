// One 12 s actor study. The seated angle supplied by the page moves the camera,
// independent of the head turns. The motion is sampled identically in the MP4.
function seatedAt(actor,state,t,angle){
 const D=Math.PI/180,pi=Math.PI,{sin,cos,exp}=Math,u=(t%12+12)%12,phase=u*pi/6
 const ease=x=>x<=0?0:x>=1?1:x*x*x*(x*(x*6-15)+10)
 const g=(x,m,s)=>exp(-(((x-m)/s)**2))
 const hold=(x,a,b,c,d)=>ease((x-a)/(b-a))*(1-ease((x-c)/(d-c)))
 const lookAway=x=>hold(x,.81,1.67,2.39,3.52)
 const glance=x=>hold(x,3.85,4.61,5.61,6.68)
 const stop=x=>hold(x,6.69,7.43,7.78,8.54)
 const nod=x=>g(x,7.51,.24)+.48*g(x,8.1,.246)
 const turn=x=>30-31*lookAway(x)+14.4*glance(x)-14*stop(x)+14*hold(x,8.48,9.32,10.48,11.66)+1.15*sin(x*pi/2)
 const yaw=turn(u),follow=D*(turn(u-.192)-yaw)
 const blink=Math.max(...[.946,3.298,5.105,7.44,8.128,10.94].map(x=>g(u,x,.073)))
 const attention=glance(u),laugh=hold(u,6.87,7.24,8.04,8.66)
 const beat=.205*nod(u)+.19*attention+.04*sin(4*phase)
 const tilt=D*(1.8*sin(phase*3)-7*lookAway(u)+5.9*glance(u)-2.6*nod(u)+1.4)
 const pitch=D*(2+4.2*sin(phase*2)-3.4*lookAway(u)+7.4*nod(u)+3*attention-4*hold(u,8.6,9.36,9.84,10.78))
 const spring=(start,strength)=>{const d=u-start;return d<=0?0:strength*exp(-4.16*d)*sin(16*d)}
 const curlPulse=spring(1.52,.101)+spring(3.28,-.084)+spring(4.54,.136)+spring(6.3,-.084)+spring(7.44,.133)+spring(8.04,.088)+spring(9.24,.095)+spring(10.74,-.087)
 const P={...state,curlPulse,head:0,rot:0,lean:0,earL:.026*sin(phase*4)+.21*g(u,2.27,.122)-.076*g(u,2.43,.14),earR:.031*sin(phase*4+.63)+.17*g(u,5.43,.121),
  ahoge:.038*sin(phase*4)+.122*nod(u-.13),breath:.94*sin(phase*3),hot:0,pride:0,shiftY:0,bob:0,shiftX:0,
  hairSwayL:1.32*sin(phase*3)+8*follow,hairSwayR:1.21*cos(phase*3)-9*follow,hairLift:.17*nod(u-.11),
  squash:.034*nod(u),think:0,shrug:0,wink:0,blink,squint:0,startle:.49*attention,lookX:0,follow,
  nod:0,kick:.2+.51*laugh,tailAmp:.38,tailBase:-.22,tailSpring:-.28*laugh,tailPhase:phase*4+.37*sin(3*phase),tailArc:.177*sin(phase*3)+.057*cos(phase*6)}
 actor.setDisplay({reference:false,angle,headphones:true,roll:0,zoom:0})
 const line=D*(turn(u+.158)-yaw)
 P.gaze=Math.max(-1,Math.min(1,line*6))
 actor.frame(1.62+sin(phase*2)*.626,[1-attention,attention*.62,laugh,0],[.28*laugh+.083*attention,attention*.46,.02*nod(u),0],[.078+.32*attention+.148*nod(u),beat,tilt,yaw*D,pitch],P)
}

export { seatedAt }
