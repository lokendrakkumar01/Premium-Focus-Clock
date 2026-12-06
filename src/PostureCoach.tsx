import { useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, Check, CircleHelp, ShieldCheck, X } from 'lucide-react'
import type { PoseLandmarker } from '@mediapipe/tasks-vision'

type CoachState = 'idle' | 'loading' | 'active' | 'error'
type Cue = 'Waiting' | 'In view' | 'Good' | 'Adjust'
type Cues = { neck: Cue; shoulders: Cue; torso: Cue; movement: Cue }
const waitingCues: Cues = { neck: 'Waiting', shoulders: 'Waiting', torso: 'Waiting', movement: 'Waiting' }

/** Pose cues are calculated on-device; camera frames are never stored or sent. */
export default function PostureCoach({ compact = false, fullscreen = false, onSummary }: { compact?: boolean; fullscreen?: boolean; onSummary?: (summary: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const landmarkerRef = useRef<PoseLandmarker | null>(null)
  const frameRef = useRef(0)
  const aliveRef = useRef(true)
  const attemptRef = useRef(0)
  const headAnchorRef = useRef<number | null>(null)
  const [state, setState] = useState<CoachState>('idle')
  const [feedback, setFeedback] = useState('Set your phone or webcam at your side or in front to begin.')
  const [error, setError] = useState('')
  const [cues, setCues] = useState<Cues>(waitingCues)

  const releaseCamera = () => {
    cancelAnimationFrame(frameRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    landmarkerRef.current?.close()
    landmarkerRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }

  const stop = () => {
    aliveRef.current = false
    attemptRef.current += 1
    releaseCamera()
    setState('idle')
    setCues(waitingCues)
    setFeedback('Camera is off. Your posture check stays private.')
    onSummary?.('Posture coach off')
  }

  useEffect(() => () => {
    aliveRef.current = false
    releaseCamera()
  }, [])

  const start = async () => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError('Camera access needs a secure HTTPS connection and a supported browser.')
      setState('error')
      return
    }
    setError('')
    setState('loading')
    const attempt = ++attemptRef.current
    setCues(waitingCues)
    headAnchorRef.current = null
    setFeedback('Starting the private, on-device posture check…')
    aliveRef.current = true
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      })
      if (!aliveRef.current || attempt !== attemptRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      streamRef.current = stream
      const video = videoRef.current
      if (!video) throw new Error('The camera preview is unavailable. Please try again.')
      video.srcObject = stream
      await video.play()

      const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision')
      const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm')
      const landmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: '/mediapipe/pose_landmarker_lite.task' },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.55,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      })
      if (!aliveRef.current || attempt !== attemptRef.current) {
        landmarker.close()
        return
      }
      landmarkerRef.current = landmarker
      setState('active')
      setFeedback('Keep your head, both shoulders, and upper torso visible for live cues.')

      let previousVideoTime = -1
      let lastInference = 0
      let lastCueKey = ''
      let lastCueUpdate = 0
      const detect = (timestamp: number) => {
        if (!aliveRef.current) return
        const currentVideo = videoRef.current
        const detector = landmarkerRef.current
        if (currentVideo && detector && currentVideo.readyState >= 2 && currentVideo.currentTime !== previousVideoTime && timestamp - lastInference >= 220) {
          previousVideoTime = currentVideo.currentTime
          lastInference = timestamp
          try {
            const points = detector.detectForVideo(currentVideo, timestamp).landmarks[0]
            if (!points || !points[7] || !points[8] || !points[11] || !points[12] || !points[23] || !points[24]) {
              setCues({ neck: 'In view', shoulders: 'In view', torso: 'In view', movement: 'In view' })
              setFeedback('Move back into view so your head and upper body can be checked.')
              onSummary?.('Move into camera view for posture cues')
            } else {
              const left = { ear: points[7], shoulder: points[11], hip: points[23] }
              const right = { ear: points[8], shoulder: points[12], hip: points[24] }
              const visibility = (p: typeof left) => Math.min(p.ear.visibility ?? 1, p.shoulder.visibility ?? 1, p.hip.visibility ?? 1)
              const side = visibility(left) >= visibility(right) ? left : right
              const w = currentVideo.videoWidth
              const h = currentVideo.videoHeight
              const shoulderWidth = Math.abs(left.shoulder.x - right.shoulder.x) * w
              const torsoHeight = Math.abs(((left.hip.y + right.hip.y) - (left.shoulder.y + right.shoulder.y)) / 2) * h
              const frontView = shoulderWidth / Math.max(torsoHeight, 1) > 0.72
              const shouldersVisible = Math.min(left.shoulder.visibility ?? 1, right.shoulder.visibility ?? 1) >= 0.35
              const hipsVisible = Math.min(left.hip.visibility ?? 1, right.hip.visibility ?? 1) >= 0.3
              const earVisible = (side.ear.visibility ?? 1) >= 0.35
              const neckOffset = frontView
                ? Math.abs(((left.ear.x + right.ear.x) - (left.shoulder.x + right.shoulder.x)) / 2) * w / Math.max(torsoHeight, 1)
                : Math.abs(side.ear.x - side.shoulder.x) * w / Math.max(torsoHeight, 1)
              const shoulderTilt = Math.abs(left.shoulder.y - right.shoulder.y) * h / Math.max(shoulderWidth, 1)
              const shoulderMidX = (left.shoulder.x + right.shoulder.x) / 2
              const hipMidX = (left.hip.x + right.hip.x) / 2
              const torsoLean = Math.abs(shoulderMidX - hipMidX) * w / Math.max(torsoHeight, 1)
              const headCenter = (side.ear.x + side.shoulder.x) / 2
              const headDrift = headAnchorRef.current === null ? 0 : Math.abs(headCenter - headAnchorRef.current) * w / Math.max(torsoHeight, 1)
              headAnchorRef.current = headAnchorRef.current === null ? headCenter : headAnchorRef.current * .88 + headCenter * .12
              const nextCues: Cues = {
                neck: earVisible && torsoHeight >= h * 0.12 ? neckOffset < 0.3 ? 'Good' : 'Adjust' : 'In view',
                shoulders: shouldersVisible && shoulderWidth >= w * 0.035 ? shoulderTilt < 0.13 ? 'Good' : 'Adjust' : 'In view',
                torso: shouldersVisible && hipsVisible && torsoHeight >= h * 0.12 ? torsoLean < 0.28 ? 'Good' : 'Adjust' : 'In view',
                movement: headDrift < .12 ? 'Good' : 'Adjust',
              }
              const key = `${nextCues.neck}-${nextCues.shoulders}-${nextCues.torso}-${nextCues.movement}`
              if (key !== lastCueKey || timestamp - lastCueUpdate > 1100) {
                lastCueKey = key
                lastCueUpdate = timestamp
                setCues(nextCues)
                onSummary?.(`Neck ${nextCues.neck.toLowerCase()} · shoulders ${nextCues.shoulders.toLowerCase()} · torso ${nextCues.torso.toLowerCase()} · movement ${nextCues.movement === 'Good' ? 'steady' : 'high'}`)
                if (Object.values(nextCues).includes('In view')) setFeedback('Move back or adjust the camera so your head, shoulders, and upper torso are visible.')
                else if (nextCues.neck === 'Adjust') setFeedback('Bring your head back over your shoulders and sit tall.')
                else if (nextCues.shoulders === 'Adjust') setFeedback('Level your shoulders and let them relax.')
                else if (nextCues.torso === 'Adjust') setFeedback('Center your upper body over your hips.')
                else setFeedback('Your head, shoulders, and torso look well aligned. Keep shoulders relaxed.')
              }
            }
          } catch {
            setFeedback('Could not read that frame. Adjust the camera position and try again.')
          }
        }
        frameRef.current = requestAnimationFrame(detect)
      }
      frameRef.current = requestAnimationFrame(detect)
    } catch (cause) {
      if (!aliveRef.current || attempt !== attemptRef.current) return
      releaseCamera()
      const name = cause instanceof Error ? cause.name : ''
      const message = name === 'NotAllowedError' ? 'Camera permission is blocked. Allow camera access for this site, then try again.'
        : name === 'NotFoundError' ? 'No camera was found on this device.'
          : cause instanceof Error ? cause.message : 'Could not start the posture check. Please try again.'
      setError(message)
      setFeedback('Camera is off. Nothing was recorded or uploaded.')
      setState('error')
    }
  }

  return <section className={`posture-card glass ${compact ? 'posture-compact' : ''}`} aria-labelledby="posture-title">
    <div className="posture-heading">
      <div className="posture-icon"><Camera size={18}/></div>
      <div><span className="micro-label">PRIVATE, ON-DEVICE CHECK</span><h3 id="posture-title">Sitting posture</h3></div>
      <span className={`posture-live ${state}`}><i/>{state === 'active' ? 'LIVE' : state === 'loading' ? 'STARTING' : 'OFF'}</span>{fullscreen && (state === 'active' || state === 'loading') && <button className="posture-fullscreen-stop" onClick={stop} aria-label="Stop camera and turn posture analysis off" title="Stop camera"><CameraOff size={16}/><span>Stop</span><X size={14}/></button>}
    </div>
    <p className="posture-copy">Live cues check head/neck alignment, shoulder level, and upper-body position. This is a sitting reminder, not a medical assessment.</p>
    <div className={`posture-preview ${state === 'active' ? 'is-live' : ''}`}>
      <video ref={videoRef} autoPlay playsInline muted aria-label="Private posture camera preview"/>
      {state !== 'active' && <div className="posture-placeholder"><CameraOff size={22}/><span>{state === 'loading' ? 'Preparing camera…' : 'Camera preview appears here'}</span></div>}
    </div>
    <div className="posture-cues" aria-label="Live posture cues">
      {([['Neck', cues.neck], ['Shoulders', cues.shoulders], ['Torso', cues.torso], ['Movement', cues.movement]] as const).map(([label, value]) => <div className={`posture-cue ${value === 'Good' ? 'good' : value === 'Adjust' ? 'adjust' : ''}`} key={label}><span>{label}</span><strong>{value}</strong></div>)}
    </div>
    <div className="posture-feedback" aria-live="polite"><span className="posture-feedback-icon">{state === 'error' ? <CircleHelp size={15}/> : <Check size={15}/>}</span><span>{error || feedback}</span></div>
    <div className="posture-actions">
      {state === 'active' ? <button className="posture-button stop" onClick={stop}><CameraOff size={16}/>Stop camera</button>
        : state === 'loading' ? <button className="posture-button stop" onClick={stop}><CameraOff size={16}/>Cancel setup</button>
          : <button className="posture-button" onClick={start}><Camera size={16}/>Start posture check</button>}
      <span><ShieldCheck size={14}/> Camera stays on this device</span>
    </div>
    <p className="posture-tip">For best cues, sit still with your head and upper body in view. A side view helps neck alignment; a front view helps shoulder balance.</p>
  </section>
}
