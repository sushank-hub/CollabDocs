import {useState,useRef,useEffect} from 'react'
import {FileText,Plus,Upload,FolderOpen,Users,Search,ChevronDown,ArrowUpRight,Menu,X,BookOpen,AlertCircle,Check,Trash2,Shield,Inbox} from 'lucide-react'
import {api} from './api'
import {Editor} from './Editor'
const initials=name=>name.split(' ').map(x=>x[0]).slice(0,2).join('')
const dateLabel=iso=>new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(iso))

function ShareDialog({doc,user,users,onClose}) {
  const [grants,setGrants]=useState([]),[email,setEmail]=useState(''),[role,setRole]=useState('editor'),[error,setError]=useState(''),[busy,setBusy]=useState(true)
  const dialog=useRef(null)
  const load=async()=>setGrants(await api(user,'/documents/'+doc.id+'/shares'))
  useEffect(()=>{dialog.current.showModal();load().catch(e=>setError(e.message)).finally(()=>setBusy(false))},[])
  const save=async(e)=>{
    e.preventDefault();setBusy(true);setError('')
    try{await api(user,'/documents/'+doc.id+'/shares',{method:'PUT',body:{email,role}});setEmail('');await load()}catch(e){setError(e.message)}finally{setBusy(false)}
  }
  const remove=async(id)=>{
    setBusy(true);setError('')
    try{await api(user,'/documents/'+doc.id+'/shares/'+id,{method:'DELETE'});await load()}catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <dialog ref={dialog} className="share-dialog" onCancel={onClose} aria-labelledby="share-title">
    <div className="flex items-start justify-between gap-3"><div><div className="modal-icon"><Users size={22}/></div><h2 id="share-title">Share document</h2><p className="text-sm text-slate-500 break-words">{doc.title}</p></div><button aria-label="Close sharing" className="icon-button" onClick={onClose}><X size={20}/></button></div>
    <form onSubmit={save} className="mt-6">
      <label className="field-label" htmlFor="email">Add a teammate</label>
      <div className="invite-row">
        <input id="email" list="demo-emails" type="email" placeholder="bob@example.com" value={email} onChange={e=>setEmail(e.target.value)} required/>
        <datalist id="demo-emails">{users.filter(u=>u.id!==user).map(u=><option key={u.id} value={u.email}>{u.name}</option>)}</datalist>
        <select aria-label="Permission" value={role} onChange={e=>setRole(e.target.value)}><option value="editor">Editor</option><option value="viewer">Viewer</option></select>
      </div>
      <p className="text-xs text-slate-500 mt-2">Editors can change content. Viewers can only read.</p>
      <button className="primary w-full mt-3 justify-center" disabled={busy}>Grant access</button>
    </form>
    {error&&<p className="inline-error" role="alert">{error}</p>}
    <div className="mt-6 mb-2 field-label">People with access</div>
    <div className="person"><span className="avatar">{initials(doc.owner.name)}</span><div className="flex-1 min-w-0"><strong>{doc.owner.name}</strong><p>{doc.owner.email}</p></div><span className="role owner">Owner</span></div>
    {grants.map(g=><div className="person" key={g.user.id}><span className="avatar avatar-muted">{initials(g.user.name)}</span><div className="flex-1 min-w-0"><strong>{g.user.name}</strong><p>{g.user.email}</p></div><span className={'role '+g.role}>{g.role}</span><button title="Revoke access" aria-label={'Revoke access for '+g.user.name} disabled={busy} className="icon-button" onClick={()=>remove(g.user.id)}><Trash2 size={16}/></button></div>)}
    <div className="share-note"><Shield size={16}/> Only the owner can grant or revoke access. Demo accounts are shared for testing.</div>
  </dialog>
}

export default function App(){
  const [users,setUsers]=useState([]),[user,setUser]=useState(localStorage.getItem('collab-user')||'alice')
  const [docs,setDocs]=useState([]),[selected,setSelected]=useState(null),[editorKey,setEditorKey]=useState(0)
  const [tab,setTab]=useState('all'),[query,setQuery]=useState(''),[busy,setBusy]=useState(true),[error,setError]=useState(''),[share,setShare]=useState(false),[nav,setNav]=useState(false)
  const editor=useRef(null),fileInput=useRef(null),action=useRef(false)
  const active=users.find(u=>u.id===user)
  const load=async(id)=>setDocs(await api(id,'/documents'))
  useEffect(()=>{
    let live=true
    Promise.all([api(null,'/users'),api(user,'/documents')]).then(([u,d])=>{if(live){setUsers(u);setDocs(d)}}).catch(e=>{if(live)setError(e.message)}).finally(()=>{if(live)setBusy(false)})
    return()=>{live=false}
  },[])
  const run=async(fn,{discard=false}={})=>{
    if(action.current)return
    action.current=true;setBusy(true);setError('')
    try {
      if(!discard&&editor.current&&!(await editor.current.flush()))throw new Error('Your unsaved changes need attention before leaving this document.')
      await fn()
    } catch(e){setError(e.message)}finally{action.current=false;setBusy(false)}
  }
  const show=doc=>{setSelected(doc);setEditorKey(k=>k+1);setNav(false)}
  const open=id=>run(async()=>show(await api(user,'/documents/'+id)))
  const create=()=>run(async()=>{const doc=await api(user,'/documents',{method:'POST',body:{title:'Untitled document'}});show(doc);setTab('all');setQuery('');setDocs(old=>[doc,...old])})
  const switchUser=id=>run(async()=>{const next=await api(id,'/documents');setSelected(null);setUser(id);localStorage.setItem('collab-user',id);setDocs(next);setTab('all');setQuery('');setNav(false)})
  const upload=e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;run(async()=>{const data=new FormData();data.append('file',file);const doc=await api(user,'/import',{method:'POST',body:data});show(doc);setDocs(old=>[doc,...old]);setTab('all');setQuery('')})}
  const updateDoc=result=>{setSelected(old=>old?.id===result.id?{...old,...result}:old);setDocs(old=>[result,...old.filter(d=>d.id!==result.id)])}
  const filtered=docs.filter(d=>(tab==='all'||(tab==='owned'?d.role==='owner':d.role!=='owner'))&&d.title.toLowerCase().includes(query.toLowerCase()))
  const counts={all:docs.length,owned:docs.filter(d=>d.role==='owner').length,shared:docs.filter(d=>d.role!=='owner').length}
  const home=next=>run(async()=>{await load(user);setSelected(null);setTab(next);setNav(false)})
  const reload=()=>{if(window.confirm('Reload the saved version? Unsaved changes in this editor will be discarded.'))run(async()=>{show(await api(user,'/documents/'+selected.id));await load(user)},{discard:true})}
  return <div className="app">
    <aside className={'sidebar '+(nav?'nav-open':'')}>
      <button className="brand" onClick={()=>home('all')} disabled={busy}><span className="brand-mark"><FileText size={22} strokeWidth={2.5}/></span><div>Collab<span>Docs</span><small>TEAM WORKSPACE</small></div></button>
      <div className="workspace-label">WORKSPACE</div>
      <div className="side-actions"><button className="primary justify-center" onClick={create} disabled={busy}><Plus size={19}/> New document</button><button className="secondary justify-center" onClick={()=>fileInput.current.click()} disabled={busy}><Upload size={17}/> Import file</button><small>TXT or Markdown · up to 64 KB</small><input ref={fileInput} type="file" accept=".txt,.md" onChange={upload} hidden/></div>
      <nav className="side-nav" aria-label="Documents">{[['all','All documents',FolderOpen],['owned','My documents',FileText],['shared','Shared with me',Users]].map(([key,label,Icon])=><button key={key} disabled={busy} className={'nav-item '+(!selected&&tab===key?'selected':'')} onClick={()=>home(key)}><Icon size={18}/><span>{label}</span><small>{counts[key]}</small></button>)}</nav>
      <div className="side-recent"><div className="workspace-label">RECENT DOCUMENTS</div>{docs.slice(0,6).map(d=><button key={d.id} className={'recent '+(selected?.id===d.id?'current':'')} onClick={()=>open(d.id)} disabled={busy}><FileText size={15}/><span>{d.title}</span>{d.role!=='owner'&&<Users size={13}/>}</button>)}</div>
      <div className="sidebar-bottom"><div className="demo-hint"><span className="demo-dot"/> Demo workspace<p>Switch accounts to try document sharing.</p></div><div className="account"><span className="avatar">{initials(active?.name||user)}</span><div className="flex-1 min-w-0"><label htmlFor="account">Demo account</label><select id="account" value={user} disabled={busy} onChange={e=>switchUser(e.target.value)}>{users.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></div><ChevronDown size={14}/></div></div>
    </aside>
    {nav&&<button className="overlay" aria-label="Close menu" onClick={()=>setNav(false)}/>}
    <main className="main">
      <div className="mobile-bar"><button aria-label="Open menu" className="icon-button" onClick={()=>setNav(true)}><Menu size={23}/></button><strong>CollabDocs</strong><span className="avatar">{initials(active?.name||user)}</span></div>
      {error&&<div className="global-error" role="alert"><AlertCircle size={18}/><span>{error}</span><button aria-label="Dismiss error" onClick={()=>setError('')}><X size={18}/></button></div>}
      {selected?<Editor key={user+'-'+selected.id+'-'+editorKey} ref={editor} busy={busy} doc={selected} user={user} onSaved={updateDoc} onShare={()=>setShare(true)} onReload={reload}/>:<div className="dashboard">
        <div className="dashboard-top"><div><div className="eyebrow">PERSONAL WORKSPACE</div><h1>{tab==='all'?'Your documents':tab==='owned'?'My documents':'Shared with me'}</h1><p>Find your work, start something new, or pick up where you left off.</p></div><button className="primary" onClick={create} disabled={busy}><Plus size={18}/> New document</button></div>
        {tab==='all'&&<div className="hero"><div><div className="hero-icon"><BookOpen size={23}/></div><h2>Start with an existing draft.</h2><p>Import a text or Markdown file and turn it into an editable document.</p><button onClick={()=>fileInput.current.click()} disabled={busy}>Import a draft <ArrowUpRight size={15}/></button></div><div aria-hidden="true" className="hero-visual"><div className="mock-sheet"><div/><div/><div/><span/><span/><span/><span/></div><div className="mock-chip"><Check size={15}/> Saved</div></div></div>}
        <div className="list-head"><h2>{tab==='all'?'Recent documents':tab==='owned'?'Owned by you':'Shared documents'} <span>{filtered.length}</span></h2><div className="search"><Search size={17}/><input aria-label="Search documents" placeholder="Search documents" value={query} onChange={e=>setQuery(e.target.value)}/></div></div>
        <div className="doc-list">
          <div className="list-columns"><span>Document</span><span>Access</span><span>Last updated</span><span/></div>
          {filtered.map(d=><button className="document-row" key={d.id} onClick={()=>open(d.id)} disabled={busy}><div className="doc-name"><span className="file-icon"><FileText size={21}/></span><div><strong>{d.title}</strong><small>{d.role==='owner'?'Owned by you':'By '+d.owner.name}</small></div></div><span className={'role '+d.role}>{d.role}</span><span className="date">{dateLabel(d.updated_at)}</span><ArrowUpRight size={17} className="row-arrow"/></button>)}
          {!filtered.length&&<div className="empty"><Inbox size={32}/><h3>{busy?'Loading documents…':query?'No matching documents':'Nothing here yet'}</h3><p>{query?'Try a different title.':tab==='shared'?'Documents shared with your account will appear here.':'Create a document or import a file to begin.'}</p>{!query&&tab!=='shared'&&!busy&&<button className="secondary" onClick={create}><Plus size={16}/> Create document</button>}</div>}
        </div>
      </div>}
    </main>
    {share&&selected&&<ShareDialog doc={selected} user={user} users={users} onClose={()=>setShare(false)}/>}
  </div>
}
