import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Award, CalendarDays, Check, ChevronLeft, ChevronRight, Download, Plus, Printer, Trash2, UserRound } from 'lucide-react'

type Task = { id: string; title: string; details: string; date: string; done: boolean }
type Profile = { name: string; about: string; course: string; institution: string }
type Certificate = { id: string; issuedAt: string; taskCount: number; titles: string[]; profile: Profile }
type PlannerData = { tasks: Task[]; profile: Profile; certificate: Certificate | null }
const KEY = 'orbit-study-planner-v1'
const defaultProfile: Profile = { name: '', about: '', course: '', institution: '' }
const creatorName = 'Lokendra Kumar'
const localKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const freshDate = () => localKey(new Date())
function loadPlanner(): PlannerData {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<PlannerData>
    const profile = raw.profile && typeof raw.profile === 'object' ? { ...defaultProfile, ...raw.profile } : { ...defaultProfile }
    if (profile.name === creatorName) profile.name = ''
    const tasks = Array.isArray(raw.tasks) ? raw.tasks.filter((task): task is Task => !!task && typeof task.id === 'string' && typeof task.title === 'string' && typeof task.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(task.date) && typeof task.done === 'boolean').slice(0, 500) : []
    const savedCertificate = raw.certificate && typeof raw.certificate.id === 'string' ? raw.certificate as Certificate : null
    const certificate = savedCertificate?.profile?.name && savedCertificate.profile.name !== creatorName && savedCertificate.profile.institution?.trim() ? savedCertificate : null
    return { tasks, profile, certificate }
  } catch { return { tasks: [], profile: defaultProfile, certificate: null } }
}
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!)
const makeCertificate = (tasks: Task[], profile: Profile): Certificate | null => tasks.length > 0 && tasks.every(task => task.done) && profile.name.trim() && profile.institution.trim()
  ? { id: crypto.randomUUID?.() || `${Date.now()}`, issuedAt: new Date().toISOString(), taskCount: tasks.length, titles: tasks.map(task => task.title), profile: { ...profile } }
  : null

