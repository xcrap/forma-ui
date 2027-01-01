/*
  Says what is wrong with a control under the control, in place of the browser's bubble. The rules
  stay the native ones: required, type, pattern, min, max and setCustomValidity(). A problem shows
  once a person has left the control or tried to submit, and goes as soon as it is fixed.
  A form with a field in it gets `novalidate` from this script, so without it the browser reports
  the same problems its own way.
*/
import { byKey } from './by-key.js';
import type { Submission } from './events.js';
import { around, focusedIn } from './focus.js';
import { isDrawn, isLate } from './late.js';
import { closeRoomOf, makeRoomFor, sayFor } from './message-room.js';
import { speak } from './voice.js';
import { word } from './words.js';

export type ValidatedControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export interface ProblemOptions {
  /** Other words than the ones of the page or the browser. */
  message?: string;
  /** The element that holds the message. The default is the field around the control. */
  within?: Element;
  /** Move focus to the control. On by default. */
  focus?: boolean;
}

interface Message {
  text: string;
  own?: boolean;
}
interface Note {
  host: Element;
  element: HTMLElement;
  users: Set<ValidatedControl>;
  text: string;
}
interface Problem {
  control: ValidatedControl;
  face: HTMLElement;
  invalid: string | null;
  described: string | null;
  observer: MutationObserver;
  note: Note;
  message?: Message;
  byRule?: boolean;
}
interface Interaction {
  holding: boolean;
  waiting: Set<() => void>;
  edited: WeakSet<EventTarget>;
}

const fieldSelector = '[data-fui="field"]';
const rowSelector = '[data-fui="settings-row"]';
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
  'editor',
  'file-picker',
  'file-upload',
  'number-input',
  'otp-input',
  'phone-input',
  'pillbox',
  'select-menu',
  'signature',
  'tags-input',
  'time-picker',
  'wheel',
]
  .map((name) => '[data-fui="' + name + '"]')
  .join(',');
