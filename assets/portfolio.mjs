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
  matchMedia('(min-width: 65.01rem)').addEventListener('change', event => {
    if (event.matches) mobileMenu.open = false;
  });
}

document.querySelectorAll('[data-language-link]').forEach(link => {
  const base = link.getAttribute('href');
  const setLink = () => { link.setAttribute('href', base + location.hash); };
  setLink();
  window.addEventListener('hashchange', setLink);
});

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
  const { compare, formatMetric, weeks } = await import('./feedlot-metrics.mjs');
  const from = lab.querySelector('#week-from');
  const to = lab.querySelector('#week-to');
  const readings = JSON.parse(document.querySelector('#lab-messages').textContent);
  const lang = document.documentElement.lang;
  const range = lab.querySelector('[data-range]');
  const reading = lab.querySelector('[data-reading]');
  const chartDots = [...lab.querySelectorAll('[data-chart-week]')];
  const cells = ['previous', 'value', 'delta'].map(name => [...lab.querySelectorAll(`[data-${name}]`)]);
  const index = select => {
    const n = select.selectedIndex;
    return n >= 0 && n < weeks.length && select.value === String(n) ? n : null;
  };
  const refresh = () => {
    const a = index(from), b = index(to);
    if (a === null || b === null) return;
    const { values, previous, deltas, reading: mode } = compare(a, b);
    [previous, values, deltas].forEach((series, j) => series.forEach((value, i) => {
      cells[j][i].textContent = formatMetric(value, lang, j === 2);
    }));
    range.textContent = `${readings.week} ${a + 1} → ${readings.week} ${b + 1}`;
    reading.textContent = `${range.textContent}. ${readings[mode]}`;
    chartDots.forEach((dot, i) => {
      if (i === a && i === b) dot.dataset.selected = 'both';
      else if (i === a) dot.dataset.selected = 'from';
      else if (i === b) dot.dataset.selected = 'to';
      else delete dot.dataset.selected;
    });
  };
  from.addEventListener('change', refresh);
  to.addEventListener('change', refresh);
  refresh();
  lab.querySelector('.metric-controls').hidden = false;
}
