import { briefing, dayWindows } from './interview-content.mjs';

export function interviewPage(lang, { e,tag,icon,link,asset,route,release,sectionHead,contact,origin }) {
  const d = briefing[lang];
  const canonical = origin + route(lang,'interview');
  const range = index => `${d.day} ${dayWindows[index][0]}–${dayWindows[index][1]}`;
  const sourceLinks = track => `<div class="inv-references"><a href="${route(lang,'case')}#scope"><span><small>${e(d.experience)}</small><b>${lang === 'id' ? 'Studi Kasus Pasir Tengah' : 'Pasir Tengah Case Study'}</b></span>${icon('forward')}</a><a href="${route(lang,track.demo)}${track.demoFragment ?? ''}"><span><small>${e(d.demonstration)}</small><b>${e(track.demoName)}</b></span>${icon('forward')}</a></div>`;
  const printSheet = track => `<article class="inv-packet" aria-label="${e(d.printLabel)}">
    <header><p>${e(d.printLabel)}</p><h2>${e(track.name)}</h2><strong>Pramudya Duta · Feedlot Operations Supervisor</strong><p>${e(d.printNote)}</p></header>
    <p>${e(track.aim)}</p>
    <table><caption>${e(d.labelPlan)}</caption><thead><tr><th scope="col">${e(d.day)}</th><th scope="col">${e(d.output)}</th><th scope="col">${e(d.gate)}</th></tr></thead><tbody>${track.phases.map(([title,,output,gate],i) => `<tr><th scope="row">${dayWindows[i].join('–')}<small>${e(title)}</small></th><td>${e(output)}</td><td>${e(gate)}</td></tr>`).join('')}</tbody></table>
    <h3>${e(d.signal)}</h3><dl class="inv-print-measures">${track.measures.map(([name,definition])=>`<div><dt>${e(name)}</dt><dd>${e(definition)}</dd></div>`).join('')}</dl>
    <h3>${e(d.asking)}</h3><ol>${track.questions.map(question=>`<li>${e(question)}</li>`).join('')}</ol>
    <p class="inv-print-hold"><b>${e(d.stop)}: </b>${e(track.hold)}</p><p class="inv-print-url">${e(canonical + '#' + track.key)}</p>
  </article>`;
  const trackPanel = track => `<section class="inv-track" id="${track.key}" aria-labelledby="${track.key}-title" data-inv-panel>
    <div class="inv-screen">
      <header class="inv-track-head"><div>${tag(d.labelPlan)}<h2 id="${track.key}-title">${e(track.heading)}</h2><p>${e(track.aim)}</p></div><div class="inv-tools" data-inv-tools hidden><button type="button" class="button primary" data-inv-print>${e(d.print)}${icon('download')}</button><button type="button" class="button outline" data-inv-copy>${e(d.share)}${icon('out')}</button><p class="inv-copy-status" data-inv-status role="status"></p><input type="text" data-inv-fallback aria-label="${e(d.share)}" readonly value="${e(canonical+'#'+track.key)}" hidden></div></header>
      <ol class="inv-phases">${track.phases.map(([title,action,output,gate],index) => `<li><p class="inv-phase-date">${e(range(index))}</p><h3>${e(title)}</h3><p>${e(action)}</p><dl><div><dt>${e(d.output)}</dt><dd>${e(output)}</dd></div><div class="inv-phase-gate"><dt>${e(d.gate)}</dt><dd>${e(gate)}</dd></div></dl></li>`).join('')}</ol>
      <div class="inv-review"><section aria-labelledby="${track.key}-signals"><h3 id="${track.key}-signals">${e(d.signal)}</h3><dl class="inv-indicators">${track.measures.map(([name,definition])=>`<div><dt>${e(name)}</dt><dd>${e(definition)}</dd></div>`).join('')}</dl></section><section aria-labelledby="${track.key}-questions"><h3 id="${track.key}-questions">${e(d.asking)}</h3><ol class="inv-questions">${track.questions.map(q=>`<li>${e(q)}</li>`).join('')}</ol><div class="inv-hold"><p class="proof-mini-label">${e(d.stop)}</p><p>${e(track.hold)}</p></div></section></div>
      <div class="inv-source"><h3>${e(d.evidence)}</h3>${sourceLinks(track)}</div>
    </div>${printSheet(track)}
  </section>`;
  return `<main id="main" tabindex="-1" data-interview data-canonical="${e(canonical)}" data-copied="${e(d.copied)}" data-copy-fallback="${e(d.copyFallback)}">
    <div class="hero-stage interview-stage"><section class="hero wrap" id="top"><div class="hero-copy">${tag(d.kicker)}<h1>${e(d.headline)}</h1><p class="hero-intro">${e(d.intro)}</p><p class="inv-boundary">${e(d.boundary)}</p><div class="actions">${link('#choose-focus',d.start,{variant:'primary',glyph:'down'})}${link(route(lang,'brief'),d.brief,{glyph:'back'})}</div></div><div class="inv-ladder"><p>${e(d.ladderTitle)}</p><ol>${d.ladder.map(([day,title,detail]) => `<li><b aria-hidden="true">${day}</b><div><strong>${e(title)}</strong><small>${e(detail)}</small></div></li>`).join('')}</ol></div></section></div>
    <section class="paper page-section inv-content" id="choose-focus"><div class="wrap">${sectionHead(d.chooserKicker,d.chooserTitle,d.chooserIntro)}
      <nav class="inv-choice" aria-label="${e(d.chooserTitle)}">${d.tracks.map((track,index) => `<a data-inv-choice href="#${track.key}"><span aria-hidden="true">0${index+1}</span><strong>${e(track.name)}</strong><small>${e(track.sub)}</small>${icon('down')}</a>`).join('')}</nav>
      <p class="inv-selection" data-inv-selection hidden><span>${e(d.labelChoice)}: </span><b data-inv-selected></b></p>
      <div class="inv-panels">${d.tracks.map(trackPanel).join('')}</div>
    </div></section>
    <script type="module" src="${asset('interview.mjs')}?v=${release}"></script>
  ${contact(lang,'interview')}`;
}
