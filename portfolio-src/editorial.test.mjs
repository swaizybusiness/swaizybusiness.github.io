import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { profiles, identity, jobTitle, jobSubtitle } from './professional-profile.mjs';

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
      assert.match(page,/<meta name="portfolio-release" content="\d{8}(?:-r\d+)?-editorial-profile">/);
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

test('both locales publish the full updated career scope and system initiatives', async () => {
  const escaped = value => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  for (const [lang,prefix] of locales) {
    const profile = profiles[lang];
    const home = await load(prefix+'index.html');
    const story = await load(prefix+'case-study/index.html');
    const brief = await load(prefix+'brief/index.html');
    for (const job of profile.jobs) {
      assert.ok(home.includes(escaped(jobTitle(job))),job.key);
      assert.ok(home.includes(escaped(jobSubtitle(job))),job.key);
      assert.ok(home.includes(escaped(job.period)),job.key);
      for (const [label,body] of job.duties) {
        assert.ok([home,story].some(page=>page.includes(escaped(label))&&page.includes(escaped(body))),label);
      }
    }
    for (const item of profile.initiatives) {
      assert.ok(home.includes(escaped(item.title)) && home.includes(escaped(item.short)),item.key);
      assert.ok(story.includes(escaped(item.detail)) && story.includes(escaped(item.effect)),item.key);
    }
    for (const [number,label] of profile.scale) {
      assert.ok(story.includes(escaped(number)) && story.includes(escaped(label)),number);
    }
    assert.ok(home.includes(escaped(profile.technical)) && home.includes(escaped(profile.languages)),lang);
    assert.ok(home.includes(escaped(profile.education.research)) && home.includes(escaped(profile.education.gpa)),lang);
    for (const page of [home,story,brief]) {
      assert.ok(page.includes(identity.email),lang);
      assert.doesNotMatch(page,/docs\.google\.com|\bundefined\b|\[object Object\]/);
    }
  }
  assert.deepEqual(profiles.id.jobs.map(j=>[j.key,j.duties.length]),[['pasir',8],['rangkas',4],['propertindo',5],['intern',1]]);
  assert.deepEqual(profiles.en.jobs.map(j=>[j.key,j.duties.length]),profiles.id.jobs.map(j=>[j.key,j.duties.length]));
  assert.deepEqual(profiles.id.initiatives.map(x=>x.key),['invoices','feed-order','payroll','overhead']);
  assert.deepEqual(profiles.en.initiatives.map(x=>x.key),profiles.id.initiatives.map(x=>x.key));
});
