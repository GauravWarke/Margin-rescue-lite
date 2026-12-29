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
  p.set_default_timeout(4500)
  p.click('#pro .toggle')
  p.locator('.actionLab>summary').press('Enter')
  for k,v in dict(qty='18',sales='500',sale='5',other='1',waste='0',fee='2').items():
   p.fill('.actionLab [name='+k+']',v)
  p.click('.actionLab form summary')
  for k,v in dict(size='1000',price='34',delivery='0',minimum='0',shipping='5',limit='0').items():p.fill('.actionLab [name='+k+']',v)
  p.check('.actionLab [name=verified]')
  p.click('.actionLab [type=submit]')
  v=p.inner_text('.routes')
  assert '29.00' in v and '0.07' in v,v
  p.click('.actionLab form summary')
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.locator('.actionLab').screenshot(path=f'/tmp/choices{width}.png')
  p.click('#pro .help')
  p.fill('#question input','Explain my weekly cost')
  p.press('#question input','Enter')
  p.get_by_text('Draft enquiry',exact=True).last.click()
  assert 'DEMO-1' in p.input_value('.actionLab textarea')
  p.click('.actionLab>button')
  assert p.locator('.decision summary').first.evaluate('e=>e===document.activeElement')
  p.click('#pro .toggle')
  assert not p.inner_text('#coachReply')
  assert not p.locator('.actionLab textarea').count()
  assert not errors,errors
  print(width,'passed')
  p.close()
 browser.close()
server.shutdown()
