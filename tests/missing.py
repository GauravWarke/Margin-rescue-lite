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
  p.goto(f'http://127.0.0.1:{server.server_port}/')
  p.set_default_timeout(3500)
  p.click('#btn-sample')
  p.wait_for_selector('#results')
  p.evaluate("location.hash='actions'")
  p.click('#addMissing')
  inputs=p.locator('#missingFields input')
  assert inputs.count()==3
  assert p.evaluate("document.activeElement===document.querySelector('#missingFields input')")
  p.locator('#actionCard').screenshot(path=f'../../missing{width}.png')
  inputs.first.fill('2.5')
  assert '5 of 7' in p.inner_text('#targetHint')
  p.click('#missingForm button')
  p.click('#addMissing')
  assert inputs.count()==2
  for i in range(2):inputs.nth(i).fill('1')
  p.click('#missingForm button')
  assert '7 of 7' in p.inner_text('#targetHint') and p.is_hidden('#addMissing')
  assert not errors and p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  print(width,'PASS')
  p.close()
