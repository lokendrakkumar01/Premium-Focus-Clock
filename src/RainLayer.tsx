import { useEffect, useRef } from 'react'

type Drop = { x: number; y: number; length: number; speed: number; drift: number; alpha: number; width: number }
type Bead = { x: number; y: number; radius: number; speed: number; slide: number; alpha: number }

/** A restrained, device-aware rain overlay. It stays decorative and yields on hidden tabs. */
export default function RainLayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d', { alpha: true })
    if (!canvas || !ctx) return

    let width = 0
    let height = 0
    let frame = 0
    let lastFrame = 0
    let haze: CanvasGradient | null = null
    const drops: Drop[] = []
    const beads: Bead[] = []
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const randomDrop = (initial = false): Drop => ({
      x: Math.random() * width,
      y: initial ? Math.random() * height : -20 - Math.random() * 120,
      length: 8 + Math.random() * 24,
      speed: 4 + Math.random() * 8,
      drift: .25 + Math.random() * 1.1,
      alpha: .035 + Math.random() * .11,
      width: .45 + Math.random() * .8,
    })
    const randomBead = (initial = false): Bead => ({
      x: Math.random() * width,
      y: initial ? Math.random() * height : -15,
      radius: .8 + Math.random() * 2.2,
      speed: .25 + Math.random() * 1.1,
      slide: -.16 + Math.random() * .32,
      alpha: .035 + Math.random() * .09,
    })
    const resize = () => {
      const isCompact = window.matchMedia('(max-width: 700px)').matches
      const dpr = Math.min(window.devicePixelRatio || 1, isCompact ? 1 : 1.25)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      haze = ctx.createLinearGradient(0, 0, width * .7, height)
      haze.addColorStop(0, 'rgba(80, 103, 156, .035)')
      haze.addColorStop(.48, 'rgba(36, 65, 111, .012)')
      haze.addColorStop(1, 'rgba(45, 140, 154, .025)')
      drops.length = 0
      beads.length = 0
      const area = width * height
      const dropCount = Math.min(isCompact ? 52 : 120, Math.ceil(area / (isCompact ? 19000 : 10000)))
      const beadCount = Math.min(isCompact ? 8 : 24, Math.ceil(area / (isCompact ? 110000 : 50000)))
      for (let i = 0; i < dropCount; i++) drops.push(randomDrop(true))
      for (let i = 0; i < beadCount; i++) beads.push(randomBead(true))
    }
    const draw = (timestamp = 0) => {
      // Keep the visual layer near 30fps on phones; timer math runs independently.
      if (timestamp && timestamp - lastFrame < 32) {
        frame = requestAnimationFrame(draw)
        return
      }
      lastFrame = timestamp
      ctx.clearRect(0, 0, width, height)
      if (haze) {
        ctx.fillStyle = haze
        ctx.fillRect(0, 0, width, height)
      }

      for (const drop of drops) {
        ctx.strokeStyle = `rgba(168, 204, 239, ${drop.alpha})`
        ctx.lineWidth = drop.width
        ctx.beginPath()
        ctx.moveTo(drop.x, drop.y)
        ctx.lineTo(drop.x - drop.drift, drop.y + drop.length)
        ctx.stroke()
        drop.x -= drop.drift
        drop.y += drop.speed
        if (drop.y > height + drop.length || drop.x < -20) Object.assign(drop, randomDrop())
      }

      for (const bead of beads) {
        ctx.fillStyle = `rgba(155, 190, 226, ${bead.alpha * .5})`
        ctx.beginPath()
        ctx.ellipse(bead.x, bead.y, bead.radius * .72, bead.radius * 1.35, -.2, 0, Math.PI * 2)
        ctx.fill()
        bead.x += bead.slide
        bead.y += bead.speed
        if (bead.y > height + 10) Object.assign(bead, randomBead())
      }
      if (!reducedMotion && !document.hidden) frame = requestAnimationFrame(draw)
    }
    const visibility = () => {
      cancelAnimationFrame(frame)
      if (!document.hidden && !reducedMotion) frame = requestAnimationFrame(draw)
      else if (reducedMotion) draw()
    }
    resize()
    window.addEventListener('resize', resize, { passive: true })
    document.addEventListener('visibilitychange', visibility)
    if (reducedMotion) draw()
    else frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])

  return <canvas ref={canvasRef} className="rain-layer" aria-hidden="true" />
}
