/*
  Says what is wrong with a control under the control, in place of the browser's bubble. The rules
  stay the native ones: required, type, pattern, min, max and setCustomValidity(). A problem shows
  once a person has left the control or tried to submit, and goes as soon as it is fixed.
  Without this script the browser reports the same problems its own way.
*/
import { around, focusedIn } from './overlay-state.js';

const fieldSelector = '[data-ui="field"]';
const rowSelector = '[data-ui="settings-row"]';
// With a legend or a label inside, these are a field of their own.
const groupSelector = [
  'radio-group',
  'checkbox-group',
  'rating',
  'segmented',
  'autocomplete',
  'calendar',
  'color-picker',
  'date-picker',
  'datetime-picker',
  'file-picker',
  'file-upload',
  'number-input',
  'otp-input',
  'phone-input',
  'pillbox',
  'select-menu',
  'time-picker',
]
  .map((name) => '[data-ui="' + name + '"]')
  .join(',');
const reasons = [
  ['valueMissing', 'required'],
  ['badInput', 'bad'],
  ['typeMismatch', 'type'],
  ['patternMismatch', 'pattern'],
  ['tooShort', 'short'],
  ['tooLong', 'long'],
  ['rangeUnderflow', 'min'],
  ['rangeOverflow', 'max'],
  ['stepMismatch', 'step'],
];

/** The element a person sees and focuses, for a widget that hides its native control. */
const faces = new WeakMap();
export function standFor(control, visible) {
  faces.set(control, visible);
  return () => faces.delete(control);
}
const faceOf = (control) => (faces.get(control)?.isConnected ? faces.get(control) : control);

/** What is shown now: a control and its problem. */
const problems = new Map();
/** The line of text in a field. Several controls can share one, like the radios of a group. */
const notes = new WeakMap();
let count = 0;
const theirsSelector = '[data-part="error"]:not([data-generated])';

/** What is around a control and can speak for it, the widest first. */
const homesOf = (control) =>
  [fieldSelector, rowSelector, groupSelector]
    .map((selector) => control.closest(selector))
    .filter(Boolean);
const fieldOf = (control) => homesOf(control)[0];
const canJudge = (control) => Boolean(control.willValidate) && !control.form?.noValidate;

/** The words of the author, from the most to the least specific. The browser has the last one. */
function wordsFor(control) {
  const { validity, validationMessage } = control;
  if (validity.customError && validationMessage.trim())
    return { text: validationMessage, own: true };
  const reason = reasons.find(([key]) => validity[key])?.[1];
  for (const name of reason ? ['data-error-' + reason, 'data-error'] : ['data-error'])
    for (const holder of [control, ...homesOf(control).reverse()]) {
      const text = holder.getAttribute(name);
      if (text) return { text, own: true };
    }
  return { text: validationMessage.trim() };
}

const prefix = 'fui-problem-';
const tokensOf = (value) => new Set(value?.split(/\s+/).filter(Boolean));

// A line of text has no place inside these.
const tight = 'label, [data-ui="input-group"], [data-ui="number-input"]';

function noteFor(control, within) {
  let host = within ?? fieldOf(control);
  // Under the text of a row, where its hint is.
  if (host?.matches(rowSelector))
    host = host.querySelector(':scope > :is(span, div):not([data-ui])') ?? host;
  const beside = !host || host.matches(tight);
  if (beside) {
    const face = faceOf(control);
    const frame = face.closest(tight) ?? face;
    host = frame.closest('label') ?? frame;
  }
  const known = notes.get(host);
  if (known?.element.isConnected) return known;
  // The message of the page. While it is hidden, its words are the ones to use.
  const theirs = beside ? undefined : host.querySelector(':scope > ' + theirsSelector);
  const element = control.ownerDocument.createElement('small');
  element.dataset.part = 'error';
  element.dataset.generated = '';
  element.id = prefix + ++count;
  // The browser speaks its own language, which can run the other way than the page.
  element.append(control.ownerDocument.createElement('bdi'));
  if (beside) host.after(element);
  else if (theirs) theirs.after(element);
  else host.append(element);
  // It describes the control, and is no part of the name that this label gives it.
  if (element.closest('label')) element.setAttribute('aria-hidden', 'true');
  const note = { host, element, users: new Set(), text: theirs?.hidden ? theirs.textContent : '' };
  notes.set(host, note);
  return note;
}

