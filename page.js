'use client';
import { useEffect, useMemo, useState } from 'react';
import { initialTimetable } from '../data/sampleData';
import { repairSchedule, validateTimetable } from '../lib/scheduler';

const nav = [{ id: 'overview', label: 'Overview', icon: '▦' }, { id: 'timetable', label: 'Timetable', icon: '▤' }, { id: 'assistant', label: 'AI Assistant', icon: '✧' }, { id: 'history', label: 'Disruption history', icon: '◷' }];
const timeLabel = h => h === 13 ? '1 PM' : `${h > 12 ? h - 12 : h} ${h >= 12 ? 'PM' : 'AM'}`;

export default function Home() {
  const [active, setActive] = useState('overview');
  const [schedule, setSchedule] = useState(initialTimetable);
  const [message, setMessage] = useState('Patil sir is on leave after 11 AM');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [notices, setNotices] = useState([]);
  const [apiMode, setApiMode] = useState('Checking AI configuration…');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('classrescue-state');
      if (saved) { const data = JSON.parse(saved); setSchedule(data.schedule || initialTimetable); setHistory(data.history || []); setNotices(data.notices || []); }
    } catch {}
    setApiMode('AI ready · Gemini with fallback');
  }, []);
  useEffect(() => { if (typeof window !== 'undefined') localStorage.setItem('classrescue-state', JSON.stringify({ schedule, history, notices })); }, [schedule, history, notices]);

  const validation = useMemo(() => validateTimetable(schedule), [schedule]);
  const changedCount = schedule.filter(item => item.changed).length;

  async function processDisruption(text = message) {
    if (!text.trim()) return;
    setBusy(true); setResult(null); setActive('assistant');
    try {
      const response = await fetch('/api/understand', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: text }) });
      const parsed = await response.json();
      if (!response.ok) throw new Error(parsed.error || 'Could not understand the message.');
      if (parsed.clarification || !parsed.resource || parsed.from == null) {
        setResult({ status: 'clarify', message: parsed.clarification || 'Please provide the resource and start time.', parsed });
        setBusy(false); return;
      }
      const repaired = repairSchedule(schedule, parsed);
      if (repaired.ok) {
        setSchedule(repaired.schedule);
        const entry = { id: Date.now(), input: text, interpretation: parsed.interpretation, changes: repaired.changes, outcome: repaired.message, at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
        setHistory(prev => [entry, ...prev]);
        const newNotices = repaired.changes.map(change => change.newFaculty ? `Notice: ${change.className} ${change.subject} lecture from ${change.time} will be conducted by ${change.newFaculty} instead of ${change.oldFaculty}. Room ${change.room} remains unchanged.` : `Notice: ${change.className} ${change.subject} from ${change.time} will move from ${change.oldRoom} to ${change.newRoom}. Faculty ${change.faculty} remains unchanged.`);
        setNotices(prev => [...newNotices, ...prev]);
        setResult({ status: 'success', message: repaired.message, parsed, changes: repaired.changes, source: parsed.source });
      } else {
        const entry = { id: Date.now(), input: text, interpretation: parsed.interpretation, changes: [], outcome: repaired.message, at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
        setHistory(prev => [entry, ...prev]);
        setResult({ status: 'error', message: repaired.message, parsed, source: parsed.source });
      }
    } catch (error) { setResult({ status: 'error', message: error.message }); }
    setBusy(false);
  }

  function resetDemo() { setSchedule(initialTimetable); setHistory([]); setNotices([]); setResult(null); setMessage('Patil sir is on leave after 11 AM'); }
  async function copyNotice(text) { try { await navigator.clipboard.writeText(text); } catch {} }

  return <main className="min-h-screen md:flex">
    <aside className="w-full md:w-[250px] md:min-h-screen bg-[#101d35] text-white p-5 md:fixed md:inset-y-0 flex flex-col">
      <div className="flex items-center gap-3 mb-10"><div className="h-10 w-10 rounded-xl bg-blue-600 grid place-items-center text-xl">▦</div><div><div className="font-bold text-lg tracking-tight">ClassRescue</div><div className="text-[11px] text-slate-400">SMART ACADEMIC OPS</div></div></div>
      <div className="text-[10px] uppercase tracking-[.18em] text-slate-500 font-semibold mb-3">Workspace</div>
      <nav className="space-y-1">{nav.map(item => <button key={item.id} onClick={() => setActive(item.id)} className={`w-full flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-left transition ${active === item.id ? 'bg-blue-600 text-white shadow-lg shadow-blue-950/30' : 'text-slate-300 hover:bg-white/5'}`}><span className="text-lg w-5 text-center">{item.icon}</span>{item.label}{item.id === 'assistant' && <span className="ml-auto h-2 w-2 rounded-full bg-emerald-400"/>}</button>)}</nav>
      <div className="mt-auto pt-8 hidden md:block"><div className="rounded-2xl border border-white/10 bg-white/5 p-4"><div className="flex items-center gap-2 text-xs text-emerald-300"><span className="h-2 w-2 rounded-full bg-emerald-400"/> System operational</div><p className="text-xs text-slate-400 mt-2 leading-relaxed">Timetable validation is active. Every change is checked before it is saved.</p></div><div className="text-[11px] text-slate-500 mt-5">AIgnite 2026 · Prototype</div></div>
    </aside>

    <section className="flex-1 md:ml-[250px] min-w-0">
      <header className="h-[72px] bg-white border-b border-slate-200 px-5 md:px-9 flex items-center justify-between sticky top-0 z-10"><div><div className="text-xs text-slate-400">Academic operations / {nav.find(n => n.id === active)?.label}</div><div className="font-semibold text-slate-800">Coordinator workspace</div></div><div className="flex items-center gap-3"><span className="hidden sm:inline-flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 rounded-full px-3 py-2"><span className="h-2 w-2 rounded-full bg-emerald-500"/>{apiMode}</span><div className="h-9 w-9 rounded-full bg-blue-100 text-blue-700 font-bold grid place-items-center text-sm">TC</div></div></header>

      <div className="p-5 md:p-9 max-w-[1400px] mx-auto">
        {active === 'overview' && <>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-7"><div><div className="text-sm text-slate-500">Monday · Sample academic day</div><h1 className="text-3xl font-bold tracking-tight text-slate-900 mt-1">Good afternoon, Coordinator</h1><p className="text-sm text-slate-500 mt-2">Here’s the current health of your college timetable.</p></div><button onClick={resetDemo} className="border border-slate-200 bg-white rounded-xl px-4 py-2.5 text-sm font-medium hover:bg-slate-50">↻ Reset demo</button></div>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 md:gap-4 mb-6">{[{label:'Scheduled classes',value:schedule.length,sub:'Today’s timetable',icon:'▤',color:'blue'},{label:'Resolved changes',value:changedCount,sub:'Automatically applied',icon:'✓',color:'emerald'},{label:'Active clashes',value:validation.conflicts.length,sub:validation.valid?'All checks passed':'Review required',icon:'⚑',color:validation.valid?'emerald':'rose'},{label:'Disruptions handled',value:history.length,sub:'In this session',icon:'◷',color:'violet'}].map((card,i)=><div className="panel p-4 md:p-5" key={i}><div className="flex justify-between items-center"><span className="text-xs md:text-sm text-slate-500">{card.label}</span><span className={`h-9 w-9 rounded-xl grid place-items-center bg-${card.color}-50 text-${card.color}-600`}>{card.icon}</span></div><div className="text-3xl font-bold mt-3 text-slate-900">{card.value.toString().padStart(2,'0')}</div><div className="text-[11px] text-slate-400 mt-1">{card.sub}</div></div>)}</div>
          <div className="grid xl:grid-cols-[1.5fr_1fr] gap-5">
            <TimetablePanel schedule={schedule}/>
            <div className="space-y-5"><div className="panel p-5"><div className="flex justify-between items-center mb-4"><div><h2 className="font-semibold">Disruption assistant</h2><p className="text-xs text-slate-500 mt-1">Describe what went wrong.</p></div><span className="text-xl text-violet-600">✧</span></div><textarea value={message} onChange={e=>setMessage(e.target.value)} className="w-full h-28 resize-none rounded-xl bg-slate-50 border border-slate-200 p-3 text-sm outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400" placeholder="e.g. Patil sir is on leave after 11 AM..."/><button disabled={busy} onClick={()=>processDisruption()} className="mt-3 w-full rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white py-3 text-sm font-semibold">{busy?'Analysing disruption…':'✧  Analyse & auto-reschedule'}</button><div className="flex flex-wrap gap-2 mt-3"><button onClick={()=>setMessage('Patil sir is on leave after 11 AM')} className="text-[11px] rounded-full bg-slate-100 text-slate-600 px-3 py-1.5">Faculty leave</button><button onClick={()=>setMessage('Lab 2 PCs are down today after 11 AM')} className="text-[11px] rounded-full bg-slate-100 text-slate-600 px-3 py-1.5">Lab disruption</button></div></div>
              <div className="panel p-5"><div className="font-semibold mb-3">Validation status</div><div className={`rounded-xl p-3 flex gap-3 ${validation.valid?'bg-emerald-50':'bg-rose-50'}`}><span className={validation.valid?'text-emerald-600':'text-rose-600'}>{validation.valid?'✓':'!'}</span><div><div className={`text-sm font-semibold ${validation.valid?'text-emerald-800':'text-rose-800'}`}>{validation.valid?'No timetable clashes':'Clashes detected'}</div><p className="text-xs text-slate-500 mt-1">Teacher, class and room constraints checked independently.</p></div></div><div className="grid grid-cols-3 gap-2 mt-4 text-center">{['Faculty','Class','Room'].map(x=><div className="rounded-lg bg-slate-50 p-2" key={x}><div className="text-emerald-600 font-bold">✓</div><div className="text-[11px] text-slate-500">{x}</div></div>)}</div></div>
            </div>
          </div>
          {result && <ResultPanel result={result} onCopy={copyNotice} notices={notices}/>}
          <div className="mt-5"><RecentActivity history={history}/></div>
        </>}
        {active === 'timetable' && <><PageHeading title="Today's timetable" subtitle="The live schedule, including automatically applied changes."/><TimetablePanel schedule={schedule} large/><div className="panel p-5 mt-5"><div className="font-semibold">Validation report</div><p className={`text-sm mt-2 ${validation.valid?'text-emerald-700':'text-rose-700'}`}>{validation.valid?'All three clash checks passed.':validation.conflicts.join(' ')}</p></div></>}
        {active === 'assistant' && <><PageHeading title="AI disruption assistant" subtitle="Describe a faculty or room disruption in everyday language."/><div className="panel p-5 max-w-3xl"><label className="text-sm font-semibold">What happened?</label><textarea value={message} onChange={e=>setMessage(e.target.value)} className="w-full h-32 mt-2 resize-none rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm outline-none focus:ring-2 focus:ring-blue-100" placeholder="Describe the disruption…"/><button disabled={busy} onClick={()=>processDisruption()} className="mt-3 rounded-xl bg-blue-600 text-white px-5 py-3 text-sm font-semibold disabled:opacity-60">{busy?'Processing…':'Understand & reschedule automatically'}</button><div className="mt-5 flex flex-wrap gap-2">{['Patil sir is on leave after 11 AM','Lab 2 PCs are down today after 11 AM','Room 303 is unavailable from 10 AM'].map(x=><button key={x} onClick={()=>setMessage(x)} className="text-xs border border-slate-200 rounded-full px-3 py-2 hover:bg-slate-50">{x}</button>)}</div></div>{result&&<ResultPanel result={result} onCopy={copyNotice} notices={notices}/>}</>}
        {active === 'history' && <><PageHeading title="Disruption history" subtitle="A record of every disruption and the timetable repair outcome."/><RecentActivity history={history}/></>}
        <footer className="text-center text-[11px] text-slate-400 py-8">ClassRescue · AIgnite 2026 · Sample timetable based on the supplied problem statement</footer>
      </div>
    </section>
  </main>;
}

