"""Create an offline single-file copy without a build system."""
from pathlib import Path
import re, sys
site=Path(__file__).resolve().parents[1]
def read(name):
    return (site/name).read_text(encoding='utf-8-sig')
html=read('index.html').replace('<link rel="stylesheet" href="style.css?v=4">','<style>'+read('style.css')+'</style>')
html=re.sub(r'<script src="([\w.]+)(?:\?v=\d+)?"></script>',lambda m:'<script>'+read(m[1])+'</script>',html)
assert 'src=' not in html and html.count('<script>')==8
dst=Path(sys.argv[1] if len(sys.argv)>1 else 'Electron-Beam-Ionization.html')
dst.write_text(html,encoding='utf-8',newline='\n')
print(dst.resolve(),dst.stat().st_size)
