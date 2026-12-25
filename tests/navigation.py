"""Run after npm run build with Python Playwright and Chromium. No live endpoints."""
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

def check_batch(page):
    page.click('#cupGuide summary')
    page.click('#cupExample')
    assert '18 g / cup' in page.inner_text('#cupRows')
    assert '180 mL / cup' in page.inner_text('#cupRows')
    assert 'A$100.80' in page.inner_text('#cupTotal')
    assert 'A$1.01 per cup made' in page.inner_text('#cupAverage')
    assert page.locator('#cupGuide').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    if os.getenv('CAPTURE'):
        page.locator('#cupGuide').screenshot(path=f"/tmp/batch{page.viewport_size['width']}.png")
    page.click('#cupApply')
    assert page.input_value('#singleItem [name=cost]')=='1.01'
    page.select_option('#cupBasis','sold')
    page.fill('#cupCount','90')
    assert 'A$1.12 per cup sold' in page.inner_text('#cupAverage')
    page.click('#cupAdd')
    assert page.is_disabled('#cupApply')
    page.locator('.cupRow button').last.click()
    assert page.is_enabled('#cupApply')
    page.fill('#cupCount','0')
    assert page.is_disabled('#cupApply')
    page.click('#cupClear')
    assert not page.input_value('#cupCount')
    page.click('#cupGuide summary')
    page.click('#priceClear')

def check_servings(page):
    coffee = page.locator('.priceFlag').filter(has_text='Espresso blend')
    coffee.locator('summary.barlink').click()
    size = coffee.locator('.portionCalc input')
    assert size.input_value()=='18'
    assert '6.8¢ more per cup' in coffee.inner_text()
    assert 'A$0.037778/g' in coffee.inner_text()
    size.fill('20')
    assert '7.5556¢ more per cup' in coffee.inner_text()
    size.fill('0')
    assert 'positive amount' in coffee.inner_text()
    size.fill('18')
    almond = page.locator('.priceFlag').filter(has_text='Almond meal')
    almond.locator('summary.barlink').click()
    amount = almond.locator('.portionCalc input')
    assert not amount.input_value()
    amount.fill('25')
    assert '5.75¢ more per serve' in almond.inner_text()
    assert 'A$9.20' in almond.inner_text() and 'A$478.40' in almond.inner_text()
    assert 'A$55.98' in page.inner_text('#weeklyTotal')
    assert '2,910.84' in page.inner_text('#annual')
    for flag in [coffee,almond]:
        assert flag.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    if os.getenv('CAPTURE'):
        coffee.screenshot(path=f"/tmp/coffee-{page.viewport_size['width']}.png")
    coffee.locator('summary.barlink').click()
    almond.locator('summary.barlink').click()


