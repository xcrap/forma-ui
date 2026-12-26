/*
  What has changed in a form since it began. A browser brings typed values back, but not what the
  form held before. So the changed fields are noted when somebody leaves: for each what it began with
  and what the page had written, both as a digest.
*/
import { digest } from '../digest.js';
import { arrivalOf, note, noted } from '../way-back.js';

/** What the form would send now. A file counts by its name and size. */
export function valuesOf(form) {
  const values = new Map();
  for (const [name, value] of new FormData(form)) {
    const text = typeof value === 'string' ? value : [value.name, value.size].join('/');
    values.set(name, [...(values.get(name) ?? []), text]);
  }
  return new Map(Array.from(values, ([name, list]) => [name, JSON.stringify(list)]));
}

/** What the page has written into the form, whatever a browser or a person has put there since. */
function writtenIn(form) {
  // In a document of its own, where nothing is loaded and no script hears of it.
  const inert = form.ownerDocument.implementation.createHTMLDocument();
  const copy = inert.importNode(form, true);
  for (const field of form.elements) {
    if (form.contains(field) || field.localName === 'fieldset') continue;
    copy.append(inert.importNode(field, true));
    copy.lastChild.removeAttribute('form');
  }
  // A browser that brings one of these back has written over what the page had written.
  for (const input of copy.querySelectorAll('input[type="hidden"]')) input.remove();
  // Safari does not reset a form that is in no window.
  for (const field of copy.querySelectorAll('input:not([type="file"]), textarea, option'))
    if (field.localName === 'option') field.selected = field.defaultSelected;
    else if (['checkbox', 'radio'].includes(field.type)) field.checked = field.defaultChecked;
    else field.value = field.defaultValue;
  const values = valuesOf(copy);
  const known = new Set(Array.from(copy.querySelectorAll('[name]'), (field) => field.name));
  return {
    is: (name, value) => known.has(name) && value === values.get(name),
    /** Nothing for a field that does not tell. */
    sign: (name) => (known.has(name) ? digest(values.get(name)) : null),
  };
}

/** A form that starts again in the same page goes on with these. */
const carried = new WeakMap();
const nameOf = (form) => 'changes ' + Array.from(form.ownerDocument.forms).indexOf(form);

/** Follows one form, and counts its fields that have changed. */
export function followChanges(form) {
  const win = form.ownerDocument.defaultView;
  const written = writtenIn(form);
  let start = valuesOf(form);
  let { notes, here } = carried.get(form) ?? {};
  notes ??= noted(win, nameOf(form));
  let waiting = Boolean(notes);
  // Fields that have come back, with what they began with.
  let brought = new Map();
  // What the page has been told of.
  let told = [];
  let touched = false;
  function names() {
    const now = valuesOf(form);
    return [...new Set([...start.keys(), ...now.keys(), ...brought.keys()])].filter((name) => {
      const value = now.get(name);
      if (!brought.has(name)) return value !== start.get(name);
      return !written.is(name, value) && digest(value) !== brought.get(name);
    });
  }
  /** The form begins with what it holds, but for what has come back or was changed by now. */
  function begin() {
    if (!touched && told.every((name) => brought.has(name))) start = valuesOf(form);
  }
  const list = () =>
    names().map((name) => [name, brought.get(name) ?? digest(start.get(name)), written.sign(name)]);
  return {
    begin,
    /** How many fields have changed. What a file field holds on the server belongs to the field. */
    count() {
      told = names();
      return new Set(told.map((name) => name.replace(/^uploaded-/, ''))).size;
    },
    /** Somebody is about to change something. */
    touch() {
      begin();
      touched = true;
    },
    /** Whether there are notes that nobody has looked at yet. */
    waits: () => waiting,
    /** The browser and the components have put back what they do. */
    bring() {
      waiting = false;
      // Where the page says something else now, it was saved, or somebody else has been there.
      const fits = ([name, was, sign]) => {
        const now = written.sign(name);
        return now !== null && [was, sign].includes(now);
      };
      // A field that does not tell goes with the others. After a reload nobody knows.
      const all =
        !here &&
        arrivalOf(win) === 'back_forward' &&
        notes.every((one) => one[2] === null || fits(one));
      brought = new Map(notes.filter((one) => (one[2] === null ? all : fits(one))));
    },
    save() {
      notes = undefined;
      waiting = false;
      brought.clear();
      carried.delete(form);
      start = valuesOf(form);
      note(win, nameOf(form));
    },
    /** For the time that this page is not there. */
    note() {
      begin();
      if (waiting) return;
      const changed = list();
      note(win, nameOf(form), changed.length ? changed : undefined);
    },
    /** For a component that starts again. What leaves the page for good needs no note. */
    stop() {
      begin();
      carried.set(form, waiting ? { notes, here } : { notes: list(), here: true });
      note(win, nameOf(form));
    },
  };
}
