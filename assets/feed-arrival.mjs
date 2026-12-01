export const LIMITS = Object.freeze({
  minDate: '2000-01-01', maxDate: '2099-12-31', bagKg: 40, demoLimitKg: 20_000, maxBagsPerProduct: 999, historySize: 8,
});
export const BASE_PLAN = Object.freeze({ arrival: '2027-01-01', grower: 300, finisher: 150 });
export const CHECKS = Object.freeze(['date', 'load', 'handover']);
export const PRESETS = Object.freeze({
  delay: Object.freeze({ ...BASE_PLAN, arrival: '2027-01-02' }),
  advance: Object.freeze({ ...BASE_PLAN, arrival: '2026-12-31' }),
  mix: Object.freeze({ ...BASE_PLAN, grower: 270, finisher: 180 }),
  overload: Object.freeze({ ...BASE_PLAN, grower: 320, finisher: 200 }),
});

const DAY_MS = 86_400_000;
const makeDate = value => new Date(`${value}T00:00:00Z`);
const isoDate = date => date.toISOString().slice(0, 10);
const validDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < LIMITS.minDate || value > LIMITS.maxDate) return false;
  const date = makeDate(value);
  return Number.isFinite(date.getTime()) && isoDate(date) === value;
};

function checkPlan(plan) {
  if (!plan || !validDate(plan.arrival) || ['grower','finisher'].some(k => !Number.isInteger(plan[k]) || plan[k] < 0 || plan[k] > LIMITS.maxBagsPerProduct)) {
    throw new RangeError('Plan requires a supported calendar date and integer bag counts within bounds.');
  }
}

export function validateDraft(raw) {
  if (!raw || typeof raw !== 'object') throw new TypeError('Expected form field values.');
  const errors = {};
  if (!validDate(raw.arrival)) errors.arrival = raw.arrival === '' ? 'dateMissing' : 'dateInvalid';
  for (const product of ['grower', 'finisher']) {
    const value = raw[product];
    if (typeof value !== 'string' || !/^(0|[1-9]\d{0,2})$/.test(value)) errors[product] = value === '' ? 'bagMissing' : 'bagInvalid';
  }
  if (Object.keys(errors).length) return { plan: null, errors };
  return { plan: Object.freeze({ arrival: raw.arrival, grower: Number(raw.grower), finisher: Number(raw.finisher) }), errors };
}

export function readPlan(plan) {
  checkPlan(plan);
  const bags = plan.grower + plan.finisher;
  const kg = bags * LIMITS.bagKg;
  const capacityDelta = LIMITS.demoLimitKg - kg;
  const production = isoDate(new Date(makeDate(plan.arrival).getTime() - DAY_MS));
  return {
    ...plan, production, bags, kg, capacityDelta,
    growerKg: plan.grower * LIMITS.bagKg, finisherKg: plan.finisher * LIMITS.bagKg,
    loadType: bags === 0 ? 'empty' : plan.grower > 0 && plan.finisher > 0 ? 'mixed' : 'single',
    loadGate: bags === 0 ? 'empty' : capacityDelta < 0 ? 'over' : capacityDelta === 0 ? 'atLimit' : 'within',
  };
}

export function changesBetween(prior, next) {
  checkPlan(prior);
  checkPlan(next);
  const days = (makeDate(next.arrival).getTime() - makeDate(prior.arrival).getTime()) / DAY_MS;
  const grower = next.grower - prior.grower;
  const finisher = next.finisher - prior.finisher;
  const bags = grower + finisher;
  return { days, grower, finisher, bags, kg: bags * LIMITS.bagKg, composition: grower !== 0 || finisher !== 0 };
}

const record = (revision, plan, prior = null, preset = null) => Object.freeze({ revision, plan, prior, preset });

export function newSession() {
  return Object.freeze({
    current: record(2, PRESETS.delay, BASE_PLAN, 'delay'),
    history: Object.freeze([record(1, BASE_PLAN)]), confirmed: Object.freeze([]),
  });
}

export function commitRevision(session, plan, preset = null) {
  checkPlan(plan);
  const current = session.current;
  if (current.plan.arrival === plan.arrival && current.plan.grower === plan.grower && current.plan.finisher === plan.finisher) return session;
  if (!Number.isSafeInteger(current.revision + 1)) throw new RangeError('Revision counter is out of range.');
  return Object.freeze({
    current: record(current.revision + 1, Object.freeze({ arrival:plan.arrival, grower:plan.grower, finisher:plan.finisher }), current.plan, preset),
    history: Object.freeze([...session.history, current].slice(-(LIMITS.historySize - 1))), confirmed: Object.freeze([]),
  });
}

const baseline = Object.freeze(readPlan(BASE_PLAN));