/** One message at a time: the one of the first control that still has a problem. */
function write(note) {
  const [first] = [...note.users].sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
  const { text, own } = problems.get(first).message ?? wordsFor(first);
  const words = own || !note.text ? text : note.text;
  if (note.element.textContent !== words) note.element.firstChild.textContent = words;
  return words;
}

/*
  The page writes to the same attributes: React does when an error of its own comes or goes. What it
  wants is kept, and comes back once the problem is gone.
*/
function learn(problem, changes) {
  for (const { target, attributeName } of changes)
    if (attributeName === 'aria-invalid') problem.invalid = target.getAttribute(attributeName);
    else problem.described = target.getAttribute(attributeName);
}
function mark(problem) {
  const { control, face, note, observer } = problem;
  learn(problem, observer.takeRecords());
  for (const element of new Set([control, face])) setAttribute(element, 'aria-invalid', 'true');
  const ids = tokensOf(problem.described);
  // A message of the page is out of sight now, and only one that is shown describes the control.
  for (const theirs of note.host.querySelectorAll(':scope > ' + theirsSelector))
    ids.delete(theirs.id);
  ids.add(note.element.id);
  setAttribute(face, 'aria-describedby', [...ids].join(' '));
  observer.takeRecords();
}
/** Writes only what differs, or two observers of one element would answer each other for ever. */
function setAttribute(element, name, value) {
  if (element.getAttribute(name) === value) return;
  if (value === null) element.removeAttribute(name);
  else element.setAttribute(name, value);
}

/**
 * Show what is wrong with a control. The message is the one given, else the words the page wrote
 * for this problem, else the browser's. `within` holds the message, by default the field around
 * the control. It goes on the next change that makes the control valid. With no broken rule and no
 * words there is no problem, and one that was shown goes.
 */
export function showProblem(control, { message, within, focus = true } = {}) {
  if (!message && !wordsFor(control).text) {
    clearProblem(control);
    return '';
  }
  let problem = problems.get(control);
  if (!problem) {
    const face = faceOf(control);
    problem = {
      control,
      face,
      invalid: control.getAttribute('aria-invalid'),
      described: face.getAttribute('aria-describedby'),
    };
    let rounds = 0;
    problem.observer = new MutationObserver((changes) => {
      learn(problem, changes);
      // A script that insists on its own value wins, instead of stopping the page.
      if (rounds++ < 10) mark(problem);
      setTimeout(() => (rounds = 0));
    });
    problem.observer.observe(control, { attributeFilter: ['aria-invalid'] });
    if (face === control)
      problem.observer.observe(control, { attributeFilter: ['aria-invalid', 'aria-describedby'] });
    else problem.observer.observe(face, { attributeFilter: ['aria-describedby'] });
    problems.set(control, problem);
    watch(control.getRootNode());
    presence ??= new MutationObserver(() => recheck());
    presence.observe(control.getRootNode(), { childList: true, subtree: true });
  }
  if (!problem.note?.element.isConnected) {
    problem.note = noteFor(control, within);
    problem.note.users.add(control);
  }
  problem.message = message ? { text: message, own: true } : undefined;
  // Without a broken rule only another try can tell, so the next edit takes the message away.
  problem.byRule = isWrong(control);
  const words = write(problem.note);
  mark(problem);
  if (focus) lead([control]);
  return words;
}

