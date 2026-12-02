import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { open, stat } from 'node:fs/promises';
import { resolve, sep, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const site = resolve(fileURLToPath(new URL('../', import.meta.url)));
const mimes = {'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.pdf':'application/pdf','.woff2':'font/woff2','.mp4':'video/mp4','.xml':'application/xml'};
const routes = ['/', '/brief/', '/case-study/', '/decision-lab/', '/evidence-room/', '/interview/', '/en/', '/en/brief/', '/en/case-study/', '/en/decision-lab/', '/en/evidence-room/', '/en/interview/'];

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url,'http://localhost');
    let file = resolve(site, `.${decodeURIComponent(url.pathname)}`);
    if (file !== site && !file.startsWith(site + sep)) return response.writeHead(400).end();
    const isDir = (await stat(file).catch(() => null))?.isDirectory();
    if (isDir && !url.pathname.endsWith('/')) return response.writeHead(301,{Location:`${url.pathname}/${url.search}`}).end();
    if (isDir) file = join(file,'index.html');
    let handle = await open(file).catch(() => null);
    const status = handle ? 200 : 404;
    if (!handle) { file = join(site,'404.html'); handle = await open(file); }
    response.writeHead(status,{'Content-Type':mimes[extname(file)] ?? 'application/octet-stream'});
    const stream = handle.createReadStream();
    response.on('close', () => stream.destroy());
    stream.pipe(response);
  } catch { response.writeHead(500).end(); }
});

