import { useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, Check, CircleHelp, ShieldCheck } from 'lucide-react'
import type { PoseLandmarker } from '@mediapipe/tasks-vision'

type CoachState = 'idle' | 'loading' | 'active' | 'error'

/** Side-profile alignment cues are computed on this device. Camera frames are never stored or sent. */
export default function PostureCoach() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const landmarkerRef = useRef<PoseLandmarker | null>(null)
  const frameRef = useRef(0)
  const aliveRef = useRef(true)
  const [state, setState] = useState<CoachState>('idle')
  const [feedback, setFeedback] = useState('Set your phone or webcam at your side to begin.')
  const [error, setError] = useState('')

  const stop = () => {
    aliveRef.current = false
    cancelAnimationFrame(frameRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    landmarkerRef.current?.close()
    landmarkerRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setState('idle')
    setFeedback('Camera is off. Your posture check stays private.')
  }

  useEffect(() => () => {
    aliveRef.current = false
    cancelAnimationFrame(frameRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    landmarkerRef.current?.close()
  }, [])

  const start = async () => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError('Camera access needs a secure HTTPS connection and a supported browser.')
      setState('error')
      return
    }
    setError('')
    setState('loading')
    setFeedback('Starting your private, on-device posture check…')
    aliveRef.current = true
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      })
      if (!aliveRef.current) {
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
      if (!aliveRef.current) {
        landmarker.close()
        return
      }
      landmarkerRef.current = landmarker
      setState('active')
      setFeedback('Sit side-on to the camera and keep your ear, shoulder, and hip in frame.')

      let previousVideoTime = -1
      let lastInference = 0
      const detect = (timestamp: number) => {
        if (!aliveRef.current) return
        const currentVideo = videoRef.current
        const detector = landmarkerRef.current
        if (currentVideo && detector && currentVideo.readyState >= 2 && currentVideo.currentTime !== previousVideoTime && timestamp - lastInference >= 220) {
          previousVideoTime = currentVideo.currentTime
          lastInference = timestamp
          try {
            const result = detector.detectForVideo(currentVideo, timestamp)
            const points = result.landmarks[0]
            if (!points) {
              setFeedback('Move into view so your upper body is visible.')
            } else {
              const candidates = [{ ear: points[7], shoulder: points[11], hip: points[23] }, { ear: points[8], shoulder: points[12], hip: points[24] }]
              const side = candidates.sort((a, b) => Math.min(b.ear.visibility ?? 1, b.shoulder.visibility ?? 1, b.hip.visibility ?? 1) - Math.min(a.ear.visibility ?? 1, a.shoulder.visibility ?? 1, a.hip.visibility ?? 1))[0]
              const visible = Math.min(side.ear.visibility ?? 1, side.shoulder.visibility ?? 1, side.hip.visibility ?? 1)
              const torsoHeight = Math.abs(side.hip.y - side.shoulder.y) * currentVideo.videoHeight
              if (visible < 0.4 || torsoHeight < currentVideo.videoHeight * 0.12) {
                setFeedback('Adjust the camera so your ear, shoulder, and hip are all visible.')
              } else {
                const headOffset = Math.abs(side.ear.x - side.shoulder.x) * currentVideo.videoWidth
                const forwardLean = headOffset / torsoHeight
                setFeedback(forwardLean < 0.28
                  ? 'Alignment looks steady. Keep your shoulders relaxed.'
                  : 'Try bringing your ear back over your shoulder and sit tall.')
              }
            }
          } catch {
            setFeedback('Could not read that frame. Adjust your camera position and try again.')
          }
        }
        frameRef.current = requestAnimationFrame(detect)
      }
      frameRef.current = requestAnimationFrame(detect)
    } catch (cause) {
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      landmarkerRef.current?.close()
      landmarkerRef.current = null
      if (!aliveRef.current) return
      const name = cause instanceof Error ? cause.name : ''
      const message = name === 'NotAllowedError' ? 'Camera permission is blocked. Allow camera access for this site, then try again.'
        : name === 'NotFoundError' ? 'No camera was found on this device.'
          : cause instanceof Error ? cause.message : 'Could not start the posture check. Please try again.'
      setError(message)
      setFeedback('Camera is off. Nothing was recorded or uploaded.')
      setState('error')
    }
  }

  return <section className="posture-card glass" aria-labelledby="posture-title">
    <div className="posture-heading">
      <div className="posture-icon"><Camera size={18}/></div>
      <div><span className="micro-label">PRIVATE, ON-DEVICE CHECK</span><h3 id="posture-title">Sitting posture</h3></div>
      <span className={`posture-live ${state}`}><i/>{state === 'active' ? 'LIVE' : state === 'loading' ? 'STARTING' : 'OFF'}</span>
    </div>
    <p className="posture-copy">A gentle alignment cue using your ear, shoulder, and hip. This is a sitting reminder, not a medical assessment.</p>
    <div className={`posture-preview ${state === 'active' ? 'is-live' : ''}`}>
      <video ref={videoRef} autoPlay playsInline muted aria-label="Private posture camera preview"/>
      {state !== 'active' && <div className="posture-placeholder"><CameraOff size={22}/><span>{state === 'loading' ? 'Preparing camera…' : 'Camera preview appears here'}</span></div>}
    </div>
    <div className="posture-feedback" aria-live="polite"><span className="posture-feedback-icon">{state === 'error' ? <CircleHelp size={15}/> : <Check size={15}/>}</span><span>{error || feedback}</span></div>
    <div className="posture-actions">
      {state === 'active' ? <button className="posture-button stop" onClick={stop}><CameraOff size={16}/>Stop camera</button>
        : state === 'loading' ? <button className="posture-button stop" onClick={stop}><CameraOff size={16}/>Cancel setup</button>
          : <button className="posture-button" onClick={start}><Camera size={16}/>Start posture check</button>}
      <span><ShieldCheck size={14}/> Camera stays on this device</span>
    </div>
    <p className="posture-tip">For a clearer cue, place your camera at eye level and sit side-on with your upper body in frame.</p>
  </section>
}
