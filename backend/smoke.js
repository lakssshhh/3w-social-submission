import assert from 'node:assert/strict'
import sharp from 'sharp'
import {randomBytes} from 'node:crypto'
const base='http://localhost:4000'
async function call(path,body,token,expected=200,method=body?'POST':'GET'){
  const res=await fetch(base+path,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)})
  const json=await res.json()
  assert.equal(res.status,expected,path+' returned '+res.status+' '+(json.error||''))
  return json
}
async function account(){
  const name='user'+randomBytes(5).toString('hex')
  const body={name,email:name+'@example.org',password:randomBytes(12).toString('hex')}
  await call('/auth/signup',body,null,201)
  await call('/auth/login',{...body,password:'incorrect'},null,401)
  return call('/auth/login',body)
}
const a=await account(),b=await account()
await call('/posts',{text:'hello'},null,401)
await call('/posts',{text:'  '},a.token,400)
const image='data:image/png;base64,'+(await sharp({create:{width:12,height:12,channels:3,background:'red'}}).png().toBuffer()).toString('base64')
const photo=await call('/posts',{image},a.token,201)
const response=await fetch(base+'/images/'+photo._id)
assert.equal(response.headers.get('content-type'),'image/webp')
const post=await call('/posts',{image,text:a.name},a.token,201)
const path='/posts/'+post._id
for(let i=0;i<2;i++){
  const p=await call(path+'/like',{liked:true},b.token,200,'PUT')
  assert.equal(p.likeCount,1)
  assert.equal(p.likes[0].name,b.name)
}
const updated=await call(path+'/comments',{text:'Great!'},b.token)
assert.equal(updated.comments[0].name,b.name)
assert.equal((await call('/rewards',undefined,b.token)).points,5)
assert.equal((await call(path+'/like',{liked:false},b.token,200,'PUT')).likeCount,0)
for(let i=0;i<10;i++)await call('/posts',{text:'Post '+i},a.token,201)
await call(path+'/like',{liked:true},b.token,200,'PUT')
for (const sort of ['latest','popular','discussed']) {
  const url = '/posts?author='+a.name+'&sort='+sort
  const first = await call(url)
  const second = await call(url+'&'+new URLSearchParams(first.next))
  assert.equal(first.rows.length,10)
  assert.equal(second.rows.length,2)
  assert.equal(second.next,null)
  if (sort !== 'latest') assert.equal(first.rows[0]._id,post._id)
  assert.equal(new Set([...first.rows,...second.rows].map(p=>p._id)).size,12)
}
console.log('API checks passed')
