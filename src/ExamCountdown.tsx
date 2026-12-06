import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { CalendarDays, Clock3, GraduationCap, RotateCcw, Save } from 'lucide-react'

const STORAGE_KEY = 'orbit-gate-2027-exam-target-v1'
const EXAM_DAYS = ['2027-02-06', '2027-02-07', '2027-02-13', '2027-02-14', '2027-02-20', '2027-02-21']
const DEFAULT_DAY = EXAM_DAYS[0]
const pad = (value: number) => String(value).padStart(2, '0')
const fromDayAndTime = (day: string, time: string) => new Date(`${day}T${time || '00:00'}:00`)
function inputValue(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
function initialTarget() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) { const parsed = new Date(saved); if (Number.isFinite(parsed.getTime())) return parsed }
  } catch { /* storage may be unavailable */ }
  return fromDayAndTime(DEFAULT_DAY, '00:00')
}
function addCalendarMonths(date: Date, count: number) {
  const next = new Date(date)
  const day = next.getDate()
  next.setDate(1)
  next.setMonth(next.getMonth() + count)
  next.setDate(Math.min(day, new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()))
  return next
}
function countdownParts(now: Date, target: Date) {
  if (target <= now) return { months: 0, days: 0, hours: 0, minutes: 0, seconds: 0, reached: true }
  let months = Math.max(0, (target.getFullYear() - now.getFullYear()) * 12 + target.getMonth() - now.getMonth())
  while (months > 0 && addCalendarMonths(now, months) > target) months -= 1
  while (addCalendarMonths(now, months + 1) <= target) months += 1
  let remaining = target.getTime() - addCalendarMonths(now, months).getTime()
  const days = Math.floor(remaining / 86_400_000); remaining -= days * 86_400_000
  const hours = Math.floor(remaining / 3_600_000); remaining -= hours * 3_600_000
  const minutes = Math.floor(remaining / 60_000); remaining -= minutes * 60_000
  return { months, days, hours, minutes, seconds: Math.floor(remaining / 1000), reached: false }
}

export default function ExamCountdown() {
  const [target, setTarget] = useState(initialTarget)
  const [draft, setDraft] = useState(() => inputValue(initialTarget()))
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, target.toISOString()) } catch { /* countdown still works without storage */ } }, [target])
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id) }, [])
  const remaining = useMemo(() => countdownParts(new Date(now), target), [now, target])
  const currentDay = inputValue(target).slice(0, 10)
  const nowLabel = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(now))
  const targetLabel = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).format(target)
  const applyDraft = (event: FormEvent) => {
    event.preventDefault()
    const next = new Date(draft)
    if (!Number.isFinite(next.getTime())) return
    setTarget(next)
  }
  const selectExamDay = (day: string) => {
    const currentTime = `${pad(target.getHours())}:${pad(target.getMinutes())}`
    const next = fromDayAndTime(day, currentTime)
    setTarget(next); setDraft(inputValue(next))
  }
  const reset = () => { const next = fromDayAndTime(DEFAULT_DAY, '00:00'); setTarget(next); setDraft(inputValue(next)) }
  const units = [
    ['Months', remaining.months], ['Days', remaining.days], ['Hours', remaining.hours], ['Minutes', remaining.minutes], ['Seconds', remaining.seconds],
  ] as const

  return <section className="section-content exam-countdown-page">
    <div className="eyebrow"><span className="eyebrow-line"/>YOUR NEXT BIG MILESTONE</div>
    <h1>GATE 2027<br/><em>countdown.</em></h1>
    <p className="section-intro">Keep your exam day in view. The countdown updates from the current time and stays saved on this device.</p>
    <div className="exam-countdown-card glass">
      <div className="exam-countdown-heading"><span className="exam-icon"><GraduationCap size={22}/></span><div><span className="micro-label">GATE 2027 · IIT MADRAS</span><h2>{remaining.reached ? 'Your exam day is here' : 'Time left from now'}</h2></div><span className="exam-live"><i/>LIVE</span></div>
      <div className="exam-clock-context"><span>COUNTING FROM TODAY · LIVE LOCAL TIME</span><strong>{nowLabel}</strong></div><div className="exam-date-label"><CalendarDays size={16}/><span>Exam target · {targetLabel}</span></div>
      <div className="exam-countdown-units" aria-label="Time remaining" aria-live="off">{units.map(([label, value]) => <div className="exam-countdown-unit" key={label}><strong>{pad(value)}</strong><span>{label}</span></div>)}</div>
      <p className="exam-countdown-note">{remaining.reached ? 'You can select another listed exam date below.' : 'Months · days · hours · minutes · seconds — recalculated from the exact target time.'}</p>
    </div>
    <div className="exam-date-card glass"><div className="exam-card-heading"><div><span className="micro-label">EXAM SCHEDULE</span><h2>Choose an exam date</h2></div><Clock3 size={18}/></div><p className="exam-date-help">The poster lists these exam dates. Choose one to count down to it, or set your own exam time below.</p><div className="exam-date-options">{EXAM_DAYS.map((day, index) => <button key={day} className={currentDay === day ? 'selected' : ''} onClick={() => selectExamDay(day)}><span>February {Number(day.slice(-2))}</span><small>{index === 0 ? 'First date' : `Exam day ${index + 1}`}</small></button>)}</div>
      <form className="exam-date-form" onSubmit={applyDraft}><label htmlFor="gate-exam-target">Personal exam date and time</label><div><input id="gate-exam-target" type="datetime-local" value={draft} onChange={event => setDraft(event.target.value)} required/><button className="start-button" type="submit"><Save size={16}/>Save countdown</button><button className="exam-reset" type="button" onClick={reset} aria-label="Reset to first date on poster" title="Reset to February 6, 2027"><RotateCcw size={16}/></button></div></form>
    </div>
    <p className="exam-disclaimer">Countdown defaults to the first exam date shown on your poster (6 February 2027, 00:00 in your device’s local timezone). The poster notes that dates may change; update your target if the official schedule changes.</p>
  </section>
}
