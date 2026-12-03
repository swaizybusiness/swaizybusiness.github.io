import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const root = new URL('../',import.meta.url);
const origin = 'https://swaizybusiness.github.io';
const locales = [['id',''], ['en','en/']];
const mainPages = ['', 'brief/', 'case-study/'];
const legacy = {
  'decision-lab/':'case-study/#operating-system',
  'evidence-room/':'case-study/#cadence',
  'interview/':'#experience',
};
const load = name => readFile(new URL(name,root),'utf8');
const retiredPatterns = /Decision Lab|Ruang Bukti Kerja|Work Evidence Room|Mode Wawancara|Interview Mode|simulasi|simulation|data-(?:replay|inv-panel|metric-lab)|(?:interview|proof-room|feedlot-metrics|feed-arrival)\.(?:mjs|css)/i;

test('public pages present work history and documentation without training content', async () => {
  for (const [lang,prefix] of locales) {
    for (const path of mainPages) {
      const page = await load(prefix+path+'index.html');
      assert.match(page,new RegExp('<html lang="'+lang+'">'));
      assert.equal((page.match(/<h1>/g) ?? []).length,1);
      assert.doesNotMatch(page,retiredPatterns);
      assert.doesNotMatch(page,/href="(?:\/en)?\/(?:interview|decision-lab|evidence-room)\//);
      assert.match(page,/<meta name="portfolio-release" content="\d{8}-editorial-profile">/);
    }
    const home = await load(prefix+'index.html');
    const brief = await load(prefix+'brief/index.html');
    const story = await load(prefix+'case-study/index.html');
    assert.ok(home.indexOf('id="experience"')<home.indexOf('id="profile"'));
    assert.match(home,/PT Duta Raya Propertindo/);
    assert.match(brief,/PT Duta Raya Propertindo/);
    assert.match(home,/assets\/DocumentVideo3\.mp4/);
    assert.match(brief,/CV-Pramudya-Duta-Indonesia\.pdf/);
    assert.match(brief,/CV-Pramudya-Duta-English\.pdf/);
    assert.match(story,/id="operating-system"/);
    assert.match(story,/id="cadence"/);
    assert.equal((story.match(/data-gallery/g) ?? []).length,3);
  }
});

test('retired routes redirect to existing same-language anchors without active scripts', async () => {
  for (const [lang,prefix] of locales) for (const [old,dest] of Object.entries(legacy)) {
    const page = await load(prefix+old+'index.html');
    const target = '/'+prefix+dest;
    const url = new URL(target,origin);
    assert.match(page,new RegExp('<html lang="'+lang+'">'));
    assert.equal(page.match(/http-equiv="refresh" content="0;url=([^"]+)"/)?.[1],target);
    assert.ok(page.includes('href="'+target+'"'));
    assert.match(page,/<meta name="robots" content="noindex,follow">/);
    assert.ok(page.includes('rel="canonical" href="'+origin+url.pathname+'"'));
    assert.doesNotMatch(page,/<script\b|<form\b/);
    const destination = await load(url.pathname.slice(1)+'index.html');
    assert.ok(destination.includes('id="'+url.hash.slice(1)+'"'),target);
  }
});

test('sitemap indexes the six public editorial pages and no compatibility URLs', async () => {
  const xml = await load('sitemap.xml');
  const actual = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([,url])=>url).sort();
  const expected = locales.flatMap(([,prefix])=>mainPages.map(page=>origin+'/'+prefix+page)).sort();
  assert.deepEqual(actual,expected);
  assert.doesNotMatch(xml,/decision-lab|evidence-room|interview/);
});

test('public contact text and links use the approved email and do not expose a phone contact', async () => {
  const email = 'swaizybusiness@gmail.com';
  for (const [,prefix] of locales) for (const path of mainPages) {
    const file = prefix+path+'index.html';
    const page = await load(file);
    const addresses = page.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) ?? [];
    const mailLinks = [...page.matchAll(/href="mailto:([^"]+)"/gi)].map(m=>m[1]);
    assert.deepEqual([...new Set(addresses)],[email],file);
    assert.deepEqual([...new Set(mailLinks)],[email],file);
    assert.ok(page.includes('>'+email+'<'),file);
    assert.doesNotMatch(page,/\b(?:tel:|sms:|WhatsApp\b)|(?:wa\.me|whatsapp\.com)\//i,file);
  }
});
