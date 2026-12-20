// Six-second silent acting study. Camera stays fixed; all motion is on the rig.
// Keyed in absolute time, so seeking and reverse playback have no temporal drift.
function seatedAt(actor, state, time, angle = 0) {
  const t=(time%6+6)%6, phase=t*Math.PI/3, D=Math.PI/180
  const {sin,cos,exp}=Math
  const limit=(x,b=1)=>Math.max(-b,Math.min(x,b))
  const ease=x=>x<=0?0:x>=1?1:x*x*x*(x*(x*6-15)+10)
  const rise=(x,a,b)=>ease((x-a)/(b-a))
  const hold=(x,a,b,c,d)=>rise(x,a,b)*(1-rise(x,c,d))
  const peak=(x,c,r)=>exp(-(((x-c)/r)**2))
  const side=x=>hold(x,.48,1.12,2.07,2.69)
  const look=x=>hold(x,2.03,2.73,4.53,5.15)
  const tip=x=>hold(x,2.85,3.33,4.03,4.69)
  const listen=side(t), audience=look(t), grin=hold(t,3.21,3.49,3.94,4.31)
  // Lift the chin to the screen. Let the eyes anticipate the look back.
  const turn=x=>30+41*side(x)-35*look(x)-3*tip(x)
    +1.5*peak(x,1.13,.128)-2.3*peak(x,2.72,.149)+1.7*peak(x,5.19,.13)
    +.55*sin(x*Math.PI*2/3)
  const yaw=turn(t), tilt=1.5+2*listen-9*tip(t)-2.7*peak(t,2.51,.21)+1.3*sin(phase)
  const nod=x=>peak(x,3.35,.14)-.56*peak(x,3.58,.19)+.29*peak(x,3.88,.17)
  const pitch=1-5.5*listen+1.5*audience+6.4*nod(t)+3.4*peak(t,4.74,.18)+1.17*sin(phase*2)
  const anticipation=limit((turn(t+.135)-yaw)*.089)
  const blink=Math.max(...[.56667,2.267,4.7].map(c=>peak(t,c,.069)))
  const wink=hold(t,3.32,3.45,3.78,3.95)
  // The chair and feet carry the weight. The shoulders follow more slowly than the head.
  const lean=.095+.35*side(t-.106)-.29*look(t-.095)
  const beat=.245*peak(t,1.03,.19)+.35*peak(t,2.61,.147)-.15*nod(t-.03)+.14*grin
  // Distinct first and second-order lags for the cheek locks and hanging curls.
  const follow=limit(D*(turn(t-.135)-yaw)*.79,.27)
  const backLag=limit(D*(turn(t-.245)-turn(t-.053))*.73,.36)
  const rebound=(start,strength,freq=16)=>{
    const dt=t-start
    return dt<=0||dt>.92?0:strength*exp(-4.97*dt)*sin(freq*dt)*(1-rise(dt,.73,.92))
  }
  const curlPulse=rebound(.895,.105)+rebound(2.48,-.145)+rebound(3.33,.132)+rebound(4.97,.102)
  const drag=rebound(1.09,.087,11)+rebound(2.65,-.162,11)+rebound(3.58,.069,11)+rebound(5.09,.105,11)
  const ear=x=>.213*peak(x,1.55,.081)-.068*peak(x,1.68,.086)+.166*peak(x,3.48,.112)
  const P={
    ...state,rot:0,lean:0,head:0,hot:0,think:0,shrug:0,squint:0,lookX:0,nod:0,
    shiftX:7.5*side(t-.088)-6.5*look(t-.104),shiftY:0,bob:9*nod(t-.036)-10*beat,
    blink,wink,breath:1.2*sin(phase*2),squash:-.018*nod(t),
    gaze:limit(anticipation-.3*audience-.2*listen),
    earL:ear(t)+.023*sin(phase*3),earR:ear(t-.113)*.52+.025*cos(phase*3),
    curlPulse,ahoge:.084*nod(t-.108)+.02*sin(phase*3),
    hairSwayL:10.2*backLag+10*drag+.57*sin(phase*2),
    hairSwayR:-9*backLag-12*drag+.43*cos(phase*2),
    hairLift:.28*nod(t-.142)+.11*beat+drag,follow,
    pride:.26*grin,startle:.32*peak(t,2.73,.19),kick:.08+.59*grin,
    tailAmp:.204+.074*grin,tailPhase:2*phase+.54*sin(phase*2),
    tailBase:-.132,tailArc:.1*sin(2*phase)+.067*look(t-.32),
    tailSpring:-.204*peak(t,1.32,.315)-.259*peak(t,3.15,.298)+.113*peak(t,3.69,.285)-.116*peak(t,5.29,.252)
  }
  actor.setDisplay({reference:false,angle:angle+7*D,headphones:true,roll:0,zoom:0})
  // The host adds a bilateral laugh blink above .42. Let only the wink drive closure.
  const joy=.40*grin, wow=P.startle
  actor.frame(1.67+.537*sin(phase*2),
    [1-wow-joy,wow,joy,.11*listen],[.427*grin,.14*grin,0,0],
    [lean,beat,tilt*D,yaw*D,pitch*D],P)
}
export { seatedAt }
