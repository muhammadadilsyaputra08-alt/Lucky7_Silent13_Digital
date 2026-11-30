import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 390, 'height': 844}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        await pg.add_init_script("window.L7_FAST=1;localStorage.setItem('l7_tour','1')"); await pg.goto('file://'+__import__('os').path.abspath(__import__('os').path.join(__import__('os').path.dirname(__file__),'..','web','index.html'))+''); await pg.screenshot(path='/tmp/s_menu.png')
        await pg.click('#np button[data-n="4"]'); await pg.click('#go'); await pg.wait_for_timeout(500)
        # mainkan otomatis sebagai manusia: loop sampai selesai
        for step in range(3000):
            st = await pg.evaluate("()=>({over:L7UI.g.over,turn:L7UI.g.turn,ctl:document.querySelector('#ctl')?.innerText||''})")
            if st['over']: break
            if st['turn'] != 0 or not any(x in st['ctl'] for x in ('1)','2)','3)','melebihi')): await pg.wait_for_timeout(30); continue
            if step == 3: await pg.screenshot(path='/tmp/s_game.png')
            try:
              await pg.evaluate("""()=>{const c=document.querySelectorAll('#ctl button');const t=[...c].map(b=>b.textContent);
              const g=L7UI.g;
              const by=s=>[...c].find(b=>b.textContent.startsWith(s));
              if(by('Selesaikan')){by('Selesaikan').click();const cs=L7.CASE[g.cur[0]];document.querySelector('.pc[data-p="'+cs.valid[0]+'"]').click();return}
              const rq=[...c].filter(b=>!['Lewati','Lanjut','Akhiri','Pakai'].some(x=>b.textContent.startsWith(x)));
              if(rq.length&&!document.querySelector('.seat.pick')){rq[0].click();return}
              if(document.querySelector('.seat.pick')){document.querySelector('.seat.pick').click();return}
              if(by('Pakai')&&!document.querySelector('.pr.pick')){by('Pakai').click();return}
              if(document.querySelector('.pr.pick')){document.querySelector('.pr.pick').click();return}
              if(document.querySelector('.seat.pick')){document.querySelector('.seat.pick').click();return}
              if(L7UI.g&&document.querySelector('#ctl').innerText.includes('melebihi')){document.querySelector('.pr[data-h]').click();return}
              (by('Lanjut')||by('Akhiri')||by('Lewati')).click()}""")
            except Exception as e:
              print('STUCK', step, await pg.evaluate("()=>document.querySelector('#app').innerText.slice(-400)")); await pg.screenshot(path='/tmp/stuck.png'); break
            await pg.wait_for_timeout(25)
        r = await pg.evaluate("()=>({over:L7UI.g.over,score:L7UI.g.score,count:L7UI.g.count})"); print(r, 'errors:', errs[:5])
        await pg.screenshot(path='/tmp/s_end.png'); await b.close()
asyncio.run(main())
