import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Award, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Download, Pencil, Plus, Printer, Trash2, UserRound, X } from 'lucide-react'

type TaskPriority = 'low' | 'normal' | 'high'
type Task = { id: string; title: string; details: string; date: string; done: boolean; time?: string; priority?: TaskPriority }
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
    const tasks = Array.isArray(raw.tasks) ? raw.tasks.filter((task): task is Task => !!task && typeof task.id === 'string' && typeof task.title === 'string' && typeof task.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(task.date) && typeof task.done === 'boolean').slice(0, 500).map(task => ({ ...task, time: typeof task.time === 'string' ? task.time : '', priority: task.priority === 'low' || task.priority === 'high' ? task.priority : 'normal' as const })) : []
    const savedCertificate = raw.certificate && typeof raw.certificate.id === 'string' ? raw.certificate as Certificate : null
    const certificate = savedCertificate?.profile?.name && savedCertificate.profile.name !== creatorName && savedCertificate.profile.institution?.trim() ? savedCertificate : null
    return { tasks, profile, certificate }
  } catch { return { tasks: [], profile: defaultProfile, certificate: null } }
}
const makeCertificate = (tasks: Task[], profile: Profile): Certificate | null => tasks.length > 0 && tasks.every(task => task.done) && profile.name.trim() && profile.institution.trim()
  ? { id: crypto.randomUUID?.() || `${Date.now()}`, issuedAt: new Date().toISOString(), taskCount: tasks.length, titles: tasks.map(task => task.title), profile: { ...profile } }
  : null

