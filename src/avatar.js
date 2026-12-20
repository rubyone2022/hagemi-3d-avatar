// SPDX-License-Identifier: MIT
// Character art, its procedural model and motion studies in ../avatar/
// are separate works under CC BY-NC-SA 4.0. See NOTICE.md.
import { build } from '../avatar/host.js'
import { seatedAt as idle } from '../avatar/pose.js'
import { seatedAt as glance } from '../avatar/reaction.js'

const rest = Object.freeze({
  rot: -0.0009, squash: 0, bob: 3.7163, shiftX: 0, shiftY: -2.7997,
  lean: -0.0004, head: 0, nod: 0, lookX: 0, earL: -0.06, earR: 0.06,
  ahoge: -0.0043, hairSwayL: 0.3258, hairSwayR: 0.3844, hairLift: 0.22,
  tailBase: 0, tailAmp: 0.18, tailSpring: -0.0064, tailPhase: 2.443,
  kick: 0.42, breath: 1.5193, blink: 0, think: 0, shrug: 0,
  squint: 0, wink: 0, startle: 0, hot: 0, pride: 0
})

export const durations = Object.freeze({ idle: 12, glance: 6, stand: 6 })
const unit = x => Math.max(0, Math.min(1, x))

function stand(actor, state, t, angle) {
  const phase = (t % 6 + 6) % 6
  const pulse = center => Math.exp(-(((phase - center) / 0.07) ** 2))
  actor.setDisplay({ reference: true, angle, roll: 0, zoom: 0, headphones: false })
  actor.frame(1.52, [1,0,0,0], [0,0,0,0], [0,0,0,0,0], {
    ...state, blink: Math.max(pulse(1.2), pulse(4.35))
  })
}
const takes = { idle, glance, stand }

/**
 * Create one renderer per square canvas. Use a single caller-owned clock.
 * render() evaluates a pose at an absolute time. No timer or audio capture.
 * Omitting an override restores the motion's authored value for that frame.
 */
export function createAvatar(canvas) {
  if (!(canvas instanceof HTMLCanvasElement) || canvas.width !== canvas.height || !canvas.width)
    throw new TypeError('Expected a square HTML canvas with a nonzero size')
  const rig = build(canvas)

  function render(seconds, options = {}) {
    const { motion = 'idle', yaw = 0, headphones } = options
    if (!Number.isFinite(seconds) || !Number.isFinite(yaw))
      throw new TypeError('Time and yaw must be finite numbers')
    if (!Object.hasOwn(takes, motion)) throw new RangeError('Unknown motion')
    if (headphones !== undefined && typeof headphones !== 'boolean')
      throw new TypeError('headphones must be a boolean')
    const { mouth, round, blink, wink, gaze } = options
    for (const value of [mouth, round, blink, wink, gaze]) {
      if (value !== undefined && !Number.isFinite(value))
        throw new TypeError('Expression values must be finite numbers')
    }
    const controls = {
      setDisplay(view) {
        rig.setDisplay({ ...view, headphones: headphones ?? view.headphones })
      },
      frame(t, pose, voice, body, state) {
        if (mouth !== undefined) voice[0] = unit(mouth)
        if (round !== undefined) voice[1] = unit(round)
        if (blink !== undefined) state.blink = unit(blink)
        if (wink !== undefined) state.wink = unit(wink)
        if (gaze !== undefined) state.gaze = Math.max(-1, Math.min(1, gaze))
        rig.frame(t, pose, voice, body, state)
      }
    }
    takes[motion](controls, rest, seconds, (yaw % 360) * Math.PI / 180)
  }
  return Object.freeze({ render })
}
