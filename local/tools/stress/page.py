import subprocess,os,tempfile,contextlib
from playwright.sync_api import sync_playwright
@contextlib.contextmanager
def page(exe):
    home=tempfile.mkdtemp(prefix='h-');p=subprocess.Popen([exe,'--serve'],env=dict(os.environ,POE2_DASHBOARD_HOME=home,POE2_DASHBOARD_OPENED=home+'/o'),stdout=subprocess.PIPE,text=True)
    url=p.stdout.readline().strip()
    with sync_playwright() as pw:
        b=pw.chromium.launch();pg=b.new_page(viewport=dict(width=1400,height=950));pg.errs=[];pg.on('pageerror',lambda e:pg.errs.append(str(e)[:300]))
        try:
            pg.goto(url);pg.wait_for_selector('.nj-fsw');pg.wait_for_timeout(2500)
            if pg.locator('#whats-new').count() and pg.locator('#whats-new').first.is_visible():pg.evaluate("document.querySelector('#wn-ok').click()")
            pg.locator('.nj-fsw',has_text='Details').first.click();pg.wait_for_timeout(300)
            pg.evaluate("document.querySelector('[data-go=craft]').click()");pg.wait_for_selector('#item-text');pg.wait_for_function('window.__T&&__T.E&&__T.D');yield pg
        finally:b.close();p.kill()
