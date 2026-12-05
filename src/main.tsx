import React from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import App from './App'

type BoundaryState = { error: Error | null }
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
      return <main className="app-error" role="alert"><div><span>ORBIT · FOCUS CLOCK</span><h1>Your focus space hit a snag.</h1><p>The saved timer data is safe. Reload the page to try again.</p><button onClick={() => window.location.reload()}>Reload app</button></div></main>
    }
    return this.props.children
  }
}

const root = document.getElementById('root')!
createRoot(root).render(<React.StrictMode><AppErrorBoundary><App /></AppErrorBoundary></React.StrictMode>)
import './responsive.css'
import './rain.css'
import './theme.css'
