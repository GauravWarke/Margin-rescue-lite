"""Run after npm run build. Only synthetic records on a loopback server."""
import os, threading, json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(Path(__file__).resolve().parents[1]/'public'))) as server:
    url=f'http://127.0.0.1:{server.server_port}/#settings'
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        for w in (320,1366):
            p=browser.new_page(viewport=dict(width=w,height=800))
            p.set_default_timeout(3000)
            p.on('pageerror',lambda e:print(e))
            for tool,fields,out,val in [('budget',dict(budgetPrice='5',cups='4',limit='25'),'budgetOutput','5.00 left'),('rewards',dict(rewardsPrice='5',soloPaid='9',visits='10'),'rewardOutput','5.00 saved'),('shortlist',dict(pickName='Test',pickDrink='Flat white',shortlistPrice='5'),'savedCoffee','Test')]:
                p.goto(url.split('#')[0]+'coffee.html#'+tool)
                for k,v in fields.items():p.fill('#'+k,v)
                if tool=='shortlist':p.click('#addPick button')
                print(w,tool,p.inner_text('#'+out),p.evaluate('document.documentElement.scrollWidth'))
                assert val in p.inner_text('#'+out)
                if tool=='shortlist':p.click('#savedCoffee button')
