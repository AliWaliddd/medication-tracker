'use strict';

const STORAGE_KEY = 'meditrack-medication-days-v3';
const LEGACY_KEY = 'meditrack-records';
const SCHEDULE = [
  { id: 'breakfast', name: 'Breakfast', arabic: 'الفطار', icon: '☀', before: [
    { id: 'tritone-bf', name: 'Tritone' }
  ], after: [
    { id: 'cipra-bf', name: 'Cipra Pro', dose: '½ tablet' },
    { id: 'modifree-bf', name: 'Modifree', dose: '½ tablet' },
    { id: 'centravita-bf', name: 'Centravita' },
    { id: 'liliox-bf', name: 'Liliox' },
    { id: 'chlorophyll-bf', name: 'Liquid chlorophyll', dose: '1 spoon', detail: 'Dissolve in ½ cup of water' },
    { id: 'amylase-bf', name: 'AIG Amylase', dose: '1 spoon' }
  ] },
  { id: 'lunch', name: 'Lunch', arabic: 'الغداء', icon: '◉', before: [
    { id: 'tritone-l', name: 'Tritone' }
  ], after: [
    { id: 'sofenacin-l', name: 'Sofenacin' },
    { id: 'constipride-l', name: 'Constipride' },
    { id: 'lactogemikan-l', name: 'Lactogemikan' },
    { id: 'chlorophyll-l', name: 'Liquid chlorophyll', dose: '1 spoon', detail: 'Dissolve in ½ cup of water' },
    { id: 'amylase-l', name: 'AIG Amylase', dose: '1 spoon' }
  ] },
  { id: 'dinner', name: 'Dinner', arabic: 'العشاء', icon: '☾', before: [
    { id: 'tritone-d', name: 'Tritone' }
  ], after: [
    { id: 'cipra-d', name: 'Cipra Pro', dose: '½ tablet' },
    { id: 'liliox-d', name: 'Liliox' },
    { id: 'chlorophyll-d', name: 'Liquid chlorophyll', dose: '1 spoon', detail: 'Dissolve in ½ cup of water' },
    { id: 'amylase-d', name: 'AIG Amylase', dose: '1 spoon' }
  ] }
];
const MEDICATIONS = SCHEDULE.flatMap(meal => ['before', 'after'].flatMap(timing => meal[timing].map(med => ({ ...med, meal: meal.name, timing }))));
const TOTAL = MEDICATIONS.length;
const LEGACY_IDS = ['triactin-bf','chlorophyll-bf','sulpepta-bf','esomium','amylase-bf','averocoxib','nithalo','gastreq-bf','triactin-l','chlorophyll-l','sulpepta-l','amylase-l','gastreq-l','triactin-d','chlorophyll-d','sulpepta-d','amylase-d','pumpizan','gastreq-d','aig-pea-1','aig-pea-2','lactogemikan','quatro','constipride'];
const $ = id => document.getElementById(id);
const dateKey = date => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const dateLabel = key => new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { weekday:'short', month:'short', day:'numeric', year:'numeric' });
const timeLabel = iso => new Date(iso).toLocaleTimeString(undefined, { hour:'numeric', minute:'2-digit' });
const newDay = (now = new Date()) => ({ id: `${now.getTime()}-${Math.random().toString(36).slice(2,9)}`, date: dateKey(now), startedAt: now.toISOString(), marks: {} });
const countMarks = (marks, items = MEDICATIONS) => items.filter(m => Boolean(marks[m.id])).length;
function readState(now = new Date()) {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw !== null) {
    const saved = JSON.parse(raw);
    if (!saved || saved.version !== 3 || !saved.active || !saved.active.marks || !Array.isArray(saved.history)) throw new Error('Invalid saved medication day');
    return saved;
  }
  return { version: 3, active: newDay(now), history: [] };
}
function transitionDay(current, now = new Date()) {
  const done = countMarks(current.active.marks);
  return { ...current, active: newDay(now), history: [{ ...current.active, total: TOTAL, done, endedAt: now.toISOString(), schedule: 'current', previousTimingMarks: current.active.marks['liliox-l'] ? [{ name: 'Liliox', meal: 'Lunch', timing: 'after', takenAt: current.active.marks['liliox-l'] }] : [], doses: MEDICATIONS.map(m => ({ ...m, takenAt: current.active.marks[m.id] || null })) }, ...current.history] };
}
function legacyHistory() {
  try {
    const records = JSON.parse(localStorage.getItem(LEGACY_KEY) || '{}');
    return Object.entries(records).filter(([key, marks]) => /^\d{4}-\d{2}-\d{2}$/.test(key) && marks && typeof marks === 'object').map(([date, marks]) => ({ date, done: LEGACY_IDS.filter(id => Boolean(marks[id])).length, total: LEGACY_IDS.length, schedule: 'previous' })).sort((a,b) => b.date.localeCompare(a.date));
  } catch { return []; }
}
let state, storageError = false;
try {
  state = readState();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
} catch {
  storageError = true;
  state = { version: 3, active: newDay(), history: [] };
}
let pendingOnly = false;
let deferredPrompt = null;
function showToast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => $('toast').classList.remove('show'), 2600);
}
function persist(next) {
  if (storageError) { showToast('Storage unavailable. No changes saved.'); return false; }
  try {
    // Refuse to overwrite another tab's newer changes.
    const stored = readState();
    if (JSON.stringify(stored) !== JSON.stringify(state)) {
      state = stored; render(); showToast('Updated from another tab. Please try again.'); return false;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    state = next;
    return true;
  } catch {
    $('storageWarning').hidden = false;
    showToast('Could not save. Your previous marks are unchanged.');
    return false;
  }
}
function toggleDose(id) {
  if (!MEDICATIONS.some(m => m.id === id)) return;
  const marks = { ...state.active.marks };
  const wasTaken = Boolean(marks[id]);
  if (wasTaken) delete marks[id]; else marks[id] = new Date().toISOString();
  if (persist({ ...state, active: { ...state.active, marks } })) {
    render();
    const nextButton = document.getElementById(`dose-${id}`);
    if (nextButton && document.activeElement === document.body) nextButton.focus({preventScroll:true});
    showToast(wasTaken ? 'Taken mark removed' : 'Dose recorded');
  }
}
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
function renderDose(med) {
  const takenAt = state.active.marks[med.id];
  const button = el('button', `dose-row${takenAt ? ' taken' : ''}`);
  button.type = 'button'; button.id = `dose-${med.id}`;
  button.setAttribute('aria-pressed', String(Boolean(takenAt)));
  button.setAttribute('aria-label', `${med.name}${med.dose ? ', '+med.dose : ''}, ${takenAt ? 'marked taken; undo' : 'mark as taken'}`);
  button.disabled = storageError;
  const check = el('span', 'check', takenAt ? '✓' : ''); check.setAttribute('aria-hidden','true');
  const body = el('span','dose-body');
  body.append(el('span','dose-name',med.name));
  if (med.detail) body.append(el('span','dose-detail',med.detail));
  if (takenAt) {
    const takenDate = new Date(takenAt);
    body.append(el('span','dose-time',`Taken ${dateKey(takenDate) !== state.active.date ? dateLabel(dateKey(takenDate))+' · ' : '· '}${timeLabel(takenAt)}`));
  }
  button.append(check,body);
  if (med.dose) button.append(el('span', 'dose-amount', med.dose));
  button.addEventListener('click', () => toggleDose(med.id));
  return button;
}
function renderSchedule() {
  const target = $('schedule'); target.replaceChildren();
  for (const meal of SCHEDULE) {
    const items = [...meal.before,...meal.after], done = countMarks(state.active.marks,items);
    const card = el('section', 'meal-card'); card.id = meal.id;
    const heading = el('div','meal-heading');
    const icon = el('span','meal-icon',meal.icon); icon.setAttribute('aria-hidden','true');
    const title = el('div','meal-title'); const ar = el('span','arabic',meal.arabic); ar.lang='ar'; ar.dir='rtl';
    title.append(el('h2','',meal.name),ar);
    heading.append(icon,title,el('span',`meal-count${done===items.length?' complete':''}`,`${done}/${items.length} taken`)); card.append(heading);
    for (const timing of ['before','after']) {
      const shown = meal[timing].filter(m => !pendingOnly || !state.active.marks[m.id]);
      if (!shown.length) continue;
      const group = el('div','timing-group');
      group.append(el('h3',`timing-label ${timing}`,`${timing === 'before' ? 'Before' : 'After'} ${meal.name.toLowerCase()}`));
      shown.forEach(m => group.append(renderDose(m))); card.append(group);
    }
    if (pendingOnly && done === items.length) card.append(el('p','meal-done','✓ All doses recorded for this meal.'));
    target.append(card);
    $(`nav-${meal.id}`).textContent = `${meal.name} ${items.length-done}`;
  }
}
function renderHistory() {
  const target = $('historyList'); target.replaceChildren();
  const records = [...state.history, ...legacyHistory()].sort((a,b) => (b.endedAt || b.date).localeCompare(a.endedAt || a.date));
  if (!records.length) { target.append(el('p','muted','Finished medication days will appear here.')); return; }
  records.forEach(record => {
    const row = el('div','history-row'); const left = el('div','history-date');
    left.append(el('strong','',dateLabel(record.date)),el('small','',record.schedule==='previous'?'Previous medication schedule':`Finished ${dateLabel(dateKey(new Date(record.endedAt)))} · ${timeLabel(record.endedAt)}`));
    row.append(left,el('span','history-score',`${record.done}/${record.total} taken`));
    if (record.doses) {
      const details=el('details','history-detail'); const summary=el('summary','',''); summary.append(row); details.append(summary);
      const list=el('ul','history-doses'); record.doses.forEach(m=>list.append(el('li','',`${m.meal} · ${m.timing} · ${m.name}${m.dose?' · '+m.dose:''} — ${m.takenAt ? 'Taken '+dateLabel(dateKey(new Date(m.takenAt)))+' '+timeLabel(m.takenAt) : 'Not recorded'}`))); (record.previousTimingMarks || []).forEach(m => list.append(el('li','','Previous schedule mark (not counted in corrected total): '+m.meal+' · '+m.timing+' · '+m.name+' — Taken '+dateLabel(dateKey(new Date(m.takenAt)))+' '+timeLabel(m.takenAt)))); details.append(list); target.append(details);
    } else target.append(row);
  });
}
function render() {
  const done = countMarks(state.active.marks), remaining = TOTAL-done, pct = Math.round(done/TOTAL*100);
  $('dayLabel').textContent = dateLabel(state.active.date);
  $('doneCount').textContent = done; $('totalCount').textContent = TOTAL; $('remainingCount').textContent = remaining;
  $('progressBar').style.width = `${pct}%`; $('progressTrack').setAttribute('aria-valuenow', String(done)); $('progressTrack').setAttribute('aria-valuemax',String(TOTAL));
  $('summaryText').textContent = remaining ? 'Tap a medication after you take it.' : 'All scheduled doses are marked taken.';
  $('overnightNote').hidden = state.active.date === dateKey(new Date());
  $('scheduleCorrectionNote').hidden = !state.active.marks['liliox-l'];
  $('finishBtn').disabled = storageError; $('storageWarning').hidden = !storageError;
  $('finishBtn').textContent = 'Finish day & start new day';
  $('allFilter').setAttribute('aria-pressed',String(!pendingOnly)); $('pendingFilter').setAttribute('aria-pressed',String(pendingOnly));
  renderSchedule(); renderHistory();
}
$('allFilter').addEventListener('click', () => {pendingOnly=false; render();});
$('pendingFilter').addEventListener('click', () => {pendingOnly=true; render();});
$('finishBtn').addEventListener('click', () => {
  const now = new Date(), remaining = TOTAL-countMarks(state.active.marks);
  const messages = ['Archive this medication day and start a fresh, empty checklist?'];
  if (remaining) messages.push(`${remaining} dose${remaining===1?' is':'s are'} still not recorded. They will remain unrecorded in history. Starting a new day does not mean you should take missed or extra doses.`);
  if (state.active.date === dateKey(now)) messages.push('The active day started on this same calendar date. Only continue if you intend to begin a separate medication day.');
  if (!window.confirm(messages.join('\n\n'))) return;
  if (persist(transitionDay(state,now))) { pendingOnly=false; render(); window.scrollTo({top:0,behavior:'smooth'}); showToast('Previous day saved. New checklist ready.'); }
});
window.addEventListener('storage', event => {
  if (event.key !== STORAGE_KEY || !event.newValue) return;
  try { state=readState(); render(); } catch { showToast('Could not load changes from another tab.'); }
});
window.addEventListener('focus',render);
document.addEventListener('visibilitychange',()=>{if(!document.hidden) render();});
// Refresh the overnight indicator, never the active day or its marks.
setInterval(()=>{$('overnightNote').hidden=state.active.date===dateKey(new Date());},30000);
window.addEventListener('beforeinstallprompt', event => {event.preventDefault(); deferredPrompt=event; $('installBtn').hidden=false;});
$('installBtn').addEventListener('click',async()=>{if(!deferredPrompt)return; await deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt=null; $('installBtn').hidden=true;});
window.addEventListener('appinstalled',()=>{$('installBtn').hidden=true; showToast('MediTrack installed');});
if ('serviceWorker' in navigator) window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js',{updateViaCache:'none'}).catch(()=>{}));
render();
