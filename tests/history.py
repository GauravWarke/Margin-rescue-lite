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
        ctx=browser.new_context()
        p=ctx.new_page()
        p.set_default_timeout(4000)
        p.goto(url)
        state=p.locator('#storageState')
        expect(state).to_have_text('Session only')
        assert p.evaluate('indexedDB.databases()')==[]
        legacy='margin-rescue.price-monitor.1'
        raw=p.evaluate("""async key=>{
          const {purchase}=await import('./intake.js')
          const bill={venue:'West',vendor:'Roaster',ref:'INV-1',date:'2026-12-11',tax:'ex',source:'Manual',freight:'0',discount:'0',total:'34.00'}
          const beans={item:'Beans',sku:'',size:'1',count:'1',unit:'kg',ordered:'1',price:'34',row:1}
          const first=purchase(bill,[beans],[])
          const second=purchase({...bill,date:'2026-12-18',ref:'INV-2'},[{...beans,size:'900',unit:'g'}],[first])
          const data=JSON.stringify({version:1,records:[first,second]})
          localStorage.setItem(key,data)
          return data
        }""",legacy)
        p.reload()
        expect(state).to_have_text('Saved on this device')
        assert p.evaluate('key=>localStorage.getItem(key)',legacy) is None
        read="async()=> (await import('./history.js')).deviceHistory()"
        assert p.evaluate(read)==raw
        with p.expect_download() as d:
            p.click('#exportLog')
        path=d.value.path()
        assert json.loads(path.read_text())==json.loads(raw)
        other=ctx.new_page()
        other.goto(url)
        expect(other.locator('#storageState')).to_have_text('Saved on this device')
        p.on('dialog',lambda d:d.accept())
        p.click('#erase')
        expect(state).to_have_text('Session only')
        assert p.evaluate(read) is None
        other.click('#remember')
        expect(other.locator('#storageNotice')).to_contain_text('another tab')
        other.close()
        p.set_input_files('#watchFile',path)
        expect(p.locator('#storageNotice')).to_contain_text('Backup restored')
        assert p.evaluate(read) is None
        p.click('#remember')
        expect(state).to_have_text('Saved on this device')
        p.reload()
        expect(state).to_have_text('Saved on this device')
        assert p.evaluate(read)==raw
        p.click('#remember')
        expect(state).to_have_text('Session only')
        p.evaluate("key=>localStorage.setItem(key,'broken')",legacy)
        p.reload()
        expect(state).to_contain_text('protected')
        assert p.evaluate('key=>localStorage.getItem(key)',legacy)=='broken'
        assert p.evaluate(read) is None
        blocked=browser.new_page()
        blocked.add_init_script("Object.defineProperty(window,'indexedDB',{get(){throw Error('Unavailable')}})")
        blocked.goto(url)
        expect(blocked.locator('#remember')).to_be_disabled()
        expect(blocked.locator('#storageState')).to_contain_text('protected')
        blocked.set_input_files('#watchFile',path)
        expect(blocked.locator('#storageNotice')).to_contain_text('Backup restored')
        blocked.goto(url.split('#')[0]+'#ledger')
        expect(blocked.locator('#watchScope')).to_contain_text('Roaster')
        browser.close()
    server.shutdown()
print('History migration, privacy, restore, deletion and stale tab checks passed')
