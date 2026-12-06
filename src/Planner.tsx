import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Award, CalendarDays, Check, ChevronLeft, ChevronRight, Download, Plus, Printer, Trash2, UserRound } from 'lucide-react'

type Task = { id: string; title: string; details: string; date: string; done: boolean }
type Profile = { name: string; about: string; course: string; institution: string }
type Certificate = { id: string; issuedAt: string; taskCount: number; titles: string[]; profile: Profile }
type PlannerData = { tasks: Task[]; profile: Profile; certificate: Certificate | null }
const KEY = 'orbit-study-planner-v1'
const defaultProfile: Profile = { name: 'Lokendra Kumar', about: '', course: '', institution: '' }
const localKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const freshDate = () => localKey(new Date())
function loadPlanner(): PlannerData {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<PlannerData>
    const profile = raw.profile && typeof raw.profile === 'object' ? { ...defaultProfile, ...raw.profile } : defaultProfile
    const tasks = Array.isArray(raw.tasks) ? raw.tasks.filter((task): task is Task => !!task && typeof task.id === 'string' && typeof task.title === 'string' && typeof task.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(task.date) && typeof task.done === 'boolean').slice(0, 500) : []
    const certificate = raw.certificate && typeof raw.certificate.id === 'string' ? raw.certificate : null
    return { tasks, profile, certificate }
  } catch { return { tasks: [], profile: defaultProfile, certificate: null } }
}
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!)

