// SPDX-License-Identifier: MIT
import { createAvatar } from '../src/avatar.js'
const $=id=>document.getElementById(id)
const play=$('play'), voices=$('voice'), caption=$('spoken'), status=$('status')
const lines=await (await fetch('./lines.json')).json()
const avatar=createAvatar(document.querySelector('canvas'))
const speech=window.speechSynthesis
let current=0, run=0, active=false, cue, file, audioContext, record, samples
function refresh(){
 const old=voices.value
 const chinese=speech?.getVoices().filter(v=>/^(zh|cmn)/i.test(v.lang))||[]
 chinese.sort((a,b)=>Number(/xiaoyi|晓伊/i.test(b.name))-Number(/xiaoyi|晓伊/i.test(a.name)))
 voices.replaceChildren()
 if(lines[0].sound)voices.add(new Option('原试片录音','take'))
 for(const v of chinese)voices.add(new Option(v.name+(v.localService?' · 本机':' · 在线'),v.voiceURI))
 voices.add(new Option('仅看原口型节奏','mute'))
 if(Array.from(voices.options).some(o=>o.value===old))voices.value=old
 if(!active&&!file)info()
}
function info(){
 status.textContent=file?'已选 '+file.name:voices.value==='mute'?'无声试演，使用原录音的口型节奏。':voices.value==='take'?'试听原录音和同步口型。':'朗读使用设备语音，在线音色可能将这句示例发送给语音服务。'
}
function halt(){
 run++
 if(cue?.speech)speech.cancel()
 if(record){record.pause();record.removeAttribute('src');record.load();record=null}
 active=false;cue=null;caption.textContent=''
 play.textContent='播放这句'
}
function select(i){
 halt();current=i
 for(const [n,b] of Array.from($('lines').children).entries()) b.setAttribute('aria-pressed',String(i===n))
 if(file)URL.revokeObjectURL(file.url)
 file=null;voices.disabled=false
 info()
}
for(const [i,item] of lines.entries()){
 const b=document.createElement('button')
 b.textContent=item.line;b.dataset.no=String(i+1).padStart(2,'0')
 b.onclick=()=>select(i)
 $('lines').appendChild(b)
}
$('file').onchange=({target})=>{
 const choice=target.files[0]
 if(!choice)return
 select(current)
 file={url:URL.createObjectURL(choice),name:choice.name}
 target.value='';voices.disabled=true;info()
}
speech?.addEventListener('voiceschanged',refresh)
voices.onchange=()=>select(current)
play.onclick=async()=>{
 if(active){halt();info();return}
 const id=++run,item=lines[current]
 const done=()=>{if(id===run){halt();info()}}
 const fail=()=>{if(id===run){halt();status.textContent='音频无法播放，请换一个音色、本地录音或无声试演。'}}
 active=true;play.textContent='停止'
 try{
   if(file||voices.value==='take'){
     const player=record=new Audio(file?.url||item.sound)
     player.onended=done;player.onerror=fail
     if(file){
       audioContext??=new AudioContext()
       await audioContext.resume()
       if(id!==run)return
       const a=audioContext.createAnalyser()
       a.fftSize=2048
       samples=new Float32Array(a.fftSize)
       audioContext.createMediaElementSource(player).connect(a).connect(audioContext.destination)
       cue={a,item}
     }else cue={item}
     await player.play()
     if(id===run&&!file)caption.textContent=item.line
   }else if(voices.value==='mute'){
     caption.textContent=item.line;cue={start:performance.now(),item,done}
   }else{
     const u=new SpeechSynthesisUtterance(item.line)
     u.lang='zh-CN';u.rate=1.03;u.voice=speech.getVoices().find(v=>v.voiceURI===voices.value)||null
     cue={item,speech:u}
     u.onstart=()=>{if(id===run){cue.start=performance.now();caption.textContent=item.line}}
     u.onend=done;u.onerror=fail
     speech.speak(u)
     setTimeout(()=>{if(id===run&&!cue?.start)fail()},8000)
   }
 }catch{fail()}
}
function frame(ms){
 let mouth=0,round=0
 if(cue?.a){
   cue.a.getFloatTimeDomainData(samples)
   let energy=0,crossings=0
   for(let i=1;i<samples.length;i++){
     energy+=samples[i]*samples[i]
     if(samples[i]*samples[i-1]<0)crossings++
   }
   const target=Math.min(1,Math.max(0,Math.sqrt(energy/samples.length)-.005)**.63*3.9)
   mouth=cue.jaw=(cue.jaw||0)*.34+target*.66
   round=Math.max(0,1-crossings/135)*mouth
 }else if(cue&&(record||cue.start!==undefined)){
   const {item}=cue
   const t=record?record.currentTime:(ms-cue.start)/1000
   const pair=item.curve[Math.floor(t*item.hz)]
   if(pair){mouth=pair[0]/255;round=pair[1]/255}
   if(t>=item.duration&&cue.done)cue.done()
 }
 avatar.render(ms/1000,{mouth,round})
 requestAnimationFrame(frame)
}
refresh();select(0);play.disabled=false
requestAnimationFrame(frame)
window.addEventListener('pagehide',()=>{halt();if(file)URL.revokeObjectURL(file.url)})

