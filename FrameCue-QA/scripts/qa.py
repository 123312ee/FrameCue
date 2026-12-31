from browser import serve
import sys, subprocess
with serve(sys.argv[1])as url:sys.exit(subprocess.run([sys.executable,'-Bu',sys.argv[2],url,*sys.argv[3:]]).returncode)
