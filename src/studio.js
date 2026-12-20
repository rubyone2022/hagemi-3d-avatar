// SPDX-License-Identifier: MIT
import { createAvatar, durations } from './avatar.js'

const $ = selector => document.querySelector(selector)
const canvas = $('#model'), slider = $('#time'), root = document.documentElement
const params = new URLSearchParams(location.search)
const overlay = root.classList.contains('overlay')
const language = navigator.language.startsWith('zh') ? 'zh' : 'en'
let lang = ['zh','en'].includes(params.get('lang')) ? params.get('lang') : language
const copy = {
  zh:{
    clip:'实机片段 · 第二口 ↗',
    studio:'三维主播',voice:'声音示例',overlay:'透明窗口 ↗',idle:'斜坐',glance:'回望',stand:'站姿',
    drag:'左右拖动旋转',reset:'复位',save:'保存透明 PNG',loading:'正在绘制造型…',
    error:'请在启用 WebGL 2 的浏览器中重新打开。',play:'播放',pause:'暂停',
    model:'拖动或用左右方向键旋转角色',time:'动画进度',day:'日光',night:'夜色',grid:'透明格'
  },
  en:{
    clip:'Gameplay · Second sip ↗',
    studio:'3D Avatar',voice:'Voice demo',overlay:'Overlay ↗',idle:'Seated',glance:'Glance',stand:'Stand',
    drag:'Drag to rotate',reset:'Reset',save:'Save PNG',loading:'Drawing the avatar…',
    error:'Use a browser with WebGL 2 enabled.',play:'Play',pause:'Pause',
    model:'Drag or use arrow keys to rotate the avatar',time:'Animation time',
    day:'Daylight',night:'Night',grid:'Transparency grid'
  }
}
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
const numeric = (name, fallback) => {
  const n = Number(params.get(name))
  return params.has(name) && Number.isFinite(n) ? n : fallback
}
const normalize = deg => ((deg % 360 + 540) % 360) - 180
const motionButtons = Array.from(document.querySelectorAll('[data-motion]'))
const skins = Array.from(document.querySelectorAll('[data-swatch]'))
let motion = Object.hasOwn(durations,params.get('motion')) ? params.get('motion') : 'idle'
let yaw = normalize(numeric('yaw', 0))
let seconds = clamp(numeric('t', 0), 0, durations[motion])
let paused = numeric('paused', matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0) === 1
let last = null, pending = false, dirty = true, actor, drag, voice
const size = clamp(Math.round(numeric('size',overlay ? 720 : 900)), 256, 1536)
canvas.width = canvas.height = size

function refresh() {
  const text = copy[lang]
  root.lang = lang === 'zh' ? 'zh-Hans' : 'en'
  document.title = 'Hagemi · ' + text.studio
  $('#language').textContent = lang === 'zh' ? 'EN' : '中文'
  $('#language').lang = lang === 'zh' ? 'en' : 'zh-Hans'
  canvas.setAttribute('aria-label', text.model)
  slider.setAttribute('aria-label', text.time)
  for (const el of document.querySelectorAll('[data-i]')) el.textContent = text[el.dataset.i]
  for (const b of motionButtons) b.setAttribute('aria-pressed', String(b.dataset.motion === motion))
  for (const b of skins) b.setAttribute('aria-label', text[b.dataset.swatch])
  slider.max = durations[motion]
  $('#play').dataset.paused = paused
  $('#play').setAttribute('aria-label', paused ? text.play : text.pause)
  $('#overlay').href = '?' + new URLSearchParams({overlay:'1', motion, yaw: String(Math.round(yaw)), paused: paused ? '1' : '0', t:String(paused ? seconds : 0)})
  $('#degrees').textContent = Math.round(yaw) + '°'
}

function queue(force = false) {
  dirty ||= force
  if (pending || document.hidden || !actor || (paused && !dirty)) return
  pending = true
  requestAnimationFrame(draw)
}
function draw(now) {
  pending = false
  if (document.hidden) return
  if (!dirty && last !== null && now - last < 31) return queue()
  if (!paused && last !== null) seconds = (seconds + (now-last)/1000) % durations[motion]
  last = paused ? null : now
  dirty = false
  actor.render(seconds, { motion, yaw, ...voice })
  if (!overlay) {
    slider.value = seconds
    $('#clock').textContent = seconds.toFixed(2) + ' / ' + durations[motion].toFixed(2)
  }
  $('#status').hidden = true
  queue()
}
function update() {
  last = null
  refresh()
  queue(true)
}
function rotate(degrees) {
  yaw = normalize(degrees)
  refresh()
  queue(true)
}

if (overlay) {
  canvas.tabIndex = -1
} else {
  $('#language').onclick = () => { lang = lang === 'en' ? 'zh' : 'en'; refresh() }
  $('#reset').onclick = () => rotate(0)
  $('#play').onclick = () => { paused = !paused; update() }
  slider.oninput = () => { seconds = slider.valueAsNumber; paused = true; update() }
  $('#save').onclick = () => {
    const link = document.createElement('a')
    link.download = 'avatar-' + motion + '-' + Math.round(seconds * 1000) + '.png'
    link.href = canvas.toDataURL('image/png')
    link.click()
  }
  for (const b of motionButtons) b.onclick = () => {
    motion = b.dataset.motion
    seconds = yaw = 0
    update()
  }
  for (const b of skins) b.onclick = () => {
    root.dataset.skin = b.dataset.swatch
    for (const el of skins) el.setAttribute('aria-pressed', String(b === el))
  }
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { yaw, start: e.clientX, pointer: e.pointerId }
  }
  canvas.onpointermove = e => {
    if (drag?.pointer === e.pointerId) rotate(drag.yaw + 300*(e.clientX-drag.start)/canvas.clientWidth)
  }
  canvas.onlostpointercapture = () => { drag = null }
  canvas.ondblclick = () => rotate(0)
  canvas.onkeydown = e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      rotate(yaw + (e.key === 'ArrowRight' ? 1 : -1)*(e.shiftKey ? 15 : 1))
    }
    if (e.key === 'Home') rotate(0)
    if (e.key === ' ') { e.preventDefault(); if (!e.repeat) $('#play').click() }
  }
}

document.addEventListener('visibilitychange', () => { last = null; queue(true) })
refresh()
try {
  actor = createAvatar(canvas)
  window.avatarPreview = Object.freeze({
    setVoice(value) {
      if (value != null && (!Number.isFinite(value.mouth) ||
          (value.round !== undefined && !Number.isFinite(value.round))))
        throw new TypeError('Expected {mouth, round?} or null')
      voice = value == null ? undefined : { mouth:value.mouth, round:value.round ?? 0 }
      queue(true)
    }
  })
  queue(true)
} catch (error) {
  $('#status').firstElementChild.dataset.i = 'error'
  refresh()
  console.error(error)
}
