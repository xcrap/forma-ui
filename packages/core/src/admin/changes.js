/*
  What has changed in a form since it began. A browser brings typed values back, but not what the
  form held before. So the changed fields are noted when somebody leaves: for each what it began with,
  what was in it and what of it was sent, all three as a digest.

  A form that was sent in the usual way leads to another page, and nothing tells this one what became
  of it. So a field that was sent is neither saved nor unsaved, until the page itself comes with its
  value or somebody changes it again.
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
  return { is: (name, value) => known.has(name) && value === values.get(name) };
}

/** For each field that was saved, what the page had written first and what a reset goes back to. */
const bases = new WeakMap();
/** Makes what the form holds the values that a reset goes back to, as in a page written anew. */
function rebase(form) {
  const sent = new FormData(form);
  const known = bases.get(form) ?? new Map();
  bases.set(form, known);
  const write = (field, property, value) => {
    known.set(field, [property, known.get(field)?.[1] ?? field[property], value]);
    field[property] = value;
  };
  for (const field of form.elements) {
    const { name, type } = field;
    // A password has no place in the markup, and a file cannot be there.
    if (!name || ['password', 'file'].includes(type)) continue;
    if (field.localName === 'select')
      for (const option of field.options) option.defaultSelected = option.selected;
    else if (['checkbox', 'radio'].includes(type)) write(field, 'defaultChecked', field.checked);
    else if ('defaultValue' in field) {
      // A phone number has its country only in what is sent.
      const all = sent.getAll(name);
      const one = all.length === 1 && typeof all[0] === 'string' ? all[0] : field.value;
      write(field, 'defaultValue', one);
    }
  }
  // For a component that has more to remember.
  form.dispatchEvent(new Event('fui:saved'));
}
/**
 * React writes its defaultValue again with each render, and the one from before saving is too old.
 * After a reset the field would follow it, unless something was `set` in the field.
 */
export function holdBases(form, set) {
  for (const [field, [property, first, saved]] of bases.get(form) ?? []) {
    if (field[property] === first) field[property] = saved;
    const state = property === 'defaultValue' ? 'value' : 'checked';
    if (set && field[property] === saved) field[state] = field[state];
  }
}

const isText = ({ type }) => ['text', 'email', 'url'].includes(type);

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
  // The changes that were sent with the form, and nobody knows whether the server has saved them.
  let sent = new Map();
  // What the page has been told of.
  let told = [];
  let touched = false;
  /** What was sent stays in question, also when somebody writes the first value again. */
  function names(now) {
    const all = [start, now, brought, sent].flatMap((one) => [...one.keys()]);
    return [...new Set(all)].filter((name) => {
      const value = now.get(name);
      if (sent.has(name)) return true;
      return brought.has(name) ? digest(value) !== brought.get(name) : value !== start.get(name);
    });
  }
  const isSent = (name, now) => sent.has(name) && sent.get(name) === digest(now.get(name));
  /** The form begins with what it holds, but for what has come back or was changed by now. */
  function begin() {
    if (!touched && told.every((name) => brought.has(name))) start = valuesOf(form);
  }
  function list() {
    const now = valuesOf(form);
    return names(now).map((name) => [
      name,
      brought.get(name) ?? digest(start.get(name)),
      digest(now.get(name)),
      sent.get(name),
    ]);
  }
  /** Whether the page itself has come with what this field holds. */
  function isWritten(name, value) {
    if (written.is(name, value)) return true;
    // Tags are sent one by one, and the page has them in one field.
    const fields = Array.from(form.elements).filter((field) => field.name === name);
    const isList = !value || JSON.parse(value).length > 1;
    const [field] = fields;
    return isList && fields.length === 1 && isText(field) && field.value === field.defaultValue;
  }
  /** This field begins with what it holds now. */
  function settle(name, now) {
    if (now.has(name)) start.set(name, now.get(name));
    else start.delete(name);
    brought.delete(name);
    sent.delete(name);
  }
  return {
    begin,
    /**
     * How many fields have changed, and whether others were sent. What a file field holds on the
     * server belongs to the field.
     */
    count() {
      const now = valuesOf(form);
      told = names(now);
      const open = told.filter((name) => !isSent(name, now));
      const count = new Set(open.map((name) => name.replace(/^uploaded-/, ''))).size;
      return { count, isSent: open.length < told.length };
    },
    /** Somebody is about to change something. */
    touch() {
      begin();
      touched = true;
    },
    /** After a reset there is nothing left to save, also of what no page writes into a field. */
    reset() {
      const now = valuesOf(form);
      sent.clear();
      for (const { name, type } of form.elements)
        if (['password', 'file'].includes(type)) settle(name, now);
    },
    /** Whether there are notes that nobody has looked at yet. */
    waits: () => waiting,
    /** The browser and the components have put back what they do. */
    bring() {
      waiting = false;
      const now = valuesOf(form);
      const isAsItWas = ([name, , was]) => was === digest(now.get(name));
      const isBack = here || arrivalOf(win) === 'back_forward';
      // After a reload only Firefox puts anything back.
      const all = isBack ? notes : 'mozInnerScreenX' in win ? notes.filter(isAsItWas) : [];
      brought = new Map(all);
      sent = new Map(all.filter((one) => one[3] && isAsItWas(one)).map((one) => [one[0], one[3]]));
      begin();
      // Where the page itself comes with the value, it was saved. But the first value can also be
      // there because the browser still has the old page.
      for (const [name, began] of all) {
        const value = now.get(name);
        if (!here && isWritten(name, value) && !(sent.has(name) && digest(value) === began))
          settle(name, now);
      }
    },
    /** The changes as they are now, for the moment that the form is sent. */
    changed() {
      const now = valuesOf(form);
      return new Map(names(now).map((name) => [name, digest(now.get(name))]));
    },
    /** The page was left by way of the form, with these changes. */
    send(changed) {
      sent = changed;
    },
    save() {
      notes = undefined;
      waiting = false;
      brought.clear();
      sent.clear();
      carried.delete(form);
      rebase(form);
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
