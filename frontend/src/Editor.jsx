import {useState,useRef,useEffect,useImperativeHandle,forwardRef,useCallback} from 'react'
import {useEditor, EditorContent, useEditorState} from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {Bold,Italic,Underline,List,ListOrdered,Undo2,Redo2,CheckCircle2,CloudUpload,AlertCircle,Lock,Share2,RefreshCw} from 'lucide-react'
import {api} from './api'

function Toolbar({editor,busy}) {
  const state=useEditorState({editor,selector:({editor:e})=>e ? ({
    bold:e.isActive('bold'),italic:e.isActive('italic'),underline:e.isActive('underline'),bullet:e.isActive('bulletList'),ordered:e.isActive('orderedList'),
    heading:[1,2,3,4,5,6].find(level=>e.isActive('heading',{level})) || 0,
    undo:e.can().undo(),redo:e.can().redo()
  }):null})
  if(!editor || !state) return null
  const tool=(name,Icon,active,fn,disabled=false)=><button type="button" title={name} aria-label={name} aria-pressed={active===undefined?undefined:active} disabled={disabled||busy} className={'tool '+(active?'active':'')} onMouseDown={e=>e.preventDefault()} onClick={fn}><Icon size={18}/></button>
  return <div className="toolbar" role="toolbar" aria-label="Text formatting">
    {tool('Undo',Undo2,undefined,()=>editor.chain().focus().undo().run(),!state.undo)}
    {tool('Redo',Redo2,undefined,()=>editor.chain().focus().redo().run(),!state.redo)}
    <i className="tool-divider"/>
    <select aria-label="Text style" className="style-select" disabled={busy} value={state.heading} onChange={e=>{const level=Number(e.target.value);const chain=editor.chain().focus();level?chain.setHeading({level}).run():chain.setParagraph().run()}}>
      <option value="0">Normal text</option>{[1,2,3,4,5,6].map(n=><option key={n} value={n}>Heading {n}</option>)}
    </select>
    <i className="tool-divider"/>
    {tool('Bold',Bold,state.bold,()=>editor.chain().focus().toggleBold().run())}
    {tool('Italic',Italic,state.italic,()=>editor.chain().focus().toggleItalic().run())}
    {tool('Underline',Underline,state.underline,()=>editor.chain().focus().toggleUnderline().run())}
    <i className="tool-divider"/>
    {tool('Bulleted list',List,state.bullet,()=>editor.chain().focus().toggleBulletList().run())}
    {tool('Numbered list',ListOrdered,state.ordered,()=>editor.chain().focus().toggleOrderedList().run())}
  </div>
}
export const Editor=forwardRef(function Editor({doc,user,onSaved,onShare,onReload,busy},ref) {
  const writable=doc.role!=='viewer'
  const [title,setTitle]=useState(doc.title)
  const [status,setStatus]=useState('saved')
  const [error,setError]=useState('')
  const [words,setWords]=useState(0)
  const snapshot=useRef({title:doc.title,content:doc.content})
  const revision=useRef(doc.revision)
  const change=useRef(0), committed=useRef(0), inflight=useRef(null), timer=useRef(null), mounted=useRef(true)
  const savedCallback=useRef(onSaved);savedCallback.current=onSaved
  const flush=useCallback(async()=>{
    clearTimeout(timer.current)
    if(!writable) return true
    if(inflight.current) return inflight.current
    if(change.current===committed.current) return true
    const save=async()=>{
      try {
        while(change.current!==committed.current) {
          const version=change.current
          const payload={...snapshot.current,revision:revision.current}
          if(!payload.title.trim()) throw new Error('Enter a title before saving.')
          if(mounted.current){setStatus('saving');setError('')}
          const result=await api(user,'/documents/'+doc.id,{method:'PUT',body:payload})
          revision.current=result.revision;committed.current=version
          if(mounted.current) savedCallback.current(result)
        }
        if(mounted.current){setStatus('saved');setError('')}
        return true
      } catch(e) {
        if(mounted.current){setStatus('error');setError(e.message)}
        return false
      }
    }
    inflight.current=save()
    try{return await inflight.current}finally{inflight.current=null}
  },[doc.id,user,writable])
  const schedule=useCallback(()=>{
    change.current++
    setStatus('dirty');setError('')
    clearTimeout(timer.current)
    timer.current=setTimeout(flush,700)
  },[flush])
  const editor=useEditor({
    extensions:[StarterKit.configure({link:false, trailingNode:false})],
    content:doc.content,editable:writable,
    editorProps:{attributes:{class:'document-content', 'aria-label':'Document content', role:'textbox','aria-multiline':'true'}},
    onCreate:({editor:e})=>setWords(e.getText().trim().split(/\s+/).filter(Boolean).length),
    onUpdate:({editor:e})=>{
      snapshot.current={...snapshot.current,content:e.getJSON()}
      setWords(e.getText().trim().split(/\s+/).filter(Boolean).length);schedule()
    }
  })
  useEffect(()=>{editor?.setEditable(writable&&!busy,false)},[editor,writable,busy])
  useImperativeHandle(ref,()=>({flush,dirty:()=>change.current!==committed.current}),[flush])
  useEffect(()=>{
    mounted.current=true
    const guard=e=>{if(change.current!==committed.current){e.preventDefault();e.returnValue=''}}
    window.addEventListener('beforeunload',guard)
    return()=>{mounted.current=false;clearTimeout(timer.current);window.removeEventListener('beforeunload',guard)}
  },[])
  const labels={saved:'All changes saved',dirty:'Unsaved changes',saving:'Saving…',error:'Not saved'}
  return <section className="editor-pane">
    <header className="editor-header">
      <div className="min-w-0 flex-1">
        <div className="eyebrow">WORKSPACE / {doc.role==='owner'?'MY DOCUMENTS':'SHARED WITH ME'}</div>
        <input aria-label="Document title" className="doc-title" readOnly={!writable||busy} value={title} maxLength={120} onChange={e=>{setTitle(e.target.value);snapshot.current={...snapshot.current,title:e.target.value};schedule()}}/>
        <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500">
          <span className={'save-status '+status} role="status">{status==='saved'?<CheckCircle2 size={15}/>:status==='error'?<AlertCircle size={15}/>:<CloudUpload size={15}/>} {labels[status]}</span>
          <span>·</span><span>{doc.role==='owner'?'Owned by you':'Owned by '+doc.owner.name}</span>
          <span className={'role '+doc.role}>{doc.role}</span>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-wrap justify-end">
        {writable&&<button className="secondary" onClick={flush} disabled={busy||status==='saving'}>Save</button>}
        {doc.role==='owner'&&<button className="primary" disabled={busy} onClick={async()=>{if(await flush())onShare()}}><Share2 size={16}/> Share</button>}
        {doc.role==='viewer'&&<span className="readonly"><Lock size={15}/> View only</span>}
      </div>
    </header>
    {writable&&<Toolbar editor={editor} busy={busy}/>}
    {error&&<div className="error-strip" role="alert"><AlertCircle size={18}/><span className="flex-1">{error}</span><button onClick={flush}>Retry</button><button onClick={onReload}><RefreshCw size={14}/> Reload</button></div>}
    {writable?null:<div className="view-strip"><Lock size={14}/> You can read this document, but only editors and the owner can make changes.</div>}
    <div className="paper-scroll"><div className="paper"><EditorContent editor={editor}/></div></div>
    <footer className="editor-footer"><span>{words} {words===1?'word':'words'}</span><span>{writable?'Autosave enabled · 700 ms':'Read-only document'}</span><span>Revision {revision.current}</span></footer>
  </section>
})
