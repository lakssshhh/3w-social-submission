export const base=import.meta.env.VITE_API_URL || 'http://localhost:4000'
export const session=JSON.parse(sessionStorage.getItem('social')||'null')
export async function api(path,method='GET',body){
  const headers={}
  if(session) headers.Authorization='Bearer '+session.token
  if(body) headers['Content-Type']='application/json'
  const response=await fetch(base+path,{method,headers,body:JSON.stringify(body)})
  if(response.status===401 && session){
    sessionStorage.removeItem('social')
    location.reload()
  }
  const result=await response.json()
  if(!response.ok) throw Error(result.error||'Request failed')
  return result
}
