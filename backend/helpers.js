import {randomBytes,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
const derive = promisify(scrypt)
export async function hash(password,salt=randomBytes(16).toString('hex')){
  const key=await derive(password,salt,64)
  return salt+'.'+key.toString('hex')
}
export async function matches(password,stored){
  return timingSafeEqual(Buffer.from(await hash(password,stored.split('.')[0])),Buffer.from(stored))
}
export function check(ok,message,status=400){
  if(!ok) throw Object.assign(new Error(message),{status})
}
export function clean(value='',max=2000){
  check(typeof value==='string' && value.length<=max,'Invalid or oversized input')
  return value.trim()
}
export function postText(text,image){
  const body=clean(text)
  check(body||image,'Write something or attach an image')
  return body
}
export function points(published,count){
  return (published?100:0)+5*Math.min(count,15)
}
