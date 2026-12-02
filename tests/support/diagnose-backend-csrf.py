"""Read-only backend JAR diagnostic, fictional account and new in-memory H2 only."""
from pathlib import Path
import http.cookies,json,os,socket,subprocess,time,urllib.request,urllib.error
ROOT=Path(__file__).resolve().parents[2];ART=ROOT/'auth-review/validation';ART.mkdir(parents=True,exist_ok=True)
with socket.socket() as listener:listener.bind(('127.0.0.1',0));port=listener.getsockname()[1]
cookies={};rows=[];base='http://127.0.0.1:'+str(port)
def request(method,path,body=None,csrf=None):
 headers={'Cookie':'; '.join(k+'='+v for k,v in cookies.items())}
 if csrf:headers['X-CSRF-TOKEN']=csrf
 if body is not None:headers['Content-Type']='application/json'
 req=urllib.request.Request(base+path,method=method,headers=headers,data=None if body is None else json.dumps(body).encode())
 try:response=urllib.request.urlopen(req,timeout=10)
 except urllib.error.HTTPError as error:response=error
 with response:
  attributes=[]
  for value in response.headers.get_all('Set-Cookie',[]):
   parsed=http.cookies.SimpleCookie();parsed.load(value)
   for name,morsel in parsed.items():
    attributes.append({'name':name,'maxAge':morsel['max-age'],'httpOnly':bool(morsel['httponly'])})
    if morsel['max-age']=='0':cookies.pop(name,None)
    else:cookies[name]=morsel.value
  raw=response.read();data=json.loads(raw) if raw else None
  rows.append({'method':method,'path':path,'status':response.status,'setCookieAttributes':attributes,'hasCsrfCookieAfterResponse':'noel-csrf' in cookies})
  return response.status,data
process=None
env=dict(os.environ)
for key in ['SPRING_PROFILES_ACTIVE','JAVA_TOOL_OPTIONS','DB_URL','DB_USERNAME','DB_PASSWORD','COOKIE_SECURE','CORS_ORIGINS','TRUSTED_PROXY_IPS']:env.pop(key,None)
try:
 with (ART/'backend-csrf-diagnostic.log').open('w') as log:
  process=subprocess.Popen(['java','-jar',str(ROOT.parent.parent/'backend/amigo-secreto/target/amigo-secreto-1.0.0.jar'),'--server.port='+str(port),'--server.address=127.0.0.1','--spring.profiles.active=local','--spring.datasource.url=jdbc:h2:mem:csrf-contract-diagnostic','--spring.datasource.username=sa','--spring.datasource.password=','--app.cookie-secure=false'],cwd=ROOT,env=env,stdout=log,stderr=subprocess.STDOUT)
  for _ in range(120):
   if process.poll() is not None:raise RuntimeError('JAR startup ended')
   try:
    if request('GET','/actuator/health')[0]==200:break
   except OSError:time.sleep(.5)
  token=request('GET','/api/v1/auth/csrf')[1]['token']
  status,_=request('POST','/api/v1/auth/register',{'name':'Diagnóstico fictício','email':'diagnostic@example.test','password':'Ficticio!2026','passwordConfirmation':'Ficticio!2026'},token);assert status==201
  token=request('GET','/api/v1/auth/csrf')[1]['token'];assert 'noel-csrf' in cookies
  assert request('GET','/api/v1/auth/me')[0]==200
  missing_after_read='noel-csrf' not in cookies
  status,error=request('POST','/api/v1/groups',{'name':'Grupo fictício','eventDate':'2100-12-25'},token)
  blocked=missing_after_read and status==403 and error.get('code')=='CSRF_INVALID'
  (ART/'backend-csrf-contract-result.json').write_text(json.dumps({'result':'BACKEND_CONTRACT_BLOCKER' if blocked else 'NO_BLOCKER_REPRODUCED','csrfDeletedByAuthenticatedRead':missing_after_read,'mutationStatus':status,'mutationCode':error.get('code'),'steps':rows},indent=2)+'\n')
  print('Observed:', 'BACKEND_CONTRACT_BLOCKER' if blocked else 'NO_BLOCKER_REPRODUCED',flush=True)
finally:
 if process and process.poll() is None:
  process.terminate()
  try:process.wait(30)
  except subprocess.TimeoutExpired:process.kill();process.wait()
