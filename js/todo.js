import { $, store, esc, uid, ymd, parseYmd, emit } from './core.js';

let todos = store.get('todos', [
  { id: uid(), text: 'Welcome to Nimbus ✨ — click the circle to complete me', done: false },
  { id: uid(), text: 'Try the theme button in the top-right', done: false, prio: true },
  { id: uid(), text: 'Ask the assistant: “what can you do?”', done: false },
]);
let filter = 'all';
const save = () => { store.set('todos', todos); emit('todos', todos); };

function dueLabel(d) {
  const today = parseYmd(ymd(new Date()));
  const diff = Math.round((parseYmd(d) - today) / 864e5);
  if (diff === 0) return ['Today', false];
  if (diff === 1) return ['Tomorrow', false];
  if (diff === -1) return ['Yesterday', true];
  if (diff < 0) return [`${-diff}d late`, true];
  if (diff < 7) return [parseYmd(d).toLocaleDateString(undefined, { weekday: 'short' }), false];
  return [parseYmd(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }), false];
}

function render() {
  const list = $('#todo-list');
  const shown = todos.filter(t => filter === 'all' || (filter === 'done' ? t.done : !t.done));
  const sorted = [...shown].sort((a, b) => (a.done - b.done) || ((b.prio ? 1 : 0) - (a.prio ? 1 : 0)) || ((a.due || '9') > (b.due || '9') ? 1 : -1));
  list.innerHTML = sorted.length ? sorted.map(t => {
    const due = t.due ? dueLabel(t.due) : null;
    return `<li class="todo ${t.done ? 'done' : ''}" data-id="${t.id}">
      <input type="checkbox" class="check" ${t.done ? 'checked' : ''} aria-label="Done" />
      <span class="t" title="Double-click to edit">${t.prio ? '<span class="prio">! </span>' : ''}${esc(t.text)}</span>
      ${due ? `<span class="due ${due[1] && !t.done ? 'late' : ''}">${due[0]}</span>` : ''}
      <button class="del" aria-label="Delete">✕</button></li>`;
  }).join('') : `<li class="empty-state">${filter === 'done' ? 'Nothing done yet.' : 'All clear. Enjoy the calm ☁️'}</li>`;
  const left = todos.filter(t => !t.done).length;
  $('#todo-count').textContent = `${left} task${left === 1 ? '' : 's'} left`;
}

export function addTodo(text, due = null) {
  let prio = false;
  text = text.trim();
  if (text.startsWith('!')) { prio = true; text = text.replace(/^!+\s*/, ''); }
  if (!text) return null;
  const t = { id: uid(), text, done: false, prio, due: due || null, created: Date.now() };
  todos.unshift(t); save(); render(); return t;
}
export const getTodos = () => todos;
export function clearDone() { const n = todos.filter(t => t.done).length; todos = todos.filter(t => !t.done); save(); render(); return n; }
export function completeTodo(match) {
  const t = todos.find(t => !t.done && t.text.toLowerCase().includes(match.toLowerCase()));
  if (t) { t.done = true; save(); render(); }
  return t;
}

export function initTodo() {
  render();
  $('#todo-form').addEventListener('submit', e => {
    e.preventDefault();
    if (addTodo($('#todo-input').value, $('#todo-due').value)) { $('#todo-input').value = ''; $('#todo-due').value = ''; }
  });
  const due = $('#todo-due'); const mark = () => due.classList.toggle('has-value', !!due.value);
  due.addEventListener('input', mark); $('#todo-form').addEventListener('submit', () => setTimeout(mark));
  $('#todo-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#todo-form').requestSubmit(); } });
  $('#todo-list').addEventListener('change', e => {
    if (!e.target.matches('.check')) return;
    const id = e.target.closest('.todo').dataset.id;
    const t = todos.find(x => x.id === id); t.done = e.target.checked;
    save(); setTimeout(render, 350);
  });
  $('#todo-list').addEventListener('click', e => {
    if (!e.target.matches('.del')) return;
    const li = e.target.closest('.todo'); li.classList.add('removing');
    setTimeout(() => { todos = todos.filter(t => t.id !== li.dataset.id); save(); render(); }, 280);
  });
  $('#todo-list').addEventListener('dblclick', e => {
    const span = e.target.closest('.t'); if (!span) return;
    const id = span.closest('.todo').dataset.id; const t = todos.find(x => x.id === id);
    span.textContent = t.text; span.contentEditable = 'true'; span.focus();
    document.getSelection().selectAllChildren(span);
    const finish = () => { t.text = span.textContent.trim() || t.text; span.contentEditable = 'false'; save(); render(); };
    span.addEventListener('blur', finish, { once: true });
    span.addEventListener('keydown', k => { if (k.key === 'Enter') { k.preventDefault(); span.blur(); } if (k.key === 'Escape') { span.textContent = t.text; span.blur(); } });
  });
  $('#todo-filter').addEventListener('click', e => {
    const b = e.target.closest('.tab'); if (!b) return;
    filter = b.dataset.f;
    document.querySelectorAll('#todo-filter .tab').forEach(x => x.classList.toggle('active', x === b));
    render();
  });
  $('#todo-clear').addEventListener('click', clearDone);
  setInterval(render, 60 * 60e3); // refresh due labels
}
