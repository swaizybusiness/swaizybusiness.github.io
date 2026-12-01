const root = document.querySelector('[data-proof-room]');
if (root) {
  const hostedModule = new URL('./feed-arrival.mjs', import.meta.url);
  hostedModule.search = new URL(import.meta.url).search;
  const { PRESETS,CHECKS,validateDraft,newSession,commitRevision,toggleCheck,roomView,expandText,dateLabel,numberLabel,revisionLabel,changesBetween,scheduleMessage } = await import(hostedModule.href);
  const d = JSON.parse(root.querySelector('#proof-room-copy').textContent);
  const lang = document.documentElement.lang;
  const form = root.querySelector('#revise-order');
  const fields = Object.fromEntries(['arrival','grower','finisher'].map(key => [key,form.elements.namedItem(key)]));
  const errors = Object.fromEntries(Object.keys(fields).map(key => [key,root.querySelector(`[data-proof-error="${key}"]`)]));
  const bound = {};
  for (const node of root.querySelectorAll('[data-proof]')) (bound[node.dataset.proof] ??= []).push(node);
  const buttons = [...root.querySelectorAll('[data-preset]')];
  const boxes = [...root.querySelectorAll('[data-confirm]')];
  const stateBlocks = [...root.querySelectorAll('[data-proof-state]')];
  const status = root.querySelector('#revision-message');
  const dirtFlag = root.querySelector('[data-proof-dirty]');
  const draftMemo = root.querySelector('[data-memo-draft]');
  const discard = root.querySelector('[data-proof-discard]');
  const loadGate = root.querySelector('[data-load-gate]');
  const history = root.querySelector('[data-proof-history]');
  const copyButton = root.querySelector('[data-copy-memo]');
  const printButton = root.querySelector('[data-print-memo]');
  const copyStatus = root.querySelector('[data-memo-status]');
  const fallback = root.querySelector('[data-memo-fallback]');
  const choiceLabels = {delay:d.presDelay,advance:d.presAdvance,mix:d.presMix,overload:d.presOverload};
  let session = newSession();
  let lastMemo = '';
  let memoEpoch = 0;
  let renderedHistory = 0;
  const getDraft = () => Object.fromEntries(Object.entries(fields).map(([k,f]) => [k,f.value]));
  const hasDraft = () => Object.entries(fields).some(([key,el]) => el.value !== String(session.current.plan[key]));
  const set = (key,text) => { for (const node of bound[key]??[]) if (node.textContent !== text) node.textContent = text; };
  const clearError = key => { fields[key].removeAttribute('aria-invalid'); errors[key].textContent = ''; };
  const clearMemoUI = () => { copyStatus.textContent = ''; fallback.hidden = true; fallback.value = ''; ++memoEpoch; };

  function renderHistory() {
    if (renderedHistory === session.current.revision) return;
    const rows = [session.current, ...[...session.history].reverse()].map(record => {
      const item = document.createElement('li');
      const title = document.createElement('div');
      const rev = document.createElement('b');
      rev.textContent = revisionLabel(record.revision);
      const label = document.createElement('span');
      label.textContent = record.preset ? choiceLabels[record.preset] : record.prior ? d.histCustom : d.histInitial;
      title.append(rev,label);
      const detail = document.createElement('p');
      detail.textContent = `${dateLabel(record.plan.arrival,lang)} · ${numberLabel(record.plan.grower+record.plan.finisher,lang)} ${d.bag}`;
      item.append(title,detail);
      if (record.prior) {
        const diff = changesBetween(record.prior,record.plan);
        const note = document.createElement('small');
        note.textContent = `${scheduleMessage(diff.days,lang,d)} Grower ${numberLabel(diff.grower,lang,true)}; Finisher ${numberLabel(diff.finisher,lang,true)} ${d.bag}.`;
        item.append(note);
      }
      return item;
    });
    history.replaceChildren(...rows);
    renderedHistory = session.current.revision;
  }

  function render() {
    const snapshot = roomView(session,lang,d);
    const dirty = hasDraft();
    const locked = dirty || snapshot.status === 'holdOver' || snapshot.status === 'holdEmpty';
    const display = dirty ? 'draft' : snapshot.status;
    for (const [key,value] of Object.entries(snapshot.view)) set(key, key === 'status' && dirty ? d.draftStatus : key === 'statusText' && dirty ? d.dirty : value);
    for (const node of stateBlocks) node.dataset.proofState = display;
    dirtFlag.hidden = !dirty;
    draftMemo.hidden = !dirty;
    discard.disabled = !dirty;
    loadGate.dataset.loadGate = snapshot.loadGate;
    for (const input of boxes) { input.checked = snapshot.checks.includes(input.dataset.confirm); input.disabled = locked; }
    for (const button of buttons) button.setAttribute('aria-pressed',String(!dirty && button.dataset.preset === session.current.preset));
    copyButton.disabled = printButton.disabled = dirty;
    lastMemo = snapshot.view.memo;
    renderHistory();
  }

  function usePlan(plan, preset) {
    const before = session;
    session = commitRevision(session,plan,preset);
    for (const [key,field] of Object.entries(fields)) { field.value = String(plan[key]); clearError(key); }
    clearMemoUI();
    status.textContent = before === session ? d.unchanged : expandText(d.applied,{rev:revisionLabel(session.current.revision)});
    render();
  }

  for (const button of buttons) button.addEventListener('click', () => usePlan(PRESETS[button.dataset.preset],button.dataset.preset));
  form.addEventListener('input', event => {
    if (!Object.hasOwn(fields,event.target.name)) return;
    clearError(event.target.name);
    status.textContent = '';
    clearMemoUI();
    render();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const result = validateDraft(getDraft());
    for (const key of Object.keys(fields)) clearError(key);
    if (!result.plan) {
      for (const [key,code] of Object.entries(result.errors)) { fields[key].setAttribute('aria-invalid','true'); errors[key].textContent = d[code]; }
      status.textContent = d.invalid;
      fields[Object.keys(result.errors)[0]].focus();
      render();
      return;
    }
    usePlan(result.plan,null);
  });
  discard.addEventListener('click', () => {
    for (const [key,field] of Object.entries(fields)) { field.value=String(session.current.plan[key]); clearError(key); }
    status.textContent = d.discNotice;
    clearMemoUI();
    render();
    fields.arrival.focus();
  });
  for (const box of boxes) box.addEventListener('change', () => {
    if (!hasDraft()) session = toggleCheck(session,box.dataset.confirm,box.checked);
    clearMemoUI();
    render();
  });
  printButton.addEventListener('click', () => { if (!hasDraft()) window.print(); });
  copyButton.addEventListener('click', async () => {
    if (hasDraft()) return;
    const memo = lastMemo;
    const epoch = ++memoEpoch;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable.');
      await navigator.clipboard.writeText(memo);
      if (epoch !== memoEpoch) return;
      fallback.hidden = true;
      copyStatus.textContent = d.copied;
    } catch {
      if (epoch !== memoEpoch) return;
      fallback.hidden = false;
      fallback.value = memo;
      copyStatus.textContent = d.copyFallback;
      fallback.focus();
      fallback.select();
    }
  });

  render();
  root.querySelector('[data-proof-controls]').hidden = false;
  root.querySelector('[data-proof-checks]').hidden = false;
  root.querySelector('[data-memo-actions]').hidden = false;
}
