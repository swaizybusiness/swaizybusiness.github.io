import { proofroom } from './proofroom-copy.mjs';
import { CHECKS, LIMITS, PRESETS, newSession, roomView, dateLabel, numberLabel, revisionLabel } from '../assets/feed-arrival.mjs';

export function proofTeaser(lang, {e,link,route}) {
  const d = proofroom[lang];
  return `<article class="proof-teaser"><div><p class="eyebrow">${e(d.teaserKicker)}</p><h3>${e(d.teaserTitle)}</h3><p>${e(d.teaserBody)}</p>${link(route(lang,'proof'),d.cta,{variant:'primary'})}</div><div class="proof-teaser-graphic" aria-hidden="true"><span>ORDER PAKAN / FEED ORDER</span><strong>H−1</strong><span>CASE 01 / ORDER REVISION</span></div></article>`;
}

export function proofRoomPage(lang, {e,link,tag,icon,asset,sectionHead,release,contact}) {
  const d = proofroom[lang];
  const session = newSession();
  const {view} = roomView(session,lang,d);
  const bound = (key, element='span') => `<${element} data-proof="${key}">${e(view[key])}</${element}>`;
  const presetLabels = {delay:d.presDelay,advance:d.presAdvance,mix:d.presMix,overload:d.presOverload};
  const setInput = (key,title,value,attributes='',sub=false) => `<div class="proof-field${sub?' sub-field':''}"><label for="plan-${key}">${e(title)}</label><input id="plan-${key}" name="${key}" value="${e(value)}" ${attributes} aria-describedby="plan-${key}-error plan-input-help" autocomplete="off"><small id="plan-${key}-error" class="proof-error" data-proof-error="${key}"></small></div>`;
  const compareCard = (prefix,label,rev) => `<article class="plan-card ${prefix}"><span class="plan-kicker">${e(label)}<b>${rev}</b></span><dl><div><dt>${e(d.arrival)}</dt><dd>${bound(prefix+'Arrival')}</dd></div><div><dt>${e(d.production)} <span class="day-mark">H−1</span></dt><dd>${bound(prefix+'Production')}</dd></div></dl></article>`;
  const row = (label, key) => `<tr><th scope="row">${e(label)}</th>${['base','next','delta'].map(type => `<td>${bound(type+key,'strong')}${bound(type+key+'Kg','small')}</td>`).join('')}</tr>`;
  const data = JSON.stringify(d).replaceAll('<','\\u003c');
  const history = [session.current, ...[...session.history].reverse()].map(record => `<li><div><b>${revisionLabel(record.revision)}</b><span>${e(record.preset ? presetLabels[record.preset] : d.histInitial)}</span></div><p>${e(dateLabel(record.plan.arrival,lang))} · ${e(numberLabel(record.plan.grower+record.plan.finisher,lang))} ${e(d.bag)}</p></li>`).join('');

  return `<main id="main" tabindex="-1" data-proof-room>
    <div class="hero-stage proof-hero"><section class="hero wrap" id="top">
      <div class="hero-copy">${tag(d.kicker)}<h1>${e(d.headline)}</h1><p class="hero-intro">${e(d.intro)}</p><p class="proof-hero-badge">${e(d.demo)}</p><div class="actions">${link('#simulation',d.start,{variant:'primary',glyph:'down'})}${link('#evidence-status',d.sourceCta,{glyph:'down'})}</div></div>
      <div class="impact-card"><header><span>${e(d.heroAside)}</span><span>01 / FEED ORDER</span></header><ol><li><div><b>01</b><strong>${e(d.arrival)}</strong></div><p>${bound('baseArrival')} <span aria-hidden="true">→</span> ${bound('nextArrival')}</p></li><li><div><b>02</b><strong>${e(d.production)}</strong></div><p>${bound('baseProduction')} <span aria-hidden="true">→</span> ${bound('nextProduction')}</p></li><li><div><b>03</b><strong>${e(d.handover)}</strong></div><p>${e(d.phase3)}</p></li></ol><p>${e(d.shiftProof)}</p></div>
    </section></div>
    <section class="paper page-section proof-work" id="simulation"><div class="wrap">
      ${sectionHead(d.workKicker,d.workTitle,d.workIntro)}
      <div class="proof-workbench">
        <div class="proof-tools">
          <div data-proof-controls hidden>
            <p class="proof-mini-label">01 / ${e(d.scenarioTitle)}</p>
            <div class="preset-grid">${Object.keys(PRESETS).map(key => `<button class="preset" type="button" data-preset="${key}" aria-pressed="${session.current.preset === key}">${e(presetLabels[key])}</button>`).join('')}</div>
            <p class="proof-small">${e(d.scenarioHelp)}</p>
            <form class="proof-edit" id="revise-order" novalidate>
              <p class="proof-mini-label">02 / ${e(d.editTitle)}</p>
              ${setInput('arrival',d.arrivalInput,session.current.plan.arrival,`type="date" min="${LIMITS.minDate}" max="${LIMITS.maxDate}"`)}
              <div class="proof-fields">${setInput('grower',d.growerInput,session.current.plan.grower,'type="text" inputmode="numeric"',true)}${setInput('finisher',d.finisherInput,session.current.plan.finisher,'type="text" inputmode="numeric"',true)}</div>
              <p class="proof-small" id="plan-input-help">${e(d.inputHelp)}</p>
              <div class="actions"><button class="button primary" type="submit">${e(d.apply)}${icon('forward')}</button><button class="button outline" type="button" data-proof-discard disabled>${e(d.discard)}</button></div>
              <p class="proof-message" id="revision-message" role="status"></p>
            </form>
          </div>
          <noscript><p class="proof-small">${e(d.noScript)}</p></noscript>
          <p class="proof-assumptions">${e(d.assumptions)}</p>
        </div>
        <div class="proof-results" id="compare-order" aria-labelledby="compare-title">
          <div class="result-title"><h3 id="compare-title">${e(d.compare)}</h3><span class="readout-tag" data-proof-state="pending" data-proof="status">${e(view.status)}</span></div>
          <p class="proof-dirty" data-proof-dirty role="status" hidden>${e(d.dirty)}</p>
          <div class="plan-grid">${compareCard('base',d.base,'R01')}${compareCard('next',d.revised,bound('rev'))}</div>
          <div class="proof-table-wrap"><table class="proof-table"><caption>${e(d.load)} · ${e(d.wingbox)} · ${e(d.bag)} / ${e(d.kg)}</caption><thead><tr><th scope="col">${e(d.product)}</th><th scope="col">R01</th><th scope="col">${bound('rev')}</th><th scope="col">${e(d.difference)}</th></tr></thead><tbody>${row('Grower','Grower')}${row('Finisher','Finisher')}${row(d.total,'Total')}</tbody></table></div>
          <div class="load-read" data-load-gate="within">${bound('loadType','strong')}${bound('capacity','span')}</div>
          <div class="proof-impact"><p class="proof-mini-label">${e(d.outcome)}</p>${bound('schedule','p')}${bound('mix','p')}</div>
        </div>
      </div>
      <div class="proof-followup" id="confirmation">
        <section class="proof-gate" aria-labelledby="guard-title"><div class="result-title"><h3 id="guard-title">${e(d.guardTitle)}</h3>${bound('counter','strong')}</div><p>${e(d.guardIntro)}</p>
          <fieldset class="proof-checks" data-proof-checks hidden><legend class="proof-sr-only">${e(d.guardTitle)}</legend>${CHECKS.map((key,i) => `<label><input type="checkbox" data-confirm="${key}"><span>${e([d.checkDate,d.checkLoad,d.checkHandover][i])}</span></label>`).join('')}</fieldset>
          <div class="proof-gate-note" data-proof-state="pending" aria-live="polite">${bound('status','strong')}${bound('statusText','p')}</div>
        </section>
        <section class="proof-history" aria-labelledby="history-title"><h3 id="history-title">${e(d.historyTitle)}</h3><p>${e(d.historyIntro)}</p><ol data-proof-history>${history}</ol></section>
      </div>
    </div></section>
    <section class="soft-paper page-section proof-sources" id="evidence-status"><div class="wrap">
      ${sectionHead(d.sourceKicker,d.sourceTitle)}<div class="proof-source-grid">${d.sources.map(([title,body],i) => `<article><span class="ordinal" aria-hidden="true">0${i+1}</span><h3>${e(title)}</h3><p>${e(body)}</p></article>`).join('')}</div>
    </div></section>
    <section class="paper page-section proof-export" id="handover-memo"><div class="wrap">
      <div class="memo-screen-only">${sectionHead(d.memoKicker,d.memoTitle,d.memoIntro)}</div>
      <article class="proof-memo"><header><p>${e(d.memoKicker)}</p><h3>${e(d.memoTitle)}</h3></header><p class="memo-draft" data-memo-draft hidden>${e(d.draftMemo)}</p>${bound('memo','pre')}</article>
      <div class="memo-screen-only" data-memo-actions hidden><div class="actions"><button class="button primary" data-copy-memo type="button">${e(d.copyMemo)}${icon('forward')}</button><button class="button outline" data-print-memo type="button">${e(d.printMemo)}${icon('download')}</button></div><p role="status" class="proof-message" data-memo-status></p><textarea class="proof-copy-fallback" data-memo-fallback readonly hidden aria-label="${e(d.memoTitle)}"></textarea></div>
    </div></section>
    <script type="application/json" id="proof-room-copy">${data}</script><script type="module" src="${asset('proof-room.mjs')}?v=${release}"></script>
  ${contact(lang,'proof')}`;
}