const reasons: [keyof ValidityState, string][] = [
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
const faces = new WeakMap<ValidatedControl, HTMLElement>();
/** Name the element a person sees and focuses when the native control is hidden. */
export function standFor(control: ValidatedControl, visible: HTMLElement): () => void {
  faces.set(control, visible);
  return () => faces.delete(control);
}
const faceOf = (control: ValidatedControl) =>
  faces.get(control)?.isConnected ? faces.get(control)! : control;

/** The controls that a text field writes into, and what puts their messages in its own words. */
const readers = new WeakMap<HTMLElement, ValidatedControl[]>();
const spellings = new WeakMap<ValidatedControl, (message: string) => string>();
/**
 * A text field in front of one control or of several, such as a date in words. Somebody who leaves
 * it has left them. `spell` gets a sentence of the browser about a value.
 */
/** @internal */
export function readFor(
  field: HTMLInputElement,
  controls: ValidatedControl[],
  spell: (message: string) => string,
) {
  const stops = controls.map((control) => standFor(control, field));
  readers.set(field, controls);
  for (const control of controls) spellings.set(control, spell);
  return () => {
    for (const stop of stops) stop();
    readers.delete(field);
    for (const control of controls) spellings.delete(control);
  };
}

/** What is shown now: a control and its problem. */
const problems = new Map<ValidatedControl, Problem>();
/** The line of text in a field. Several controls can share one, like the radios of a group. */
const notes = new WeakMap<Element, Note>();
let count = 0;
const theirsSelector = '[data-part="error"]:not([data-generated])';
/** Messages of the server about a value that has changed since. */
const spent = new WeakSet<HTMLElement>();

/** What is around a control and can speak for it, the widest first. */
const homesOf = (control: Element) =>
  [fieldSelector, rowSelector, groupSelector]
    .map((selector) => control.closest(selector))
    .filter((element) => element !== null);
const fieldOf = (control: Element) => homesOf(control)[0];
const canJudge = ({ willValidate, form }: ValidatedControl) =>
  Boolean(willValidate) && (!form || (ours.get(form) ?? !form.noValidate));

/** The words of the author for a reason, from the most to the least specific. */
/** @internal */
export function saidFor(control: Element, reason?: string) {
  for (const name of reason ? ['data-error-' + reason, 'data-error'] : ['data-error'])
    for (const holder of [control, ...homesOf(control).reverse()]) {
      const text = holder.getAttribute(name);
      if (text) return text;
    }
}
/** The browser has the last word, where the author has none. */
function wordsFor(control: ValidatedControl): Message {
  // A custom element can be wrong without saying why.
  const {
    validity = {},
    validationMessage = '',
  }: { validity?: Partial<ValidityState>; validationMessage?: string } = control;
  if (validity.customError && validationMessage.trim())
    return { text: validationMessage, own: true };
  const reason = reasons.find(([key]) => validity[key])?.[1];
  const text = saidFor(control, reason);
  if (text) return { text, own: true };
  const said = validationMessage.trim();
  return { text: spellings.get(control)?.(said) ?? said };
}

const prefix = 'fui-problem-';
const tokensOf = (value: string | null) => new Set(value?.split(/\s+/).filter(Boolean));

// A line of text has no place inside these.
const tight = 'label, [data-fui="input-group"], [data-fui="number-input"]';

function noteFor(control: ValidatedControl, within?: Element): Note {
  let host = within ?? fieldOf(control);
  // Under the text of a row, where its hint is.
  if (host?.matches(rowSelector))
    host = host.querySelector(':scope > :is(span, div):not([data-fui])') ?? host;
  const beside = !host || host.matches(tight);
  if (beside) {
    const face = faceOf(control);
    const frame = face.closest(tight) ?? face;
    host = frame.closest('label') ?? frame;
  }
  const known = notes.get(host);
  if (known?.element.isConnected) return known;
  // The message of the page. While it is hidden, its words are the ones to use.
  const theirs = beside ? undefined : host.querySelector<HTMLElement>(':scope > ' + theirsSelector);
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
  const text = theirs?.hidden && !spent.has(theirs) ? theirs.textContent : '';
  const note = { host, element, users: new Set<ValidatedControl>(), text };
  notes.set(host, note);
  makeRoomFor(element);
  return note;
}

/** One message at a time: the one of the first control that still has a problem. */
function write(note: Note) {
  const [first] = [...note.users].sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
  const { text, own } = problems.get(first)!.message ?? wordsFor(first);
  const words = own || !note.text ? text : note.text;
  if (note.element.textContent !== words) note.element.firstChild!.textContent = words;
  return words;
}

/*
  The page writes to the same attributes: React does when an error of its own comes or goes. What it
  wants is kept, and comes back once the problem is gone.
*/
function learn(problem: Problem, changes: MutationRecord[]) {
  for (const { target, attributeName } of changes)
    if (attributeName === 'aria-invalid')
      problem.invalid = (target as Element).getAttribute(attributeName!);
    else problem.described = (target as Element).getAttribute(attributeName!);
}
function mark(problem: Problem) {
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
function setAttribute(element: Element, name: string, value: string | null) {
  if (element.getAttribute(name) === value) return;
  if (value === null) element.removeAttribute(name);
  else element.setAttribute(name, value);
}

// Wrong when the form was sent, in a part of the page that React had yet to take over.
const untold = new WeakSet<ValidatedControl>();
// What was shown when the component stopped, which can start again: React does that with a page that
// it has kept.
const cut = new WeakMap<ValidatedControl, { message?: string }>();
/**
 * Show what is wrong with a control. The message is the one given, else the words the page wrote
 * for this problem, else the browser's. `within` holds the message, by default the field around
 * the control. It goes on the next change that makes the control valid. With no broken rule and no
 * words there is no problem, and one that was shown goes.
 */
export function showProblem(
  control: ValidatedControl,
  { message, within, focus = true }: ProblemOptions = {},
): string {
  // Until React has taken it over, it only gets the focus. The words come after that.
  if (isLate(control)) {
    untold.add(control);
    return '';
  }
  if (!message && !wordsFor(control).text) {
    clearProblem(control);
    return '';
  }
  let problem = problems.get(control);
  if (!problem) {
    const face = faceOf(control);
    // The observer and its shared note are attached below, before any callback can run.
    problem = {
      control,
      face,
      invalid: control.getAttribute('aria-invalid'),
      described: face.getAttribute('aria-describedby'),
    } satisfies Omit<Problem, 'observer' | 'note'> as Problem;
    let rounds = 0;
    problem.observer = new MutationObserver((changes) => {
      learn(problem!, changes);
      // A script that insists on its own value wins, instead of stopping the page.
      if (rounds++ < 10) mark(problem!);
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

/** Take the message of a control away before it is valid. */
export function clearProblem(control: ValidatedControl): void {
  const problem = problems.get(control);
  if (!problem) return;
  const { face, note, observer } = problem;
  learn(problem, observer.takeRecords());
  observer.disconnect();
  problems.delete(control);
  if (!problems.size) presence!.disconnect();
  for (const element of new Set([control, face]))
    setAttribute(element, 'aria-invalid', problem.invalid ?? 'false');
  const ids = tokensOf(problem.described);
  ids.delete(note.element.id);
  setAttribute(face, 'aria-describedby', [...ids].join(' ') || null);
  note.users.delete(control);
  if (note.users.size) write(note);
  else {
    notes.delete(note.host);
    closeRoomOf(note.element);
  }
  if (!control.isConnected) sweep(note.host, problem.invalid);
}

/** A copy of a marked control or of its whole field brings marks along that nothing would end. */
function sweep(root: Element, invalid: string | null = null) {
  const used = new Set<Element>(
    [...problems.values()].flatMap(({ face, note }) => [face, note.element]),
  );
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

const isWrong = ({ willValidate, validity }: ValidatedControl) =>
  Boolean(willValidate) && !validity.valid;

/** An edit affects its own groups. A submit or reset checks all rules, including silent changes. */
const choices = '[data-fui="checkbox-group"], [data-fui="pillbox"]';
const rules = new Map<Element, () => void>();
function applyRules(target?: Element | null) {
  if (!rules.size) return;
  if (!target) return rules.forEach((apply) => apply());
  for (let node: Element | null = target; node; node = node.parentElement) rules.get(node)?.();
}
/**
 * With `data-required` a group of checkboxes wants one of them. HTML has no rule for that, so the
 * first one that can be checked says it for all.
 */
function requireChoice(root: Element, signal: AbortSignal) {
  let speaker: HTMLInputElement | undefined;
  function apply() {
    const boxes = Array.from(
      root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]:not([data-select-all])'),
    );
    const missing = root.hasAttribute('data-required') && !boxes.some(({ checked }) => checked);
    const first = missing ? boxes.find((box) => !box.matches(':disabled')) : undefined;
    if (speaker && speaker !== first) speaker.setCustomValidity('');
    first?.setCustomValidity(saidFor(first, 'required') ?? word(root, 'requiredLabel'));
    speaker = first;
  }
  rules.set(root, apply);
  apply();
  signal.addEventListener('abort', () => {
    rules.delete(root);
    speaker?.setCustomValidity('');
  });
}

/**
 * An editor hands in markup, and for the browser `<p></p>` is an answer. A required one goes on
 * being empty until there is a word in it, and says so as an empty textarea does.
 */
/** @internal */
export function requireWords(root: Element, control: HTMLTextAreaElement, signal: AbortSignal) {
  let said = '';
  function apply() {
    // Never the message of the page.
    if (control.validity.customError && control.validationMessage !== said) return;
    const missing = control.required && !hasWords(control.value);
    said = missing ? (saidFor(control, 'required') ?? emptyWords(control.ownerDocument)) : '';
    control.setCustomValidity(said);
  }
  rules.set(root, apply);
  apply();
  root.addEventListener('fui:editor-change', apply, { signal });
  judgeTogether(root, [control], signal);
  signal.addEventListener('abort', () => {
    rules.delete(root);
    if (said && control.validationMessage === said) control.setCustomValidity('');
  });
}
/** @internal */
export const hasWords = (markup: string) => markup.replace(/<[^>]*>|&nbsp;/g, '').trim() !== '';
/** What the browser says about an empty field. A control that is hidden or read-only says nothing. */
/** @internal */
export function emptyWords(doc: Document) {
  const probe = doc.createElement('textarea');
  probe.required = true;
  return probe.validationMessage;
}

let presence: MutationObserver | undefined;
/**
 * Ends the problems that are over: the control was put right, or the page took it or the message
 * away. A script that sets a value fires no event, so every attempt asks this too.
 */
function recheck(target?: Element | null) {
  applyRules(target);
  for (const [control, { byRule, note }] of problems) {
    const gone = !control.isConnected || !note.element.isConnected;
    if (gone || (!isWrong(control) && (byRule || control === target))) clearProblem(control);
    else if (control === target) write(note);
  }
}

const inReach = (element: Element) =>
  element.checkVisibility({ visibilityProperty: true }) && !element.closest('[inert]');
function take(face: HTMLElement) {
  if (!inReach(face)) return false;
  face.focus({ focusVisible: true } as FocusOptions);
  return focusedIn(face) === face;
}
const tabOf = (panel: Element) =>
  panel
    .closest('[data-fui="tabs"]')
    ?.querySelector<HTMLElement>('[role="tab"][aria-controls="' + CSS.escape(panel.id) + '"]');
/** What has to open before a person can see an element, the outermost first. */
const coversOf = (face: HTMLElement) =>
  around(face)
    .filter((node): node is HTMLElement =>
      node.matches?.('details:not([open]), [role="tabpanel"][hidden]'),
    )
    .reverse();

/** Nobody can see why the form is not sent, so at least its author hears of it. */
const warnAbout = (control: ValidatedControl) =>
  console.warn('A form control with a problem stays out of sight:', control);

/** Moves focus to the first of these controls that can take it. Opens what hides them if none can. */
function lead(controls: ValidatedControl[]) {
  const first = controls.find((control) => take(faceOf(control)));
  if (first) return first;
  const hidden = controls.find((control) => coversOf(faceOf(control)).length);
  if (!hidden) {
    const [unseen] = controls;
    if (unseen && !inReach(faceOf(unseen))) warnAbout(unseen);
    return;
  }
  const face = faceOf(hidden);
  for (const cover of coversOf(face)) {
    if (cover.matches('details')) (cover as HTMLDetailsElement).open = true;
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
      if (!inReach(face)) warnAbout(hidden);
    }, 1000);
    return hidden;
  }
  return take(face) ? hidden : undefined;
}

/** The controls that turn out to be wrong while reportProblems() asks, and the event of each. */
let asked: Map<ValidatedControl, Event> | undefined;
/**
 * Shows every problem in a form, a fieldset or any other element, moves focus to the first one and
 * returns whether there was none. A form with a field in it does this in its reportValidity().
 */
export function reportProblems(scope: HTMLFormElement | HTMLFieldSetElement | Element): boolean {
  watch(scope.getRootNode());
  recheck();
  const before = asked;
  const wrong = (asked = new Map<ValidatedControl, Event>());
  // The page hears of every problem as it would from the browser.
  if (scope.matches('form')) (scope as HTMLFormElement).checkValidity();
  else
    for (const control of (scope as HTMLFieldSetElement).elements ??
      scope.querySelectorAll('input, select, textarea, button'))
      (control as ValidatedControl).checkValidity?.();
  asked = before;
  for (const [control, event] of wrong) {
    // A page that takes care of a control in no field says itself what is wrong.
    if (event.defaultPrevented && !homeOf(control)) continue;
    event.preventDefault();
    showProblem(control, { focus: false });
  }
  lead([...wrong.keys()]);
  return !wrong.size;
}

const watched = new WeakSet<Node>();
/** One set of listeners per tree. Last in line, so a widget has updated its validity by then. */
function watch(tree: Node) {
  if (watched.has(tree)) return;
  watched.add(tree);
  for (const type of ['input', 'change'])
    tree.addEventListener(type, ({ target }) => recheck(target as Element));
  // A button that fills a field in for someone.
  tree.addEventListener('click', () => setTimeout(recheck));
  // Before the page hears of it, which may have a new problem to show.
  tree.addEventListener(
    'submit',
    (event) => {
      const { target: form, submitter, isTrusted } = event as Submission;
      // An event that a script made up is not checked by a browser either.
      if (!isTrusted || !ours.get(form) || submitter?.formNoValidate) recheck();
      else if (!reportProblems(form)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      followPeople(form.ownerDocument).edited = new WeakSet();
    },
    true,
  );
  tree.addEventListener(
    'invalid',
    (event) => {
      const { target } = event as Event & { target: ValidatedControl };
      if (asked) return asked.set(target, event);
      const form = target.form ?? target.closest('form');
      if (form ? !ours.has(form) && !holdsField(form) : !homeOf(target)) return;
      // The browser would draw its bubble next.
      event.preventDefault();
      if (!form || form.noValidate) return;
      // It checks the form itself, so a field came to this form after it was mounted. Only a real
      // attempt has marked the control by now, and a silent checkValidity() stays silent.
      adopt(form);
      if (target.matches(':user-invalid')) reportProblems(form);
    },
    true,
  );
  tree.addEventListener(
    'reset',
    (event) =>
      // The values are restored after this event.
      setTimeout(() => {
        if (event.defaultPrevented) return;
        applyRules();
        for (const control of problems.keys())
          if (control.form === event.target) clearProblem(control);
        // It is as if nobody had been here.
        const { edited } = followPeople((event.target as HTMLFormElement).ownerDocument);
        for (const control of (event.target as HTMLFormElement).elements) edited.delete(control);
      }),
    true,
  );
}

/** The forms with a field in them, and whether this script stops them. */
const ours = new WeakMap<HTMLFormElement, boolean>();
const holdsField = (form: HTMLFormElement) => Array.from(form.elements).some(homeOf);
/**
 * Checks a form in place of the browser, which says with `submit` that it is being sent, whichever
 * way. An author who wrote `novalidate` decides alone when to ask, and gets our messages then.
 */
function adopt(form: HTMLFormElement | null) {
  if (!form || (ours.has(form) && form.noValidate)) return;
  ours.set(form, !form.noValidate);
  form.noValidate = true;
  form.reportValidity = () => reportProblems(form);
}
/** Gives it back once its last field has gone. */
function release(form: HTMLFormElement) {
  if (!ours.has(form) || holdsField(form)) return;
  form.noValidate = !ours.get(form);
  delete (form as Partial<HTMLFormElement>).reportValidity;
  ours.delete(form);
}

const followed = new WeakMap<Document, Interaction>();
/** What a person has changed since the form was last sent, and whether a button is held down. */
function followPeople(doc: Document): Interaction {
  if (followed.has(doc)) return followed.get(doc)!;
  const state: Interaction = { holding: false, waiting: new Set(), edited: new WeakSet() };
  followed.set(doc, state);
  const listen = (types: string[], run: (event: Event) => void) => {
    for (const type of types) doc.addEventListener(type, run, { capture: true });
  };
  listen(['input', 'change'], (event) => state.edited.add(event.composedPath()[0]));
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

/** Somebody emptied it to start again, so it says nothing before the form is sent. */
/** @internal */
export const forgive = (control: ValidatedControl) =>
  followPeople(control.ownerDocument).edited.delete(control);

/** Run after a press that is under way: what moves the page would move the button away from it. */
/** @internal */
export function onceReleased(doc: Document, run: () => void) {
  const state = followPeople(doc);
  if (state.holding) state.waiting.add(run);
  // Also after the click of a finger, whose events all come at once.
  else setTimeout(run);
}

/** The enhanced fields, rows and groups. A picker in a field leaves its problems to the field. */
const homes = new WeakSet<Element>();
const homeOf = (control: Element) => homesOf(control).find((home) => homes.has(home));

/** Focus has moved on by the time a message shows, so the words need a voice of their own. */
function announce(control: ValidatedControl, words: string) {
  const label = control.labels?.[0];
  // Without the hint, where the label holds one.
  const title = label?.querySelector('[data-part="label"], strong') ?? label;
  const name = title?.textContent.replace(/\s*\*\s*$/, '').trim();
  speak(control, [name, words].filter(Boolean).join(': '));
}

/**
 * One of these controls can be wrong because of the other, like the end of a range. It says so once
 * somebody who has changed either of them leaves `root`, which holds both.
 */
/** @internal */
export function judgeTogether(root: Element, controls: ValidatedControl[], signal: AbortSignal) {
  const state = followPeople(root.ownerDocument);
  function judge() {
    if (signal.aborted || root.contains(focusedIn(root))) return;
    if (!controls.some((control) => state.edited.has(control))) return;
    for (const control of controls) {
      if (!control.validity.customError || !canJudge(control) || problems.has(control)) continue;
      announce(control, showProblem(control, { focus: false }));
    }
  }
  root.addEventListener('focusout', () => onceReleased(root.ownerDocument, judge), { signal });
}

/**
 * What the server wrote about a value goes with the next change of that value. A script that writes
 * new words into the same message brings it back. It speaks for what is closest to it: all of a
 * component, or one end of a range.
 */
function endAnswer(
  answer: HTMLElement,
  component: Element,
  refused: Element[],
  signal: AbortSignal,
) {
  if (answer.hidden || !refused.length) return;
  let root = answer.parentElement!;
  while (root !== component && !refused.some((element) => root.contains(element)))
    root = root.parentElement!;
  const marked = refused.filter((element) => root.contains(element));
  // A page can also write there itself on each change, and has done so before the event gets here.
  let before = answer.textContent;
  const look = () => (before = answer.textContent);
  const end = ({ type, target }: Event) => {
    if (answer.hidden || answer.textContent !== before) return;
    if (!type.startsWith('fui:') && !('validity' in target!)) return;
    answer.hidden = true;
    spent.add(answer);
    for (const control of marked) {
      setAttribute(control, 'aria-invalid', 'false');
      const ids = tokensOf(control.getAttribute('aria-describedby'));
      ids.delete(answer.id);
      setAttribute(control, 'aria-describedby', [...ids].join(' ') || null);
    }
  };
  for (const type of ['input', 'change', 'fui:editor-change', 'fui:file-remove']) {
    root.addEventListener(type, look, { signal, capture: true });
    root.addEventListener(type, end, { signal });
  }
  const renewed = new MutationObserver(() => {
    if (!spent.delete(answer)) return;
    answer.hidden = false;
    for (const control of marked) {
      const ids = tokensOf(control.getAttribute('aria-describedby'));
      if (answer.id) setAttribute(control, 'aria-describedby', [...ids.add(answer.id)].join(' '));
    }
  });
  renewed.observe(answer, { childList: true, characterData: true, subtree: true });
  signal.addEventListener('abort', () => renewed.disconnect());
}

/** @internal */
export function enhanceField(root: Element) {
  const doc = root.ownerDocument;
  const life = new AbortController();
  const { signal } = life;
  const state = followPeople(doc);
  homes.add(root);
  sweep(root);
  const owns = (control: EventTarget | null): control is ValidatedControl =>
    'validity' in control! && homeOf(control as ValidatedControl) === root;

  const forms = new Set<HTMLFormElement>();
  function join(form: HTMLFormElement | null) {
    if (!form) return;
    forms.add(form);
    adopt(form);
  }
  function prepare(control: ValidatedControl) {
    join(control.form);
    // Firefox and Safari call an empty required control invalid before anybody was there.
    if (!control.hasAttribute('aria-invalid')) control.setAttribute('aria-invalid', 'false');
    if (untold.delete(control) && isWrong(control))
      announce(control, showProblem(control, { focus: false }));
    const { message } = cut.get(control) ?? {};
    if (cut.delete(control) && isWrong(control)) showProblem(control, { message, focus: false });
  }
  const entries = 'input:not([type="hidden"]), select, textarea';
  function prepareAll() {
    watch(root.getRootNode());
    join(root.closest('form'));
    for (const control of root.querySelectorAll(entries))
      if (owns(control) && !isLate(control)) prepare(control);
  }
  // A form is in here also when this field is still on its way into it.
  watch(doc);
  prepareAll();
  // An application that draws its errors itself also takes them away itself.
  if (!isDrawn(root) && !root.matches('[data-controlled]')) {
    // A group is marked on its fieldset.
    const refused = [root, ...root.querySelectorAll('[aria-invalid]')].filter(
      (element) => element.getAttribute('aria-invalid') === 'true' && homeOf(element) === root,
    );
    for (const answer of root.querySelectorAll<HTMLElement>(theirsSelector))
      endAnswer(answer, root, refused, signal);
  }
  if (root.matches(choices)) requireChoice(root, signal);
  root.addEventListener(
    'fui:refresh',
    () => {
      prepareAll();
      applyRules(root);
      // The refresh can also come from the field around a group or editor.
      if (rules.size)
        for (const child of root.querySelectorAll(choices + ', [data-fui="editor"]'))
          rules.get(child)?.();
    },
    { signal },
  );
  // A control that was added since, or that the server has replaced.
  const arrivals = new MutationObserver(prepareAll);
  arrivals.observe(root, { childList: true, subtree: true });
  // One that belongs to another form now.
  root.addEventListener(
    'focusin',
    ({ target }) => {
      if ((target as Element).matches(entries) && owns(target)) prepare(target);
    },
    { signal },
  );

  function judge(control: ValidatedControl) {
    if (signal.aborted || !control.isConnected || problems.has(control)) return;
    // One that the page has emptied, after sending it for example, is nobody's mistake.
    const wrong = spellings.has(control) ? isWrong(control) : control.matches(':user-invalid');
    if (!canJudge(control) || !wrong || !state.edited.has(control)) return;
    // Still in the control: a date is typed part by part.
    if (
      focusedIn(control) === faceOf(control) &&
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
        const controls = readers.get(target) ?? [target];
        // They share one message, and so does the voice that reads it.
        const keyed = byKey();
        const run = () => sayFor(keyed, () => judge(controls.find(isWrong) ?? controls[0]));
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
      if ((event as MouseEvent).detail < 2 || !(event.target as Element).closest('label')) return;
      if (!(event.target as Element).closest('input, select, textarea, button, a'))
        event.preventDefault();
    },
    { signal },
  );
  return () => {
    life.abort();
    arrivals.disconnect();
    for (const [control, { byRule, message }] of problems) {
      if (homeOf(control) !== root) continue;
      if (byRule) cut.set(control, { message: message?.text });
      clearProblem(control);
    }
    homes.delete(root);
    forms.forEach(release);
  };
}
