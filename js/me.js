/* Me tab: Luke's plan hub (habits, Sunday check-in, peptide tracker, reference).

   Shown only when the header is on Luke AND this phone is set to Luke
   (More -> "This phone belongs to"), so Kristen's app looks and works exactly
   as before.

   PRIVACY: this repo is public. Nothing personal goes in this file: no
   compounds, doses, body numbers, labs or links. All of that is typed in on
   the phone (or imported from a setup file) and lives in localStorage under
   store.me, inside the same iron_together_v1 key, so Export/Import carry it.

   store.me = {
     days:     { 'YYYY-MM-DD': { move, protein, sleep, alcohol (true when checked), drinks, wt,
                                 items: { <my-list item id>: true } } },
     checkins: { '<Monday ISO of the week>': { waist, bf, savedAt } },
     peptides: [ { id, name, dose, mode: 'days'|'every', days: [0-6, 0 = Sun], every, timing: 'AM'|'PM'|'', start, weeks } ],
     doses:    { 'YYYY-MM-DD': { <peptide id>: true } },
     items:    [ { id, name, detail, days: [0-6, 0 = Sun], timing: 'AM'|'PM'|'' } ],  // Luke's own stack items on Today
                                                       // (AM = morning stack, PM = evening stack; array order = order in the stack)
     stacks:   { lift, z2, protein, sleep, alcohol },  // his wording for each habit's stack cue (missing = default, '' = hidden)
     links:    { plan, meal },
     open:     { today, checkin, peptides, ref },  // which cards are expanded
   }
   `move` is only stored when tapped by hand. Otherwise it's read from the
   workout log: a finished A/B/C day, or a 💚 Zone 2 cardio log. */

const ME_SLEEP_RULES = [
  'Same wake time every day, weekends included. It anchors everything else.',
  '9:30 pm wind-down alarm: screens down, lights low.',
  'Phone charges outside the bedroom.',
  'No caffeine after 1 pm.',
  'No alcohol within 3 hours of bed.',
  'Cool, dark room, around 65–67°F.',
  '10 minutes of morning daylight.',
];
const ME_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Meal ideas: high-protein, common household foods. [name, what's in it, ~protein g, dinner weekday]
const ME_MEALS = {
  breakfast: [
    ['Greek yogurt bowl', '1½ cups nonfat Greek yogurt, 1 scoop protein powder, berries, 1 tbsp chia', 45],
    ['Egg scramble', '2 eggs + 1 cup liquid egg whites, spinach and peppers, salsa, 1 slice sourdough', 40],
    ['Protein oats', '½ cup oats, 2 scoops protein powder stirred in off the heat, berries, ½ cup cottage cheese', 40],
    ['Batch egg bites', '3–4 bites (eggs, egg whites, turkey sausage, veggies) plus a piece of fruit', 35],
    ['Chia protein pudding', 'Made the night before: 2 scoops protein powder, 2 tbsp chia, 1 cup milk. Berries on top', 33],
    ['Grab and go', 'Ready-to-drink protein shake (Fairlife) + 2 hard-boiled eggs', 42],
  ],
  lunch: [
    ['Chicken rice bowl', '6 oz chicken, ¾ cup rice, roasted veggies, salsa or hot sauce', 50],
    ['Turkey wrap', '6 oz deli turkey in a high-protein tortilla, cheese stick on the side', 42],
    ['Tuna or chicken salad', 'Made with Greek yogurt instead of mayo, with cucumbers or crackers', 40],
    ['Planned leftovers', 'Cook double at dinner, pack it that night', 45],
    ['Cottage cheese plate', '1 cup cottage cheese, 3 oz turkey or ham, cucumber, tomatoes, crackers', 40],
  ],
  dinner: [
    ['Sheet-pan chicken', 'Chicken breast or thighs, broccoli, peppers, a few potatoes. One pan, 25 min at 425°F', 45, 1],
    ['Taco bowls', '93% lean ground turkey or beef, black beans, lettuce, salsa, Greek yogurt as sour cream', 45, 2],
    ['Salmon', '6 oz salmon, rice or a potato, green veg', 40, 3],
    ['Turkey chili', 'Big bowl: lean turkey, beans, tomatoes. Makes lunches too', 45, 4],
    ['Burger night', '6 oz 90/10 patty (or 2 smash patties), bun or lettuce wrap, side salad', 40, 5],
    ['Pork tenderloin', 'Roasted with veg and a sweet potato. Cheap and lean', 45, 6],
    ['Slow-cooker shredded chicken', 'Chicken + salsa on low 6 hrs. Tacos, bowls, sandwiches all week', 45, 0],
  ],
  snacks: [
    ['Protein shake', '2 scoops protein powder in milk', 29],
    ['Cottage cheese', '1 cup with pineapple or everything bagel seasoning', 25],
    ['Meat sticks + cheese', '2 meat sticks and a string cheese', 25],
    ['High-protein yogurt cup', 'Oikos Pro or similar', 20],
    ['Turkey roll-ups', 'Deli turkey rolled around pickles', 20],
    ['Eggs + cheese', '2 hard-boiled eggs and a string cheese', 19],
    ['Edamame', '1 cup shelled', 17],
  ],
  out: [
    ['Chipotle', 'Bowl: double chicken, fajita veggies, black beans, salsa, lettuce, light or no rice', 60],
    ['Chick-fil-A', '12-count grilled nuggets + side salad', 38],
    ['Grocery store', 'Half a rotisserie chicken + bagged salad', 50],
    ['Gas station', '2 meat sticks + a protein shake + a string cheese', 50],
  ],
};
const ME_MEAL_TABS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snacks', 'Snacks'], ['out', 'On the road']];
let meMealTab = null; // opens to whatever meal is next, by time of day

let meCheckWeek = null;  // 'this' | 'last' (check-in card week chips)
let meEdit = null;       // draft of the compound being added/edited, or null
let meDelArm = false;    // two-tap delete on the compound form
let meLinkEdit = false;  // show the link inputs on the Reference card
let meItemEdit = null;   // draft of the My list item being added/edited, or null
let meItemDelArm = false;
let meItemsAll = false;  // show My list items that aren't due today

function meVisible() {
  return user === 'luke' && (store.settings.defaultUser || 'luke') === 'luke';
}

function ensureMe() {
  const m = store.me = store.me || {};
  m.days = m.days || {};
  m.checkins = m.checkins || {};
  m.peptides = m.peptides || [];
  m.doses = m.doses || {};
  m.items = m.items || [];
  m.stacks = m.stacks || {};
  m.links = m.links || {};
  m.open = m.open || { today: true };
  if (m.open.five === undefined) m.open.five = true; // The 5 starts open, even on phones set up before it existed
  return m;
}

// ---------- dates (local time, 'YYYY-MM-DD') ----------
function meIso(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function meDate(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); }
function meAdd(iso, n) { const d = meDate(iso); d.setDate(d.getDate() + n); return meIso(d); }
function meDiff(a, b) { return Math.round((meDate(a) - meDate(b)) / 86400000); } // a minus b, in days
function meWeekDates(iso) { const mon = weekKey(meDate(iso)); return [0, 1, 2, 3, 4, 5, 6].map(i => meAdd(mon, i)); }

function meDayGet(iso) { return store.me.days[iso] || {}; }
function meDaySet(iso) { return (store.me.days[iso] = store.me.days[iso] || {}); }

// ---------- training: read from the workout log ----------
function meTrainingFor(iso) {
  const dow = meDate(iso).getDay();
  if (dow === 1 || dow === 3 || dow === 5) return 'lift';
  if (dow === 2 || dow === 4) return 'z2';
  return dow === 6 ? 'sat' : 'rest';
}
function meLiftLogged(iso) {
  const logs = store.logs.luke || {};
  return [iso, iso + '#2'].some(k => logs[k] && logs[k].completedAt && ['A', 'B', 'C'].includes(logs[k].day));
}
function meZ2Logged(iso) {
  const list = ((store.cardio || {}).luke || {})[iso] || [];
  return list.some(s => s.mode === 'z2');
}
function meLiftsThisWeek(iso) {
  const st = weekStatus('luke', meDate(iso));
  return ['A', 'B', 'C'].filter(d => st[d]).length;
}
function meMoveAuto(iso) {
  if (meLiftLogged(iso) || meZ2Logged(iso)) return true;
  return meTrainingFor(iso) === 'lift' && meLiftsThisWeek(iso) >= 3; // 3/3 already banked
}
function meMoveDone(iso) {
  const o = meDayGet(iso).move;
  return o === undefined ? meMoveAuto(iso) : o;
}

// ---------- weekly score (1 point each, out of 5) ----------
// Lift = 3 program days logged · Zone 2 = 2 logged · protein and sleep = 6 of 7
// days · alcohol = all 7. Each pill is green when earned, red once it can't be
// earned this week, gray while still in play.
function meWeekScore(anyIso) {
  const dates = meWeekDates(anyIso);
  const today = todayISO();
  const D = meDayGet;
  const left = dates.filter(d => d >= today).length;
  const lifts = Math.min(3, meLiftsThisWeek(anyIso) +
    dates.filter(d => meTrainingFor(d) === 'lift' && D(d).move === true && !meLiftLogged(d)).length);
  const z2 = Math.min(2, dates.filter(d =>
    (meZ2Logged(d) && D(d).move !== false) || (meTrainingFor(d) === 'z2' && D(d).move === true)).length);
  const habit = (key, label, need) => {
    const c = dates.filter(d => D(d)[key]).length;
    const missed = dates.filter(d => d < today && !D(d)[key]).length;
    return { key, label, txt: c + '/7', st: c >= need ? 'yes' : missed > 7 - need ? 'no' : 'open' };
  };
  const items = [
    { key: 'lift', label: 'Lift', txt: lifts + '/3', st: lifts >= 3 ? 'yes' : lifts + left < 3 ? 'no' : 'open' },
    { key: 'z2', label: 'Zone 2', txt: z2 + '/2', st: z2 >= 2 ? 'yes' : z2 + left < 2 ? 'no' : 'open' },
    habit('protein', 'Protein', 6),
    habit('sleep', 'Sleep', 6),
    habit('alcohol', 'Alcohol', 7),
  ];
  return { items, score: items.filter(i => i.st === 'yes').length, final: today > dates[6], dates };
}

function meWeekBody(anyIso) {
  const dates = meWeekDates(anyIso);
  const wts = dates.map(d => meDayGet(d).wt).filter(w => w > 0);
  const tracked = dates.some(d => store.me.days[d]);
  return {
    avg: wts.length ? wts.reduce((a, b) => a + b, 0) / wts.length : null,
    n: wts.length,
    drinks: tracked ? dates.reduce((n, d) => n + (meDayGet(d).drinks || 0), 0) : null,
  };
}
function meTrailingAvg(iso) {
  const wts = [0, 1, 2, 3, 4, 5, 6].map(i => meDayGet(meAdd(iso, -i)).wt).filter(w => w > 0);
  return wts.length ? { avg: wts.reduce((a, b) => a + b, 0) / wts.length, n: wts.length } : null;
}

// last n weeks (oldest first), for trend lines
function meHistory(n) {
  const thisMon = weekKey(new Date());
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const mon = meAdd(thisMon, -7 * i);
    const body = meWeekBody(mon);
    const ci = store.me.checkins[mon] || {};
    const tracked = meWeekDates(mon).some(d => store.me.days[d]);
    out.push({
      mon, avg: body.avg, drinks: body.drinks,
      waist: ci.waist || null, bf: ci.bf || null,
      score: tracked ? meWeekScore(mon).score : null,
    });
  }
  return out;
}