/** The one place where a problem ends. The message and the mark go together. */
export function clearProblem(control) {
  const problem = problems.get(control);
  if (!problem) return;
  const { face, note, observer } = problem;
  learn(problem, observer.takeRecords());
  observer.disconnect();
  problems.delete(control);
  if (!problems.size) presence.disconnect();
  for (const element of new Set([control, face]))
    setAttribute(element, 'aria-invalid', problem.invalid);
  const ids = tokensOf(problem.described);
  ids.delete(note.element.id);
  setAttribute(face, 'aria-describedby', [...ids].join(' ') || null);
  note.users.delete(control);
  if (note.users.size) write(note);
  else {
    notes.delete(note.host);
    note.element.remove();
  }
  if (!control.isConnected) sweep(note.host, problem.invalid);
}

/** A copy of a marked control or of its whole field brings marks along that nothing would end. */
function sweep(root, invalid = null) {
  const used = new Set([...problems.values()].flatMap(({ face, note }) => [face, note.element]));
  const copies = root.querySelectorAll(
    '[aria-describedby*="' + prefix + '"], [data-part="error"][data-generated]',
  );
  for (const copy of copies) {
    if (used.has(copy)) continue;
    if (copy.matches('[data-generated]')) {
      copy.remove();
      continue;
    }
    const ids = [...tokensOf(copy.getAttribute('aria-describedby'))];
    const others = ids.filter((id) => !id.startsWith(prefix));
    setAttribute(copy, 'aria-describedby', others.join(' ') || null);
    setAttribute(copy, 'aria-invalid', invalid);
  }
}

const isWrong = ({ willValidate, validity }) => Boolean(willValidate) && !validity.valid;

let presence;
/**
 * Ends the problems that are over: the control was put right, or the page took it or the message
 * away. A script that sets a value fires no event, so every attempt asks this too.
 */
function recheck(target) {
  for (const [control, { byRule, note }] of problems) {
    const gone = !control.isConnected || !note.element.isConnected;
    if (gone || (!isWrong(control) && (byRule || control === target))) clearProblem(control);
    else if (control === target) write(note);
  }
}

/** The controls of a form that would stop it now, or the one that is in no form. */
const wrongWith = (control) =>
  control.form ? Array.from(control.form.elements).filter(isWrong) : [control];

const inReach = (element) =>
  element.checkVisibility({ visibilityProperty: true }) && !element.closest('[inert]');
function take(face) {
  if (!inReach(face)) return false;
  face.focus({ focusVisible: true });
  return focusedIn(face) === face;
}
const tabOf = (panel) =>
  panel
    .closest('[data-ui="tabs"]')
    ?.querySelector('[role="tab"][aria-controls="' + CSS.escape(panel.id) + '"]');
/** What has to open before a person can see an element, the outermost first. */
const coversOf = (face) =>
  around(face)
    .filter((node) => node.matches?.('details:not([open]), [role="tabpanel"][hidden]'))
    .reverse();

/** Moves focus to the first of these controls that can take it. Opens what hides them if none can. */
function lead(controls) {
  const first = controls.find((control) => take(faceOf(control)));
  if (first) return first;
  const hidden = controls.find((control) => coversOf(faceOf(control)).length);
  if (!hidden) return;
  const face = faceOf(hidden);
  for (const cover of coversOf(face)) {
    if (cover.matches('details')) cover.open = true;
    // As if a person did it, so the page hears about it and can refuse.
    else tabOf(cover)?.click();
    if (!cover.hidden) continue;
    // A page that keeps the open tab itself shows the panel after its next render.
    const opening = new MutationObserver(() => {
      if (take(face)) opening.disconnect();
    });
    opening.observe(cover, { attributeFilter: ['hidden'] });
    setTimeout(() => {
      opening.disconnect();
      if (!inReach(face)) console.warn('A form control with a problem stays out of sight:', hidden);
    }, 1000);
    return hidden;
  }
  return take(face) ? hidden : undefined;
}

