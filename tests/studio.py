import os, threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
os.chdir('public')
server=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
 for width in (1440,390,768,320):
  p=browser.new_page(viewport={'width':width,'height':900},reduced_motion='reduce' if width in (320,768) else 'no-preference')
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(f'http://127.0.0.1:{server.server_port}/?studio=1#pro')
  p.wait_for_selector('.studio')
  p.evaluate('document.fonts.ready')
  p.screenshot(path=f'/tmp/empty{width}.png')
  p.click('#pro .toggle')
  p.click('[data-term="4"]')
  assert 'A$187.91' in p.inner_text('.panorama')
  assert p.locator('[data-term="4"]').evaluate("e=>e===document.activeElement")
  p.screenshot(path=f'/tmp/cost{width}.png',full_page=True)
  p.evaluate("""async()=>{
    const {suite}=await import('./suite.js')
    const pack=(price)=>({row:1,item:'Milk',sku:'M',unit:'L',count:1,size:1,price,ordered:1})
    const row=(id,d,tax,old,price)=>({id,ref:id,venue:'West',vendor:'Farm',tax,sample:false,date:'2026-12-'+d,created:'2026-12-'+d+'T08:00:00Z',lines:[{a:pack(old),b:pack(price),usage:10,events:[]}]})
    suite()(document.querySelector('#pro'),[row('a',11,'ex',1,2),row('b',12,'ex',3,4),row('c',13,'inc',1,2.1),row('d',14,'free',4,3)])
  }""")
  assert 'Prices disagree' in p.inner_text('.decision')
  p.click('.studio summary')
  p.select_option('select[name=source]','history')
  p.fill('[name=usage]','5')
  p.click('[data-choice] button')
  assert p.inner_text('.panorama h2')=='A$10.00'
  p.select_option('.tax','inc')
  assert p.inner_text('.panorama h2')=='A$11.00'
  p.select_option('.tax','free')
  assert p.inner_text('.panorama h2')=='−A$10.00'
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert not errors,errors
  p.close()
  print(width,'passed')
 browser.close()
server.shutdown()
