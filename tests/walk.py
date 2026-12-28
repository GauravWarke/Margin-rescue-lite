import threading, os
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
os.chdir('public')
s=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
 for w in (390,1440,320,768):
  p=b.new_page(viewport={'width':w,'height':844},reduced_motion='reduce' if w in [320,768] else 'no-preference')
  p.set_default_timeout(5500)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  for name in ['pro','teams','partners','coffee','index','products']:
   p.goto(f'http://127.0.0.1:{s.server_port}/{name}.html')
   p.wait_for_selector('.mrTools',state='attached')
   assert not p.is_visible('#mrWalk')
   def launch():
    if name=='index':p.click('#newGuide')
    p.click('.mrTools button:first-child')
   launch()
   assert p.is_visible('.mrSpot')
   p.click('#mrWalk button:nth-child(3)')
   p.keyboard.press('Escape')
   launch()
   assert '2 of' in p.inner_text('#mrWalk small').lower(),(name,p.inner_text('#mrWalk'))
   p.click('#mrWalk button:first-child')
   p.screenshot(path=f'/tmp/guide-{name}{w}.png')
   p.click('#mrWalk button:last-child')
   if name!='products':
    p.click('.mrModel summary')
    p.wait_for_selector('.mrModel output:not(:empty)')
    p.locator('.mrModel label input').press('ArrowRight')
    p.locator('.mrModel').screenshot(path=f'/tmp/view-{name}{w}.png')
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,name)
   assert not errors,errors
   print(w,name,'passed')
  p.close()
  p=b.new_page(viewport={'width':w,'height':844},reduced_motion='reduce')
  p.set_default_timeout(4500)
  for route in ['coffee.html#budget','coffee.html#rewards','coffee.html#shortlist','?studio=1#pro','#teams','#partners','#purchases']:
   p.goto(f'http://127.0.0.1:{s.server_port}/'+route)
   if not route.startswith('coffee'):
    p.locator('.suite .help:visible,#askGuide:visible,#askStart:visible').first.click()
    p.click('#openGuide')
   p.click('.mrTools button:first-child')
   assert p.is_visible('.mrSpot'),route
   p.keyboard.press('Escape')
   print(w,route,'passed')
  p.close()