/**
 * In place of form.reportValidity(): shows every problem in a form, a fieldset or any other
 * element, moves focus to the first one and returns whether there was none.
 */
export function reportProblems(scope) {
  const controls = scope.elements ?? scope.querySelectorAll('input, select, textarea, button');
  const wrong = Array.from(controls).filter(isWrong);
  recheck();
  for (const control of wrong) showProblem(control, { focus: false });
  if (wrong.length) lead(wrong);
  return !wrong.length;
}

const watched = new WeakSet();
/** One set of listeners per tree. Last in line, so a widget has updated its validity by then. */
function watch(tree) {
  if (watched.has(tree)) return;
  watched.add(tree);
  for (const type of ['input', 'change'])
    tree.addEventListener(type, ({ target }) => recheck(target));
  // A button that fills a field in for someone.
  tree.addEventListener('click', () => setTimeout(recheck));
  // Before the page hears of it, which may have a new problem to show.
  tree.addEventListener('submit', () => recheck(), true);
  tree.addEventListener(
    'reset',
    (event) =>
      // The values are restored after this event.
      setTimeout(() => {
        if (event.defaultPrevented) return;
        for (const control of problems.keys())
          if (control.form === event.target) clearProblem(control);
      }),
    true,
  );
}

const userInvalid = (control) => {
  try {
    return control.matches(':user-invalid');
  } catch {
    return false;
  }
};

/*
  One attempt to send a form and one silent checkValidity() fire the same events, and the second
  may neither show anything nor move focus. A submit button gives the first away. After
  requestSubmit() and reportValidity() the browser itself goes to the first control whose event
  was left alone, so for those the answer comes with that move. After a silent check it never does.
  Two cases look like a silent check to the end and keep the bubble, both without a press:
  reportValidity() on a control that nobody has touched, and any attempt that finds the focus in
  the first wrong control already.
*/
const followed = new WeakMap();
function followPeople(doc) {
  if (followed.has(doc)) return followed.get(doc);
  // All of this only holds for one task.
  const fresh = () => ({
    form: null,
    run: undefined,
    asked: [],
    pressed: undefined,
    quiet: false,
    sent: false,
  });
  const state = {
    ...fresh(),
    holding: false,
    scripted: false,
    waiting: new Set(),
    edited: new WeakSet(),
  };
  const forget = () => Object.assign(state, fresh());
  let timer;
  const note = (change) => {
    Object.assign(state, change);
    clearTimeout(timer);
    timer = setTimeout(forget);
  };
  state.note = note;
  followed.set(doc, state);
  const listen = (types, run) => {
    for (const type of types) doc.addEventListener(type, run, { capture: true });
  };
  // Chrome lets a hand go first, so the next press can come before that timer.
  listen(['pointerdown', 'pointerup', 'keydown', 'keyup'], forget);
  // What was there to send when a person pressed something, not a form that the press opens.
  const press = () =>
    note({
      pressed: new Set(
        Array.from(doc.forms)
          .filter(inReach)
          .flatMap(({ elements }) => [...elements]),
      ),
    });
  listen(['click'], (event) => {
    press();
    const button = event.composedPath()[0].closest?.('button, input');
    if (button?.form && /^(submit|image)$/.test(button.type)) note({ form: button.form });
  });
  listen(['keydown'], ({ key, ctrlKey, metaKey, altKey }) => {
    if (key === 'Enter' || ctrlKey || metaKey || altKey) press();
  });
  // Enter also sends a form that has no button. This event does not come when a widget took the key.
  listen(['keypress'], (event) => {
    const [target] = event.composedPath();
    if (event.key === 'Enter' && target.matches?.('input')) note({ form: target.form });
  });
  // A check while someone fills the form in, or after it was sent, is not about an attempt.
  listen(['input', 'change'], (event) => {
    state.edited.add(event.composedPath()[0]);
    note({ quiet: true, asked: [] });
  });
  listen(['submit'], () => {
    state.edited = new WeakSet();
    note({ quiet: true, sent: true, asked: [], form: null });
  });
  // Safari has no `focusin` for a date field that a script or the browser itself moves to.
  listen(['focus'], (event) => {
    const [target] = event.composedPath();
    const { asked } = state;
    if (!target || asked.find(inReach) !== target) return;
    note({ asked: [] });
    unpeek();
    for (const control of asked) showProblem(control, { focus: false });
    hush(target, state.scripted);
    note({ run: { form: target.form, led: lead(asked) } });
    // The browser is not done with it, and its panel may only open after the next render.
    if (!inReach(target)) peek(target);
  });
  // A control in no field keeps the browser's bubble, unless another one is dealt with first.
  listen(['invalid'], ({ target }) => {
    const led = state.run?.form === target.form && state.run.led;
    if (led && led !== target && !homeOf(target))
      target.addEventListener('invalid', (event) => event.preventDefault(), { once: true });
  });
  // A message that pushes the page down between press and release would move the button away.
  listen(['pointerdown'], () => (state.holding = true));
  listen(['pointerup', 'pointercancel', 'dragend'], () => {
    state.holding = false;
    setTimeout(() => {
      for (const judge of state.waiting) judge();
      state.waiting.clear();
    });
  });
  return state;
}

