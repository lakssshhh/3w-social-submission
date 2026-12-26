import React, {useState} from 'react'
import {Heart, MessageCircle, Send, UserRound} from 'lucide-react'
import {api, base, session} from './api.js'

export function Avatar({name}){
  return <span className="avatar">{name?name[0].toUpperCase():<UserRound/>}</span>
}
export function Post({post,open,reward}){
  const [p,set]=useState(post),[expanded,expand]=useState(false),[comment,write]=useState(''),[busy,lock]=useState(false),[error,warn]=useState('')
  const name=session?.name,liked=p.likes.some(l=>l.name===name)
  async function change(isLike){
    if(!session)return open()
    lock(true);warn('')
    // Optimistic update with rollback if the server rejects the action.
    set(isLike?{...p,likes:liked?p.likes.filter(l=>l.name!==name):[...p.likes,{name}]}:
      {...p,comments:[...p.comments,{name,text:comment}]})
    try{
      set(await api('/posts/'+p._id+(isLike?'/like':'/comments'),isLike?'PUT':'POST',isLike?{liked:!liked}:{text:comment}))
      if(!isLike)write('')
      reward()
    }catch(e){set(p);warn(e.message)}finally{lock(false)}
  }
  return <article>
    <div className="row"><Avatar name={p.author}/><div className="grow"><strong>{p.author}</strong><small>{new Date(p.created).toLocaleString()}</small></div></div>
    {p.text&&<p>{p.text}</p>}
    {p.hasImage&&<img loading="lazy" decoding="async" src={base+'/images/'+p._id} alt={'Photo by '+p.author}/>}
    <div className="row actions"><button disabled={busy} aria-pressed={liked} className={liked?'liked':''} onClick={()=>change(true)}><Heart fill={liked?'currentColor':'none'}/>{p.likes.length} Likes</button>
    <button aria-expanded={expanded} onClick={()=>expand(!expanded)}><MessageCircle/>{p.comments.length} Comments</button></div>
    {expanded&&<div>
      {!!p.likes.length&&<small>Liked by {p.likes.map(l=>l.name).join(', ')}</small>}
      {p.comments.map((c,i)=><p className="comment" key={i}><strong>{c.name}</strong> {c.text}</p>)}
      <form className="row" onSubmit={e=>{e.preventDefault();change(false)}}><input aria-label="Add a comment" disabled={busy} placeholder="Add a comment…" value={comment} maxLength={500} onChange={e=>write(e.target.value)}/><button aria-label="Send comment" disabled={busy||!comment.trim()}><Send/></button></form>
    </div>}
    <small role="alert">{error}</small>
  </article>
}
