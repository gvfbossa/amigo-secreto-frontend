"""Read-only JAR integration, fresh in-memory DB. Writes only frontend test artifacts."""
import socket, subprocess, time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
JAR=ROOT.parent.parent/'backend/amigo-secreto/target/amigo-secreto-1.0.0.jar'
ART=ROOT/'mel-review/validation'
ART.mkdir(parents=True,exist_ok=True)
with socket.socket() as probe:
    try: probe.bind(('127.0.0.1',8080))
    except OSError: raise SystemExit('Porta 8080 ocupada; nenhum serviço existente foi usado ou interrompido.')
with (ART/'backend-integration.log').open('w') as output:
    process=subprocess.Popen(['java','-jar',str(JAR),'--server.port=8080','--server.address=127.0.0.1','--spring.profiles.active=local','--spring.datasource.url=jdbc:h2:mem:frontend-mel-e2e;DB_CLOSE_DELAY=-1','--spring.datasource.username=sa','--spring.datasource.password='],cwd=ROOT,stdout=output,stderr=subprocess.STDOUT)
    try:
        for _ in range(120):
            if 'Tomcat started on port 8080' in (ART/'backend-integration.log').read_text():
                print('Backend temporário pronto; somente JAR consultado, banco H2 novo em memória.',flush=True);break
            if process.poll() is not None: raise RuntimeError('JAR encerrou antes de iniciar; consultar log local.')
            time.sleep(.5)
        else: raise RuntimeError('Timeout ao iniciar backend.')
        process.wait()
    except KeyboardInterrupt: pass
    finally:
        process.terminate()
        try:process.wait(timeout=30)
        except subprocess.TimeoutExpired:process.kill();process.wait()
