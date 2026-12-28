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
  assert 'A$10.00 against the earlier invoice or A$20.00 against saved history' in p.inner_text('.studio')
  assert 'Excluded until you confirm' in p.inner_text('.studio')
  p.locator('.studio details').first.screenshot(path=f'/tmp/evidence08-{width}.png')
  p.select_option('select[name=source]','history')
  p.fill('[name=usage]','5')
  p.click('[data-choice] button')
  assert p.inner_text('.panorama h2')=='A$10.00'
  p.select_option('.tax','inc')
  assert p.inner_text('.panorama h2')=='A$11.00'
  p.select_option('.tax','free')
  assert p.inner_text('.panorama h2')=='−A$10.00'
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.select_option('.tax','ex')
  assert 'First price in prior 30 days' in p.locator('.decision').text_content()
  for query in ('','?studio=0','?studio=1'):
   p.goto(f'http://127.0.0.1:{server.server_port}/{query}#pro')
   p.wait_for_selector('#pro .manualCost')
   studio=p.locator('.studio').count()>0
   if query: assert studio==query.endswith('1')
   title='.panorama h2' if studio else '.total h2'
   p.click('#pro .toggle')
   for term,amount in [(1,'46.98'),(4,'187.91'),(13,'610.71'),(52,'2442.84')]:
    p.click(f'[data-term="{term}"]')
    assert p.inner_text(title)=='A$'+amount,p.inner_text(title)
   p.fill('#pro .units','100')
   p.fill('#pro .manualCost','12.01')
   assert 'A$0.13' in p.inner_text('#pro output') and p.inner_text(title)=='A$2442.84'
   p.select_option('#pro .venue',label='Brunswick')
   assert p.inner_text(title)=='A$0.00' and not p.input_value('#pro .units')
   p.evaluate("""async()=>{
    const {suite}=await import('./suite.js')
    const pack=price=>({row:1,item:'Milk',sku:'M',unit:'L',count:1,size:1,price,ordered:1})
    const make=(id,tax,usage)=>({id,ref:id,venue:'West',vendor:'Farm',tax,sample:false,date:'2026-12-12',created:'2026-12-12T08:00:00Z',lines:[{a:pack(4),b:pack(3),usage,events:[]}]})
    suite()(document.querySelector('#pro'),[make('a','ex',10),make('b','inc',null)])
   }""")
   assert p.inner_text(title)=='−A$10.00'
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   p.select_option('#pro .tax','inc')
   assert 'A$' not in p.inner_text(title)
   if not studio:
    p.click('.openStudio')
    assert 'Milk' in p.inner_text('.studio')
   p.evaluate("""async()=>{
    const {suite}=await import('./suite.js')
    const pack=price=>({row:1,item:'Milk',sku:'M',unit:'L',count:1,size:1,price,ordered:1})
    const make=(id,d,events)=>({id,ref:id,venue:'West',vendor:'Farm',tax:'ex',sample:false,date:'2026-12-'+d,created:'2026-12-'+d+'T08:00:00Z',lines:[{a:pack(4),b:pack(5),usage:10,events}]})
    const stamp={checked:true,actor:'Owner',at:'2026-12-12T08:00:00Z'}
    const events=[{...stamp,type:'Claim opened',ref:'C-01',amount:8000,due:'2026-12-20'},{...stamp,type:'Claim posted',ref:'S-01',amount:5000,available:5000}]
    suite()(document.querySelector('#pro'),[make('INV-01',11,events),make('INV-02',14,[])])
   }""")
   p.locator('.proCredits summary').press('Enter')
   assert 'Posted A$50.00 · Outstanding A$30.00' in p.inner_text('.proCredits')
   assert 'INV-01' in p.inner_text('.proCredits') and 'INV-02' not in p.inner_text('.proCredits')
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   p.locator('.proCredits').screenshot(path=f'/tmp/credits{width}.png')
   p.click('#pro .toggle')
   assert not p.locator('.proCredits').count()
  assert not errors,errors
  p.close()
  print(width,'passed')
 browser.close()
server.shutdown()
