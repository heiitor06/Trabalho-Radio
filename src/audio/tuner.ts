import { touchFeedback } from '../lib/feedback'
import { motionAllowed } from '../lib/motion'
import { STATIONS, type StationId } from '../lib/stations'
import { lockedStation } from '../lib/tuning'
import { useRadio } from '../store/radioStore'
import { selectStation, setMuted } from './engine'

/**
 * Leva o ponteiro do dial até outra estação (botão giratório SINT). No caminho o
 * ponteiro passa entre as estações e o áudio silencia, como no arraste.
 */
export function sweepTo(target: StationId) {
  const state = useRadio.getState()
  if (state.dragging || (state.station === target && state.needleHz === STATIONS[target].carrier)) return
  const from = state.needleHz
  const goal = STATIONS[target].carrier
  touchFeedback()
  const finish = () => {
    useRadio.getState().set({ dragging: false, needleHz: goal })
    selectStation(target)
    setMuted(false)
  }
  if (!motionAllowed()) {
    finish()
    return
  }
  state.set({ dragging: true })
  const start = performance.now()
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / 420)
    const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
    const hz = from + (goal - from) * eased
    setMuted(lockedStation(hz) !== useRadio.getState().station)
    useRadio.getState().set({ needleHz: hz })
    if (t < 1) requestAnimationFrame(step)
    else finish()
  }
  requestAnimationFrame(step)
}
