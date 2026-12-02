"""Fresh local stack for Playwright. Backend is read-only JAR; all writes are frontend artifacts."""
from pathlib import Path
import json, os, signal, socket, subprocess, time, urllib.request
ROOT=Path(__file__).resolve().parents[2]
ART=ROOT/'auth-review/validation';ART.mkdir(parents=True,exist_ok=True)
JAR=ROOT.parent.parent/'backend/amigo-secreto/target/amigo-secreto-1.0.0.jar'
if not JAR.is_file(): raise SystemExit('Backend JAR not found; build approved backend separately without changing source.')
with socket.socket() as probe:
 probe.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1)
 try: probe.bind(('127.0.0.1',4300))
 except OSError: raise SystemExit('Test port 4300 occupied; existing service will not be reused or stopped.')
with socket.socket() as probe: probe.bind(('127.0.0.1',0)); backend_port=probe.getsockname()[1]
proxy=ROOT/'auth-review/proxy.json';proxy.write_text(json.dumps({'/api':{'target':'http://127.0.0.1:'+str(backend_port),'secure':False,'changeOrigin':True}}))
env=dict(os.environ)
for key in ['JAVA_TOOL_OPTIONS','SPRING_PROFILES_ACTIVE','DB_URL','DB_USERNAME','DB_PASSWORD','CORS_ORIGINS','COOKIE_SECURE','TRUSTED_PROXY_IPS']: env.pop(key,None)
processes=[]
def stop(*args): raise KeyboardInterrupt
signal.signal(signal.SIGTERM,stop)
try:
 with (ART/'backend-http.log').open('w') as java_log,(ART/'frontend-test-server.log').open('w') as front_log:
  processes.append(subprocess.Popen(['java','-jar',str(JAR),'--server.port='+str(backend_port),'--server.address=127.0.0.1','--spring.profiles.active=local','--spring.datasource.url=jdbc:h2:mem:frontend-auth-e2e;DB_CLOSE_DELAY=-1','--spring.datasource.username=sa','--spring.datasource.password=','--app.cookie-secure=false','--app.cors-origins=http://127.0.0.1:4300'],cwd=ROOT,env=env,stdout=java_log,stderr=subprocess.STDOUT,start_new_session=True))
  for attempt in range(120):
   if processes[0].poll() is not None: raise RuntimeError('Backend ended; inspect local sanitized log.')
   try:
    with urllib.request.urlopen('http://127.0.0.1:'+str(backend_port)+'/actuator/health',timeout=2) as response:
     if response.status==200: break
   except OSError: time.sleep(.5)
  else: raise RuntimeError('Backend startup timeout')
  processes.append(subprocess.Popen(['node','node_modules/@angular/cli/bin/ng.js','serve','--host','127.0.0.1','--port','4300','--proxy-config',str(proxy)],cwd=ROOT,env=env,stdout=front_log,stderr=subprocess.STDOUT,start_new_session=True))
  print('Disposable HTTP stack starting at 127.0.0.1:4300; backend H2 is new and in memory.',flush=True)
  while all(p.poll() is None for p in processes): time.sleep(.5)
except KeyboardInterrupt: pass
finally:
 signal.signal(signal.SIGTERM,signal.SIG_IGN)
 for p in reversed(processes):
  if p.poll() is None:
   os.killpg(p.pid,signal.SIGTERM)
   try:p.wait(30)
   except subprocess.TimeoutExpired:os.killpg(p.pid,signal.SIGKILL);p.wait()
 proxy.unlink(missing_ok=True)