def verify(browser, width, height, motion):
    page = browser.new_page(viewport=dict(width=width,height=height),reduced_motion=motion)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(15000)
    page.set_default_navigation_timeout(30000)
    page.goto(url+'#home')
    page.wait_for_selector('#demoCost strong')
    assert page.inner_text('#demoCost strong')=='A$3536.00'
    page.fill('#demoCups','500')
    assert page.inner_text('#demoCost strong')=='A$1768.00'
    page.fill('#demoGrams','0')
    assert not page.locator('#demoCost strong').count()
    page.fill('#demoGrams','18')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.click('.startOptions a')
    page.click('#noBill')
    page.wait_for_selector('#billVenue')
    page.goto(url+'#home')
    page.click('#landingFooter .feedbackOpen')
    page.wait_for_selector('#feedbackBox')
    page.keyboard.press('Escape')
    page.click('#landingFooter a[href="#methods"]')
    page.wait_for_selector('.receipt details[open]')
    page.click('.mast a[href="#shelf"]')
    page.wait_for_function("Math.abs(document.querySelector('#shelf').getBoundingClientRect().top)<2")
    assert page.locator('#businessHub a').count()==5
    def capture(name):
        if os.getenv("CAPTURE"):
            page.screenshot(path=f'/tmp/{name}{width}.png')
    capture('hub')
    page.click('#landingFooter a[href="#settings"]')
    page.fill('#defaultVenue','West')
    page.fill('#riseLimit','-1')
    page.click('#applyDefaults')
    assert not page.inner_text('#defaultStatus')
    page.fill('#riseLimit','8')
    page.click('#applyDefaults')
    assert 'Applied' in page.inner_text('#defaultStatus')
    assert page.input_value('#billVenue') == 'West'
    capture('prefs')
    page.click('#remember')
    page.locator('#storageState').filter(has_text='Saved').wait_for()
    page.click('#remember')
    page.locator('#storageState').filter(has_text='Session').wait_for()
    for n, target in enumerate(['shift','purchases','simulate','quotes','ledger','settings'],1):
        page.click(f'#sections a:nth-child({n})')
        page.wait_for_url(url+'#'+target)
        assert page.locator('#sections [aria-current]').count()==1
        assert page.is_visible('#'+dict(quotes='emptyPage',simulate='pricePlan').get(target,target))
        if target=='ledger':
            assert '8%' in page.inner_text('#limitLink')
        if target=='simulate':
            assert page.is_visible('#priceDemo')
            check_batch(page)
            page.click('#priceDemo')
            assert page.inner_text('#priceFloor')=='A$15.18'
            assert page.inner_text('#priceMargin')=='9.30%'
            assert page.inner_text('#priceWeek')=='A$93.00'
            assert page.is_visible('#crumbs #askGuide')
            page.fill('#pricePlan [name=target]','75')
            assert page.inner_text('#priceFloor')=='—'
            page.click('#priceClear')
            for key,value in dict(cost='3',sale='5',target='40',qty='100').items():
                page.fill(f'#pricePlan [name={key}]',value)
            assert page.inner_text('#priceFloor')=='A$5.00'
            assert page.inner_text('#priceWeek')=='A$200.00'
        if target=='shift':
            capture('shift')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.click('#sections a[href="#quotes"]')
    page.click('#emptyDemo')
    page.wait_for_selector('#quotes')
    page.click('#sections a[href="#purchases"]')
    page.click('#purchases a[href="#insights"]')
    assert '55.98' in page.inner_text('#weeklyTotal')
    capture('results')
    check_servings(page)
    page.click('#sections a[href="#simulate"]')
    assert not page.is_visible('#priceDemo')
    page.fill('#offsetUnits','100')
    for target in ['reviewPane','insights','basketBox','auditBox','scoresBox','actions','ledger','study','optional','manual','compare']:
        page.goto(url+'#'+target)
        page.wait_for_selector('#'+target)
        assert not page.is_visible('#settings')
    assert not page.input_value('#venue')
    page.goto(url+'#simulate')
    assert '0.56' in page.inner_text('#offsetAction')
    page.click('#sections a[href="#settings"]')
    page.go_back()
    page.wait_for_selector('#offset')
    assert page.input_value('#offsetUnits')=='100'
    page.goto(url+'#compare')
    for side,price in [('a',10),('b',11)]:
        csv=f'item,pack_size,unit,pack_count,pack_price\nMilk,1,L,1,{price}'
        page.set_input_files('#file-'+side,dict(name=side+'.csv',mimeType='text/csv',buffer=csv.encode()))
        page.click('#map'+side+' button')
        page.select_option('#gst-'+side,'ex')
    page.click('#btn-compare')
    page.click('#sections a[href="#ledger"]')
    assert page.input_value('#venue')=='West'
    if width==390:
        page.goto(url+'#reviewPane')
        page.click('.trow')
        page.locator('.decide button').first.click()
        page.goto(url+'#ledger')
        page.fill('#vendor','Test supplier')
        page.fill('#when','2025-07-15')
        page.fill('#watchRef','TEST-1')
        page.click('#save')
        assert 'Saved confirmed' in page.inner_text('#notice')
        page.click('#limitLink')
        page.click('#remember')
        page.wait_for_function("document.querySelector('#storageNotice').textContent.includes('updated')")
        page.reload()
        page.wait_for_selector('#storageState')
        page.locator('#storageState').filter(has_text='Saved').wait_for()
        assert not page.input_value('#defaultVenue')
        page.goto(url+'#ledger')
        assert 'Test supplier' in page.inner_text('#watchScope')
        page.click('#limitLink')
        page.click('#remember')
        page.wait_for_function("document.querySelector('#storageNotice').textContent.includes('updated')")
        page.reload()
        page.goto(url+'#ledger')
        assert 'Test supplier' not in page.inner_text('#watchScope')
    assert not errors, errors
    page.close()
    print(width,motion,'passed',flush=True)

class TestServer(ThreadingHTTPServer):
    request_queue_size = 64

with TestServer(('127.0.0.1',0),partial(Quiet,directory=str(Path(__file__).resolve().parents[1]/'public'))) as server:
    url=f'http://127.0.0.1:{server.server_port}/'
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        for w,h in [(390,844),(1366,768),(320,640),(768,1024),(1024,768),(1920,1080)]:
            verify(browser,w,h,'no-preference' if w in (1366,320) else 'reduce')
        browser.close()
    server.shutdown()
