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
const routes = ['/', '/brief/', '/case-study/', '/en/', '/en/brief/', '/en/case-study/'];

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
            const prose=[...document.querySelectorAll('main .prose')];
            const labels='.eyebrow,.role,.role-specialty,.hero-headline,.job-role,.education-meta,.brief-role,.brief-job-meta,.brief-keywords,.brief-print-url,.share-status';
            const unmarked=[...document.querySelectorAll('main p,main .job-points>li,main .technical-profile dd,main .handover dd,main .brief-proof-links small')].filter(el=>!el.matches('.prose,'+labels)&&el.textContent.trim()).map(el=>el.textContent.slice(0,55));
            const alignment=prose.filter(el=>getComputedStyle(el).textAlign!=='justify'||getComputedStyle(el).textAlignLast!=='start').map(el=>el.textContent.slice(0,55));
            const squeezed=prose.filter(el=>el.textContent.trim().length>50&&el.getBoundingClientRect().width<215).map(el=>[el.textContent.slice(0,45),Math.round(el.getBoundingClientRect().width)]);
            const headingAlignment=[...document.querySelectorAll('main h1,main h2,main h3,main .timeline-period,main .proof-grid dt')].filter(el=>getComputedStyle(el).textAlign==='justify').map(el=>el.textContent.slice(0,55));
            const bulletLabels=innerWidth>560?[]:[...document.querySelectorAll('.job-points>li>strong')].filter(el=>getComputedStyle(el).display!=='block'||getComputedStyle(el).textAlign!=='start').map(el=>el.textContent);
            const disciplineColumns=[...document.querySelectorAll('.discipline-grid')].map(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
            const captionRows=[...document.querySelectorAll('.gallery')].flatMap(gallery=>{
              const rows=new Map();
              for(const figure of gallery.querySelectorAll('figure')){
                const y=Math.round(figure.getBoundingClientRect().top);
                const ys=rows.get(y)??[];
                ys.push(figure.querySelector('figcaption p').getBoundingClientRect().top);
                rows.set(y,ys);
              }
              return [...rows.values()].map(ys=>Math.max(...ys)-Math.min(...ys));
            });
            const brief=document.querySelector('.brief-header');
            const lead=brief?.querySelector('.brief-lead');
            const briefWide=!brief||innerWidth>560||lead.getBoundingClientRect().width>brief.getBoundingClientRect().width*.79;
            return {lang:document.documentElement.lang,data:document.querySelector('meta[name="portfolio-release"]')?.content,headers:document.querySelectorAll('h1').length,scroll:document.documentElement.scrollWidth,fit:rect.right<=bounds.right+2,broken,ids,assets,fonts:document.fonts.check('450 32px Newsreader') && document.fonts.check('800 16px Manrope'),proseCount:prose.length,unmarked,alignment,squeezed,headingAlignment,bulletLabels,disciplineColumns,captionRows,briefWide};
          });
          assert.equal(state.lang,path.startsWith('/en/')?'en':'id',path);
          assert.match(state.data,/editorial-profile$/,path);
          assert.equal(state.headers,1,path);
          assert.ok(state.scroll<=width,`${path} overflow: ${state.scroll} > ${width}`);
          assert.ok(state.fit,`${path} heading overlaps graphics at ${width}px`);
          assert.deepEqual(state.broken,[],path);
          assert.equal(new Set(state.ids).size,state.ids.length,path);
          assert.ok(state.fonts,path);
          assert.ok(state.proseCount>8,path);
          assert.deepEqual(state.unmarked,[],path+' unmarked prose');
          assert.deepEqual(state.alignment,[],path+' prose alignment');
          assert.deepEqual(state.squeezed,[],path+' narrow prose at '+width);
          assert.deepEqual(state.headingAlignment,[],path+' heading alignment');
          assert.deepEqual(state.bulletLabels,[],path+' mobile bullet labels must not be stretched');
          assert.ok(state.disciplineColumns.every(n=>n===(width>560?2:1)),path+' reading columns in competency cards');
          assert.ok(state.captionRows.every(n=>n<1.5),path+' inconsistent gallery caption baselines');
          assert.ok(state.briefWide,path+' mobile summary should span the full reading column');
          for (const asset of state.assets) seen.add(asset);
          if (process.env.PORTFOLIO_QA_SCREENSHOTS_DIR && (width === 390 || width === 1440)) {
            const locale = path.startsWith('/en/') ? 'en' : 'id';
            const kind = path.includes('case-study') ? 'case' : path.includes('brief') ? 'brief' : 'home';
            const sections = {
              home:[['cover','#top'],['experience','#experience .timeline>li'],['competencies','.discipline-grid'],['work-note','.work-note'],['systems','.systems-grid'],['gallery','.gallery'],['film','.film'],['education','.thesis'],['contact','.contact-grid']],
              case:[['cover','#top'],['scale','.activation-grid'],['scope','.responsibility-grid'],['handover','.work-narrative'],['systems','.systems-grid'],['gallery','.gallery'],['contact','.contact-grid']],
              brief:[['cover','.brief-header'],['history','.brief-body'],['contact','.contact-grid']]
            }[kind];
            for(const [name,selector] of sections){
              await page.locator(selector).first().evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
              await page.screenshot({path:join(process.env.PORTFOLIO_QA_SCREENSHOTS_DIR,`${locale}-${kind}-${name}-${width}.png`)});
            }
          }
        }
        assert.deepEqual(errors,[]);
      } finally { await page.close(); }
    });

    await t.test('editorial text shares a right edge and stays justified on narrow screens', async () => {
      for (const width of [390,768,840,1440]) {
        const page = await browser.newPage({viewport:{width,height:980},reducedMotion:'reduce'});
        const expected = 'justify';
        try {
          for (const prefix of ['', '/en']) {
            await page.goto(base+prefix+'/#experience');
            await page.evaluate(()=>document.fonts.ready);
            const typography = await page.evaluate(()=>{
              const selector = '#experience .section-head .intro, #experience .timeline>li p:not(.job-role), #experience .job-points>li';
              const prose = [...document.querySelectorAll(selector)];
              const headings = [...document.querySelectorAll('#experience h2, #experience h3, #experience .timeline-period')];
              return {
                align: prose.map(e=>getComputedStyle(e).textAlign),
                last: prose.map(e=>getComputedStyle(e).textAlignLast),
                right: prose.map(e=>e.getBoundingClientRect().right),
                headingAlign: headings.map(e=>getComputedStyle(e).textAlign)
              };
            });
            assert.ok(typography.align.length>12);
            assert.ok(typography.align.every(x=>x===expected),`${prefix||'/'} at ${width}`);
            if(expected==='justify') assert.ok(typography.last.every(x=>x==='start'));
            assert.ok(Math.max(...typography.right)-Math.min(...typography.right)<1.5,'Experience copy has inconsistent right edges');
            assert.ok(typography.headingAlign.every(x=>x!=='justify'));
            if(process.env.PORTFOLIO_QA_SCREENSHOTS_DIR && !prefix && [390,840,1440].includes(width)){
              await page.locator('#experience .timeline>li').first().evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}));
              await page.screenshot({path:join(process.env.PORTFOLIO_QA_SCREENSHOTS_DIR,`experience-alignment-${width}.png`)});
            }
            await page.goto(base+prefix+'/case-study/#operating-system');
            const caseAlign = await page.locator('.responsibility-grid p, .narrative-copy p, .activation-lead p').evaluateAll(els=>els.map(el=>getComputedStyle(el).textAlign));
            assert.ok(caseAlign.length>=9 && caseAlign.every(x=>x===expected),`${prefix} case at ${width}`);
          }
        } finally { await page.close(); }
      }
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

    await t.test('work history comes first and the case explains responsibilities across locales', async () => {
      const page = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
      try {
        await page.goto(base+'/');
        await page.getByRole('link',{name:'Lihat pengalaman',exact:true}).click();
        await page.waitForURL('**/#experience');
        const matches=await page.locator('main section[id]').evaluateAll(sections=>sections.map(s=>s.id));
        assert.ok(matches.indexOf('experience')<matches.indexOf('profile'));
        assert.match(await page.locator('#experience').textContent(),/PT Duta Raya Propertindo/);
        await page.getByRole('link',{name:'Baca cara kerja saya',exact:true}).click();
        await page.waitForURL('**/case-study/');
        assert.deepEqual(await page.locator('.activation-scale dt').allTextContents(),['±1.500','6.000']);
        assert.equal(await page.locator('.responsibility-grid article').count(),6);
        assert.match(await page.locator('.responsibility-grid').textContent(),/10–12 kg\/ekor\/hari/);
        assert.equal(await page.locator('#systems .system-card').count(),4);
        await page.locator('.chapter-grid').getByRole('link',{name:'Serah terima shift',exact:true}).click();
        await page.waitForURL('**/case-study/#cadence');
        assert.equal(await page.locator('#cadence dl dt').count(),3);
        await page.getByRole('link',{name:'English',exact:true}).click();
        await page.waitForURL('**/en/case-study/#cadence');
        assert.equal(await page.locator('#cadence h3').textContent(),'Handover between shifts');
        assert.equal(await page.locator('.narrative-copy p').count(),2);
        await page.locator('.chapter-grid').getByRole('link',{name:'System improvements',exact:true}).click();
        await page.waitForURL('**/en/case-study/#systems');
        assert.equal(await page.locator('#systems .system-effect').count(),4);
        assert.equal(await page.locator('main form, main select, [data-replay], [data-metric-lab], [data-inv-panel]').count(),0);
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

    await t.test('legacy links land on matching editorial sections without JavaScript', async () => {
      const page = await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:820},reducedMotion:'reduce'});
      const examples=[
        ['decision-lab/#feed-refusals','/case-study/#operating-system','.narrative-copy'],
        ['evidence-room/#compare-order','/case-study/#cadence','#cadence h3'],
        ['interview/#feed-supply','/#experience','#experience .timeline'],
      ];
      try {
        for (const [prefix,lang] of [['','id'],['/en','en']]) {
          for (const [old,destination,content] of examples) {
            await page.goto(`${base}${prefix}/${old}`);
            await page.waitForURL(`${base}${prefix}${destination}`);
            assert.equal(await page.locator('html').getAttribute('lang'),lang);
            assert.equal(await page.locator(content).isVisible(),true);
          }
          await page.goto(base+prefix+'/brief/');
          assert.equal(await page.locator('.brief-proof-links a').count(),4);
          assert.equal(await page.locator('.brief-tools a[download]').isVisible(),true);
          assert.equal(await page.locator('[data-print]').isVisible(),false);
        }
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
