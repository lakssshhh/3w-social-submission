import {useEffect, useRef, useState} from 'react'
import {api} from './api.js'

// Scores can change between requests. Keep the original card and its local state.
function appendPage(previous, incoming) {
  const seen = new Set(previous.map(post => post._id))
  return previous.concat(incoming.filter(post => !seen.has(post._id)))
}

export function useFeed(query) {
  const [rows,set]=useState([]),[next,page]=useState(null)
  const [busy,lock]=useState(true),[error,warn]=useState('')
  const generation=useRef(0)
  async function load(cursor){
    // Ignore responses belonging to an earlier filter or refresh.
    const current=++generation.current
    lock(true);warn('')
    if(!cursor){set([]);page(null)}
    try{
      const result=await api('/posts?'+new URLSearchParams({...query,...cursor}))
      if(current!==generation.current)return
      set(old=>cursor?appendPage(old, result.rows):result.rows)
      page(result.next)
    }catch(e){if(current===generation.current)warn(e.message)}
    finally{if(current===generation.current)lock(false)}
  }
  useEffect(()=>{load()},[query])
  return {rows, next, busy, error, load}
}