test('Portfolio browser regression', {timeout:90000}, async t => {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const base = process.env.PORTFOLIO_TEST_ORIGIN || `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
    const seen = new Set();
    for (const width of [320,390,768,1024,1080,1170,1440]) await t.test(`${routes.length} pages at ${width}px`, async () => {
      const page = await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
      const errors = [];
      page.on('pageerror',e => errors.push(e.message));
      try {
        for (const path of routes) {
          const resp = await page.goto(base + path,{waitUntil:'networkidle'});
          assert.equal(resp.status(),200,path);
          const state = await page.evaluate(async () => {
            await document.fonts.ready;
            const h = document.querySelector('h1');
            const range = document.createRange();
            range.selectNodeContents(h);
            const rect = range.getBoundingClientRect();
            const bounds = h.closest('.hero-copy').getBoundingClientRect();
            const ids = [...document.querySelectorAll('[id]')].map(el => el.id);
            const broken = [...document.querySelectorAll('a[href*="#"]')].map(a => new URL(a.href)).filter(u => u.pathname === location.pathname && u.hash && !document.getElementById(u.hash.slice(1))).map(u => u.hash);
            const assets = [...document.querySelectorAll('a[href],img[src],video[poster],source[src],link[rel="stylesheet"],link[rel="preload"],script[src]')].map(e => new URL(e.getAttribute('href') || e.getAttribute('src') || e.getAttribute('poster'),location.href)).filter(u => u.origin === location.origin).map(u => u.pathname);
            return {lang:document.documentElement.lang,data:document.querySelector('meta[name="portfolio-release"]')?.content,headers:document.querySelectorAll('h1').length,scroll:document.documentElement.scrollWidth,fit:rect.right<=bounds.right+2,broken,ids,assets,fonts:document.fonts.check('450 32px Newsreader') && document.fonts.check('800 16px Manrope')};
          });
          assert.equal(state.lang,path.startsWith('/en/')?'en':'id',path);
          assert.match(state.data,/interview-brief$/,path);
          assert.equal(state.headers,1,path);
          assert.ok(state.scroll<=width,`${path} overflow: ${state.scroll} > ${width}`);
          assert.ok(state.fit,`${path} heading overlaps graphics at ${width}px`);
          assert.deepEqual(state.broken,[],path);
          assert.equal(new Set(state.ids).size,state.ids.length,path);
          assert.ok(state.fonts,path);
          for (const asset of state.assets) seen.add(asset);
          if (process.env.PORTFOLIO_QA_SCREENSHOTS_DIR && (width === 390 || width === 1440) && !path.startsWith('/en/')) {
            await page.screenshot({path:join(process.env.PORTFOLIO_QA_SCREENSHOTS_DIR,`${path.split('/')[1] || 'home'}-${width}.png`)});
            if (path === '/evidence-room/') {
              await page.locator('#compare-order').evaluate(el => el.scrollIntoView({block:'start'}));
              await page.screenshot({path:join(process.env.PORTFOLIO_QA_SCREENSHOTS_DIR,`evidence-order-${width}.png`)});
            }
            if (path === '/interview/') {
              await page.locator('#feed-supply').evaluate(el => el.scrollIntoView({block:'start'}));
              await page.screenshot({path:join(process.env.PORTFOLIO_QA_SCREENSHOTS_DIR,`interview-plan-${width}.png`)});
            }
            if (width === 1440 && path === '/') {
              await page.locator('#profile').evaluate(el => el.scrollIntoView({block:'start'}));
              await page.screenshot({path:join(process.env.PORTFOLIO_QA_SCREENSHOTS_DIR,'home-work-1440.png')});
            }
          }
        }
        assert.deepEqual(errors,[]);
      } finally { await page.close(); }
    });

    await t.test('public assets and legacy URLs', async () => {
      const targets = [...seen,'/sitemap.xml','/feedlot/','/cattle-economics/','/assets/portfolio-cover.jpg'];
      for (const target of new Set(targets)) {
        const res = await fetch(base+target,{headers:{Range:'bytes=0-25'}});
        assert.ok([200,206].includes(res.status),`${target} returned ${res.status}`);
        await res.body?.cancel();
      }
      assert.equal((await fetch(base+'/not-a-portfolio-page/')).status,404);
    });

    await t.test('mobile navigation, cross-language deep link, keyboard photo dialog, both CV downloads', async () => {
      const page = await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true,reducedMotion:'reduce'});
      try {
        await page.goto(base+'/');
        await page.locator('.mobile-menu summary').click();
        assert.equal(await page.locator('.mobile-menu').getAttribute('open'),'');
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.mobile-menu').getAttribute('open'),null);
        assert.equal(await page.locator('.mobile-menu summary').evaluate(el => el === document.activeElement),true);
        await page.locator('.mobile-menu summary').click();
        await page.locator('.mobile-menu').getByRole('link',{name:'Dokumentasi'}).click();
        await page.waitForURL('**/#evidence');
        assert.equal(await page.locator('.mobile-menu').getAttribute('open'),null);
        const y = await page.locator('#evidence').evaluate(e => e.getBoundingClientRect().top);
        assert.ok(y>0 && y<150,`anchor behind header (${y})`);
        const photo = page.locator('[data-gallery]').first();
        await photo.focus(); await photo.press('Enter');
        assert.equal(await page.locator('dialog').evaluate(d => d.open),true);
        assert.equal(await page.locator('.dialog-close').evaluate(el => el === document.activeElement),true);
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => !document.querySelector('dialog').open && document.activeElement.hasAttribute('data-gallery'));
        await page.getByRole('link',{name:'English',exact:true}).click();
        await page.waitForURL('**/en/#evidence');
        assert.equal(await page.locator('html').getAttribute('lang'),'en');
        for (const [label,file] of [['English CV','English'],['Indonesian CV','Indonesia']]) {
          const [download] = await Promise.all([page.waitForEvent('download'),page.getByRole('link',{name:label,exact:true}).click()]);
          assert.equal(download.suggestedFilename(),`CV-Pramudya-Duta-${file}.pdf`);
          assert.equal(await download.failure(),null);
        }
      } finally { await page.close(); }
    });

    await t.test('KPI lab: before and after changing evidence conditions, same week, reverse comparison, exact delta', async () => {
      const page = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
      try {
        await page.goto(base+'/decision-lab/');
        await page.locator('#week-from').waitFor();
        const fcr = page.locator('[data-delta="2"]');
        assert.equal(await fcr.textContent(),'-0,60');
        await page.locator('#week-from').selectOption('5');
        assert.equal(await fcr.textContent(),'0,00');
        assert.match(await page.locator('[data-reading]').textContent(),/pilihan sama/i);
        await page.locator('#week-to').selectOption('0');
        assert.equal(await fcr.textContent(),'+0,60');
        assert.match(await page.locator('[data-reading]').textContent(),/lebih tinggi/i);
        await page.locator('#week-from').selectOption('1');
        await page.locator('#week-to').selectOption('2');
        assert.equal(await fcr.textContent(),'+0,09');
        assert.equal(await page.locator('[data-chart-week="2"]').getAttribute('data-selected'),'to');
        const basis = page.locator('#data-basis');
        await basis.selectOption('weighing');
        assert.equal(await fcr.textContent(),'—');
        assert.equal(await page.locator('[data-delta="0"]').textContent(),'—');
        assert.equal(await page.locator('[data-delta="1"]').textContent(),'-0,31');
        assert.match(await page.locator('[data-reading]').textContent(),/kondisi timbang tidak setara/);
        await basis.selectOption('dry-matter');
        assert.equal(await page.locator('[data-value="1"]').textContent(),'—');
        assert.equal(await page.locator('[data-value="2"]').textContent(),'—');
        assert.equal(await page.locator('[data-delta="0"]').textContent(),'-0,06');
        assert.match(await page.locator('[data-reading]').textContent(),/Data kosong bukan nol/);
        assert.equal(await page.locator('[data-not-shown]').isVisible(),true);
        if (process.env.PORTFOLIO_QA_SCREENSHOTS_DIR) await page.screenshot({path:join(process.env.PORTFOLIO_QA_SCREENSHOTS_DIR,'lab-evidence-390.png')});
        await page.locator('#week-to').selectOption('1');
        assert.equal(await basis.isDisabled(),true);
        assert.equal(await fcr.textContent(),'0,00');
        await page.locator('#week-to').selectOption('2');
        assert.equal(await basis.isDisabled(),false);
        await basis.selectOption('aligned');
        assert.equal(await fcr.textContent(),'+0,09');
        assert.equal(await page.locator('[data-not-shown]').isVisible(),false);
        await page.locator('.data-table summary').click();
        assert.equal(await page.locator('.data-table tbody tr').count(),6);
      } finally { await page.close(); }
    });

    await t.test('case study leads to an open replay; choices, feedback, handover and language preserved', async () => {
      const page = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
      try {
        await page.goto(base+'/case-study/#cadence');
        await page.getByRole('link',{name:'Ambil keputusan untuk skenario ini'}).click();
        await page.waitForURL('**/decision-lab/#feed-refusals');
        const replay = page.locator('#feed-refusals');
        await replay.locator('.replay-signal').waitFor();
        await replay.getByText('Ubah alokasi pakan sekarang',{exact:true}).click();
        assert.equal(await replay.getByText('Terlalu dini',{exact:true}).isVisible(),true);
        await replay.getByText('Cocokkan catatan lalu cek pen',{exact:true}).click();
        assert.equal(await replay.getByText('Terlalu dini',{exact:true}).isVisible(),false);
        assert.equal(await replay.getByText('Langkah awal yang relevan',{exact:true}).isVisible(),true);
        assert.equal(await replay.locator('.choice-list details:not([open])>summary svg').first().evaluate(el => getComputedStyle(el).transform),'none');
        await replay.locator('.replay-notes summary').click();
        assert.equal(await replay.locator('dd:visible').count(),4);
        if (process.env.PORTFOLIO_QA_SCREENSHOTS_DIR) await page.screenshot({path:join(process.env.PORTFOLIO_QA_SCREENSHOTS_DIR,'lab-replay-390.png')});
        await page.getByRole('link',{name:'English',exact:true}).click();
        await page.waitForURL('**/en/decision-lab/#feed-refusals');
        await page.locator('#feed-refusals .replay-signal').waitFor();
        assert.equal(await page.locator('html').getAttribute('lang'),'en');
      } finally { await page.close(); }
    });

    await t.test('recruiter profile: corrected spelling, working share and print action, both print layouts', async () => {
      const page = await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
      try {
        await page.addInitScript(() => {
          window.print = () => { document.body.setAttribute('data-printed','true'); };
          Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText: async value => { document.body.dataset.shared = value; }}});
        });
        for (const [prefix,lang] of [['','id'],['/en','en']]) {
          await page.goto(base+prefix+'/brief/');
          const copy=page.locator('[data-copy-link]');
          await copy.click();
          await page.waitForFunction(() => !!document.body.dataset.shared);
          assert.equal(await page.locator('body').getAttribute('data-shared'),`https://swaizybusiness.github.io${prefix}/brief/`);
          assert.match(await page.locator('.brief-history').textContent(),/PT Duta Raya Propertindo/);
          await page.locator('[data-print]').click();
          assert.equal(await page.locator('body').getAttribute('data-printed'),'true');
          if (process.env.PORTFOLIO_QA_SCREENSHOTS_DIR) {
            const pdf = await page.pdf({path:join(process.env.PORTFOLIO_QA_SCREENSHOTS_DIR,`brief-print-${lang}.pdf`),printBackground:true,preferCSSPageSize:true});
            assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)??[]).length,1);
          }
        }
        await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('denied'); }; });
        await page.locator('[data-copy-link]').click();
        const fallback=page.locator('.share-fallback');
        await fallback.waitFor();
        assert.equal(await fallback.inputValue(),'https://swaizybusiness.github.io/en/brief/');
      } finally { await page.close(); }
    });

    await t.test('content and fallback links still work without JavaScript', async () => {
      const page = await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:820},reducedMotion:'reduce'});
      try {
        await page.goto(base+'/en/decision-lab/');
        assert.equal(await page.locator('h1').textContent(),'The numbers changed. Now what?');
        assert.equal(await page.locator('#week-from').isVisible(),false);
        assert.equal(await page.locator('[data-range]').textContent(),'Week 1 → Week 6');
        await page.locator('.data-table summary').click();
        assert.equal(await page.locator('table').isVisible(),true);
        await page.getByRole('link',{name:'Bahasa Indonesia',exact:true}).click();
        await page.waitForURL('**/decision-lab/');
        assert.equal(await page.locator('html').getAttribute('lang'),'id');
      } finally { await page.close(); }
    });

    await t.test('evidence room: before/after, mix shift, locked draft, invalid input, revision reset, holds and memo', async () => {
      const page = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
      const copyEvents=[];
      await page.exposeFunction('captureProofMemo',value=>copyEvents.push(value));
      try {
        await page.addInitScript(() => {
          Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value => { await window.captureProofMemo(value); }}});
          window.print=()=>{document.body.dataset.printed='1';};
        });
        await page.goto(base+'/');
        await page.getByRole('link',{name:'Buka Ruang Bukti Kerja',exact:true}).click();
        await page.waitForURL('**/evidence-room/');
        const value = name => page.locator(`#compare-order [data-proof="${name}"]`).first();
        const status = page.locator('.readout-tag');
        const check = page.locator('[data-confirm]');
        await page.locator('#plan-arrival').waitFor();
        assert.equal(await value('rev').textContent(),'R02');
        assert.match(await value('baseProduction').textContent(),/31 Des 2026/);
        assert.match(await value('nextProduction').textContent(),/1 Jan 2027/);
        for (const box of await check.all()) await box.check();
        assert.match(await status.textContent(),/Siap diserahkan/);
        await page.locator('[data-preset="mix"]').click();
        assert.equal(await value('rev').textContent(),'R03');
        assert.equal(await value('deltaGrower').textContent(),'-30');
        assert.equal(await value('deltaFinisherKg').textContent(),'+1.200 kg');
        assert.equal(await value('deltaTotal').textContent(),'0');
        assert.match(await value('mix').textContent(),/Total tetap, tetapi/);
        assert.equal(await page.locator('[data-confirm]:checked').count(),0);
        await page.locator('#plan-grower').fill('1.5');
        assert.match(await status.textContent(),/Draf belum diterapkan/);
        assert.equal(await check.first().isDisabled(),true);
        assert.equal(await page.locator('[data-copy-memo]').isDisabled(),true);
        await page.locator('#revise-order button[type="submit"]').click();
        assert.equal(await page.locator('#plan-grower').getAttribute('aria-invalid'),'true');
        assert.equal(await value('nextGrower').textContent(),'270');
        await page.locator('[data-proof-discard]').click();
        assert.equal(await page.locator('#plan-grower').inputValue(),'270');
        assert.equal(await check.first().isDisabled(),false);
        await page.locator('[data-preset="overload"]').click();
        assert.match(await status.textContent(),/Tahan · melebihi/);
        assert.match(await value('capacity').textContent(),/800 kg/);
        assert.equal(await check.first().isDisabled(),true);
        await page.locator('#plan-arrival').fill('2024-03-01');
        await page.locator('#plan-grower').fill('500');
        await page.locator('#plan-finisher').fill('0');
        await page.locator('#revise-order button[type="submit"]').click();
        assert.match(await value('nextProduction').textContent(),/29 Feb 2024/);
        assert.match(await value('capacity').textContent(),/sisa 0 kg/);
        assert.equal(await value('nextTotalKg').textContent(),'20.000 kg');
        assert.equal(await check.first().isDisabled(),false);
        for (const box of await check.all()) await box.check();
        await page.locator('[data-copy-memo]').click();
        await page.waitForFunction(() => !!document.querySelector('[data-memo-status]').textContent);
        assert.match(copyEvents[0],/R05 \| Siap diserahkan · simulasi/);
        assert.match(copyEvents[0],/500 karung \/ 20\.000 kg/);
        await page.locator('[data-print-memo]').click();
        assert.equal(await page.locator('body').getAttribute('data-printed'),'1');
        if (process.env.PORTFOLIO_QA_SCREENSHOTS_DIR) {
          const pdf = await page.pdf({path:join(process.env.PORTFOLIO_QA_SCREENSHOTS_DIR,'evidence-memo-id.pdf'),printBackground:true,preferCSSPageSize:true});
          assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)??[]).length,1);
        }
        await page.goto(base+'/en/evidence-room/#simulation');
        await page.locator('#plan-arrival').waitFor();
        assert.match(await value('nextProduction').textContent(),/1 Jan 2027/);
        await page.locator('[data-preset="advance"]').click();
        assert.match(await value('nextProduction').textContent(),/30 Dec 2026/);
        await page.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw Error('denied');};});
        await page.locator('[data-copy-memo]').click();
        await page.locator('[data-memo-fallback]').waitFor();
        assert.match(await page.locator('[data-memo-fallback]').inputValue(),/SIMULATION · NOT A REAL ORDER/);
        if (process.env.PORTFOLIO_QA_SCREENSHOTS_DIR) {
          const pdf = await page.pdf({path:join(process.env.PORTFOLIO_QA_SCREENSHOTS_DIR,'evidence-memo-en.pdf'),printBackground:true,preferCSSPageSize:true});
          assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)??[]).length,1);
        }
      } finally { await page.close(); }
    });

    await t.test('static order remains usable and honest without JavaScript', async () => {
      const page = await browser.newPage({viewport:{width:320,height:840},javaScriptEnabled:false,reducedMotion:'reduce'});
      try {
        await page.goto(base+'/evidence-room/');
        assert.equal(await page.locator('.proof-table tbody tr').count(),3);
        assert.match(await page.locator('.proof-tools').innerText(),/Mode baca/);
        assert.equal(await page.locator('[data-proof-controls]').isVisible(),false);
        assert.equal(await page.locator('[data-memo-actions]').isVisible(),false);
        assert.match(await page.locator('.proof-memo pre').innerText(),/Menunggu konfirmasi/);
      } finally { await page.close(); }
    });

    await t.test('interview mode: focus switching, browser history, locale, and copy fallback', async () => {
      const page = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
      try {
        await page.addInitScript(()=>{
          Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value => { document.body.dataset.copiedFocus=value; }}});
          window.print=()=>{document.body.dataset.printed='yes';};
        });
        await page.goto(base+'/');
        await page.getByRole('link',{name:'Mode Wawancara',exact:true}).click();
        await page.waitForURL('**/interview/');
        await page.locator('#feed-supply [data-inv-tools]').waitFor();
        assert.equal(await page.locator('[data-inv-panel]:visible').count(),1);
        await page.locator('[data-inv-choice][href="#kpi-quality"]').click();
        await page.waitForURL('**/interview/#kpi-quality');
        assert.equal(await page.locator('#kpi-quality').isVisible(),true);
        assert.equal(await page.locator('#feed-supply').isVisible(),false);
        assert.equal(await page.locator('[data-inv-choice][aria-current]').getAttribute('href'),'#kpi-quality');
        await page.locator('#kpi-quality [data-inv-copy]').click();
        await page.waitForFunction(()=>!!document.body.dataset.copiedFocus);
        assert.equal(await page.locator('body').getAttribute('data-copied-focus'),'https://swaizybusiness.github.io/interview/#kpi-quality');
        await page.locator('[data-inv-choice][href="#shift-handover"]').click();
        await page.waitForURL('**/interview/#shift-handover');
        await page.goBack();
        await page.waitForURL('**/interview/#kpi-quality');
        assert.equal(await page.locator('#kpi-quality').isVisible(),true);
        await page.getByRole('link',{name:'English',exact:true}).click();
        await page.waitForURL('**/en/interview/#kpi-quality');
        await page.locator('#kpi-quality [data-inv-tools]').waitFor();
        assert.equal(await page.locator('[data-inv-selected]').textContent(),'KPI reliability');
        await page.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw Error('denied');};});
        await page.locator('#kpi-quality [data-inv-copy]').click();
        const field=page.locator('#kpi-quality [data-inv-fallback]');
        await field.waitFor();
        assert.equal(await field.inputValue(),'https://swaizybusiness.github.io/en/interview/#kpi-quality');
        await page.locator('#kpi-quality [data-inv-print]').click();
        assert.equal(await page.locator('body').getAttribute('data-printed'),'yes');
      } finally { await page.close(); }
    });

    if(process.env.PORTFOLIO_QA_SCREENSHOTS_DIR) await t.test('each of the six focused interview briefs prints as one page', async () => {
      const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
      try {
        for(const [locale,prefix] of [['id',''],['en','/en']]) for(const focus of ['feed-supply','shift-handover','kpi-quality']) {
          await page.goto(`${base}${prefix}/interview/#${focus}`);
          await page.locator(`#${focus} [data-inv-tools]`).waitFor();
          await page.evaluate(()=>document.fonts.ready);
          assert.equal(await page.locator('[data-inv-panel]:visible').count(),1);
          await page.emulateMedia({media:'print'});
          assert.equal(await page.locator('.inv-packet:visible').count(),1);
          assert.equal(await page.locator('.inv-packet:visible .inv-print-measures dt').count(),2);
          const output=await page.pdf({path:join(process.env.PORTFOLIO_QA_SCREENSHOTS_DIR,`interview-${locale}-${focus}.pdf`),printBackground:true,preferCSSPageSize:true});
          assert.equal((output.toString('latin1').match(/\/Type\s*\/Page\b/g)??[]).length,1,`${locale}/${focus}`);
          await page.emulateMedia({media:'screen'});
        }
      } finally { await page.close(); }
    });

    await t.test('interview work plans remain readable and linked without JavaScript', async () => {
      const page=await browser.newPage({viewport:{width:320,height:840},javaScriptEnabled:false});
      try {
        await page.goto(base+'/interview/#shift-handover');
        assert.equal(await page.locator('[data-inv-panel]:visible').count(),3);
        assert.equal(await page.locator('[data-inv-tools]:visible').count(),0);
        assert.equal(await page.locator('#shift-handover .inv-phases > li').count(),3);
      } finally { await page.close(); }
    });

    if (process.env.AXE_PATH) await t.test('automated accessibility scan of all portfolio routes', async () => {
      const page = await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
      try {
        for (const path of routes) {
          await page.goto(base+path,{waitUntil:'networkidle'});
          await page.addScriptTag({path:process.env.AXE_PATH});
          const violations = await page.evaluate(async () => (await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','best-practice']}})).violations.map(({id,nodes}) => [id,nodes.map(n=>n.target)]));
          assert.deepEqual(violations,[],path);
        }
      } finally { await page.close(); }
    });
  } finally { await browser?.close(); server.closeAllConnections(); await new Promise(r=>server.close(r)); }
});