export default function Planner() {
  const [data, setData] = useState<PlannerData>(loadPlanner)
  const [selectedDate, setSelectedDate] = useState(freshDate)
  const [month, setMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1) })
  const [title, setTitle] = useState('')
  const [details, setDetails] = useState('')
  const [showCertificate, setShowCertificate] = useState(false)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(data)) } catch (error) { console.warn('Planner could not be saved on this device', error) } }, [data])
  useEffect(() => {
    if (!showCertificate) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [showCertificate])

  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1)
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay())
    return Array.from({ length: 42 }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index))
  }, [month])
  const dayTasks = data.tasks.filter(task => task.date === selectedDate).sort((a, b) => Number(a.done) - Number(b.done))
  const completed = data.tasks.filter(task => task.done).length
  const allComplete = data.tasks.length > 0 && completed === data.tasks.length
  const selectedDateLabel = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(`${selectedDate}T12:00:00`))

  const updateProfile = (key: keyof Profile, value: string) => {
    const profile = { ...data.profile, [key]: value }
    const certificate = data.certificate ? { ...data.certificate, profile } : null
    setData(current => ({ ...current, profile, certificate }))
  }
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
    const certificate = done ? makeCertificate(tasks, data.profile) : null
    setData(current => ({ ...current, tasks, certificate }))
    if (certificate) setShowCertificate(true)
  }
  const deleteTask = (taskId: string) => {
    const tasks = data.tasks.filter(task => task.id !== taskId)
    const done = tasks.length > 0 && tasks.every(task => task.done)
    const certificate = done ? makeCertificate(tasks, data.profile) : null
    setData(current => ({ ...current, tasks, certificate }))
    if (certificate) setShowCertificate(true)
  }
  const downloadCertificate = async () => {
    const certificate = data.certificate
    if (!certificate) return
    const profile = certificate.profile
    const toDataUrl = async (path: string) => {
      const blob = await fetch(path).then(response => { if (!response.ok) throw new Error('Certificate asset unavailable'); return response.blob() })
      return await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob) })
    }
    const [logo, signature] = await Promise.all([toDataUrl('/orbit-logo-light.svg'), toDataUrl('/creator-signature.png')])
    const certificateId = `ORBIT-${new Date(certificate.issuedAt).getFullYear()}-${certificate.id.slice(0, 8).toUpperCase()}`
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Orbit certificate for ${escapeHtml(profile.name)}</title><style>*{box-sizing:border-box}html,body{margin:0;min-height:100%;font-family:Georgia,'Times New Roman',serif;color:#152039;background:#0f172a}.outer{min-height:100vh;padding:18px;background:radial-gradient(ellipse at 50% 0,#1e3a5f,#0f172a 72%)}.sheet{position:relative;isolation:isolate;overflow:hidden;width:min(1180px,100%);min-height:780px;margin:auto;padding:42px 70px 34px;background:linear-gradient(145deg,#fffef9,#f8f3e5);border:1px solid #c99a39;outline:8px solid #152039;box-shadow:inset 0 0 0 7px #fffef9,inset 0 0 0 8px #dec788;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center}.sheet:before,.sheet:after{content:'';position:absolute;z-index:-1;width:230px;height:230px;border:1px solid #d6bd7a55;border-radius:50%}.sheet:before{top:-140px;left:-110px}.sheet:after{right:-110px;bottom:-145px}.brand{width:190px;height:auto;margin-bottom:8px}.eyebrow{color:#94670f;letter-spacing:.25em;text-transform:uppercase;font:700 11px Arial}.rule{display:flex;align-items:center;gap:12px;width:min(520px,90%);margin:15px auto;color:#c09331}.rule:before,.rule:after{content:'';height:1px;flex:1;background:linear-gradient(90deg,transparent,#c59a42)}.rule:after{transform:rotate(180deg)}.star{font-size:16px}.title{margin:6px 0 10px;font:500 clamp(32px,5vw,56px) Georgia,serif;letter-spacing:.02em;color:#182543}.copy{max-width:760px;margin:7px 0;color:#475569;font:16px/1.7 Arial,sans-serif}.recipient{margin:9px auto 5px;padding:0 25px 8px;border-bottom:1px solid #c7a45b;color:#9a6a13;font:italic 500 clamp(32px,5vw,48px) Georgia,serif;overflow-wrap:anywhere}.college{margin:0;color:#334155;font:600 16px Arial,sans-serif}.course{color:#68758a;font:italic 14px Arial,sans-serif}.achievement{display:flex;align-items:center;gap:12px;margin:18px 0;padding:12px 20px;border:1px solid #d9c48c;border-radius:40px;color:#526176;font:13px Arial,sans-serif}.achievement b{color:#94670f;font-size:17px}.date{margin:5px 0;color:#657187;font:12px Arial,sans-serif;letter-spacing:.05em}.signatures{display:grid;grid-template-columns:1fr;align-items:end;gap:20px;width:min(360px,100%);margin:18px auto 8px}.sig-block{display:flex;flex-direction:column;align-items:center;min-width:0}.sig-image{display:block;width:min(260px,100%);height:68px;object-fit:contain;object-position:center bottom}.sig-line{width:100%;max-width:290px;border-top:1px solid #7b8493;padding-top:8px}.sig-name{display:block;color:#17233c;font:700 15px Arial,sans-serif}.sig-role{display:block;margin-top:4px;color:#64748b;font:11px/1.45 Arial,sans-serif}.footer{margin-top:19px;color:#7b8493;font:10px Arial,sans-serif;letter-spacing:.06em}.certificate-id{margin-top:5px;color:#a3acb9;font:9px monospace}.actions{display:flex;justify-content:center;gap:10px;margin:18px}.actions button{padding:12px 18px;border:0;border-radius:9px;background:#10b981;color:white;font:700 13px Arial,sans-serif;cursor:pointer}@media(max-width:600px){.outer{padding:7px}.sheet{min-height:720px;padding:28px 20px 22px}.brand{width:155px}.copy{font-size:13px}.achievement{padding:10px 14px}.sig-image{height:52px}.sig-name{font-size:12px}.sig-role{font-size:9px}.actions{flex-direction:column}}@media print{html,body{background:white}.outer{min-height:0;padding:0;background:white}.sheet{width:100%;height:100vh;min-height:0;padding:12mm 18mm;border-width:2px;outline:5px solid #152039;print-color-adjust:exact;-webkit-print-color-adjust:exact;page-break-inside:avoid}.actions{display:none!important}@page{size:landscape;margin:9mm}}</style></head><body><main class="outer"><section class="sheet"><img class="brand" src="${logo}" alt="Orbit Focus Clock"/><div class="eyebrow">Focus with intention · Celebrate your progress</div><div class="rule"><span class="star">✦</span></div><h1 class="title">Study Achievement</h1><p class="copy">This certificate is proudly presented to</p><strong class="recipient">${escapeHtml(profile.name)}</strong><p class="college">${escapeHtml(profile.institution)}</p>${profile.course ? `<p class="course">${escapeHtml(profile.course)}</p>` : ''}<p class="copy">In recognition of completing every task in your personal study plan.<br/>Your steady effort and commitment deserve to be celebrated.</p><div class="achievement"><span>Tasks completed</span><b>${certificate.taskCount}</b><span>·</span><span>100% of your plan</span></div><p class="date">Awarded ${escapeHtml(new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date(certificate.issuedAt)))}</p><div class="signatures"><div class="sig-block"><img class="sig-image" src="${signature}" alt="Signature of Lokendra Kumar"/><div class="sig-line"><strong class="sig-name">${creatorName}</strong><span class="sig-role">Founder &amp; Creator, Orbit Focus Clock</span></div></div></div><footer class="footer">A personal study achievement created with Orbit Focus Clock</footer><div class="certificate-id">Certificate ID · ${certificateId}</div></section><div class="actions"><button onclick="window.print()">Print / Save as PDF</button></div></main></body></html>`
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'orbit-focus-completion-certificate.html'; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }
  const printCertificate = () => window.print()

  const issueCertificate = () => {
    const certificate = makeCertificate(data.tasks, data.profile)
    if (!certificate) return
    setData(current => ({ ...current, certificate }))
    setShowCertificate(true)
  }

  return <div className="section-content planner-page">
    <div className="eyebrow"><span className="eyebrow-line"/>PLAN YOUR NEXT WIN</div>
    <h1>Study planner<br/><em>one task at a time.</em></h1>
    <p className="section-intro">Plan study tasks on your calendar, track every completion, and earn a personal focus certificate.</p>
    <div className="planner-summary glass"><div className="planner-summary-icon"><Check size={19}/></div><div><span>YOUR TASK PROGRESS</span><strong>{completed} <small>of {data.tasks.length} complete</small></strong></div><div className="planner-progress"><i style={{ width: `${data.tasks.length ? completed / data.tasks.length * 100 : 0}%` }}/></div><span className="planner-percent">{data.tasks.length ? Math.round(completed / data.tasks.length * 100) : 0}%</span></div>
    {allComplete && (data.certificate
      ? <button className="certificate-available glass" onClick={() => setShowCertificate(true)}><Award size={20}/><span>Your study achievement certificate is ready</span><strong>View certificate</strong></button>
      : <div className="certificate-available glass"><Award size={20}/><span>{data.profile.name.trim() && data.profile.institution.trim() ? 'All tasks complete. Your certificate is ready to issue.' : 'Enter your name and college below to create your certificate.'}</span><button className="issue-certificate-button" disabled={!data.profile.name.trim() || !data.profile.institution.trim()} onClick={issueCertificate}>Create certificate</button></div>)}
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
    <section className="profile-card glass"><div className="planner-section-heading"><div><span className="micro-label">CERTIFICATE RECIPIENT</span><h2>Add your details</h2></div><UserRound size={19}/></div><p>Your name and college are required. These details are printed on your certificate and saved only in this browser.</p><div className="profile-fields"><label>Your full name <em>Required</em><input value={data.profile.name} onChange={event => updateProfile('name', event.target.value)} maxLength={80} placeholder="Enter the learner's name" autoComplete="name" required/></label><label>College name <em>Required</em><input value={data.profile.institution} onChange={event => updateProfile('institution', event.target.value)} maxLength={120} placeholder="Enter college or institution" autoComplete="organization" required/></label><label>Course or subject <span>Optional</span><input value={data.profile.course} onChange={event => updateProfile('course', event.target.value)} maxLength={100} placeholder="e.g. Biology study plan"/></label><label>About the learner <span>Optional</span><textarea value={data.profile.about} onChange={event => updateProfile('about', event.target.value)} maxLength={220} rows={2} placeholder="A short personal line"/></label></div></section>
    <section className="logo-download glass" aria-label="Orbit Focus Clock logo download"><div className="logo-download-copy"><span className="micro-label">MADE WITH ORBIT</span><h2>Orbit Focus Clock logo</h2><p>Download the project logo as a transparent PNG or scalable SVG.</p><div className="logo-download-actions"><a className="logo-download-button" href="/orbit-focus-clock-logo.png" download="orbit-focus-clock-logo.png"><Download size={16}/>Download PNG</a><a className="logo-vector-link" href="/orbit-logo.svg" download="orbit-focus-clock-logo.svg">Download SVG</a></div></div><div className="logo-download-preview"><img src="/orbit-focus-clock-logo.png" alt="Orbit Premium Focus Clock logo"/></div></section>
    {showCertificate && data.certificate && <div className="certificate-backdrop" role="presentation" onClick={() => setShowCertificate(false)}><div className="certificate-dialog" role="dialog" aria-modal="true" aria-labelledby="certificate-title" onClick={event => event.stopPropagation()}><button className="certificate-close" onClick={() => setShowCertificate(false)} aria-label="Close certificate">×</button><div className="certificate-sheet"><div className="certificate-heading"><img src="/orbit-logo-light.svg" alt="Orbit Focus Clock"/><span>FOCUS WITH INTENTION · CELEBRATE YOUR PROGRESS</span></div><div className="certificate-ornament"><i/><span>✦</span><i/></div><h2 id="certificate-title">Study Achievement</h2><p className="certificate-presented">This certificate is proudly presented to</p><strong className="certificate-name">{data.certificate.profile.name}</strong><strong className="certificate-institution">{data.certificate.profile.institution}</strong>{data.certificate.profile.course && <p className="certificate-course">{data.certificate.profile.course}</p>}<p className="certificate-message">In recognition of completing every task in your personal study plan.<br/>Your steady effort and commitment deserve to be celebrated.</p><div className="certificate-achievement"><span>Tasks completed</span><b>{data.certificate.taskCount}</b><span>·</span><span>100% of your plan</span></div><p className="certificate-date">Awarded {new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date(data.certificate.issuedAt))}</p><div className="certificate-signatures"><div><img src="/creator-signature.png" alt="Lokendra Kumar’s signature"/><strong>{creatorName}</strong><span>Founder &amp; Creator, Orbit Focus Clock</span></div></div><footer>A personal study achievement · Created with Orbit Focus Clock</footer><small>Certificate ID · ORBIT-{new Date(data.certificate.issuedAt).getFullYear()}-{data.certificate.id.slice(0, 8).toUpperCase()}</small></div><div className="certificate-actions"><button onClick={downloadCertificate}><Download size={16}/>Download certificate</button><button onClick={printCertificate}><Printer size={16}/>Print / Save as PDF</button></div></div></div>}
  </div>
}
