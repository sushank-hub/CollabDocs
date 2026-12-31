export async function api(user, path, {method='GET', body}={}) {
  const headers = user ? {'X-Demo-User':user} : {}
  if(body && !(body instanceof FormData)) {
    headers['Content-Type']='application/json'
    body=JSON.stringify(body)
  }
  let response
  try { response=await fetch('/api'+path,{method,headers,body}) }
  catch { throw new Error('Could not connect. Check the server and try again.') }
  if(!response.ok) {
    const result=await response.json().catch(()=>({}))
    const message=Array.isArray(result.detail) ? result.detail.map(x=>x.msg).join('; ') : result.detail
    const error=new Error(message || 'Request failed ('+response.status+').')
    error.status=response.status
    throw error
  }
  return response.status===204 ? null : response.json()
}
