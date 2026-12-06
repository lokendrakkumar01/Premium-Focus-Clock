import React from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import App from './App'

type BoundaryState = { error: Error | null }
const validModes = ['pomodoro', 'deep', 'custom', 'stopwatch', 'clock']
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === 'object' && !Array.isArray(value))

/** Reset only timer runtime fields while keeping safe preferences and session history. */
function repairSavedState() {
  const key = 'orbit-study-state'
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) || '{}')
    const saved = isRecord(parsed) ? parsed : {}
    const mode = validModes.includes(String(saved.mode)) ? String(saved.mode) : 'pomodoro'
    const custom = typeof saved.custom === 'number' && Number.isFinite(saved.custom) ? Math.max(1, Math.min(359999, Math.floor(saved.custom))) : 1500
    const history = Array.isArray(saved.history) ? saved.history.filter((value) => {
      if (!isRecord(value)) return false
      return Number.isSafeInteger(value.id) && typeof value.date === 'string' && !Number.isNaN(Date.parse(value.date)) &&
        typeof value.label === 'string' && typeof value.seconds === 'number' && Number.isFinite(value.seconds) && value.seconds >= 0 &&
        validModes.includes(String(value.mode))
    }).slice(0, 100) : []
    const goal = typeof saved.goal === 'number' && Number.isFinite(saved.goal) ? Math.max(1, Math.min(16, Math.floor(saved.goal))) : 4
    const timerSize = typeof saved.timerSize === 'number' && Number.isFinite(saved.timerSize) ? Math.max(60, Math.min(120, Math.floor(saved.timerSize))) : 96
    const timerFont = ['DM Mono', 'Manrope', 'DM Sans'].includes(String(saved.timerFont)) ? saved.timerFont : 'DM Mono'
    const focusDuration = mode === 'deep' ? 3000 : mode === 'custom' ? custom : mode === 'stopwatch' || mode === 'clock' ? 0 : 1500
    localStorage.setItem(key, JSON.stringify({
      mode, returnMode: mode === 'clock' ? 'pomodoro' : mode, status: 'ready', remaining: focusDuration,
      startedAt: null, deadline: null, pausedAt: null, phase: 'focus', custom, goal,
      muted: saved.muted === true, ambient: false, keepAwake: saved.keepAwake === true, timerSize, timerFont, history,
    }))
  } catch {
    try { localStorage.removeItem(key) } catch { /* Storage may be disabled in this browser. */ }
  }
  window.location.replace(window.location.href)
}

class AppErrorBoundary extends React.Component<React.PropsWithChildren, BoundaryState> {
  state: BoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error('Orbit failed while rendering', error)
  }

  render() {
    if (this.state.error) {
      return <main className="app-error" role="alert"><div><span>ORBIT · FOCUS CLOCK</span><h1>Your focus space hit a snag.</h1><p>Your history and goals are kept. Repair the timer state to reopen your focus space.</p><button onClick={repairSavedState}>Repair timer &amp; reopen</button><details><summary>Technical details</summary><code>{this.state.error.message}</code></details></div></main>
    }
    return this.props.children
  }
}

const root = document.getElementById('root')!
createRoot(root).render(<React.StrictMode><AppErrorBoundary><App /></AppErrorBoundary></React.StrictMode>)
import './responsive.css'
import './rain.css'
import './theme.css'
