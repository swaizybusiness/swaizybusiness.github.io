const mobileMenu = document.querySelector('.mobile-menu');
if (mobileMenu) {
  mobileMenu.addEventListener('click', event => {
    if (event.target.closest('nav a')) mobileMenu.open = false;
  });
  document.addEventListener('click', event => {
    if (mobileMenu.open && !mobileMenu.contains(event.target)) mobileMenu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mobileMenu.open) {
      mobileMenu.open = false;
      mobileMenu.querySelector('summary').focus();
    }
  });
  matchMedia('(min-width: 73.01rem)').addEventListener('change', event => {
    if (event.matches) mobileMenu.open = false;
  });
}

document.querySelectorAll('[data-language-link]').forEach(link => {
  const base = link.getAttribute('href');
  const setLink = () => { link.setAttribute('href', base + location.hash); };
  setLink();
  window.addEventListener('hashchange', setLink);
});

const printButton = document.querySelector('[data-print]');
if (printButton) {
  printButton.hidden = false;
  printButton.addEventListener('click', () => window.print());
}

const copyButton = document.querySelector('[data-copy-link]');
if (copyButton) {
  const status = document.querySelector('[data-copy-status]');
  const fallback = document.querySelector('.share-fallback');
  copyButton.hidden = false;
  copyButton.addEventListener('click', async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(copyButton.dataset.copyLink);
      fallback.hidden = true;
      status.textContent = status.dataset.copied;
    } catch {
      status.textContent = status.dataset.fallback;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
    }
  });
}

const replays = [...document.querySelectorAll('[data-replay]')];
if (replays.length) {
  const openLinkedReplay = () => {
    const target = replays.find(card => `#${card.id}` === location.hash);
    if (target) target.open = true;
  };
  openLinkedReplay();
  window.addEventListener('hashchange', openLinkedReplay);
}

const gallery = document.querySelector('.photo-dialog');
if (gallery?.showModal) {
  const photo = gallery.querySelector('img');
  const caption = gallery.querySelector('figcaption');
  const close = gallery.querySelector('button');
  let trigger;
  for (const link of document.querySelectorAll('[data-gallery]')) {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || gallery.open) return;
      event.preventDefault();
      trigger = link;
      photo.src = link.href;
      photo.alt = link.querySelector('img').alt;
      caption.textContent = link.closest('figure').querySelector('figcaption p').textContent;
      gallery.showModal();
      close.focus();
    });
  }
  close.addEventListener('click', () => gallery.close());
  gallery.addEventListener('click', event => { if (event.target === gallery) gallery.close(); });
  gallery.addEventListener('close', () => { photo.removeAttribute('src'); trigger?.focus(); });
}

const lab = document.querySelector('[data-metric-lab]');
if (lab) {
  const metricModule = new URL('./feedlot-metrics.mjs', import.meta.url);
  metricModule.search = new URL(import.meta.url).search;
  const { compareWithBasis, dataBases, formatMetric, weeks } = await import(metricModule.href);
  const from = lab.querySelector('#week-from');
  const to = lab.querySelector('#week-to');
  const basis = lab.querySelector('#data-basis');
  const readings = JSON.parse(document.querySelector('#lab-messages').textContent);
  const lang = document.documentElement.lang;
  const range = lab.querySelector('[data-range]');
  const reading = lab.querySelector('[data-reading]');
  const notShown = lab.querySelector('[data-not-shown]');
  const chartDots = [...lab.querySelectorAll('[data-chart-week]')];
  const cells = ['previous', 'value', 'delta'].map(name => [...lab.querySelectorAll(`[data-${name}]`)]);
  const index = select => {
    const n = select.selectedIndex;
    return n >= 0 && n < weeks.length && select.value === String(n) ? n : null;
  };
  const refresh = () => {
    const a = index(from), b = index(to);
    if (a === null || b === null || !dataBases.includes(basis.value)) return;
    const { values, previous, deltas, reading: mode, basis: active } = compareWithBasis(a, b, basis.value);
    basis.disabled = active === 'same';
    lab.dataset.comparisonBasis = active;
    [previous, values, deltas].forEach((series, j) => series.forEach((value, i) => {
      cells[j][i].textContent = value === null ? '—' : formatMetric(value, lang, j === 2);
    }));
    deltas.forEach((value, i) => cells[2][i].closest('article').toggleAttribute('data-withheld', value === null));
    notShown.hidden = !deltas.includes(null);
    range.textContent = `${readings.week} ${a + 1} → ${readings.week} ${b + 1}`;
    reading.textContent = `${range.textContent}. ${readings[mode]}${active === 'same' ? ` ${readings.basisSame}` : ''}`;
    chartDots.forEach((dot, i) => {
      if (i === a && i === b) dot.dataset.selected = 'both';
      else if (i === a) dot.dataset.selected = 'from';
      else if (i === b && active === 'aligned') dot.dataset.selected = 'to';
      else delete dot.dataset.selected;
    });
  };
  from.addEventListener('change', refresh);
  to.addEventListener('change', refresh);
  basis.addEventListener('change', refresh);
  refresh();
  lab.querySelector('.metric-controls').hidden = false;
}