const peeked = new Set();
/** Opens what hides a control for the browser alone. Nothing is drawn before it closes again. */
function peek(control) {
  for (const cover of [control, ...coversOf(control)]) {
    cover.toggleAttribute('data-peek', true);
    peeked.add(cover);
  }
  queueMicrotask(unpeek);
}
function unpeek() {
  for (const cover of peeked) {
    const active = focusedIn(cover);
    if (cover.contains(active)) active.blur();
    cover.removeAttribute('data-peek');
  }
  peeked.clear();
}

/** Deals with a control that stops a form. Returns whether the browser has nothing left to add. */
function answer(state, control) {
  hushed.get(control)?.();
  recheck();
  // Nothing but the blank message stood in the way.
  if (!isWrong(control)) return true;
  const { form } = control;
  const shown = problems.has(control);
  // One problem at a time has the focus, and the bubble would take it away.
  let run = state.run?.form === form ? state.run : undefined;
  if (!form || state.form !== form) {
    const known = shown || userInvalid(control);
    if (run && !known) return true;
    // Words that the page gives while it sends the form are an answer, not a check.
    if (state.quiet && !(state.sent && control.validity.customError)) return shown;
    if (!run) {
      const others = wrongWith(control).some(inReach);
      // A page may check a form that nobody has touched and then start in its first field. Without
      // a press that looks like a problem, unless that field could not have taken the focus.
      if (!known && others && !state.pressed?.has(control)) return false;
      const here = focusedIn(control) === faceOf(control);
      if (here && !state.asked.some(inReach)) {
        // The browser has nowhere to go, so nothing would tell. Typing alone shows nothing new.
        if (!shown && !(known && state.pressed)) return false;
        run = { form, led: control };
      } else {
        if (!others) peek(control);
        state.note({ asked: [...new Set([...state.asked, control])], scripted: true });
        // Runs before the browser moves focus, unless a script has asked for this and still runs.
        queueMicrotask(() => (state.scripted = false));
        // Left alone, one that it cannot reach would only earn an error in the console.
        return others && !inReach(control);
      }
    }
  }
  showProblem(control, { focus: false });
  run ??= { form, led: lead(wrongWith(control)) };
  state.note({ run });
  return Boolean(run.led);
}