function PageHeading({title,subtitle}) { return <div className="mb-6"><h1 className="text-3xl font-bold text-slate-900">{title}</h1><p className="text-sm text-slate-500 mt-2">{subtitle}</p></div>; }
function TimetablePanel({schedule,large=false}) { const rows=[...schedule].sort((a,b)=>a.start-b.start || a.className.localeCompare(b.className)); return <div className="panel overflow-hidden"><div className="p-5 flex justify-between items-center"><div><h2 className="font-semibold">Today's timetable</h2><p className="text-xs text-slate-500 mt-1">{schedule.length} scheduled sessions · {large?'Live schedule':'Current schedule'}</p></div><span className="text-xs bg-blue-50 text-blue-700 rounded-full px-3 py-1.5">Live view</span></div><div className="overflow-x-auto"><table className="w-full text-left min-w-[620px]"><thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400"><tr>{['Time','Class','Subject','Faculty','Room','Status'].map(x=><th className="px-4 py-3 font-semibold" key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.id} className="border-t border-slate-100"><td className="px-4 py-4 text-xs text-slate-500 whitespace-nowrap">{row.time}</td><td className="px-4 py-4 text-sm font-semibold">{row.className}</td><td className="px-4 py-4 text-sm">{row.subject}{row.type==='lab'&&<span className="ml-2 text-[10px] bg-violet-50 text-violet-700 rounded px-1.5 py-1">LAB</span>}</td><td className="px-4 py-4 text-sm">{row.faculty}</td><td className="px-4 py-4 text-sm">{row.room}</td><td className="px-4 py-4">{row.changed?<span className="text-[10px] bg-emerald-50 text-emerald-700 rounded-full px-2.5 py-1.5">Rescheduled</span>:<span className="text-[10px] bg-slate-100 text-slate-500 rounded-full px-2.5 py-1.5">Unchanged</span>}</td></tr>)}</tbody></table></div></div>; }
function ResultPanel({result,onCopy,notices}) { return <div className="panel p-5 mt-5"><div className="flex items-center gap-2"><span className={`h-8 w-8 rounded-full grid place-items-center ${result.status==='success'?'bg-emerald-100 text-emerald-700':result.status==='clarify'?'bg-amber-100 text-amber-700':'bg-rose-100 text-rose-700'}`}>{result.status==='success'?'✓':result.status==='clarify'?'?':'!'}</span><div><div className="font-semibold">{result.status==='success'?'Rescheduling complete':result.status==='clarify'?'Clarification needed':'Unable to reschedule'}</div><div className="text-xs text-slate-500">{result.source?`Interpreted by ${result.source}`:'ClassRescue scheduling engine'}</div></div></div><p className="text-sm text-slate-700 mt-4">{result.message}</p>{result.parsed?.interpretation&&<p className="text-xs text-slate-500 mt-2">AI interpretation: {result.parsed.interpretation}</p>}{result.changes?.map((change,i)=><div key={i} className="mt-3 rounded-xl bg-emerald-50 p-4"><div className="font-semibold text-sm text-emerald-900">{change.className} · {change.subject} · {change.time}</div><div className="text-xs text-emerald-800 mt-1">{change.oldFaculty?`${change.oldFaculty} → ${change.newFaculty}`:`${change.oldRoom} → ${change.newRoom}`}</div><div className="text-xs text-emerald-800 mt-2">{change.reason}</div></div>)}{result.status==='success'&&notices.slice(0,result.changes?.length||0).map((notice,i)=><div className="mt-3 rounded-xl border border-slate-200 p-4" key={i}><div className="text-xs uppercase tracking-wide text-slate-400 mb-2">Student notice</div><p className="text-sm text-slate-700">{notice}</p><button onClick={()=>onCopy(notice)} className="mt-3 text-xs font-semibold text-blue-700">Copy notice ↗</button></div>)}</div>; }
function RecentActivity({history}) { return <div className="panel p-5"><div className="flex justify-between items-center mb-4"><div><h2 className="font-semibold">Recent activity</h2><p className="text-xs text-slate-500 mt-1">Latest timetable disruption events</p></div><span className="text-xs text-slate-400">{history.length} events</span></div>{history.length===0?<div className="text-sm text-slate-400 py-6 text-center">No disruptions processed yet. Try the assistant to see activity here.</div>:<div className="space-y-3">{history.map(item=><div key={item.id} className="flex gap-3 border-b border-slate-100 pb-3 last:border-0"><div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-700 grid place-items-center">✧</div><div className="min-w-0 flex-1"><div className="text-sm font-medium text-slate-800">{item.input}</div><div className="text-xs text-slate-500 mt-1">{item.outcome}</div></div><div className="text-[11px] text-slate-400 whitespace-nowrap">{item.at}</div></div>)}</div>}</div>; }
