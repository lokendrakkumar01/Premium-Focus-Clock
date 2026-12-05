import { useEffect, useRef } from 'react'

type Drop = { x: number; y: number; length: number; speed: number; drift: number; alpha: number; width: number }
type Bead = { x: number; y: number; radius: number; speed: number; slide: number; alpha: number }

/** Lightweight rain and window beads, rendered on one canvas so the clock never rerenders with the animation. */
export default function RainLayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d', { alpha: true })
    if (!canvas || !ctx) return

    let width = 0
    let height = 0
    let frame = 0
    const drops: Drop[] = []
    const beads: Bead[] = []
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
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
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      drops.length = 0
      beads.length = 0
      for (let i = 0; i < Math.min(190, Math.ceil(width * height / 6200)); i++) drops.push(randomDrop(true))
      for (let i = 0; i < Math.min(48, Math.ceil(width * height / 25000)); i++) beads.push(randomBead(true))
    }
    const draw = () => {
      ctx.clearRect(0, 0, width, height)
      const haze = ctx.createLinearGradient(0, 0, width * .7, height)
      haze.addColorStop(0, 'rgba(80, 103, 156, .035)')
      haze.addColorStop(.48, 'rgba(36, 65, 111, .012)')
      haze.addColorStop(1, 'rgba(45, 140, 154, .025)')
      ctx.fillStyle = haze
      ctx.fillRect(0, 0, width, height)

      for (const drop of drops) {
        const tail = ctx.createLinearGradient(drop.x, drop.y, drop.x - drop.drift, drop.y + drop.length)
        tail.addColorStop(0, `rgba(184, 211, 255, ${drop.alpha * .12})`)
        tail.addColorStop(1, `rgba(153, 205, 237, ${drop.alpha})`)
        ctx.strokeStyle = tail
        ctx.lineWidth = drop.width
        ctx.beginPath()
        ctx.moveTo(drop.x, drop.y)
        ctx.lineTo(drop.x - drop.drift, drop.y + drop.length)
        ctx.stroke()
        drop.x -= drop.drift
        drop.y += drop.speed
        if (drop.y > height + drop.length || drop.x < -20) Object.assign(drop, randomDrop())
      }

      // A few close beads catch light on the imaginary pane of glass.
      for (const bead of beads) {
        const shine = ctx.createRadialGradient(bead.x - bead.radius * .35, bead.y - bead.radius * .38, .1, bead.x, bead.y, bead.radius * 1.8)
        shine.addColorStop(0, `rgba(215, 232, 255, ${bead.alpha * 1.7})`)
        shine.addColorStop(.45, `rgba(116, 163, 205, ${bead.alpha * .45})`)
        shine.addColorStop(1, 'rgba(95, 143, 187, 0)')
        ctx.fillStyle = shine
        ctx.beginPath()
        ctx.ellipse(bead.x, bead.y, bead.radius * .72, bead.radius * 1.35, -.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = `rgba(206, 226, 255, ${bead.alpha * .65})`
        ctx.lineWidth = .45
        ctx.beginPath()
        ctx.arc(bead.x - bead.radius * .13, bead.y - bead.radius * .2, bead.radius * .75, 3.5, 5.25)
        ctx.stroke()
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