function meSpark(vals) {
  const v = vals.filter(x => x != null);
  if (v.length < 2) return '';
  const min = Math.min(...v), max = Math.max(...v), range = (max - min) || 1;
  const pts = v.map((val, i) => `${(2 + i / (v.length - 1) * 96).toFixed(1)},${(21 - (val - min) / range * 18).toFixed(1)}`).join(' ');
  return `<svg class="sparkline me-spark" viewBox="0 0 100 24" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function meDelta(vals, unit) {
  const v = vals.filter(x => x != null);
  if (v.length < 2) return '';
  const d = v[v.length - 1] - v[0];
  const sign = d > 0 ? '+' : d < 0 ? '−' : '±';
  return `<div class="me-delta">${sign}${Math.abs(d).toFixed(1)}${unit} over ${v.length} wks</div>`;
}
function meNum(n, dp = 1) { return n == null ? '—' : (Math.round(n * 10 ** dp) / 10 ** dp).toFixed(dp); }

// ---------- peptides ----------
function meLastDose(id, beforeIso) {
  let best = null;
  for (const [d, m] of Object.entries(store.me.doses)) {
    if (m[id] && d < beforeIso && (!best || d > best)) best = d;
  }
  return best;
}
function mePepEnd(p) { return p.start && p.weeks ? meAdd(p.start, p.weeks * 7) : null; } // first day after the run
function mePepStatus(p, iso) {
  const taken = !!(store.me.doses[iso] || {})[p.id];
  if (p.start && iso < p.start) return { state: 'before', taken, inDays: meDiff(p.start, iso) };
  const end = mePepEnd(p);
  if (end && iso >= end) return { state: 'done', taken };
  const week = p.start ? Math.floor(meDiff(iso, p.start) / 7) + 1 : null;
  if (p.mode === 'every') {
    const last = meLastDose(p.id, iso);
    const next = last ? meAdd(last, p.every || 7) : (p.start || iso);
    const late = meDiff(iso, next);
    return { state: late >= 0 ? 'due' : 'off', taken, week, last, next, late };
  }
  return { state: (p.days || []).includes(meDate(iso).getDay()) ? 'due' : 'off', taken, week };
}
function meSchedText(p) {
  if (p.mode === 'every') return `Every ${p.every} day${p.every == 1 ? '' : 's'}`;
  const d = (p.days || []).slice().sort((a, b) => a - b);
  if (d.length === 7) return 'Every day';
  if (d.join() === '1,2,3,4,5') return 'Mon–Fri';
  return d.length ? d.map(i => ME_DAY_NAMES[i]).join(', ') : 'No days picked';
}
function mePepLine(p, iso) {
  const s = mePepStatus(p, iso);
  const end = mePepEnd(p);
  if (s.state === 'before') return `${meSchedText(p)} · starts ${fmtDate(p.start)} (in ${s.inDays} day${s.inDays === 1 ? '' : 's'})`;
  if (s.state === 'done') return `Finished ${fmtDate(meAdd(end, -1))}`;
  const parts = [meSchedText(p)];
  if (p.weeks && s.week) parts.push(`week ${s.week} of ${p.weeks}`);
  if (p.mode === 'every') {
    parts.push(s.last ? `last ${fmtDate(s.last)}` : 'no dose logged yet');
    if (s.late > 0) parts.push(`${s.late} day${s.late === 1 ? '' : 's'} late`);
    else if (s.late < 0) parts.push(`next ${fmtDate(s.next)}`);
  }
  if (end) parts.push(`ends ${fmtDate(meAdd(end, -1))}`);
  return parts.join(' · ');
}
function meToggleDose(id, iso) {
  const m = store.me.doses[iso] = store.me.doses[iso] || {};
  if (m[id]) delete m[id]; else m[id] = true;
  if (!Object.keys(m).length) delete store.me.doses[iso];
  save();
  render();
}
function meNewId(prefix = 'p') { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

// ---------- My list: Luke's own daily checklist items (typed in on the phone) ----------
const ME_TIME_ORDER = { AM: 0, '': 1, PM: 2 };
function meItemDue(it, iso) { return (it.days || []).includes(meDate(iso).getDay()); }
function meItemDone(it, iso) { return !!(meDayGet(iso).items || {})[it.id]; }
function meItemsSorted() { // morning first, then any time, then evening; otherwise in the order added
  return store.me.items.map((it, i) => ({ it, i }))
    .sort((a, b) => (ME_TIME_ORDER[a.it.timing || ''] - ME_TIME_ORDER[b.it.timing || '']) || a.i - b.i)
    .map(x => x.it);
}
function meToggleItem(id, iso) {
  const day = meDaySet(iso);
  const m = day.items = day.items || {};
  if (m[id]) delete m[id]; else m[id] = true;
  if (!Object.keys(m).length) delete day.items;
  save();
  render();
}

// Setup-file import (More -> Import with a file that has `me` but no `logs`):
// merges into store.me and never touches workout logs. Compounds match by id,
// then by name, so re-importing updates instead of duplicating.
function meMergeSetup(inc) {
  ensureMe();
  for (const p of inc.peptides || []) {
    if (!p || !p.name) continue;
    const i = store.me.peptides.findIndex(x => (p.id && x.id === p.id) || x.name.toLowerCase() === String(p.name).toLowerCase());
    if (i >= 0) store.me.peptides[i] = { ...store.me.peptides[i], ...p, id: store.me.peptides[i].id };
    else store.me.peptides.push({ ...p, id: p.id || meNewId() });
  }
  for (const it of inc.items || []) {
    if (!it || !it.name) continue;
    const days = Array.isArray(it.days) && it.days.length ? it.days : [0, 1, 2, 3, 4, 5, 6];
    const i = store.me.items.findIndex(x => (it.id && x.id === it.id) || x.name.toLowerCase() === String(it.name).toLowerCase());
    if (i >= 0) store.me.items[i] = { ...store.me.items[i], ...it, days, id: store.me.items[i].id };
    else store.me.items.push({ detail: '', timing: '', ...it, days, id: it.id || meNewId('i') });
  }
  if (inc.stacks && typeof inc.stacks === 'object') {
    for (const k of Object.keys(ME_FIVE_CUES)) if (typeof inc.stacks[k] === 'string') store.me.stacks[k] = inc.stacks[k];
  }
  for (const k of ['plan', 'meal']) if (inc.links && inc.links[k]) store.me.links[k] = inc.links[k];
  for (const k of ['days', 'checkins', 'doses']) if (inc[k]) Object.assign(store.me[k], inc[k]);
}

// ---------- UI building blocks ----------
// forceOpen: opens the card for this visit (e.g. check-in on Sunday) without
// changing the saved open/closed choice; tapping the header closes it again.
let meAutoClosed = {};
function meCard(key, title, summary, hot, build, forceOpen) {
  const forced = forceOpen && !store.me.open[key] && !meAutoClosed[key];
  const open = forced || !!store.me.open[key];
  const card = el(`<div class="card me-card ${open ? 'open' : ''}">
    <div class="me-head"><h3>${title}</h3><div class="me-sum ${hot ? 'hot' : ''}">${summary} <span class="me-chev">▾</span></div></div>
  </div>`);
  card.querySelector('.me-head').onclick = () => {
    if (forced) meAutoClosed[key] = true;
    else { store.me.open[key] = !open; save(); }
    render();
  };
  if (open) {
    const body = el('<div class="me-body"></div>');
    build(body);
    card.appendChild(body);
  }
  return card;
}
function meCheckRow(on, label, sub, onTap, extra) {
  const row = el(`<div class="me-row ${on ? 'on' : ''}">
    <div class="me-check">✓</div>
    <div class="me-label">${label}${sub ? `<span class="muted small">${sub}</span>` : ''}</div>
    ${extra || ''}
  </div>`);
  row.onclick = onTap;
  return row;
}

// ---------- the tab ----------
function renderMe() {
  ensureMe();
  const today = todayISO();
  const v = el('<div class="view active" id="view-me"></div>');
  v.appendChild(meFiveCard(today));
  v.appendChild(meTodayCard(today));
  v.appendChild(meMealCard());
  v.appendChild(meCheckinCard(today));
  v.appendChild(mePeptideCard(today));
  v.appendChild(meRefCard());
  v.appendChild(el('<div class="muted small" style="text-align:center;margin:2px 0 10px">Saved on this phone only. Export in More backs it up.</div>'));
  main.appendChild(v);
}

// 1) The 5: the habits the whole plan is built on. Today's taps, this week's
// dots and tally (same math as the Sunday score), and a habit-stack cue on each.
function meFiveCard(today) {
  const type = meTrainingFor(today);
  const sc = meWeekScore(today);
  const dates = sc.dates;
  const d = meDayGet(today);
  const scored = (key) => sc.items.find(i => i.key === key);

  const todays = [d.protein, d.sleep, d.alcohol];
  if (type === 'lift' || type === 'z2') todays.unshift(meMoveDone(today));
  const doneToday = todays.filter(Boolean).length;

  return meCard('five', '🎯 The 5', `Today ${doneToday}/${todays.length} · Week ${sc.score}/5`,
    doneToday === todays.length, (body) => {
      body.appendChild(el(`<div class="me-score" style="margin-top:0"><span class="big">${sc.score}/5</span>
        <span class="muted">${sc.final ? 'week score' : 'earned this week · 4/5 is a win'}</span></div>`));
      if (type === 'sat') body.appendChild(el('<div class="muted small">Saturday: walk, hike or intervals. A bonus, not scored.</div>'));
      if (type === 'rest') body.appendChild(el('<div class="muted small">Sunday: rest, meal prep, and the check-in below.</div>'));

      body.appendChild(el(`<div class="me-dots me-dowhead">${['M', 'T', 'W', 'T', 'F', 'S', 'S']
        .map((c, i) => `<span class="${dates[i] === today ? 'now' : ''}">${c}</span>`).join('')}</div>`));

      // ---- Lift ----
      let liftName = '🏋️ Lift 3x', liftSub;
      if (type === 'lift') {
        const st = weekStatus('luke');
        const plan = buildWeek(new Date());
        const todayDay = ['A', 'B', 'C'].find(x => st[x] && st[x].split('#')[0] === today);
        const next = todayDay || ['A', 'B', 'C'].find(x => !st[x]);
        if (next) liftName += ` · Day ${next}`;
        const auto = d.move === undefined && meMoveAuto(today);
        liftSub = auto ? (meLiftLogged(today) ? 'Checked from your workout log' : '3/3 lifts done this week')
          : next ? esc(plan.days[next].title) : '';
      } else {
        liftSub = meLiftLogged(today) ? 'Logged today ✓' : `Next: ${ME_DAY_NAMES[meDate(meNextDay(today, 'lift')).getDay()]}`;
      }
      body.appendChild(meHabitRow('lift', liftName, liftSub, type === 'lift' ? meMoveDone(today) : meLiftLogged(today),
        type === 'lift' ? meToggleMove(today) : null, '', scored('lift'), dates, today));

      // ---- Zone 2 ----
      let z2Sub, z2Extra = '';
      if (type === 'z2') {
        const auto = d.move === undefined && meMoveAuto(today);
        z2Sub = auto ? 'Logged in your cardio ✓' : 'Greenway · tap 30 or 45 to log it';
        // 30/45 write a real 💚 Zone 2 cardio log, so the recap, Week tab and Progress see it
        if (!meMoveDone(today)) z2Extra = '<div class="me-count"><button class="me-mini wide" data-m="30">30</button><button class="me-mini wide" data-m="45">45</button></div>';
      } else {
        z2Sub = meZ2Logged(today) ? 'Logged today ✓' : `Next: ${ME_DAY_NAMES[meDate(meNextDay(today, 'z2')).getDay()]}`;
      }
      const z2row = meHabitRow('z2', '💚 Zone 2 2x', z2Sub, type === 'z2' ? meMoveDone(today) : meZ2Logged(today),
        type === 'z2' ? meToggleMove(today) : null, z2Extra, scored('z2'), dates, today);
      z2row.querySelectorAll('[data-m]').forEach(b => b.onclick = (e) => {
        e.stopPropagation();
        const m = Number(b.dataset.m);
        store.cardio = store.cardio || { luke: {}, kristen: {} };
        store.cardio.luke = store.cardio.luke || {};
        (store.cardio.luke[today] = store.cardio.luke[today] || []).push({ t: m === 45 ? 'Zone 2 · Long Greenway' : 'Zone 2 · Greenway', m, mode: 'z2' });
        delete meDaySet(today).move;
        save();
        toast(`💚 ${m} min of Zone 2 logged`);
        render();
      });
      body.appendChild(z2row);

      // ---- daily habits ----
      body.appendChild(meHabitRow('protein', '🥩 Protein ~160 g', '', d.protein, meToggleHabit('protein', today), '', scored('protein'), dates, today));
      body.appendChild(meHabitRow('sleep', '😴 Up 5:30 · lights out 10', '', d.sleep, meToggleHabit('sleep', today), '', scored('sleep'), dates, today));
      const drinks = d.drinks || 0;
      const alc = meHabitRow('alcohol', '🍺 Alcohol rules held', `${drinks} drink${drinks === 1 ? '' : 's'} today`, d.alcohol,
        meToggleHabit('alcohol', today),
        '<div class="me-count"><button class="me-mini" data-dr="-1" aria-label="One less drink">−</button><button class="me-mini" data-dr="1" aria-label="Add a drink">+</button></div>',
        scored('alcohol'), dates, today);
      alc.querySelectorAll('[data-dr]').forEach(b => b.onclick = (e) => {
        e.stopPropagation();
        const day = meDaySet(today);
        day.drinks = Math.max(0, (day.drinks || 0) + Number(b.dataset.dr));
        save(); render();
      });
      body.appendChild(alc);

      body.appendChild(el('<div class="muted small" style="margin-top:10px">Each ↳ cue ties a habit to something you already do. Tap one to make it yours. Tap a past day\'s dot to fill in a day you forgot.</div>'));
    });
}

const ME_FIVE_CUES = {
  lift: 'After the 5:30 alarm → water, coffee, in the gym by 5:45',
  z2: 'After school drop-off → straight to the Greenway',
  protein: 'After I lift → protein breakfast within the hour',
  sleep: 'After the 9:30 alarm → phone on the charger outside the bedroom',
  alcohol: 'After dinner → hop water, same glass, same spot',
};
let meCueEdit = null; // which habit's stack cue is being edited
function meStackCue(key) {
  const s = store.me.stacks[key];
  return s === undefined ? ME_FIVE_CUES[key] : s;
}
function meNextDay(iso, kind) {
  for (let i = 1; i <= 7; i++) { const n = meAdd(iso, i); if (meTrainingFor(n) === kind) return n; }
  return meAdd(iso, 1);
}
function meToggleHabit(key, iso) {
  return () => {
    const day = meDaySet(iso);
    if (day[key]) delete day[key]; else day[key] = true;
    save(); render();
  };
}
function meToggleMove(iso) {
  return () => {
    const day = meDaySet(iso);
    const nv = !meMoveDone(iso);
    if (nv === meMoveAuto(iso)) delete day.move; else day.move = nv;
    save(); render();
  };
}
// One dot per day, matching meWeekScore: 'done' | 'today' | 'miss' | 'later' | 'off' (not a scheduled day)
function meDotState(key, iso, today) {
  const D = meDayGet(iso);
  let sched = true, done;
  if (key === 'lift') { sched = meTrainingFor(iso) === 'lift'; done = meLiftLogged(iso) || (sched && D.move === true); }
  else if (key === 'z2') { sched = meTrainingFor(iso) === 'z2'; done = (meZ2Logged(iso) && D.move !== false) || (sched && D.move === true); }
  else done = !!D[key];
  if (done) return 'done';
  if (!sched) return 'off';
  return iso > today ? 'later' : iso === today ? 'today' : 'miss';
}
function meTallyText(s) {
  if (!s) return '';
  if (s.st === 'yes') return `${s.txt} ✓`;
  if (s.st === 'no') return `${s.txt} · missed`;
  const need = { protein: 6, sleep: 6, alcohol: 7 }[s.key];
  return need ? `${s.txt} · need ${need}` : s.txt;
}
function meHabitRow(key, name, sub, on, onTap, extra, scored, dates, today) {
  const daily = !['lift', 'z2'].includes(key);
  const cue = meStackCue(key);
  const row = el(`<div class="me-row me-habit ${on ? 'on' : ''} ${onTap ? '' : 'static'}">
    <div class="me-check ${onTap ? '' : 'idle'}">✓</div>
    <div class="me-label">${name}${sub ? `<span class="muted small">${sub}</span>` : ''}
      <div class="me-week">
        <div class="me-dots">${dates.map(dt => {
          const st = meDotState(key, dt, today);
          const tap = daily && dt <= today;
          return `<span class="me-dot ${st} ${tap ? 'tap' : ''}" ${tap ? `data-dt="${dt}"` : ''}></span>`;
        }).join('')}</div>
        <span class="me-tally ${scored ? scored.st : ''}">${meTallyText(scored)}</span>
      </div>
      <div class="me-cue-wrap"></div>
    </div>
    ${extra || ''}
  </div>`);
  if (onTap) row.onclick = onTap;

  // backfill: tap a past day's dot (daily habits only)
  row.querySelectorAll('[data-dt]').forEach(dot => dot.onclick = (e) => {
    e.stopPropagation();
    meToggleHabit(key, dot.dataset.dt)();
  });

  const wrap = row.querySelector('.me-cue-wrap');
  if (meCueEdit === key) {
    const ed = el(`<div class="me-cue-edit">
      <input class="me-input" id="me-cue-input" maxlength="90" placeholder="After I ___ → I ___" value="${esc(cue)}">
      <div class="me-cue-btns"><button class="rest-btn" data-a="save">Save</button><button class="rest-btn" data-a="reset">Default</button><button class="rest-btn" data-a="cancel">Cancel</button></div>
    </div>`);
    const inp = ed.querySelector('input');
    const finish = (val) => {
      if (val === undefined) delete store.me.stacks[key]; else store.me.stacks[key] = val;
      meCueEdit = null;
      save(); render();
    };
    ed.onclick = (e) => e.stopPropagation();
    inp.onkeydown = (e) => { if (e.key === 'Enter') finish(inp.value.trim()); };
    ed.querySelector('[data-a="save"]').onclick = () => finish(inp.value.trim());
    ed.querySelector('[data-a="reset"]').onclick = () => finish(undefined);
    ed.querySelector('[data-a="cancel"]').onclick = () => { meCueEdit = null; render(); };
    wrap.appendChild(ed);
    setTimeout(() => { const i = document.getElementById('me-cue-input'); if (i) i.focus(); }, 0);
  } else {
    const c = el(`<div class="me-cue">${cue ? `↳ ${esc(cue)}` : '＋ Add a habit stack cue'}</div>`);
    c.onclick = (e) => { e.stopPropagation(); meCueEdit = key; render(); };
    wrap.appendChild(c);
  }
  return row;
}

// 2) Today: the routines that feed the 5. Morning and evening stacks run in
// order (weigh-in, then Luke's own items, then doses), plus anything any-time.
function meTodayCard(today) {
  const d = meDayGet(today);
  const due = store.me.peptides
    .map(p => ({ p, s: mePepStatus(p, today) }))
    .filter(x => (x.s.state === 'due' || x.s.taken) && x.s.state !== 'before')
    .sort((a, b) => ME_TIME_ORDER[a.p.timing || ''] - ME_TIME_ORDER[b.p.timing || '']);

  const items = meItemsSorted();
  const itemsToday = items.filter(it => meItemDue(it, today) || meItemDone(it, today));
  const counted = [...itemsToday.map(it => meItemDone(it, today)), ...due.map(x => x.s.taken)];
  const done = counted.filter(Boolean).length;
  const dateLbl = new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const summary = counted.length ? `${done} of ${counted.length} done` : d.wt ? 'Weighed in ✓' : 'Weigh-in + your stacks';

  return meCard('today', `☀️ Today <span class="muted small">· ${esc(dateLbl)}</span>`,
    summary, counted.length > 0 && done === counted.length, (body) => {
      const groups = [
        ['AM', 'Morning stack', 'in order, after the 5:30 alarm'],
        ['', 'During the day', ''],
        ['PM', 'Evening stack', 'in order, after dinner'],
      ];
      for (const [t, title, hint] of groups) {
        const its = items.filter(it => (it.timing || '') === t && (meItemDue(it, today) || meItemDone(it, today) || meItemsAll));
        const ds = due.filter(x => (x.p.timing || '') === t);
        if (t !== 'AM' && !its.length && !ds.length) continue;
        body.appendChild(el(`<div class="me-section">${title}${hint ? ` <span class="me-hint">· ${hint}</span>` : ''}</div>`));

        if (t === 'AM') { // the weigh-in leads the morning stack (Hume, after the bathroom)
          const tr = meTrailingAvg(today);
          const wrow = el(`<div class="me-row static">
            <div class="me-check scale">⚖️</div>
            <div class="me-label">Morning weight<span class="muted small">${tr ? `7-day avg ${meNum(tr.avg)} lb (${tr.n} weigh-in${tr.n === 1 ? '' : 's'})` : 'Same time daily, after the bathroom'}</span></div>
            <input type="number" inputmode="decimal" step="0.1" class="me-input me-num" placeholder="lb" value="${d.wt || ''}">
          </div>`);
          wrow.querySelector('input').onchange = (e) => {
            const val = parseFloat(e.target.value);
            const day = meDaySet(today);
            if (val > 0) day.wt = Math.round(val * 10) / 10; else delete day.wt;
            save(); render();
          };
          body.appendChild(wrow);
        }
        for (const it of its) body.appendChild(meItemRow(it, today));
        for (const { p, s } of ds) {
          const tag = s.late > 0 ? `<span class="me-tag late">${s.late}d late</span>` : '';
          body.appendChild(meCheckRow(s.taken, `💉 ${esc(p.name)}${p.dose ? ' · ' + esc(p.dose) : ''}`,
            s.state === 'due' ? '' : 'Off-schedule dose', () => meToggleDose(p.id, today), tag));
        }
      }

      if (!items.length && !meItemEdit) {
        body.appendChild(el('<div class="muted small" style="padding:8px 0">Stack small things onto your morning or evening, like a supplement or stretching. They count toward today\'s total.</div>'));
      }
      if (meItemEdit) meItemForm(body);
      else meListBar(body, today, items);
    });
}

// One of Luke's own items: tap to check, ✏️ to edit
function meItemRow(it, today) {
  const dueToday = meItemDue(it, today);
  const done = meItemDone(it, today);
  const sub = [it.detail ? esc(it.detail) : '', dueToday ? '' : done ? 'Off-schedule today' : esc(meSchedText(it))].filter(Boolean).join(' · ');
  const row = meCheckRow(done, esc(it.name), sub, () => meToggleItem(it.id, today),
    '<button class="me-mini" data-edit aria-label="Edit item">✏️</button>');
  if (!dueToday && !done) row.classList.add('off');
  row.querySelector('[data-edit]').onclick = (e) => {
    e.stopPropagation();
    meItemEdit = JSON.parse(JSON.stringify(it));
    meItemDelArm = false;
    render();
  };
  return row;
}

function meListBar(body, today, items) {
  const off = items.filter(it => !meItemDue(it, today) && !meItemDone(it, today));
  const bar = el('<div class="me-listbar" style="margin-top:8px"></div>');
  const add = el('<button class="rest-btn">＋ Add to a stack</button>');
  add.onclick = () => {
    meItemEdit = { name: '', detail: '', days: [0, 1, 2, 3, 4, 5, 6], timing: 'AM' };
    meItemDelArm = false;
    render();
  };
  bar.appendChild(add);
  if (off.length) {
    const t = el(`<button class="rest-btn">${meItemsAll ? 'Hide' : 'Show'} ${off.length} not due today</button>`);
    t.onclick = () => { meItemsAll = !meItemsAll; render(); };
    bar.appendChild(t);
  }
  body.appendChild(bar);
}

// Move an item earlier/later within its stack (items keep their array order inside a time of day)
function meItemMove(id, dir) {
  const arr = store.me.items;
  const it = arr.find(x => x.id === id);
  if (!it) return;
  const same = arr.filter(x => (x.timing || '') === (it.timing || ''));
  const j = same.indexOf(it) + dir;
  if (j < 0 || j >= same.length) return;
  const a = arr.indexOf(it), b = arr.indexOf(same[j]);
  [arr[a], arr[b]] = [arr[b], arr[a]];
  save();
  render();
}

function meItemForm(body) {
  const d = meItemEdit;
  const f = el(`<div class="me-form" style="margin-top:6px">
    <div style="font-weight:800">${d.id ? 'Edit item' : 'Add to a stack'}</div>
    <label>What</label>
    <input class="me-input" data-f="name" placeholder="e.g. Vitamins, or stretch 10 min" autocomplete="off" maxlength="40" value="${esc(d.name || '')}">
    <label>Detail (optional)</label>
    <input class="me-input" data-f="detail" placeholder="e.g. an amount or a reminder" autocomplete="off" maxlength="60" value="${esc(d.detail || '')}">
    <label>Days</label>
    <div class="chips me-dow" style="margin-top:0" id="mi-dow"></div>
    <div class="chips" id="mi-quick"></div>
    <label>Which stack</label>
    <div class="chips" style="margin-top:0" id="mi-time"></div>
    ${d.id ? '<label id="mi-pos-lbl">Order in the stack</label><div class="chips" style="margin-top:0" id="mi-order"></div>' : ''}
    <div class="me-err" id="mi-err"></div>
    <div class="btn-row" style="margin-top:12px">
      <button class="btn secondary" id="mi-cancel">Cancel</button>
      <button class="btn" id="mi-save">Save</button>
    </div>
    ${d.id ? `<button class="btn secondary me-del" id="mi-del">${meItemDelArm ? 'Tap again to delete' : 'Delete item'}</button>` : ''}
  </div>`);

  f.querySelectorAll('[data-f]').forEach(inp => inp.addEventListener('input', () => {
    d[inp.dataset.f] = inp.value;
    f.querySelector('#mi-err').textContent = '';
  }));
  const chip = (wrap, text, on, fn) => {
    const c = el(`<button class="chip ${on ? 'on' : ''}">${text}</button>`);
    c.onclick = fn;
    wrap.appendChild(c);
  };
  const days = d.days = d.days || [];
  [1, 2, 3, 4, 5, 6, 0].forEach(i => chip(f.querySelector('#mi-dow'), ME_DAY_NAMES[i].slice(0, 2), days.includes(i), () => {
    d.days = days.includes(i) ? days.filter(x => x !== i) : days.concat(i);
    render();
  }));
  const quick = f.querySelector('#mi-quick');
  chip(quick, 'Every day', false, () => { d.days = [0, 1, 2, 3, 4, 5, 6]; render(); });
  chip(quick, 'Mon–Fri', false, () => { d.days = [1, 2, 3, 4, 5]; render(); });
  chip(quick, 'Lift days (M/W/F)', false, () => { d.days = [1, 3, 5]; render(); });
  for (const [k, t] of [['AM', 'Morning'], ['', 'During the day'], ['PM', 'Evening']]) {
    chip(f.querySelector('#mi-time'), t, (d.timing || '') === k, () => { d.timing = k; render(); });
  }
  // order buttons move the saved item right away (within the stack it's saved in)
  const order = f.querySelector('#mi-order');
  if (order) {
    const saved = store.me.items.find(x => x.id === d.id);
    const same = saved ? store.me.items.filter(x => (x.timing || '') === (saved.timing || '')) : [];
    const pos = saved ? same.indexOf(saved) : -1;
    if (same.length > 1) {
      f.querySelector('#mi-pos-lbl').textContent = `Order in the stack · ${pos + 1} of ${same.length}`;
      if (pos > 0) chip(order, '↑ Earlier', false, () => meItemMove(d.id, -1));
      if (pos < same.length - 1) chip(order, '↓ Later', false, () => meItemMove(d.id, 1));
    } else {
      f.querySelector('#mi-pos-lbl').remove();
      order.remove();
    }
  }

  f.querySelector('#mi-cancel').onclick = () => { meItemEdit = null; meItemDelArm = false; render(); };
  f.querySelector('#mi-save').onclick = () => {
    const err = f.querySelector('#mi-err');
    const name = String(d.name || '').trim();
    if (!name) { err.textContent = 'Give it a name first.'; return; }
    if (!(d.days || []).length) { err.textContent = 'Pick at least one day.'; return; }
    const it = {
      id: d.id || meNewId('i'), name, detail: String(d.detail || '').trim(),
      days: d.days.slice().sort((a, b) => a - b), timing: d.timing || '',
    };
    const i = store.me.items.findIndex(x => x.id === it.id);
    if (i >= 0) store.me.items[i] = it; else store.me.items.push(it);
    meItemEdit = null; meItemDelArm = false;
    save();
    toast(`✅ ${name} ${i >= 0 ? 'saved' : 'added to your stack'}`);
    render();
  };
  const del = f.querySelector('#mi-del');
  if (del) del.onclick = () => {
    if (!meItemDelArm) { meItemDelArm = true; render(); return; }
    store.me.items = store.me.items.filter(x => x.id !== d.id);
    meItemEdit = null; meItemDelArm = false;
    save();
    toast('Item removed');
    render();
  };
  body.appendChild(f);
}

// Meal ideas: quick reference, one meal at a time so it stays short
function meMealCard() {
  if (!meMealTab) {
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    meMealTab = h < 10.5 ? 'breakfast' : h < 14.5 ? 'lunch' : h < 16.5 ? 'snacks' : 'dinner';
  }
  const label = ME_MEAL_TABS.find(t => t[0] === meMealTab)[1];
  return meCard('meals', '🍽️ Meal ideas', `${label} ideas`, false, (body) => {
    body.appendChild(el('<div class="muted small" style="margin-bottom:2px">Protein first, carbs last. Aim ~40 g breakfast · 45 lunch · 25 snack · 45 dinner.</div>'));
    const chips = el('<div class="chips"></div>');
    for (const [k, t] of ME_MEAL_TABS) {
      const c = el(`<button class="chip ${meMealTab === k ? 'on' : ''}">${t}</button>`);
      c.onclick = () => { meMealTab = k; render(); };
      chips.appendChild(c);
    }
    body.appendChild(chips);
    const dow = new Date().getDay();
    const list = ME_MEALS[meMealTab].slice();
    if (meMealTab === 'dinner') list.sort((a, b) => ((a[3] - dow + 7) % 7) - ((b[3] - dow + 7) % 7)); // tonight first
    const wrap = el('<div style="margin-top:6px"></div>');
    for (const [name, what, g, day] of list) {
      const tonight = meMealTab === 'dinner' && day === dow;
      wrap.appendChild(el(`<div class="me-meal">
        <div class="me-label">${esc(name)}${day != null ? ` <span class="me-tag ${tonight ? 'tonight' : ''}">${tonight ? 'Tonight' : ME_DAY_NAMES[day]}</span>` : ''}
          <span class="muted small">${esc(what)}</span></div>
        <div class="me-g">~${g} g</div>
      </div>`));
    }
    body.appendChild(wrap);
    if (store.me.links.meal) {
      const b = el('<button class="rest-btn" style="margin-top:10px">Full meal plan + grocery list ↗</button>');
      b.onclick = () => window.open(store.me.links.meal, '_blank');
      body.appendChild(b);
    }
  });
}

// 2) Sunday check-in: auto score + body numbers + trends
function meCheckinCard(today) {
  const thisMon = weekKey(new Date());
  const lastMon = meAdd(thisMon, -7);
  if (meCheckWeek === null) {
    const unsavedLast = !(store.me.checkins[lastMon] || {}).savedAt && meWeekDates(lastMon).some(d => store.me.days[d]);
    meCheckWeek = new Date().getDay() === 1 && unsavedLast ? 'last' : 'this';
  }
  const mon = meCheckWeek === 'last' ? lastMon : thisMon;
  const sc = meWeekScore(mon);
  const cur = meWeekScore(thisMon);
  const isSunday = new Date().getDay() === 0;
  const savedThis = !!(store.me.checkins[thisMon] || {}).savedAt;
  const summary = isSunday && !savedThis ? `Due today · ${cur.score}/5` : `This week ${cur.score}/5`;

  return meCard('checkin', '📋 Sunday check-in', summary, isSunday && !savedThis, (body) => {
    const chips = el('<div class="chips" style="margin-top:0"></div>');
    for (const [key, lbl, m] of [['this', 'This week', thisMon], ['last', 'Last week', lastMon]]) {
      const c = el(`<button class="chip ${meCheckWeek === key ? 'on' : ''}">${lbl} · ${fmtDate(m)}–${fmtDate(meAdd(m, 6))}</button>`);
      c.onclick = () => { meCheckWeek = key; render(); };
      chips.appendChild(c);
    }
    body.appendChild(chips);

    body.appendChild(el(`<div class="me-score"><span class="big">${sc.score}/5</span>
      <span class="muted">${sc.final ? (sc.score >= 4 ? 'a winning week 🎉' : 'week score') : 'so far · 4/5 is a win'}</span></div>`));
    body.appendChild(el(`<div class="me-pills">${sc.items.map(i => `<span class="me-pill ${i.st}">${i.label} ${i.txt}</span>`).join('')}</div>`));

    const hist = meHistory(8);
    const ci = store.me.checkins[mon] || {};
    const body8 = meWeekBody(mon);
    const tiles = el(`<div class="me-tiles">
      <div class="me-tile"><div class="lbl">7-day avg weight</div><div class="val">${meNum(body8.avg)}<span class="muted small"> lb</span></div>
        <div class="me-delta">${body8.n} weigh-in${body8.n === 1 ? '' : 's'}</div>${meSpark(hist.map(h => h.avg))}${meDelta(hist.map(h => h.avg), ' lb')}</div>
      <div class="me-tile"><div class="lbl">Waist at navel (in)</div>
        <input type="number" inputmode="decimal" step="0.1" class="me-input" data-k="waist" placeholder="in" value="${ci.waist || ''}">
        ${meSpark(hist.map(h => h.waist))}${meDelta(hist.map(h => h.waist), ' in')}</div>
      <div class="me-tile"><div class="lbl">Hume body fat %</div>
        <input type="number" inputmode="decimal" step="0.1" class="me-input" data-k="bf" placeholder="%" value="${ci.bf || ''}">
        ${meSpark(hist.map(h => h.bf))}${meDelta(hist.map(h => h.bf), '%')}</div>
      <div class="me-tile"><div class="lbl">Drinks this week</div><div class="val">${body8.drinks == null ? '—' : body8.drinks}</div>
        <div class="me-delta">From the daily counter</div>${meSpark(hist.map(h => h.drinks))}</div>
    </div>`);
    tiles.querySelectorAll('input[data-k]').forEach(inp => inp.onchange = () => {
      const c = store.me.checkins[mon] = store.me.checkins[mon] || {};
      const val = parseFloat(inp.value);
      if (val > 0) c[inp.dataset.k] = Math.round(val * 10) / 10; else delete c[inp.dataset.k];
      save(); render();
    });
    body.appendChild(tiles);

    // 8-week score bars (green = 4/5 or better)
    const bars = el('<div><div class="me-section">Score, last 8 weeks</div><div class="consistency"></div></div>');
    hist.forEach((h, i) => {
      const s = h.score;
      bars.querySelector('.consistency').appendChild(el(`<div class="cbar"><div class="bar ${s >= 4 ? 'hit' : ''}" style="height:${s == null ? 4 : Math.max(6, s / 5 * 44)}px"></div><div class="clabel">${i === hist.length - 1 ? 'now' : s == null ? '·' : s}</div></div>`));
    });
    body.appendChild(bars);

    const saved = (store.me.checkins[mon] || {}).savedAt;
    const btn = el(`<button class="btn ${saved ? 'secondary' : ''}" style="margin-top:12px">${saved ? `✓ Saved ${fmtDate(saved.slice(0, 10))} · tap to update` : '✓ Save check-in'}</button>`);
    btn.onclick = () => {
      const c = store.me.checkins[mon] = store.me.checkins[mon] || {};
      c.savedAt = todayISO();
      save();
      toast(`📋 Week saved: ${sc.score}/5${sc.score >= 4 ? ' — a win' : ''}`);
      render();
    };
    body.appendChild(btn);
  }, isSunday && !savedThis);
}

// 3) Peptide tracker
function mePeptideCard(today) {
  const list = store.me.peptides;
  const st = list.map(p => mePepStatus(p, today));
  const dueN = st.filter(s => s.state === 'due').length;
  const leftN = st.filter(s => s.state === 'due' && !s.taken).length;
  const summary = !list.length ? 'Not set up' : !dueN ? 'None due today' : leftN ? `${leftN} due today` : 'All done today ✓';

  return meCard('peptides', '💉 Peptides', summary, dueN > 0 && !leftN, (body) => {
    if (meEdit) { mePepForm(body); return; }
    if (!list.length) body.appendChild(el('<div class="muted small" style="padding-bottom:8px">Add each compound with its dose, days, start date and length. It shows up under Today on the days it\'s due.</div>'));
    const order = (p) => ({ due: 0, off: 1, before: 2, done: 3 }[mePepStatus(p, today).state]);
    list.slice().sort((a, b) => order(a) - order(b)).forEach(p => {
      const s = mePepStatus(p, today);
      const row = el(`<div class="me-pep ${s.state === 'done' ? 'done-pep' : ''}">
        <button class="me-check-btn ${s.taken ? 'on' : ''}" aria-label="Log today's dose">✓</button>
        <div class="me-label">${esc(p.name)}${p.dose ? ' · ' + esc(p.dose) : ''}${p.timing ? ` <span class="me-tag">${esc(p.timing)}</span>` : ''}
          <span class="muted small">${esc(mePepLine(p, today))}</span></div>
        <button class="me-mini" aria-label="Edit">✏️</button>
      </div>`);
      const [chk, edit] = row.querySelectorAll('button');
      chk.onclick = () => meToggleDose(p.id, today);
      edit.onclick = () => { meEdit = JSON.parse(JSON.stringify(p)); meDelArm = false; render(); };
      body.appendChild(row);
    });
    const add = el('<button class="btn secondary" style="margin-top:10px;padding:11px">＋ Add compound</button>');
    add.onclick = () => {
      meEdit = { name: '', dose: '', mode: 'days', days: [1, 2, 3, 4, 5], every: 7, timing: '', start: today, weeks: '' };
      meDelArm = false;
      render();
    };
    body.appendChild(add);
    if (!list.length) mePasteBox(body);
    if (list.length) body.appendChild(el('<div class="muted small" style="margin-top:8px">✓ logs today\'s dose, even off-schedule. "Every N days" compounds count from your last checked dose and show as due until you check them.</div>'));
  });
}

// Paste a setup (the same JSON as a setup file) straight from a message, since
// getting a file into an iPhone home-screen app is fiddly. Merges like Import.
let mePasteOpen = false;
function mePasteBox(body) {
  if (!mePasteOpen) {
    const b = el('<button class="rest-btn" style="margin-top:10px">📋 Paste setup</button>');
    b.onclick = () => { mePasteOpen = true; render(); };
    body.appendChild(b);
    return;
  }
  const box = el(`<div class="me-form" style="margin-top:10px">
    <div style="font-weight:800">Paste setup</div>
    <div class="muted small" style="margin:4px 0 8px">Paste the setup text you were sent. It fills in compounds and links; nothing else changes.</div>
    <textarea class="me-input" rows="5" placeholder="{ &quot;me&quot;: … }" style="font-size:.8rem;font-weight:400"></textarea>
    <div class="me-err"></div>
    <div class="btn-row" style="margin-top:10px">
      <button class="btn secondary" data-x>Cancel</button>
      <button class="btn" data-go>Import</button>
    </div>
  </div>`);
  box.querySelector('[data-x]').onclick = () => { mePasteOpen = false; render(); };
  box.querySelector('[data-go]').onclick = () => {
    const err = box.querySelector('.me-err');
    let data;
    try { data = JSON.parse(box.querySelector('textarea').value.trim()); } catch (e) { data = null; }
    const me = data && (data.me || data);
    if (!me || !(Array.isArray(me.peptides) || Array.isArray(me.items) || me.links)) { err.textContent = 'That doesn\'t look like a setup. Paste the whole text, braces included.'; return; }
    meMergeSetup(me);
    mePasteOpen = false;
    save();
    toast(`📋 Setup imported: ${store.me.peptides.length} compound${store.me.peptides.length === 1 ? '' : 's'}`);
    render();
  };
  body.appendChild(box);
}

function mePepForm(body) {
  const d = meEdit;
  const f = el(`<div class="me-form">
    <div style="font-weight:800">${d.id ? 'Edit compound' : 'Add a compound'}</div>
    <label>Name</label>
    <input class="me-input" data-f="name" placeholder="Compound name" autocomplete="off" value="${esc(d.name || '')}">
    <label>Dose</label>
    <input class="me-input" data-f="dose" placeholder="e.g. 1 mg" autocomplete="off" value="${esc(d.dose || '')}">
    <label>Schedule</label>
    <div class="chips" style="margin-top:0" id="mf-mode"></div>
    <div id="mf-sched"></div>
    <label>Time of day</label>
    <div class="chips" style="margin-top:0" id="mf-time"></div>
    <div class="me-two">
      <div><label>Start date</label><input type="date" class="me-input" data-f="start" value="${esc(d.start || '')}"></div>
      <div><label>Length (weeks)</label><input type="number" inputmode="numeric" class="me-input" data-f="weeks" placeholder="Ongoing" value="${d.weeks || ''}"></div>
    </div>
    <div class="me-err" id="mf-err"></div>
    <div class="btn-row" style="margin-top:12px">
      <button class="btn secondary" id="mf-cancel">Cancel</button>
      <button class="btn" id="mf-save">Save</button>
    </div>
    ${d.id ? `<button class="btn secondary me-del" id="mf-del">${meDelArm ? 'Tap again to delete' : 'Delete compound'}</button>` : ''}
  </div>`);

  f.querySelectorAll('[data-f]').forEach(inp => inp.addEventListener('input', () => {
    d[inp.dataset.f] = inp.value;
    f.querySelector('#mf-err').textContent = '';
  }));

  const chip = (wrap, text, on, fn) => {
    const c = el(`<button class="chip ${on ? 'on' : ''}">${text}</button>`);
    c.onclick = fn;
    wrap.appendChild(c);
  };
  const modeWrap = f.querySelector('#mf-mode');
  chip(modeWrap, 'Days of the week', d.mode !== 'every', () => { d.mode = 'days'; render(); });
  chip(modeWrap, 'Every N days', d.mode === 'every', () => { d.mode = 'every'; render(); });

  const sched = f.querySelector('#mf-sched');
  if (d.mode === 'every') {
    if (d.last === undefined) d.last = d.origLast = (d.id && meLastDose(d.id, '9999-12-31')) || '';
    const w = el(`<div><div class="me-two">
        <div><label>Every how many days?</label>
          <input type="number" inputmode="numeric" class="me-input" data-k="every" value="${d.every || 7}"></div>
        <div><label>Last dose (optional)</label>
          <input type="date" class="me-input" data-k="last" value="${esc(d.last || '')}"></div>
      </div>
      <div class="muted small" style="margin-top:6px">Counted from your last dose, so a late dose resets the clock. Set the last dose once if you've already started.</div></div>`);
    w.querySelectorAll('input').forEach(inp => inp.addEventListener('input', () => { d[inp.dataset.k] = inp.value; }));
    sched.appendChild(w);
  } else {
    const days = d.days = d.days || [];
    const dow = el('<div class="chips me-dow"></div>');
    [1, 2, 3, 4, 5, 6, 0].forEach(i => chip(dow, ME_DAY_NAMES[i].slice(0, 2), days.includes(i), () => {
      d.days = days.includes(i) ? days.filter(x => x !== i) : days.concat(i);
      render();
    }));
    sched.appendChild(dow);
    const quick = el('<div class="chips"></div>');
    chip(quick, '5 on / 2 off (Mon–Fri)', false, () => { d.days = [1, 2, 3, 4, 5]; render(); });
    chip(quick, 'Every day', false, () => { d.days = [0, 1, 2, 3, 4, 5, 6]; render(); });
    sched.appendChild(quick);
  }

  const timeWrap = f.querySelector('#mf-time');
  for (const [k, t] of [['AM', 'Morning'], ['PM', 'Evening'], ['', 'Any time']]) {
    chip(timeWrap, t, (d.timing || '') === k, () => { d.timing = k; render(); });
  }

  f.querySelector('#mf-cancel').onclick = () => { meEdit = null; meDelArm = false; render(); };
  f.querySelector('#mf-save').onclick = () => {
    const err = f.querySelector('#mf-err');
    const name = String(d.name || '').trim();
    const every = parseInt(d.every, 10);
    const weeks = parseInt(d.weeks, 10);
    if (!name) { err.textContent = 'Give it a name first.'; return; }
    if (d.mode !== 'every' && !(d.days || []).length) { err.textContent = 'Pick at least one day.'; return; }
    if (d.mode === 'every' && !(every >= 1)) { err.textContent = 'Enter how many days between doses.'; return; }
    if (d.weeks !== '' && d.weeks != null && !(weeks >= 1)) { err.textContent = 'Length should be 1 week or more, or blank for ongoing.'; return; }
    const p = {
      id: d.id || meNewId(), name, dose: String(d.dose || '').trim(),
      mode: d.mode === 'every' ? 'every' : 'days', timing: d.timing || '',
      start: d.start || todayISO(), weeks: weeks >= 1 ? weeks : '',
    };
    if (p.mode === 'every') p.every = every; else p.days = d.days.slice().sort((a, b) => a - b);
    // "Last dose" edits the most recent dose entry, which anchors the countdown
    if (p.mode === 'every' && (d.last || '') !== (d.origLast || '') && !(d.last > todayISO())) {
      if (d.origLast && store.me.doses[d.origLast]) {
        delete store.me.doses[d.origLast][p.id];
        if (!Object.keys(store.me.doses[d.origLast]).length) delete store.me.doses[d.origLast];
      }
      if (d.last) (store.me.doses[d.last] = store.me.doses[d.last] || {})[p.id] = true;
    }
    const i = store.me.peptides.findIndex(x => x.id === p.id);
    if (i >= 0) store.me.peptides[i] = p; else store.me.peptides.push(p);
    meEdit = null; meDelArm = false;
    save();
    toast(`💉 ${name} saved`);
    render();
  };
  const del = f.querySelector('#mf-del');
  if (del) del.onclick = () => {
    if (!meDelArm) { meDelArm = true; render(); return; }
    store.me.peptides = store.me.peptides.filter(x => x.id !== d.id);
    meEdit = null; meDelArm = false;
    save();
    toast('Compound deleted');
    render();
  };
  body.appendChild(f);
}

