from pathlib import Path as P
import json
import bundle
page=bundle.s.replace('const hosted=false;', 'const hosted=true;')
P('worker').mkdir(exist_ok=True)
P('worker/index.js').write_text(P('gateway.js').read_text()+'\nconst PAGE='+json.dumps(page,ensure_ascii=False)+';\n')
import base64
assets={'/'+str(f):base64.b64encode(f.read_bytes()).decode() for f in sorted(P('ocr').iterdir()) if f.is_file()}
with open('worker/index.js','a') as f:f.write('const OCR='+json.dumps(assets)+';\n')
with open('worker/index.js','a') as f:f.write('const LICENCES='+json.dumps('\n\n'.join(P(n).read_text() for n in ['dm-sans-license.txt','fraunces-license.txt','ocr/LICENSE']))+';')
