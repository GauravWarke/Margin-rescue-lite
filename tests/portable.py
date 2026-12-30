from playwright.sync_api import sync_playwright
import threading,os
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
s=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='public'))
threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM'])
 for w,h in [(390,844),(1440,900)]:
  for prod in ['pro','teams','partners','coffee']:
   p=b.new_page(viewport=dict(width=w,height=h),reduced_motion='reduce')
   p.set_default_timeout(4500)
   errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   try:
    p.goto('http://127.0.0.1:%d/'%s.server_port+('coffee.html#budget' if prod=='coffee' else '?studio=1#'+prod))
    c=p.click;f=p.fill
    if prod!='coffee':c('#'+prod+' .toggle')
    sel='.reviewLog'
    if prod=='pro':
     sel='.actionLab'
     c(sel+' > summary')
     for k,v in zip('qty sales sale other waste fee'.split(),'18 100 5 1 0 0'.split()):f(sel+' [name='+k+']',v)
     c(sel+' [type=submit]');c('text=Keep scenario');f(sel+' .routes input','300')
     assert 'vs forecast' in p.inner_text(sel)
     sel='.actionLab'
    elif prod=='teams':
     c(sel+' summary')
     for i,v in enumerate(['Review supplier quote','Example lead']):p.locator(sel+' input').nth(i).fill(v)
     c(sel+' button');assert 'Example lead' in p.inner_text(sel)
    elif prod=='partners':
     f('#partners textarea','Check the next delivery');c('.proof');c('text=Mark brief reviewed');c(sel+' > summary');f(sel+' input[type=date]','2027-01-01')
     assert '1 reviewed' in p.inner_text(sel)
    else:
     f('#limit','25');c('#cupLog summary')
     for k,v in [('cafe','Example café'),('drink','Latte'),('price','5.25')]:f('#cupLog [name='+k+']',v)
     c('#cupLog button');assert '19.75' in p.inner_text(sel)
    action,expected={'pro':('Download scenarios','300.00'),'teams':('Download shift handover','Example lead'),'partners':('Save private follow-up','2027-01-01'),'coffee':('Save spending log','525')}[prod]
    with p.expect_download() as pending:
     p.get_by_text(action,exact=False).last.click()
    path=pending.value.path()
    assert expected in path.read_text()
    if prod=='partners':assert 'Check the next delivery' not in path.read_text()
    if prod=='coffee':
     c('#cupLog li button')
     p.set_input_files('#cupLog [type=file]',path)
     p.get_by_text('1 drink restored.').wait_for()
     assert '19.75' in p.inner_text(sel)
     p.set_input_files('#cupLog [type=file]',dict(name='bad.json',mimeType='application/json',buffer=b'{"entries":[]}'))
     p.get_by_text('Invalid spending log.',exact=False).wait_for()
     assert '19.75' in p.inner_text(sel)
    p.locator(sel).last.evaluate("e=>e.scrollIntoView({block:'center'})")
    p.wait_for_timeout(300)
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors
    print(prod,w,'passed',flush=True)
   except Exception as e:
    raise AssertionError((prod,w,errors)) from e
   p.close()

s.shutdown()
