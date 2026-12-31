from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path as P
import threading,functools,sys,os,subprocess as sp,contextlib
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def copyfile(self,*a):
  try:return super().copyfile(*a)
  except (ConnectionError,BrokenPipeError):pass
@contextlib.contextmanager
def serve(path):
 server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(P(path).resolve())))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 try:yield 'http://127.0.0.1:%d/'%server.server_port
 finally:server.shutdown();server.server_close()
if __name__=='__main__':
 with serve(sys.argv[1])as url:
  sp.run(['python','-Bu','tests/'+sys.argv[2]+'.py',url,*sys.argv[3:]],check=True)

