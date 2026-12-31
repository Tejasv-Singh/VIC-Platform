"""Run from the root after building, using a temporary fixture."""
import os,sqlite3,contextlib
from playwright.sync_api import sync_playwright
from fixture import fixture
with fixture(False) as (url,env),sync_playwright() as pw:
 with contextlib.closing(sqlite3.connect(env['DB_PATH'])) as db:
  db.execute("INSERT INTO users(name,email,password,role,approval) VALUES('Test','support@example.invalid','disabled','admin','approved')")
  for i in range(1,26):
   db.execute("INSERT INTO programs(name,deadline,description) VALUES(?,date('now','+1 day'),'Example')",('Program '+str(i),))
   db.execute("INSERT INTO articles(title,description) VALUES(?,'News')",('News '+str(i),))
  db.commit()
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
  p=b.new_page(viewport={"width":360,"height":820})
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_default_timeout(7500)
  p.add_init_script("""Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage disabled','SecurityError')}})""")
  for path in ('/','/privacy','/terms','/about','/products','/register','/contact'):
   p.goto(url+path)
   p.locator('main h1').first.wait_for()
   assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'),path
   p.locator('button[aria-label*="mode"]').first.click()
  print('PASS blocked storage and mobile pages')
  p.fill('[name=email]','guest@example.invalid')
  p.fill('textarea','Please help with registration.')
  p.get_by_role('button',name='Send request').click()
  p.get_by_text('Your request reached the administrator inbox.').wait_for()
  assert 'guest@example.invalid' in db.execute("select message from notifications where notif_type='guest_support'").fetchone()[0]
  print('PASS guest to administrator inbox')
  for route in ('blogs','programs'):
   p.goto(url+'/'+route)
   labels=[]
   for i in range(3):
    p.locator('main article').first.wait_for()
    labels+=p.locator('main article h2').all_inner_texts()
    if i<2:p.get_by_text('Next page',exact=True).click()
   assert len(labels)==len(set(labels))==25
   assert p.get_by_text('Next page',exact=True).count()==0
   print('PASS',route,'all 25 items')
  assert 'program=25' in p.locator('main article a').first.get_attribute('href')
  p.locator('main article a').first.click()
  p.locator('[name=email]').fill('founder25@example.invalid')
  p.locator('[name=name]').fill('Program Founder')
  p.locator('[name=password]').fill(os.urandom(20).hex())
  p.locator('form [type=submit]').click()
  p.get_by_text('Next steps',exact=True).wait_for()
  import time,json
  from pathlib import Path
  mail=Path(env['HOME'],'test-mail.jsonl')
  for _ in range(60):
   if mail.exists() and '/verify?program=25#' in mail.read_text(encoding='utf8'):break
   time.sleep(.2)
  else:raise AssertionError('Program missing in confirmation')
  print('PASS selected program in private verification link')
  assert not errors,errors
  b.close()
