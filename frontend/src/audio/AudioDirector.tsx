import { useEffect, useRef } from 'react'
import * as Tone from 'tone'
import { useStore } from '../store/store'

// Procedural command-center sound design: ambient room tone, per-severity dispatch
// blips, on-scene chimes, and a code-blue alert. Armed on first user gesture (the
// sound toggle), per the browser autoplay policy.
export default function AudioDirector() {
  const soundOn = useStore((s) => s.soundOn)
  const eventSeq = useStore((s) => s.eventSeq)
  const inst = useRef<any>(null)
  const started = useRef(false)
  const lastSeq = useRef(-1)

  useEffect(() => {
    let cancelled = false
    if (!soundOn) {
      if (inst.current) {
        inst.current.drone.volume.rampTo(-Infinity, 0.5)
        inst.current.noise.volume.rampTo(-Infinity, 0.5)
      }
      return
    }
    ;(async () => {
      try {
        await Tone.start()
        if (cancelled) return
        if (!started.current) {
          started.current = true
          const verb = new Tone.Reverb({ decay: 5, wet: 0.22 }).toDestination()
          const blip = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: 'triangle' },
            envelope: { attack: 0.001, decay: 0.16, sustain: 0, release: 0.12 },
            volume: -15,
          }).connect(verb)
          const confirm = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: 'sine' },
            envelope: { attack: 0.002, decay: 0.1, sustain: 0, release: 0.06 },
            volume: -19,
          }).connect(verb)
          const ding = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: 'sine' },
            envelope: { attack: 0.001, decay: 0.3, sustain: 0, release: 0.2 },
            volume: -20,
          }).connect(verb)
          const alert = new Tone.FMSynth({ volume: -10 }).connect(verb)
          const drone = new Tone.Oscillator({ frequency: 54, type: 'sine', volume: -32 })
            .connect(new Tone.Filter(260, 'lowpass').toDestination())
            .start()
          const noise = new Tone.Noise({ type: 'pink', volume: -46 })
            .connect(new Tone.Filter(520, 'lowpass').toDestination())
            .start()
          drone.volume.value = -90
          noise.volume.value = -90
          drone.volume.rampTo(-32, 1.5)
          noise.volume.rampTo(-46, 1.5)
          inst.current = { blip, confirm, ding, alert, drone, noise }
        } else {
          inst.current.drone.volume.rampTo(-32, 1.0)
          inst.current.noise.volume.rampTo(-46, 1.0)
        }
      } catch {
        /* audio unavailable — silent */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [soundOn])

  useEffect(() => {
    if (!soundOn || !started.current || !inst.current) return
    if (eventSeq === lastSeq.current) return
    lastSeq.current = eventSeq
    const st = useStore.getState().state
    if (!st) return
    const PITCH: Record<string, string> = {
      ECHO: 'C6', DELTA: 'A5', CHARLIE: 'F5', BRAVO: 'D5', ALPHA: 'A4', OMEGA: 'F4',
    }
    try {
      const t0 = Tone.now()
      let off = 0
      let count = 0
      for (const e of st.events) {
        if (count++ > 10) break
        if (e.event === 'call_new') {
          inst.current.blip.triggerAttackRelease(PITCH[e.level || 'OMEGA'], '16n', t0 + off)
          off += 0.05
          if (e.level === 'ECHO') inst.current.alert.triggerAttackRelease('C3', '8n', t0 + off)
        } else if (e.event === 'dispatch') {
          inst.current.confirm.triggerAttackRelease('G5', '32n', t0 + off)
          off += 0.035
        } else if (e.event === 'onscene') {
          inst.current.ding.triggerAttackRelease('C6', '16n', t0 + off)
          off += 0.035
        } else if (e.event === 'timeout') {
          inst.current.alert.triggerAttackRelease('C2', '4n', t0 + off)
          off += 0.05
        }
      }
    } catch {
      /* ignore audio scheduling hiccups */
    }
  }, [eventSeq, soundOn])

  return null
}