// 4) Reference: sleep rules + links to the plan docs
function meRefCard() {
  return meCard('ref', '📖 Reference', 'Sleep + plan docs', false, (body) => {
    body.appendChild(el(`<div class="me-section" style="padding-top:0">Sleep</div>`));
    body.appendChild(el(`<ul class="me-rules">${ME_SLEEP_RULES.map(r => `<li>${esc(r)}</li>`).join('')}</ul>`));
    body.appendChild(el('<div class="me-section">Plan docs</div>'));
    const L = store.me.links;
    const docs = [['plan', 'Health Reset Plan'], ['meal', 'Meal Plan']];
    if (meLinkEdit || !L.plan || !L.meal) {
      for (const [k, name] of docs) {
        const row = el(`<div style="margin-top:8px"><div class="muted small" style="margin-bottom:4px">${name} link</div>
          <input type="url" class="me-input" placeholder="https://…" value="${esc(L[k] || '')}"></div>`);
        row.querySelector('input').onchange = (e) => {
          const u = e.target.value.trim();
          if (u && !/^https?:\/\//i.test(u)) { toast('Paste the full link, starting with https://'); return; }
          if (u) L[k] = u; else delete L[k];
          save();
          toast('Link saved');
        };
        body.appendChild(row);
      }
      const done = el('<button class="btn secondary" style="margin-top:10px;padding:10px">Done</button>');
      done.onclick = () => { meLinkEdit = false; render(); };
      body.appendChild(done);
    } else {
      const row = el('<div class="btn-row" style="margin-top:8px"></div>');
      for (const [k, name] of docs) {
        const b = el(`<button class="btn secondary" style="padding:11px">${name} ↗</button>`);
        b.onclick = () => window.open(L[k], '_blank');
        row.appendChild(b);
      }
      body.appendChild(row);
      const ed = el('<button class="rest-btn" style="margin-top:10px">Edit links</button>');
      ed.onclick = () => { meLinkEdit = true; render(); };
      body.appendChild(ed);
    }
  });
}