export default function Planner() {
  const [data, setData] = useState<PlannerData>(loadPlanner)
  const [selectedDate, setSelectedDate] = useState(freshDate)
  const [month, setMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1) })
  const [title, setTitle] = useState('')
  const [details, setDetails] = useState('')
  const [showCertificate, setShowCertificate] = useState(false)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(data)) } catch (error) { console.warn('Planner could not be saved on this device', error) } }, [data])

  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1)
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay())
    return Array.from({ length: 42 }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index))
  }, [month])
  const dayTasks = data.tasks.filter(task => task.date === selectedDate).sort((a, b) => Number(a.done) - Number(b.done))
  const completed = data.tasks.filter(task => task.done).length
  const allComplete = data.tasks.length > 0 && completed === data.tasks.length
  const selectedDateLabel = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(`${selectedDate}T12:00:00`))

  const updateProfile = (key: keyof Profile, value: string) => setData(current => {
    const profile = { ...current.profile, [key]: value }
    return { ...current, profile, certificate: current.certificate ? { ...current.certificate, profile } : null }
  })
  const addTask = (event: FormEvent) => {
    event.preventDefault()
    const cleanTitle = title.trim()
    if (!cleanTitle) return
    setData(current => ({ ...current, tasks: [{ id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`, title: cleanTitle, details: details.trim(), date: selectedDate, done: false }, ...current.tasks], certificate: null }))
    setTitle(''); setDetails('')
  }
  const toggleTask = (taskId: string) => {
    const tasks = data.tasks.map(task => task.id === taskId ? { ...task, done: !task.done } : task)
    const done = tasks.length > 0 && tasks.every(task => task.done)
    const certificate = done ? { id: crypto.randomUUID?.() || `${Date.now()}`, issuedAt: new Date().toISOString(), taskCount: tasks.length, titles: tasks.map(task => task.title), profile: { ...data.profile } } : null
    setData(current => ({ ...current, tasks, certificate }))
    if (certificate) setShowCertificate(true)
  }
  const deleteTask = (taskId: string) => {
    const tasks = data.tasks.filter(task => task.id !== taskId)
    const done = tasks.length > 0 && tasks.every(task => task.done)
    const certificate = done ? { id: crypto.randomUUID?.() || `${Date.now()}`, issuedAt: new Date().toISOString(), taskCount: tasks.length, titles: tasks.map(task => task.title), profile: { ...data.profile } } : null
    setData(current => ({ ...current, tasks, certificate }))
    if (certificate) setShowCertificate(true)
  }
  const downloadCertificate = () => {
    const certificate = data.certificate
    if (!certificate) return
    const profile = certificate.profile
    const tasks = certificate.titles.map(task => `<li>${escapeHtml(task)}</li>`).join('')
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Focus completion certificate</title><style>*{box-sizing:border-box}body{margin:0;background:#0f172a;color:#0f172a;font-family:Georgia,serif}.sheet{width:min(1000px,94vw);min-height:700px;margin:5vh auto;padding:70px;border:12px double #d89b22;background:#fffdf5;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center}.eyebrow{color:#99650d;letter-spacing:.25em;text-transform:uppercase;font:700 13px Arial}.mark{font-size:50px;margin:24px}.title{font-size:50px;margin:0}.name{font-size:46px;color:#99650d;border-bottom:1px solid #d5b76a;padding:12px 50px;margin:25px}.copy{font:18px/1.7 Arial;max-width:700px}.meta{margin:14px;color:#334155;font:15px Arial}.tasks{columns:2;text-align:left;font:14px/1.7 Arial;max-width:700px}footer{margin-top:50px;font:14px Arial;color:#475569}@media print{body{background:white}.sheet{width:100%;height:100vh;min-height:0;margin:0;border-width:10px;page-break-inside:avoid}@page{size:landscape;margin:0}}</style></head><body><main class="sheet"><div class="eyebrow">Orbit · Focus Clock</div><div class="mark">✦</div><h1 class="title">Certificate of Completion</h1><p class="copy">This certificate is proudly presented to</p><div class="name">${escapeHtml(profile.name || 'Learner')}</div><p class="copy">for completing all ${certificate.taskCount} planned study tasks${profile.course ? ` in <strong>${escapeHtml(profile.course)}</strong>` : ''}. Consistent effort turns intentions into progress.</p>${profile.about ? `<p class="meta">${escapeHtml(profile.about)}</p>` : ''}${profile.institution ? `<p class="meta">${escapeHtml(profile.institution)}</p>` : ''}<ul class="tasks">${tasks}</ul><footer>Completed ${escapeHtml(new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date(certificate.issuedAt)))} · Created for your personal study record</footer></main></body></html>`
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'orbit-focus-completion-certificate.html'; anchor.click(); URL.revokeObjectURL(url)
  }
  const printCertificate = () => window.print()

  return <div className="section-content planner-page">
    <div className="eyebrow"><span className="eyebrow-line"/>PLAN YOUR NEXT WIN</div>
    <h1>Study planner<br/><em>one task at a time.</em></h1>
    <p className="section-intro">Plan study tasks on your calendar, track every completion, and earn a personal focus certificate.</p>
    <div className="planner-summary glass"><div className="planner-summary-icon"><Check size={19}/></div><div><span>YOUR TASK PROGRESS</span><strong>{completed} <small>of {data.tasks.length} complete</small></strong></div><div className="planner-progress"><i style={{ width: `${data.tasks.length ? completed / data.tasks.length * 100 : 0}%` }}/></div><span className="planner-percent">{data.tasks.length ? Math.round(completed / data.tasks.length * 100) : 0}%</span></div>
    {allComplete && <button className="certificate-available glass" onClick={() => setShowCertificate(true)}><Award size={20}/><span>Your completion certificate is ready</span><strong>View certificate</strong></button>}
    <div className="planner-grid">
      <section className="planner-calendar glass" aria-label="Study calendar">
        <div className="planner-section-heading"><div><span className="micro-label">YOUR STUDY CALENDAR</span><h2>{new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(month)}</h2></div><div className="calendar-arrows"><button aria-label="Previous month" onClick={() => setMonth(value => new Date(value.getFullYear(), value.getMonth() - 1, 1))}><ChevronLeft size={18}/></button><button aria-label="Next month" onClick={() => setMonth(value => new Date(value.getFullYear(), value.getMonth() + 1, 1))}><ChevronRight size={18}/></button></div></div>
        <div className="calendar-grid calendar-weekdays">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => <span key={day}>{day}</span>)}</div>
        <div className="calendar-grid calendar-days">{days.map(date => { const key = localKey(date); const tasks = data.tasks.filter(task => task.date === key); return <button key={key} className={`calendar-day ${date.getMonth() !== month.getMonth() ? 'outside' : ''} ${key === selectedDate ? 'selected' : ''} ${key === freshDate() ? 'today' : ''}`} onClick={() => { setSelectedDate(key); if (date.getMonth() !== month.getMonth()) setMonth(new Date(date.getFullYear(), date.getMonth(), 1)) }} aria-label={`${new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(date)}${tasks.length ? `, ${tasks.length} tasks` : ''}`}><span>{date.getDate()}</span>{tasks.length > 0 && <i className={tasks.every(task => task.done) ? 'all-done' : ''}/>}</button> })}</div>
        <div className="calendar-legend"><span><i/>Tasks planned</span><span><i className="all-done"/>All done</span><button onClick={() => { setSelectedDate(freshDate()); setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1)) }}>Today</button></div>
      </section>
      <section className="planner-tasks glass" aria-label="Tasks for selected date">
        <div className="planner-section-heading"><div><span className="micro-label">DAY PLAN</span><h2>{selectedDateLabel}</h2></div><CalendarDays size={19}/></div>
        <form className="task-form" onSubmit={addTask}><label htmlFor="study-task-title">Add a study task</label><input id="study-task-title" value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. Revise chapter 4" maxLength={100} required/><textarea value={details} onChange={event => setDetails(event.target.value)} placeholder="Notes or a small goal (optional)" rows={2} maxLength={300}/><button className="start-button" type="submit"><Plus size={16}/>Add task for this day</button></form>
        <div className="task-list">{dayTasks.length ? dayTasks.map(task => <article className={`task-item ${task.done ? 'done' : ''}`} key={task.id}><button className="task-check" onClick={() => toggleTask(task.id)} aria-label={task.done ? `Mark ${task.title} incomplete` : `Complete ${task.title}`}>{task.done && <Check size={15}/>}</button><div className="task-copy"><strong>{task.title}</strong>{task.details && <p>{task.details}</p>}</div><button className="task-delete" onClick={() => deleteTask(task.id)} aria-label={`Delete ${task.title}`}><Trash2 size={15}/></button></article>) : <div className="planner-empty"><CalendarDays size={22}/><span>No tasks planned for this day yet.</span></div>}</div>
      </section>
    </div>
    <section className="profile-card glass"><div className="planner-section-heading"><div><span className="micro-label">CERTIFICATE DETAILS</span><h2>Make it yours</h2></div><UserRound size={19}/></div><p>These details stay in this browser and appear on your certificate.</p><div className="profile-fields"><label>Your name<input value={data.profile.name} onChange={event => updateProfile('name', event.target.value)} maxLength={80} placeholder="Your full name"/></label><label>Course or subject<input value={data.profile.course} onChange={event => updateProfile('course', event.target.value)} maxLength={100} placeholder="e.g. Biology study plan"/></label><label>School or organization<input value={data.profile.institution} onChange={event => updateProfile('institution', event.target.value)} maxLength={100} placeholder="Optional"/></label><label>About you<textarea value={data.profile.about} onChange={event => updateProfile('about', event.target.value)} maxLength={220} rows={2} placeholder="A short personal line, optional"/></label></div></section>
    {showCertificate && data.certificate && <div className="certificate-backdrop" role="presentation" onClick={() => setShowCertificate(false)}><div className="certificate-dialog" role="dialog" aria-modal="true" aria-labelledby="certificate-title" onClick={event => event.stopPropagation()}><button className="certificate-close" onClick={() => setShowCertificate(false)} aria-label="Close certificate">×</button><div className="certificate-sheet"><div className="certificate-brand">ORBIT · FOCUS CLOCK</div><Award size={36} className="certificate-award"/><h2 id="certificate-title">Certificate of Completion</h2><p>This certificate is proudly presented to</p><strong className="certificate-name">{data.certificate.profile.name || 'Learner'}</strong><p>for completing all <b>{data.certificate.taskCount}</b> planned study tasks{data.certificate.profile.course ? <> in <b>{data.certificate.profile.course}</b></> : null}.</p>{data.certificate.profile.about && <p>{data.certificate.profile.about}</p>}{data.certificate.profile.institution && <p className="certificate-institution">{data.certificate.profile.institution}</p>}<ul>{data.certificate.titles.map((task, index) => <li key={`${task}-${index}`}>{task}</li>)}</ul><footer>Completed {new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date(data.certificate.issuedAt))}<br/>A personal study achievement · Orbit Focus Clock</footer></div><div className="certificate-actions"><button onClick={downloadCertificate}><Download size={16}/>Download certificate</button><button onClick={printCertificate}><Printer size={16}/>Print / Save as PDF</button></div></div></div>}
  </div>
}
