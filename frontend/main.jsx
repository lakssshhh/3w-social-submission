import {Post, Avatar} from './Post.jsx'
import {useFeed} from './useFeed.js'
import React,{useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Camera,Heart,MessageCircle,Send,Sun,Moon,Search,Plus,Star,Users,SquarePen,Sparkles,X,LogOut,UserRound,RefreshCw} from 'lucide-react'
import './style.css'

import {api,session} from './api.js'
function Login({close}){
  const [signup,mode]=useState(false),[message,say]=useState(''),[busy,setBusy]=useState(false)
  const dialog=useRef()
  useEffect(()=>{dialog.current.showModal()},[])
  async function submit(e){
    e.preventDefault()
    const data=Object.fromEntries(new FormData(e.target))
    setBusy(true)
    try{
      if(signup){
        await api('/auth/signup','POST',data)
        mode(false); say('Account created. Sign in to continue.')
      }else{
        sessionStorage.setItem('social',JSON.stringify(await api('/auth/login','POST',data)))
        location.reload()
      }
    }catch(err){say(err.message)}finally{setBusy(false)}
  }
  return <dialog aria-labelledby="auth-title" ref={dialog} onCancel={close}>
    <div className="row"><h2 id="auth-title">{signup?'Create account':'Sign in'}</h2><button aria-label="Close" onClick={close}><X/></button></div>
    <form onSubmit={submit}>
      {signup&&<input required autoComplete="username" aria-label="Username" name="name" placeholder="Username" pattern="[a-zA-Z0-9_]{3,24}" title="3–24 letters, numbers or underscores"/>}
      <input autoComplete="email" aria-label="Email address" name="email" type="email" placeholder="Email address" required/>
      <input autoComplete={signup?"new-password":"current-password"} aria-label="Password (at least 8 characters)" name="password" type="password" placeholder="Password (8+ characters)" minLength={8} maxLength={128} required/>
      <small role="status">{message}</small>
      <button className="blue" disabled={busy}>{signup?'Create account':'Sign in'}</button>
    </form>
    <button onClick={()=>{mode(!signup);say('')}}>{signup?'Already registered? Sign in':'New here? Create account'}</button>
  </dialog>
}
function Rewards({stats,compose,feed}){
  const {points=0,count=0,published=false}=stats
  return <aside>
    <div className="banner"><span className="coin"><Sparkles/></span><div className="grow"><strong>Daily Social Rewards</strong><small>Resets at midnight IST</small></div><b>{175-points} pts left</b></div>
    <button className="task gold" onClick={compose}><span><SquarePen/></span><div className="grow"><strong>{published?'First post published':'Publish your first post'}</strong><small>Share a post today</small></div><b>{published?'Earned':'+100 pts'}</b></button>
    <button className="task" onClick={feed}><span><Heart fill="white"/></span><div className="grow"><strong>Like & comment on posts</strong><small>+5 pts per post by another user</small></div><b>{count} / 15</b><progress value={count} max="15"/></button>
  </aside>
}
function Composer({open,created}){
  const [text,write]=useState(''),[image,attach]=useState(''),[busy,setBusy]=useState(false),[error,warn]=useState('')
  function pick(e){
    const file=e.target.files[0]
    e.target.value=''
    if(!file)return
    if(file.size>2097152)return warn('Choose an image under 2 MB')
    const reader=new FileReader()
    reader.onload=()=>{attach(reader.result);warn('')}
    reader.readAsDataURL(file)
  }
  async function post(){
    if(!session)return open()
    setBusy(true)
    try{await api('/posts','POST',{text,image});write('');attach('');warn('');created()}
    catch(e){warn(e.message)}finally{setBusy(false)}
  }
  return <section id="compose">
    <div className="row"><h2>Create Post</h2><small><Users/> Public</small></div>
    <textarea aria-label="Post content" disabled={busy} maxLength={2000} placeholder="What’s on your mind?" value={text} onChange={e=>write(e.target.value)}/>
    {image&&<div className="row"><img width="100" src={image} alt="Attachment"/><button onClick={()=>attach('')} aria-label="Remove image"><X/></button></div>}
    <small role="alert">{error}</small>
    <div className="row actions"><label><Camera/> Photo<input disabled={busy} type="file" accept="image/png,image/jpeg,image/webp" onChange={pick}/></label>
    <button className="blue" onClick={post} disabled={busy||(!text.trim()&&!image)}><Send/>{busy?'Posting…':'Post'}</button></div>
  </section>
}
function App(){
  const [login,show]=useState(false),[dark,theme]=useState(()=>localStorage.getItem("theme") ? localStorage.getItem("theme")==="dark" : matchMedia("(prefers-color-scheme: dark)").matches),[stats,update]=useState({})
  const [q,search]=useState(''),[query,filter]=useState({sort:'latest'})
  const {rows, next, busy, error, load} = useFeed(query)
  function reward(){if(session)api('/rewards').then(update).catch(()=>update({}))}
  useEffect(()=>{reward()},[])
  const open=()=>show(true)
  function compose(){document.querySelector('textarea').focus();document.querySelector('#compose').scrollIntoView({block:'center'})}
  function feed(){document.querySelector('#feed').scrollIntoView()}
  function select(sort='latest',key){
    if(key&&!session)return open()
    search('');filter(key?{[key]:session.name,sort}:{sort});feed()
  }
  return <div className={dark?'app dark':'app'}>
    <header><div className="row"><h1 className="grow">Social</h1>
      {session&&<strong className="points"><Star fill="orange"/>{stats.points??'–'}</strong>}
      <button aria-label="Dark mode" aria-pressed={dark} onClick={()=>{localStorage.setItem("theme",dark?"light":"dark");theme(!dark)}}>{dark?<Moon/>:<Sun color="orange"/>}</button>
      {session?<button title="Sign out" onClick={()=>{sessionStorage.removeItem('social');location.reload()}}><Avatar name={session.name}/><LogOut/></button>:<button className="blue" onClick={open}>Sign in</button>}
    </div>
    <form className="row" onSubmit={e=>{e.preventDefault();filter({q,sort:'latest'});feed()}}>
      <input aria-label="Search users and posts" type="search" placeholder="Search users and posts…" value={q} maxLength={80} onChange={e=>search(e.target.value)}/><button className="blue circle" aria-label="Search"><Search/></button>
    </form></header>
    <main><Rewards stats={stats} compose={compose} feed={feed}/>
    <div className="column"><Composer open={open} created={()=>{select();reward()}}/>
    <div id="feed">
      <div className="tabs">{[['latest','All Posts'],['popular','Most Liked'],['discussed','Most Commented']].map(([key,title])=><button aria-pressed={query.sort===key&&Object.keys(query).length===1} key={key} onClick={()=>select(key)} className={query.sort===key&&Object.keys(query).length===1?'blue':''}>{title}</button>)}
      <button aria-label="Refresh feed" onClick={()=>load()}><RefreshCw/></button></div>
      {Object.keys(query).length>1&&<button onClick={()=>select()}>{query.author?'My posts':query.liked?'Liked posts':'Results for “'+query.q+'”'}<X/></button>}
      {rows.map(p=><Post key={p._id} post={p} open={open} reward={reward}/>)}
      {busy?<p>Loading posts…</p>:error?<button onClick={()=>load(next)}>{error} · Retry</button>:next?<button className="blue more" onClick={()=>load(next)}>Load more</button>:!rows.length&&<section className="empty"><MessageCircle/><h3>{Object.keys(query).length>1?'No matching posts':'Start the conversation'}</h3><button onClick={compose}>Create a post</button></section>}
    </div></div></main>
    <nav aria-label="Feed navigation"><button aria-current={!query.author&&!query.liked?"page":undefined} onClick={()=>select()}><Users/>Social</button><button aria-current={query.liked?'page':undefined} onClick={()=>select('latest','liked')}><Heart/>Liked</button><button onClick={compose}><Plus/>Create</button><button aria-current={query.author?'page':undefined} onClick={()=>select('latest','author')}><UserRound/>My posts</button></nav>
    {login&&<Login close={()=>show(false)}/>}
  </div>
}
createRoot(document.getElementById('root')).render(<App/>)
