import threading, os
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
os.chdir('public')
s=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
 p=b.new_page(viewport={'width':390,'height':844})
 p.set_default_timeout(4000)
 for name,selector,action in [('pro','.calc input','e=>{e.value=5;e.dispatchEvent(new Event("input",{bubbles:true}))}'),('teams','#shift input','e=>e.click()'),('partners','#report nav a:nth-of-type(2)','e=>e.click()'),('index','#demoGrams','e=>{e.value=20;e.dispatchEvent(new Event("input",{bubbles:true}))}'),('coffee','#coffeeForm','e=>{e.elements.priceA.value="5";e.elements.priceB.value="5.50";e.elements.drink.value="Latte";e.elements.size.value="Regular";e.requestSubmit()}')]:
  p.goto(f'http://127.0.0.1:{s.server_port}/{name}.html')
  p.click('.mrModel summary')
  out=p.locator('.mrModel output')
  p.wait_for_selector('.mrModel output:not(:empty)')
  before=out.inner_text()
  p.locator(selector).first.evaluate(action)
  p.wait_for_function("v=>document.querySelector('.mrModel output').innerText!==v",arg=before)
  expected={'pro':['5 kg','A$18.89'],'teams':['3 open','Mia','Open'],'partners':['A$37.78','10 kg'],'index':['20 g'],'coffee':['A$5.00','Unrated']}
  assert all(value in out.inner_text() for value in expected[name]),out.inner_text()
  print(name,before,'->',out.inner_text())
  if name in ('index','coffee'):
   p.locator('.inkParts button').nth(1 if name=='index' else 2).click()
   print(out.inner_text())
   assert ('45' if name=='index' else '0.50') in out.inner_text()
 b.close()
