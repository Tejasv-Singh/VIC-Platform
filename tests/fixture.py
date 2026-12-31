"""Isolated Playwright fixture. The browser and Node server use the same loopback namespace."""
from contextlib import contextmanager
import tempfile,os,socket,time,json,subprocess
from pathlib import Path
from secrets import token_hex
from urllib.request import urlopen
@contextmanager
def fixture(seed=True):
    with tempfile.TemporaryDirectory(prefix='vic-browser-') as d:
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port=sock.getsockname()[1]
        url='http://127.0.0.1:'+str(port)
        env=dict(PATH=os.environ['PATH'],HOME=d,NODE_ENV='test',DB_PATH=d+'/test.db',APP_ORIGIN=url,PORT=str(port),JWT_SECRET=token_hex(32),APP_KEY=token_hex(32))
        if os.name=='nt': env.update(SystemRoot=os.environ['SystemRoot'],TEMP=d,TMP=d)
        proc=subprocess.Popen(['node','dist/src/server.js'],env=env)
        try:
            for _ in range(120):
                try:
                    with urlopen(url+'/api/health',timeout=2) as r:
                        assert json.load(r)['database']=='ready'
                        break
                except OSError:
                    if proc.poll() is not None: raise
                    time.sleep(.1)
            else: raise RuntimeError('Startup timeout')
            if seed:
                subprocess.run(['node','tests/scenario.js'],env=env,check=True,timeout=100)
                yield url,json.loads(Path(d,'clients.json').read_text())
            else:
                yield url,env
        finally:
            if proc.poll() is None:proc.terminate()
            proc.wait(timeout=15)
if __name__=='__main__':
    with fixture(): print("Scenario passed")