const hushed = new WeakMap();
/*
  The browser draws its bubble next. While the message is blank it finds nothing to write in it, so
  the real message comes back as soon as the browser has looked. Chrome looks at once, and a script
  that asked goes on after that. Safari looks after the next frame, however long that takes.
  What is left: a form that is put right and sent again before then is stopped once more, by the
  blank. In Chrome that takes one run of a script without a pause, in Safari one frame. Nothing
  stays marked, and the next attempt goes through.
*/
function hush(control, scripted) {
  const view = control.ownerDocument.defaultView;
  const before = control.validity.customError ? control.validationMessage : '';
  const blank = ' ';
  control.setCustomValidity(blank);
  const restore = () => {
    if (hushed.get(control) !== restore) return;
    hushed.delete(control);
    control.removeEventListener('input', restore, true);
    if (control.validity.customError && control.validationMessage === blank)
      control.setCustomValidity(before);
  };
  hushed.set(control, restore);
  control.addEventListener('input', restore, true);
  // Every browser on an iPhone is Safari in this. A page out of sight has no frames, and no bubble.
  if (view.navigator.vendor.startsWith('Apple') && !view.document.hidden)
    view.requestAnimationFrame(() => setTimeout(restore));
  else if (scripted) queueMicrotask(restore);
  else setTimeout(restore);
}

/** The enhanced fields, rows and groups. A picker in a field leaves its problems to the field. */
const homes = new WeakSet();
const homeOf = (control) => homesOf(control).find((home) => homes.has(home));

const speakers = new WeakMap();
/** Focus has moved on by the time a message shows, so the words need a voice of their own. */
function announce(control, words) {
  const doc = control.ownerDocument;
  const label = control.labels?.[0];
  // Without the hint, where the label holds one.
  const title = label?.querySelector('[data-part="label"], strong') ?? label;
  const name = title?.textContent.replace(/\s*\*\s*$/, '').trim();
  const text = [name, words].filter(Boolean).join(': ');
  if ('ariaNotify' in control) return control.ariaNotify(text);
  let speaker = speakers.get(doc);
  if (!speaker) {
    speaker = doc.createElement('div');
    speaker.dataset.part = 'speaker';
    speaker.setAttribute('aria-live', 'polite');
    speaker.style.cssText =
      'position:fixed;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%)';
    speakers.set(doc, speaker);
  }
  if (!speaker.isConnected) doc.body.append(speaker);
  speaker.textContent = '';
  // After the name of the control that took focus.
  setTimeout(() => (speaker.textContent = text), 500);
}

export function enhanceField(root) {
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  const state = followPeople(doc);
  homes.add(root);
  sweep(root);
  const owns = (control) => 'validity' in control && homeOf(control) === root;

  root.addEventListener(
    'invalid',
    (event) => {
      const control = event.target;
      if (owns(control) && !control.form?.noValidate && answer(state, control))
        event.preventDefault();
    },
    { signal, capture: true },
  );

  function judge(control) {
    if (signal.aborted || !control.isConnected || problems.has(control)) return;
    // One that the page has emptied, after sending it for example, is nobody's mistake.
    if (!canJudge(control) || !userInvalid(control) || !state.edited.has(control)) return;
    // Still in the control: a date is typed part by part.
    if (
      focusedIn(control) === control &&
      !control.matches('select, [type="checkbox"], [type="radio"], [type="file"]')
    )
      return;
    const words = showProblem(control, { focus: false });
    if (words) announce(control, words);
  }
  for (const type of ['change', 'focusout'])
    root.addEventListener(
      type,
      ({ target }) => {
        if (!owns(target)) return;
        const run = () => judge(target);
        if (state.holding) state.waiting.add(run);
        // The browser updates its own state after the event.
        else setTimeout(run);
      },
      { signal },
    );
  // A second click on a label would mark a word of it. Dragging over the words still does.
  root.addEventListener(
    'mousedown',
    (event) => {
      if (event.detail < 2 || !event.target.closest('label')) return;
      if (!event.target.closest('input, select, textarea, button, a')) event.preventDefault();
    },
    { signal },
  );
  return () => {
    life.abort();
    for (const control of problems.keys()) if (homeOf(control) === root) clearProblem(control);
    homes.delete(root);
  };
}
