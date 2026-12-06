import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { PictureInPicture2, X } from 'lucide-react'

type PipWindowApi = { requestWindow(options?: { width?: number; height?: number }): Promise<Window> }
type FloatingTimerProps = {
  time: string
  label: string
  status: string
  postureSummary: string
  onToggle: () => void
  onReset: () => void
  onNotice: (message: string) => void
}

export default function FloatingTimer({ time, label, status, postureSummary, onToggle, onReset, onNotice }: FloatingTimerProps) {
  const [pipWindow, setPipWindow] = useState<Window | null>(null)
  const [pipRoot, setPipRoot] = useState<HTMLElement | null>(null)
  const [videoPip, setVideoPip] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height)
    gradient.addColorStop(0, '#0f172a')
    gradient.addColorStop(1, '#1e293b')
    context.fillStyle = gradient
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#a7f3d0'
    context.font = '600 22px system-ui, sans-serif'
    context.fillText(`${label} · ${status}`, 42, 65)
    context.fillStyle = '#f8fafc'
    context.font = '500 112px ui-monospace, monospace'
    context.fillText(time, 42, 190)
    const track = streamRef.current?.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined
    track?.requestFrame?.()
  }, [label, status, time])

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null
  }, [])

  const openDocumentPictureInPicture = async (api: PipWindowApi) => {
    const child = await api.requestWindow({ width: 380, height: 210 })
    const doc = child.document
    doc.title = 'Orbit · Floating timer'
    doc.documentElement.style.colorScheme = 'dark'
    document.querySelectorAll('link[rel="stylesheet"],style').forEach(node => {
      doc.head.appendChild(node.cloneNode(true))
    })
    const style = doc.createElement('style')
    style.textContent = `html,body,#orbit-float-root{width:100%;height:100%;margin:0;overflow:hidden;background:#0f172a;color:#f8fafc}body{font-family:system-ui,sans-serif}.orbit-float{height:100%;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;padding:18px 20px;background:radial-gradient(ellipse at 50% 0%,#f59e0b24,transparent 72%),linear-gradient(145deg,#111c30,#0f172a);border:1px solid #ffffff20;border-radius:16px}.orbit-float-head{display:flex;align-items:center;justify-content:space-between;color:#a7f3d0;font:600 11px system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase}.orbit-float-head button,.orbit-float-actions button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:38px;padding:0 13px;border:1px solid #ffffff22;border-radius:9px;background:#ffffff0b;color:#e2e8f0;font:600 12px system-ui,sans-serif;cursor:pointer}.orbit-float-time{align-self:center;color:#f8fafc;font:500 clamp(48px,17vw,82px)/1 ui-monospace,SFMono-Regular,monospace;letter-spacing:-.07em;text-shadow:0 0 24px #f59e0b45;white-space:nowrap}.orbit-float-actions{display:flex;align-items:center;justify-content:center;gap:10px}.orbit-float-actions button:first-child{background:#059669;color:#fff;border-color:#34d39966}.orbit-float-actions button svg{width:15px;height:15px}`
    doc.head.appendChild(style)
    const root = doc.createElement('div')
    root.id = 'orbit-float-root'
    doc.body.replaceChildren(root)
    child.addEventListener('pagehide', () => { setPipWindow(null); setPipRoot(null) }, { once: true })
    setPipRoot(root)
    setPipWindow(child)
  }

  const openVideoPictureInPicture = async () => {
    const canvas = canvasRef.current
    const video = videoRef.current
    if (!canvas || !video || typeof canvas.captureStream !== 'function' || typeof video.requestPictureInPicture !== 'function') {
      onNotice('Floating timer is not supported here. Keep Orbit open or add it to your home screen.')
      return
    }
    try {
      const stream = canvas.captureStream(1)
      streamRef.current = stream
      video.srcObject = stream
      await video.play()
      await video.requestPictureInPicture()
      setVideoPip(true)
      video.addEventListener('leavepictureinpicture', () => {
        stream.getTracks().forEach(track => track.stop())
        streamRef.current = null
        video.srcObject = null
        setVideoPip(false)
      }, { once: true })
    } catch {
      streamRef.current?.getTracks().forEach(track => track.stop())
      streamRef.current = null
      video.srcObject = null
      onNotice('This browser could not open the floating timer. Try Chrome or Edge, or keep Orbit open.')
    }
  }

  const openFloatingTimer = async () => {
    if (pipWindow) { pipWindow.close(); setPipWindow(null); setPipRoot(null); return }
    if (videoPip && videoRef.current && document.pictureInPictureElement) {
      await document.exitPictureInPicture()
      return
    }
    try {
      const api = (window as Window & { documentPictureInPicture?: PipWindowApi }).documentPictureInPicture
      if (api) await openDocumentPictureInPicture(api)
      else await openVideoPictureInPicture()
    } catch {
      onNotice('Floating timer could not open in this browser window.')
    }
  }

  const closePip = () => {
    if (pipWindow) { pipWindow.close(); setPipWindow(null); setPipRoot(null) }
    else if (videoPip && document.pictureInPictureElement) void document.exitPictureInPicture()
  }

  return <>
    <button className="fullscreen-btn float-timer-button" onClick={openFloatingTimer} aria-label={pipWindow || videoPip ? 'Close floating timer' : 'Keep timer in floating window'} title="Keep the timer visible over other windows">
      {pipWindow || videoPip ? <X size={14}/> : <PictureInPicture2 size={14}/>}<span>{pipWindow || videoPip ? 'Close timer' : 'Keep on top'}</span>
    </button>
    <canvas ref={canvasRef} width={900} height={250} className="floating-timer-canvas" aria-hidden="true"/>
    <video ref={videoRef} className="floating-timer-video" muted playsInline aria-hidden="true"/>
    {pipWindow && pipRoot && createPortal(<div className="orbit-float">
      <div className="orbit-float-head"><span>{label} · {status}</span><button onClick={closePip} aria-label="Close floating timer"><X/></button></div>
      <div className="orbit-float-time">{time}</div>
      <div className="orbit-float-posture">{postureSummary}</div>
      <div className="orbit-float-actions"><button onClick={onToggle}>{status === 'Running' ? 'Pause' : status === 'Paused' ? 'Resume' : 'Start'}</button><button onClick={onReset}>Reset</button></div>
    </div>, pipRoot)}
  </>
}