export default function Planner() {
  const [data, setData] = useState<PlannerData>(loadPlanner)
  const [selectedDate, setSelectedDate] = useState(freshDate)
  const [month, setMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1) })
  const [title, setTitle] = useState('')
  const [details, setDetails] = useState('')
  const [taskTime, setTaskTime] = useState('')
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('normal')
  const [taskFilter, setTaskFilter] = useState<'all' | 'pending' | 'completed'>('all')
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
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
  const dayTasks = data.tasks.filter(task => task.date === selectedDate).sort((a, b) => Number(a.done) - Number(b.done) || (a.time || '').localeCompare(b.time || ''))
  const visibleDayTasks = dayTasks.filter(task => taskFilter === 'all' || (taskFilter === 'pending' ? !task.done : task.done))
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
    if (editingTaskId) {
      setData(current => ({ ...current, tasks: current.tasks.map(task => task.id === editingTaskId ? { ...task, title: cleanTitle, details: details.trim(), time: taskTime, priority: taskPriority } : task) }))
    } else {
      setData(current => ({ ...current, tasks: [{ id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`, title: cleanTitle, details: details.trim(), date: selectedDate, done: false, time: taskTime, priority: taskPriority }, ...current.tasks], certificate: null }))
    }
    setTitle(''); setDetails(''); setTaskTime(''); setTaskPriority('normal'); setEditingTaskId(null)
  }
  const startTaskEdit = (task: Task) => { setEditingTaskId(task.id); setTitle(task.title); setDetails(task.details); setTaskTime(task.time || ''); setTaskPriority(task.priority || 'normal') }
  const cancelTaskEdit = () => { setEditingTaskId(null); setTitle(''); setDetails(''); setTaskTime(''); setTaskPriority('normal') }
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
      const response = await fetch(path)
      if (!response.ok) throw new Error('Certificate image asset unavailable')
      const blob = await response.blob()
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(blob)
      })
    }
    const imageFrom = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve(image)
      image.onerror = () => reject(new Error('Could not prepare certificate artwork'))
      image.src = src
    })
    try {
      const [logoData, signatureData] = await Promise.all([toDataUrl('/orbit-logo-light.svg'), toDataUrl('/creator-signature.png')])
      const [logo, signature] = await Promise.all([imageFrom(logoData), imageFrom(signatureData)])
      const canvas = document.createElement('canvas')
      canvas.width = 1800
      canvas.height = 1273
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Your browser could not create the certificate image')
      const center = canvas.width / 2
      const drawText = (value: string, y: number, font: string, color: string, maxWidth = 1450) => {
        ctx.font = font
        ctx.fillStyle = color
        ctx.textAlign = 'center'
        const match = font.match(/(\d+(?:\.\d+)?)px/)
        if (match) {
          const base = Number(match[1])
          const measured = ctx.measureText(value).width
          if (measured > maxWidth) ctx.font = font.replace(`${base}px`, `${Math.max(24, Math.floor(base * maxWidth / measured))}px`)
        }
        ctx.fillText(value, center, y, maxWidth)
      }
      const background = ctx.createLinearGradient(0, 0, canvas.width, canvas.height)
      background.addColorStop(0, '#fffef9'); background.addColorStop(1, '#f8f3e5')
      ctx.fillStyle = background; ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.strokeStyle = '#152039'; ctx.lineWidth = 18; ctx.strokeRect(22, 22, canvas.width - 44, canvas.height - 44)
      ctx.strokeStyle = '#c99a39'; ctx.lineWidth = 3; ctx.strokeRect(42, 42, canvas.width - 84, canvas.height - 84)
      ctx.strokeStyle = '#dec788'; ctx.lineWidth = 2; ctx.strokeRect(57, 57, canvas.width - 114, canvas.height - 114)
      ctx.drawImage(logo, center - 210, 90, 420, 108)
      drawText('FOCUS WITH INTENTION  ·  CELEBRATE YOUR PROGRESS', 244, '700 17px Arial', '#94670f', 1400)
      ctx.strokeStyle = '#c59a42'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(490, 286); ctx.lineTo(850, 286); ctx.moveTo(950, 286); ctx.lineTo(1310, 286); ctx.stroke()
      drawText('✦', 294, '24px Georgia', '#bd912e', 60)
      drawText('Study Achievement', 378, '500 66px Georgia', '#182543')
      drawText('This certificate is proudly presented to', 432, '20px Arial', '#475569')
      drawText(profile.name, 510, 'italic 58px Georgia', '#996a15', 1380)
      ctx.strokeStyle = '#c7a45b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(360, 532); ctx.lineTo(1440, 532); ctx.stroke()
      drawText(profile.institution, 574, '700 25px Arial', '#334155', 1420)
      if (profile.course) drawText(profile.course, 615, 'italic 20px Arial', '#64748b', 1420)
      drawText('In recognition of completing every task in your personal study plan.', 678, '20px Arial', '#475569', 1440)
      drawText('Your steady effort and commitment deserve to be celebrated.', 711, '20px Arial', '#475569', 1440)
      ctx.fillStyle = '#fffdf7'; ctx.strokeStyle = '#d9c48c'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(594, 746); ctx.lineTo(1206, 746); ctx.quadraticCurveTo(1235, 746, 1235, 775); ctx.lineTo(1235, 775); ctx.quadraticCurveTo(1235, 804, 1206, 804); ctx.lineTo(594, 804); ctx.quadraticCurveTo(565, 804, 565, 775); ctx.lineTo(565, 775); ctx.quadraticCurveTo(565, 746, 594, 746); ctx.closePath(); ctx.fill(); ctx.stroke()
      drawText(`Tasks completed  ·  ${certificate.taskCount}  ·  100% of your plan`, 783, '18px Arial', '#526176', 640)
      drawText(`Awarded ${new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date(certificate.issuedAt))}`, 851, '18px Arial', '#657187', 1400)
      ctx.drawImage(signature, center - 110, 882, 220, 76)
      ctx.strokeStyle = '#7b8493'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(center - 205, 962); ctx.lineTo(center + 205, 962); ctx.stroke()
      drawText(creatorName, 991, '700 19px Arial', '#17233c', 700)
      drawText('Founder & Creator, Orbit Focus Clock', 1020, '15px Arial', '#64748b', 900)
      drawText('A personal study achievement  ·  Created with Orbit Focus Clock', 1092, '14px Arial', '#7b8493', 1400)
      drawText(`Certificate ID · ORBIT-${new Date(certificate.issuedAt).getFullYear()}-${certificate.id.slice(0, 8).toUpperCase()}`, 1120, '13px monospace', '#98a1af', 1400)
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Certificate image export failed')), 'image/png'))
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `orbit-study-certificate-${profile.name.trim().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'learner'}.png`
      anchor.style.display = 'none'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (error) {
      console.error('Certificate image download failed', error)
      window.alert('Could not prepare the certificate image. Please try Print / Save as PDF instead.')
    }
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
        <div className="calendar-grid calendar-days">{days.map(date => { const key = localKey(date); const tasks = data.tasks.filter(task => task.date === key); return <button key={key} className={`calendar-day ${date.getMonth() !== month.getMonth() ? 'outside' : ''} ${key === selectedDate ? 'selected' : ''} ${key === freshDate() ? 'today' : ''}`} onClick={() => { if (editingTaskId) cancelTaskEdit(); setSelectedDate(key); if (date.getMonth() !== month.getMonth()) setMonth(new Date(date.getFullYear(), date.getMonth(), 1)) }} aria-label={`${new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(date)}${tasks.length ? `, ${tasks.length} tasks` : ''}`}><span>{date.getDate()}</span>{tasks.length > 0 && <i className={tasks.every(task => task.done) ? 'all-done' : ''}/>}</button> })}</div>
        <div className="calendar-legend"><span><i/>Tasks planned</span><span><i className="all-done"/>All done</span><button onClick={() => { setSelectedDate(freshDate()); setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1)) }}>Today</button></div>
      </section>
      <section className="planner-tasks glass" aria-label="Tasks for selected date">
        <div className="planner-section-heading"><div><span className="micro-label">DAY PLAN</span><h2>{selectedDateLabel}</h2></div><CalendarDays size={19}/></div>
        <form className="task-form" onSubmit={addTask}><label htmlFor="study-task-title">{editingTaskId ? 'Edit study task' : 'Add a study task'}</label><input id="study-task-title" value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. Revise chapter 4" maxLength={100} required/><textarea value={details} onChange={event => setDetails(event.target.value)} placeholder="Notes or a small goal (optional)" rows={2} maxLength={300}/><div className="task-planning-options"><label htmlFor="study-task-time">Time<input id="study-task-time" type="time" value={taskTime} onChange={event => setTaskTime(event.target.value)}/></label><label htmlFor="study-task-priority">Priority<select id="study-task-priority" value={taskPriority} onChange={event => setTaskPriority(event.target.value as TaskPriority)}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select></label></div><div className="task-form-actions"><button className="start-button" type="submit">{editingTaskId ? <Check size={16}/> : <Plus size={16}/>} {editingTaskId ? 'Save task' : 'Add task for this day'}</button>{editingTaskId && <button className="cancel-task-edit" type="button" onClick={cancelTaskEdit}><X size={15}/>Cancel</button>}</div></form>
        <div className="task-filters" role="group" aria-label="Filter day plan">{(['all', 'pending', 'completed'] as const).map(filter => <button key={filter} className={taskFilter === filter ? 'active' : ''} onClick={() => setTaskFilter(filter)}>{filter === 'all' ? `All ${dayTasks.length}` : filter === 'pending' ? `To do ${dayTasks.filter(task => !task.done).length}` : `Done ${dayTasks.filter(task => task.done).length}`}</button>)}</div><div className="task-list">{visibleDayTasks.length ? visibleDayTasks.map(task => <article className={`task-item ${task.done ? 'done' : ''}`} key={task.id}><button className="task-check" onClick={() => toggleTask(task.id)} aria-label={task.done ? `Mark ${task.title} incomplete` : `Complete ${task.title}`}>{task.done && <Check size={15}/>}</button><div className="task-copy"><div className="task-title-row"><strong>{task.title}</strong><span className={`task-priority ${task.priority || 'normal'}`}>{task.priority || 'normal'}</span></div>{(task.time || task.details) && <p>{task.time && <span className="task-time"><Clock3 size={12}/>{task.time}</span>}{task.details && <span>{task.details}</span>}</p>}</div><button className="task-edit" onClick={() => startTaskEdit(task)} aria-label={`Edit ${task.title}`}><Pencil size={15}/></button><button className="task-delete" onClick={() => deleteTask(task.id)} aria-label={`Delete ${task.title}`}><Trash2 size={15}/></button></article>) : <div className="planner-empty"><CalendarDays size={22}/><span>{dayTasks.length ? 'No tasks match this filter.' : 'No tasks planned for this day yet.'}</span></div>}</div>
      </section>
    </div>
    <section className="profile-card glass"><div className="planner-section-heading"><div><span className="micro-label">CERTIFICATE RECIPIENT</span><h2>Add your details</h2></div><UserRound size={19}/></div><p>Your name and college are required. These details are printed on your certificate and saved only in this browser.</p><div className="profile-fields"><label>Your full name <em>Required</em><input value={data.profile.name} onChange={event => updateProfile('name', event.target.value)} maxLength={80} placeholder="Enter the learner's name" autoComplete="name" required/></label><label>College name <em>Required</em><input value={data.profile.institution} onChange={event => updateProfile('institution', event.target.value)} maxLength={120} placeholder="Enter college or institution" autoComplete="organization" required/></label><label>Course or subject <span>Optional</span><input value={data.profile.course} onChange={event => updateProfile('course', event.target.value)} maxLength={100} placeholder="e.g. Biology study plan"/></label><label>About the learner <span>Optional</span><textarea value={data.profile.about} onChange={event => updateProfile('about', event.target.value)} maxLength={220} rows={2} placeholder="A short personal line"/></label></div></section>
    <section className="logo-download glass" aria-label="Orbit Focus Clock logo download"><div className="logo-download-copy"><span className="micro-label">MADE WITH ORBIT</span><h2>Orbit Focus Clock logo</h2><p>Download the project logo as a transparent PNG or scalable SVG.</p><div className="logo-download-actions"><a className="logo-download-button" href="/orbit-focus-clock-logo.png" download="orbit-focus-clock-logo.png"><Download size={16}/>Download PNG</a><a className="logo-vector-link" href="/orbit-logo.svg" download="orbit-focus-clock-logo.svg">Download SVG</a></div></div><div className="logo-download-preview"><img src="/orbit-focus-clock-logo.png" alt="Orbit Premium Focus Clock logo"/></div></section>
    {showCertificate && data.certificate && <div className="certificate-backdrop" role="presentation" onClick={() => setShowCertificate(false)}><div className="certificate-dialog" role="dialog" aria-modal="true" aria-labelledby="certificate-title" onClick={event => event.stopPropagation()}><button className="certificate-close" onClick={() => setShowCertificate(false)} aria-label="Close certificate">×</button><div className="certificate-sheet"><div className="certificate-heading"><img src="/orbit-logo-light.svg" alt="Orbit Focus Clock"/><span>FOCUS WITH INTENTION · CELEBRATE YOUR PROGRESS</span></div><div className="certificate-ornament"><i/><span>✦</span><i/></div><h2 id="certificate-title">Study Achievement</h2><p className="certificate-presented">This certificate is proudly presented to</p><strong className="certificate-name">{data.certificate.profile.name}</strong><strong className="certificate-institution">{data.certificate.profile.institution}</strong>{data.certificate.profile.course && <p className="certificate-course">{data.certificate.profile.course}</p>}<p className="certificate-message">In recognition of completing every task in your personal study plan.<br/>Your steady effort and commitment deserve to be celebrated.</p><div className="certificate-achievement"><span>Tasks completed</span><b>{data.certificate.taskCount}</b><span>·</span><span>100% of your plan</span></div><p className="certificate-date">Awarded {new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(new Date(data.certificate.issuedAt))}</p><div className="certificate-signatures"><div><img src="/creator-signature.png" alt="Lokendra Kumar’s signature"/><strong>{creatorName}</strong><span>Founder &amp; Creator, Orbit Focus Clock</span></div></div><footer>A personal study achievement · Created with Orbit Focus Clock</footer><small>Certificate ID · ORBIT-{new Date(data.certificate.issuedAt).getFullYear()}-{data.certificate.id.slice(0, 8).toUpperCase()}</small></div><div className="certificate-actions"><button onClick={downloadCertificate}><Download size={16}/>Download certificate image</button><button onClick={printCertificate}><Printer size={16}/>Print / Save as PDF</button></div></div></div>}
  </div>
}
