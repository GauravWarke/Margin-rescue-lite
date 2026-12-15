from pathlib import Path as P
import base64
s=P('index.html').read_text()
js='\n'.join(line.removeprefix('export ') for f in ['core.js','samples.js','app.js'] for line in P(f).read_text().splitlines() if not line.startswith('import '))
s=s.replace('<link rel="stylesheet" href="style.css">','<style>'+P('style.css').read_text()+'</style>').replace('<script type="module" src="app.js"></script>','<script>\n"use strict";\n'+js+'\n</script>')
s=s.replace("const local=location.origin==='http://127.0.0.1:8765';","const local=false;")
for a in [*P(".").glob("*.webp"),*P(".").glob("*.woff")]:
    mime="image/webp" if a.suffix==".webp" else "font/woff"
    s=s.replace("url("+a.name+")","url(data:"+mime+";base64,"+base64.b64encode(a.read_bytes()).decode()+")")
P('Margin-Rescue-Review.html').write_text(s)