export function inspectSession(session) {
  const next = readPlan(session.current.plan);
  const delta = changesBetween(BASE_PLAN, next);
  const checks = CHECKS.filter(key => session.confirmed.includes(key));
  const status = next.loadGate === 'over' ? 'holdOver' : next.loadGate === 'empty' ? 'holdEmpty' : checks.length === CHECKS.length ? 'ready' : 'pending';
  return { baseline, next, delta, checks, status, revision:session.current.revision };
}

export function toggleCheck(session, key, checked) {
  if (!CHECKS.includes(key) || typeof checked !== 'boolean') throw new RangeError('Unknown confirmation or invalid check value.');
  const result = inspectSession(session);
  if (result.status === 'holdOver' || result.status === 'holdEmpty') return session;
  const current = new Set(result.checks);
  if (current.has(key) === checked) return session;
  if (checked) current.add(key); else current.delete(key);
  return Object.freeze({ ...session, confirmed:Object.freeze(CHECKS.filter(name => current.has(name))) });
}

export function dateLabel(date, lang) {
  return new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-GB', {
    timeZone:'UTC', weekday:'short', day:'numeric', month:'short', year:'numeric',
  }).format(makeDate(date));
}

export function numberLabel(number, lang, signed = false) {
  return new Intl.NumberFormat(lang === 'id' ? 'id-ID' : 'en-GB', { signDisplay:signed ? 'exceptZero' : 'auto' }).format(number);
}

export function revisionLabel(number) { return `R${String(number).padStart(2,'0')}`; }

export const expandText = (text, values) => text.replace(/\{(\w+)\}/g, (match, name) => Object.hasOwn(values,name) ? String(values[name]) : match);

export function scheduleMessage(dayChange, lang, copy) {
  return dayChange === 0 ? copy.scheduleSame : expandText(dayChange > 0 ? copy.scheduleLater : copy.scheduleEarlier, {days:numberLabel(Math.abs(dayChange),lang)});
}

export function roomView(session, lang, d) {
  const {baseline: base, next, delta, checks, status, revision} = inspectSession(session);
  const number = (n, signed=false) => numberLabel(n,lang,signed);
  const weight = (n, signed=false) => `${number(n,signed)} ${d.kg}`;
  const date = value => dateLabel(value,lang);
  const changes = scheduleMessage(delta.days,lang,d);
  const mix = d[!delta.composition ? 'compositionSame' : delta.bags === 0 ? 'compositionSameTotal' : 'compositionChanged'];
  const statusText = {ready:d.textReady,pending:d.textPending,holdOver:d.textHoldOver,holdEmpty:d.textHoldEmpty}[status];
  const limit = expandText(d[next.loadGate === 'empty' ? 'emptyLimit' : next.loadGate], {kg:number(Math.abs(next.capacityDelta))});
  const counter = expandText(d.confirmed, { count:checks.length, max:CHECKS.length });
  const view = {
    rev:revisionLabel(revision), baseArrival:date(base.arrival), baseProduction:date(base.production), nextArrival:date(next.arrival), nextProduction:date(next.production),
    loadType:d[next.loadType], capacity:limit, schedule:changes, mix, status:d[status], statusText, counter,
  };
  for (const [slot,plan] of [['base',base],['next',next]]) {
    for (const [key,qty,kg] of [['Grower',plan.grower,plan.growerKg],['Finisher',plan.finisher,plan.finisherKg],['Total',plan.bags,plan.kg]]) {
      view[slot+key] = number(qty); view[slot+key+'Kg'] = weight(kg);
    }
  }
  for (const [key,qty] of [['Grower',delta.grower],['Finisher',delta.finisher],['Total',delta.bags]]) {
    view['delta'+key] = number(qty,true); view['delta'+key+'Kg'] = weight(qty*LIMITS.bagKg,true);
  }
  const checkLabels = [d.checkDate,d.checkLoad,d.checkHandover];
  view.memo = [
    d.demo, `${view.rev} | ${d[status]}`, '',
    `${d.arrival}: ${view.baseArrival} -> ${view.nextArrival}`, `${d.production} (H-1): ${view.baseProduction} -> ${view.nextProduction}`, '',
    `Grower: ${number(next.grower)} ${d.bag} / ${weight(next.growerKg)} (${view.deltaGrower} ${d.bag})`,
    `Finisher: ${number(next.finisher)} ${d.bag} / ${weight(next.finisherKg)} (${view.deltaFinisher} ${d.bag})`,
    `${d.total}: ${number(next.bags)} ${d.bag} / ${weight(next.kg)}`, `${view.loadType}. ${limit}.`, '',
    changes, mix, '',
    `${d.guardTitle} (${counter})`, ...CHECKS.map((key,i) => `[${checks.includes(key) ? 'x' : ' '}] ${checkLabels[i]}`), '', d.noTransfer,
  ].join('\n');
  return {view, status, loadGate:next.loadGate, checks};
}
