const interview = document.querySelector('[data-interview]');
if (interview) {
  const panels = [...interview.querySelectorAll('[data-inv-panel]')];
  const choices = [...interview.querySelectorAll('[data-inv-choice]')];
  const byHash = new Map(panels.map(panel => [`#${panel.id}`,panel]));
  const selection = interview.querySelector('[data-inv-selection]');
  let selected;
  let copyEpoch = 0;

  const panelFor = hash => byHash.get(hash);
  function activate(panel) {
    if (!panel || selected === panel) return;
    selected = panel;
    ++copyEpoch;
    for (const candidate of panels) {
      candidate.hidden = candidate !== panel;
      candidate.querySelector('[data-inv-status]').textContent = '';
      candidate.querySelector('[data-inv-fallback]').hidden = true;
    }
    for (const choice of choices) {
      if (choice.hash === `#${panel.id}`) {
        choice.setAttribute('aria-current','location');
        selection.querySelector('[data-inv-selected]').textContent = choice.querySelector('strong').textContent;
      } else choice.removeAttribute('aria-current');
    }
  }

  for (const choice of choices) choice.addEventListener('click', e => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    activate(panelFor(choice.hash));
  });
  window.addEventListener('hashchange', () => {
    const target = panelFor(location.hash);
    if (target) {
      const wasHidden = target.hidden;
      activate(target);
      // Back/forward can resolve an anchor before its panel is revealed.
      if (wasHidden) target.scrollIntoView({block:'start'});
    } else if (!location.hash) activate(panels[0]);
  });
  for (const panel of panels) {
    const share = panel.querySelector('[data-inv-copy]');
    const field = panel.querySelector('[data-inv-fallback]');
    const notice = panel.querySelector('[data-inv-status]');
    panel.querySelector('[data-inv-print]').addEventListener('click', () => {
      if (selected === panel) window.print();
    });
    share.addEventListener('click', async () => {
      if (selected !== panel) return;
      const epoch = ++copyEpoch;
      const exactLink = `${interview.dataset.canonical}#${panel.id}`;
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable.');
        await navigator.clipboard.writeText(exactLink);
        if (epoch !== copyEpoch) return;
        field.hidden = true;
        notice.textContent = interview.dataset.copied;
      } catch {
        if (epoch !== copyEpoch) return;
        field.value = exactLink;
        field.hidden = false;
        notice.textContent = interview.dataset.copyFallback;
        field.focus();
        field.select();
      }
    });
    panel.querySelector('[data-inv-tools]').hidden = false;
  }
  activate(panelFor(location.hash) ?? panels[0]);
  selection.hidden = false;
}
