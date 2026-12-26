// The small things of the essential components that nobody would file a bug about: what the browser
// draws by itself, messages in the page, hints, targets for a finger and moves made with a key.

import { build } from 'esbuild';
import { showExample } from '../catalog-browser.mjs';
import { engine, inChromium } from '../engine.mjs';
import { checkWhole } from './finish.mjs';

/** An example is mounted once it is near the window. */
async function reveal(page, example, slug) {
  const section = page.locator('[data-doc-example="' + slug + '"]');
  await showExample(page, slug);
  await example(slug).waitFor();
  await section.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  return example(slug);
}
async function useFinger(page) {
  const client = await page.context().newCDPSession(page);
  await client.send('Emulation.setTouchEmulationEnabled', { enabled: true });
}
/**
 * A form that no example shows, on a page of its own: `html` for the plain library, `jsx` with the
 * body of a component for React. Anything after it runs in the page, like the script of an app.
 */
export async function openForm({ page, mode }, { html, jsx }, script) {
  const { outputFiles } = await build({
    stdin: {
      contents:
        mode === 'HTML'
          ? `import { enhance } from 'formafui'; enhance();`
          : `import { StrictMode, useEffect, useRef, useState } from 'react';
             import { createRoot } from 'react-dom/client';
             import * as Forma from 'formafui/react';
             const { Button, Checkbox, CheckboxGroup, FormField, Input, NumberInput } = Forma;
             const { SettingsRow, Switch, Tabs } = Forma;
             function Scene() { ${jsx} }
             createRoot(document.querySelector('main')).render(<StrictMode><Scene /></StrictMode>);`,
      loader: 'jsx',
      resolveDir: import.meta.dirname,
    },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"development"' },
  });
  const url = new URL('/scene.html', page.url()).href;
  await page.route(url, (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><html lang="en"><title>Scene</title>
        <meta name="viewport" content="width=device-width" /><link rel="icon" href="data:," /><link rel="stylesheet" href="/forma/styles/index.css" />
        <main>${mode === 'HTML' ? html : ''}</main><button type="button" id="outside">Outside</button>`,
    }),
  );
  await page.goto(url);
  await page.addScriptTag({ content: outputFiles[0].text });
  const form = page.locator('form');
  await form.waitFor();
  // Like a browser does after the events of a failed check: it goes to the first control whose
  // event nobody handled, and writes its message in a bubble.
  await page.evaluate(() => {
    let left = [];
    window.addEventListener('invalid', (event) => left.push(event), true);
    window.loudly = (check) => {
      left = [];
      check(document.querySelector('form'));
      const open = left.find((event) => !event.defaultPrevented && event.target.checkVisibility());
      window.bubble = open ? open.target.validationMessage.trim() : '';
    };
  });
  await page.evaluate(script ?? (() => {}));
  return {
    form,
    save: page.getByRole('button', { name: 'Save' }),
    outside: page.locator('#outside'),
    errors: page.locator('[data-part="error"]').filter({ visible: true }),
    bubble: () => page.evaluate(() => window.bubble),
  };
}
const fieldOf = (id, label, words) => `<div data-fui="field">
  <label for="${id}">${label}</label>
  <input id="${id}" name="${id}" data-fui="input" required data-error-required="${words}" />
</div>`;
const fieldIn = (id, label, words) => `<FormField label="${label}" required
  messages={{ required: '${words}' }}><Input id="${id}" name="${id}" /></FormField>`;

const middle = ({ x, y, width, height }) => [x + width / 2, y + height / 2];

/** An answer of the server and a broken rule: the one that stops the person now is in view. */
async function answersMeet(tools) {
  const { page, expect } = tools;
  const scene = {
    html: `<form>
      <div data-fui="field">
        <label for="slug">Slug</label>
        <input id="slug" data-fui="input" value="taken" required aria-invalid="true"
          data-error-required="Enter a slug." aria-describedby="answer" />
        <small data-part="error" id="answer">That slug is taken.</small>
      </div>
      <button>Save</button>
    </form>`,
    jsx: `const [slug, setSlug] = useState('taken');
      const [error, setError] = useState('That slug is taken.');
      const [fickle, setFickle] = useState(false);
      useEffect(() => void Object.assign(window, { setError, setFickle }), []);
      const write = (event) => {
        setSlug(event.target.value);
        if (fickle) setError(undefined);
      };
      return <form onSubmit={(event) => event.preventDefault()}>
        <FormField label="Slug" required error={error} messages={{ required: 'Enter a slug.' }}>
          <Input id="slug" value={slug} onChange={write} />
        </FormField>
        <Button type="submit">Save</Button>
      </form>;`,
  };
  const takeAway = () =>
    page.evaluate(() => {
      if (window.setError) return window.setError(undefined);
      const slug = document.querySelector('#slug');
      document.querySelector('#answer').remove();
      slug.removeAttribute('aria-describedby');
      slug.removeAttribute('aria-invalid');
    });
  let { save, errors } = await openForm(tools, scene);
  const slug = page.locator('#slug');
  await expect(errors).toHaveText(['That slug is taken.']);
  await slug.fill('');
  await save.click();
  await expect(errors, 'the broken rule comes first').toHaveText(['Enter a slug.']);
  await expect(slug).toHaveAccessibleDescription('Enter a slug.');
  await slug.fill('mine');
  if (tools.mode === 'React') {
    await expect(errors, 'the page still says so').toHaveText(['That slug is taken.']);
    await expect(slug).toHaveAccessibleDescription('That slug is taken.');
  } else await expect(errors, 'the answer was about the old value').toHaveCount(0);

  await slug.fill('');
  await save.click();
  await takeAway();
  await save.click();
  await expect(errors, 'the rule is still broken').toHaveText(['Enter a slug.']);
  await expect(slug).toHaveAccessibleDescription('Enter a slug.');
  await expect(slug).toHaveAttribute('aria-invalid', 'true');
  await slug.fill('mine');
  await expect(errors).toHaveCount(0);
  await expect(slug, 'nothing of it stays').toHaveAttribute('aria-invalid', 'false');
  await expect(slug).toHaveAccessibleDescription('');

  if (tools.mode === 'HTML') return;
  // A controlled form that takes its error away with the first letter.
  ({ save, errors } = await openForm(tools, scene));
  await page.evaluate(() => window.setFickle(true));
  await slug.fill('');
  await expect(errors).toHaveCount(0);
  await save.click();
  await expect(errors).toHaveText(['Enter a slug.']);
  await page.evaluate(() => window.setError('That slug is taken.'));
  await expect(errors).toHaveText(['Enter a slug.']);
  await slug.press('m');
  await expect(errors).toHaveCount(0);
  await expect(slug).toHaveAttribute('aria-invalid', 'false');
}

/** What the server says in a component with a label of its own goes with the next change too. */
async function answersEnd(tools) {
  const { page, mode, expect } = tools;
  const says = (id) => `aria-invalid="true" aria-describedby="${id}-answer"`;
  const answer = (id) => `<small data-part="error" id="${id}-answer">Not this one.</small>`;
  const choice = (
    id,
    kind,
    type,
  ) => `<fieldset data-fui="${kind}" ${says(id)}><legend>${id}</legend>
    <label><input data-fui="${type}" type="${type}" name="${id}" value="1" />${id} one</label>
    <label><input data-fui="${type}" type="${type}" name="${id}" value="2" />${id} two</label>
    ${answer(id)}</fieldset>`;
  const date = (id, kind, type, value) => `<div data-fui="${kind}"><div data-part="fields"><div>
      <label for="${id}">${id}</label>
      <input id="${id}" type="${type}" data-fui="input" value="${value}" ${says(id)} />
    </div></div>${answer(id)}</div>`;
  const own = (id, kind, value = '') => `<div data-fui="${kind}"><label for="${id}">${id}</label>
    <input id="${id}" name="${id}" type="text" data-fui="input" value="${value}" ${says(id)} />
    ${answer(id)}</div>`;
  const labelled = (name) => page.getByLabel(name, { exact: true });
  const scenes = {
    day: [
      date('day', 'date-picker', 'date', '2026-08-30'),
      () => labelled('day').fill('2026-08-31'),
    ],
    moment: [
      date('moment', 'datetime-picker', 'datetime-local', '2026-08-30T10:00'),
      () => labelled('moment').fill('2026-08-31T10:00'),
    ],
    hour: [date('hour', 'time-picker', 'time', '10:00'), () => labelled('hour').fill('11:00')],
    words: [
      own('words', 'tags-input', 'harbor, whales'),
      () => page.getByRole('button', { name: 'Remove harbor' }).click(),
    ],
    island: [own('island', 'autocomplete'), () => page.locator('#island').fill('Pico')],
    size: [choice('size', 'radio-group', 'radio'), () => labelled('size two').check()],
    topics: [choice('topics', 'checkbox-group', 'checkbox'), () => labelled('topics two').check()],
    digest: [
      `<label data-fui="settings-row"><span><strong>digest</strong>${answer('digest')}</span>
        <input id="digest" type="checkbox" role="switch" data-fui="switch" ${says('digest')} /></label>`,
      () => page.locator('#digest').check(),
    ],
    papers: [
      `<div data-fui="file-upload"><label for="papers">papers</label>
        <div data-part="dropzone"><input id="papers" type="file" ${says('papers')} /></div>
        <ul data-part="files"><li data-part="file" data-value="1"><span data-part="name">plan</span>
          <button type="button" data-part="remove" aria-label="Remove plan">×</button></li></ul>
        <div data-part="status" role="status"></div>${answer('papers')}</div>`,
      () => page.getByRole('button', { name: 'Remove plan' }).click(),
    ],
  };
  if (mode === 'HTML') {
    const { errors } = await openForm(tools, {
      html: `<form>${Object.values(scenes)
        .map(([html]) => html)
        .join('')}</form>`,
    });
    await page.locator('[data-fui="tags-input"] [data-part="pill"]').first().waitFor();
    await page.locator('[data-fui="file-upload"][data-enhanced]').waitFor();
    const all = Object.keys(scenes);
    await expect(errors).toHaveCount(all.length);
    const colors = await errors.evaluateAll((elements) =>
      elements.map((element) => getComputedStyle(element).color),
    );
    expect(new Set(colors).size, 'they all look like a mistake').toBe(1);
    for (const [index, id] of all.entries()) {
      const message = page.locator('#' + id + '-answer');
      await expect(message).toBeVisible();
      const marked = page.locator(`[aria-describedby~="${id}-answer"]`);
      const marks = await marked.evaluateAll((elements) => (window.marked = elements).length);
      expect(marks, id).toBeGreaterThan(0);
      await scenes[id][1]();
      await expect(message, id + ': it was about the old value').toBeHidden();
      await expect(marked, id).toHaveCount(0);
      const wrong = () => window.marked.filter(({ ariaInvalid }) => ariaInvalid === 'true').length;
      expect(await page.evaluate(wrong), id).toBe(0);
      await expect(errors, id + ': and no other').toHaveCount(all.length - index - 1);
    }
    // Each end of a range has its own.
    const end = (id) => `<div><label for="${id}">${id}</label><input id="${id}" type="date"
      data-fui="input" value="2026-08-30" ${says(id)} />${answer(id)}</div>`;
    await openForm(tools, {
      html: `<form><div data-fui="date-picker"><div data-part="fields">
        ${end('from')}${end('until')}</div></div></form>`,
    });
    await labelled('until').fill('2026-08-31');
    await expect(errors).toHaveCount(1);
    await expect(page.locator('#from-answer')).toBeVisible();
    await expect(labelled('from')).toHaveAttribute('aria-invalid', 'true');
    return;
  }
  // In React it stays until the page takes it away.
  const { errors } = await openForm(tools, {
    jsx: `return <form><SettingsRow><span>Digest<small data-part="error" id="answer">
      Not this one.</small></span><Switch aria-invalid aria-describedby="answer" /></SettingsRow></form>;`,
  });
  await page.getByRole('switch').check();
  await expect(errors).toHaveCount(1);
  await expect(page.getByRole('switch')).toHaveAttribute('aria-invalid', 'true');
}

/** A button outside the form, a script after a wait, and a page that only asks. */
/** A script that puts a field right fires no event. Its message and its mark still go together. */
async function problemsEnd(tools) {
  const { page, expect } = tools;
  const words = 'Enter an email address.';
  const scene = {
    html: `<form>${fieldOf('mail', 'Email', words)}<button>Save</button></form>`,
    jsx: `const [mail, setMail] = useState('');
      const [version, setVersion] = useState(1);
      useEffect(() => {
        const exchange = () => setVersion((last) => last + 1);
        Object.assign(window, { setMail, exchange });
      }, []);
      return <form>
        <FormField label="Email" required messages={{ required: '${words}' }}>
          <Input id="mail" name="mail" key={version} value={mail}
            onChange={(event) => setMail(event.target.value)} />
        </FormField>
        <Button type="submit">Save</Button>
      </form>;`,
  };
  const script = () => {
    const mail = () => document.querySelector('#mail');
    window.setMail ??= (value) => void (mail().value = value);
    window.exchange ??= () => mail().replaceWith(mail().cloneNode());
    window.send = () => document.querySelector('form').requestSubmit();
    window.sent = 0;
    document.addEventListener('submit', (event) => {
      event.preventDefault();
      window.sent += 1;
    });
  };
  const { form, save, outside, errors, bubble } = await openForm(tools, scene, script);
  const mail = page.locator('#mail');
  const sent = () => page.evaluate(() => window.sent);
  const wrong = async () => {
    await outside.focus();
    await page.evaluate(() => window.send());
    await expect(errors).toHaveText([words]);
    await expect(mail).toHaveAttribute('aria-invalid', 'true');
  };
  const nothing = async (when) => {
    await expect(errors, when + ', no message').toHaveCount(0);
    await expect(mail, when + ', no mark').toHaveAttribute('aria-invalid', 'false');
    await expect(mail, when + ', no description').toHaveAccessibleDescription('');
  };

  await wrong();
  await page.evaluate(() => window.setMail('ana@example.com'));
  await expect(mail).toHaveValue('ana@example.com');
  await page.evaluate(() => window.send());
  await nothing('sent');
  expect(await sent()).toBe(1);

  // A script that puts it right after a moment can send it again.
  await page.evaluate(() => window.setMail(''));
  await expect(mail).toHaveValue('');
  await outside.focus();
  await page.evaluate(async () => {
    window.send();
    await null;
    document.querySelector('#mail').value = 'ana@example.com';
    window.send();
  });
  expect(await sent(), 'sent again at once').toBe(2);
  await nothing('sent again at once');

  // And one that does not wait at all.
  await page.evaluate(() => (document.querySelector('#mail').value = ''));
  await outside.focus();
  await page.evaluate(() => {
    window.send();
    document.querySelector('#mail').value = 'ana@example.com';
    window.send();
  });
  expect(await sent(), 'sent again without a pause').toBe(3);
  await nothing('sent again without a pause');

  await page.evaluate(() => (document.querySelector('#mail').value = ''));
  await wrong();
  await form.evaluate((element) => element.reset());
  await nothing('reset');

  await wrong();
  const before = await mail.elementHandle();
  await page.evaluate(() => window.exchange());
  await expect.poll(() => before.evaluate((control) => control.isConnected)).toBe(false);
  await nothing('replaced');

  await wrong();
  await errors.evaluate((message) => message.remove());
  await nothing('message taken away');

  await wrong();
  await outside.evaluate((button) => {
    button.onclick = () => window.setMail('ana@example.com');
  });
  await outside.click();
  await nothing('filled in by a button');

  // The page finds something else while it sends the form.
  await page.evaluate(() => {
    document.addEventListener(
      'submit',
      () => {
        document.querySelector('#mail').setCustomValidity('That address is taken.');
        window.loudly((form) => form.reportValidity());
      },
      { once: true },
    );
  });
  await save.click();
  await expect(errors).toHaveText(['That address is taken.']);
  await expect(mail).toBeFocused();
  expect(await bubble()).toBe('');
}
async function sentFromOutside(tools) {
  const { page, expect } = tools;
  const both = ['Enter a slug.', 'Enter a headline.'];
  const scene = {
    html: `<form>${fieldOf('slug', 'Slug', both[0])}${fieldOf('headline', 'Headline', both[1])}
      <button>Save</button></form>`,
    jsx: `return <form onSubmit={(event) => event.preventDefault()}>
      ${fieldIn('slug', 'Slug', both[0])}${fieldIn('headline', 'Headline', both[1])}
      <Button type="submit">Save</Button></form>;`,
  };
  const ways = {
    'a button outside': () => {
      document.querySelector('#outside').onclick = () =>
        window.loudly((form) => form.requestSubmit());
    },
    'reportValidity() outside': () => {
      document.querySelector('#outside').onclick = () =>
        window.loudly((form) => form.reportValidity());
    },
    'a script after a wait': () => {
      document.querySelector('#outside').onclick = () =>
        setTimeout(() => window.loudly((form) => form.requestSubmit()), 50);
    },
  };
  for (const [way, script] of Object.entries(ways)) {
    const { outside, errors, bubble } = await openForm(tools, scene, script);
    const slug = page.locator('#slug');
    for (const time of ['first', 'second']) {
      await outside.click();
      await expect(slug, way + ', the ' + time + ' time').toBeFocused();
      await expect(errors).toHaveText(both);
      expect(await bubble(), way + ', the browser adds nothing').toBe('');
    }
    await slug.fill('mine');
    await outside.click();
    await expect(page.locator('#headline')).toBeFocused();
    await expect(errors).toHaveText([both[1]]);
    // The words are the ones of the field, and the control has none that a script gave it.
    await expect
      .poll(() => page.locator('#headline').evaluate((control) => control.validity.customError))
      .toBe(false);
  }

  // A page that asks after every letter and every press, to keep a button in step.
  const { save, outside, errors, bubble } = await openForm(tools, scene, () => {
    const ask = () => document.querySelector('form').checkValidity();
    document.addEventListener('input', ask);
    document.querySelector('#outside').onclick = ask;
  });
  const headline = page.locator('#headline');
  await outside.click();
  await headline.pressSequentially('Storm');
  await expect(headline).toHaveValue('Storm');
  await expect(errors, 'a question shows nothing').toHaveCount(0);
  await save.click();
  await expect(errors).toHaveText([both[0]]);
  await headline.press('End');
  await headline.pressSequentially('s');
  await expect(headline, 'and moves nothing').toBeFocused();
  await outside.focus();
  await outside.click();
  // In Safari a button that is clicked gives the focus away.
  if (engine === 'webkit') await expect(headline).not.toBeFocused();
  else await expect(outside).toBeFocused();
  // A question that is meant to be seen.
  await page.evaluate(() => window.loudly((form) => form.reportValidity()));
  await expect(page.locator('#slug')).toBeFocused();
  expect(await bubble()).toBe('');
}

/** The browser never gets to draw its bubble: not for a person, not for a script. */
async function noBubble(tools) {
  const { page, expect } = tools;
  const words = ['Enter a slug.', 'Name the desk.'];
  const scene = {
    html: `<form>${fieldOf('slug', 'Slug', words[0])}
      <input id="desk" aria-label="Desk" data-fui="input" required data-error="${words[1]}" />
      <button>Save</button></form>`,
    jsx: `return <form onSubmit={(event) => event.preventDefault()}>
      ${fieldIn('slug', 'Slug', words[0])}
      <Input id="desk" aria-label="Desk" required data-error="${words[1]}" />
      <Button type="submit">Save</Button></form>;`,
  };
  const all = words;
  const ways = {
    'a press': ['#slug', all, ({ save }) => save.click()],
    Enter: ['#slug', all, () => page.locator('#slug').press('Enter')],
    'requestSubmit()': ['#slug', all, () => ask((form) => form.requestSubmit())],
    'form.reportValidity()': ['#slug', all, () => ask((form) => form.reportValidity())],
    // One control alone has no words here. showProblem() is there for that.
    'control.reportValidity()': [
      '#outside',
      [],
      () => ask((form) => form.elements.slug.reportValidity()),
    ],
    'a control outside a field': [
      '#outside',
      [],
      () => ask((form) => form.elements.desk.reportValidity()),
    ],
    'checkValidity()': ['#outside', [], () => ask((form) => form.checkValidity())],
  };
  const ask = (run) => page.locator('form').evaluate(run);
  for (const [way, [place, said, run]] of Object.entries(ways)) {
    const opened = await openForm(tools, scene, () => {
      window.asked = [];
      // Last in line, after everything that could have canceled it.
      const note = (event) => setTimeout(() => window.asked.push(event.defaultPrevented));
      window.addEventListener('invalid', note, true);
    });
    const slug = page.locator('#slug');
    // Heard as valid until a person was there, also where the browser says otherwise.
    await expect(slug).toHaveAttribute('aria-invalid', 'false');
    await expect(page.locator('form')).toHaveJSProperty('noValidate', true);
    await opened.outside.focus();
    await run(opened);
    await expect.poll(() => page.evaluate(() => window.asked.length), way).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.asked), way + ' leaves no bubble').not.toContain(false);
    await expect(opened.errors, way).toHaveText(said);
    await expect(page.locator(place), way).toBeFocused();
    await expect(slug).toHaveAttribute('aria-invalid', String(said.length > 0));
  }
}

export default {
  async field(tools) {
    const { page, example, expect } = tools;
    const root = await reveal(page, example, 'checked-before-sending');
    const name = root.getByRole('textbox', { name: 'Byline' });
    const email = root.getByRole('textbox', { name: 'Email' });
    const errors = root.locator('[data-part="error"]');
    const send = root.getByRole('button', { name: 'Send to the desk' });

    for (const control of [name, email])
      await expect(control, 'heard as valid at first').toHaveAttribute('aria-invalid', 'false');
    // Passing through is not a mistake, and a page may ask without showing anything.
    await name.focus();
    await email.focus();
    await root.locator('form').evaluate((form) => form.checkValidity());
    await expect(errors).toHaveCount(0);

    await send.click();
    await expect(errors).toHaveText([
      'Enter the name to print.',
      'Enter an email address for questions.',
    ]);
    await expect(name).toBeFocused();
    await expect(name).toHaveAttribute('aria-invalid', 'true');
    await expect(name).toHaveAccessibleDescription('Enter the name to print.');
    await expect(email, 'the hint stays').toHaveAccessibleDescription(
      'Only the desk sees it. Enter an email address for questions.',
    );

    await page.keyboard.type('Ana Freitas');
    await expect(errors).toHaveCount(1);
    await expect(name).toHaveAttribute('aria-invalid', 'false');
    await expect(name).toHaveAccessibleDescription('');

    // The words follow the rule that is broken now.
    await email.fill('ana');
    await expect(errors).toHaveText(['Enter the full address, like ana@example.com.']);
    await email.fill('ana@example.com');
    await expect(errors).toHaveCount(0);
    await expect(email).toHaveAccessibleDescription('Only the desk sees it.');

    // Leaving a control with a mistake is enough.
    await email.fill('ana@');
    await expect(errors, 'nobody is corrected while typing').toHaveCount(0);
    await email.press('Shift+Tab');
    await expect(errors).toHaveCount(1);
    await expect(name, 'and focus goes where it was sent').toBeFocused();
    await root.locator('form').evaluate((form) => form.reset());
    await expect(errors).toHaveCount(0);

    await name.fill('Ana Freitas');
    await email.fill('ana@example.com');
    await email.press('Enter');
    await expect(root.getByRole('status')).toHaveText('Sent for Ana Freitas.');

    await answersMeet(tools);
    await answersEnd(tools);
    await sentFromOutside(tools);
    await problemsEnd(tools);
    await noBubble(tools);
  },

  async tooltip({ page, mode, example, expect, assert }) {
    const slug = 'names-of-icon-buttons';
    const root = await reveal(page, example, slug);
    const button = (name) => root.getByRole('button', { name, exact: true });
    // It hangs from the body, beside the sample. A sample in HTML has a page of its own.
    const section = page.locator('[data-doc-example="' + slug + '"]');
    const tip = (mode === 'HTML' ? section.frameLocator('iframe') : page).locator(
      '[data-part="tip"]',
    );
    // Measured in the page. A busy machine can take longer to ask than the hint waits.
    await button('Undo').evaluate((element) => {
      const doc = element.ownerDocument;
      const { performance } = doc.defaultView;
      element.addEventListener('pointerover', () => (element.since = performance.now()));
      const opens = ({ target }) => {
        if (target.dataset.part === 'tip') element.waited ??= performance.now() - element.since;
      };
      doc.addEventListener('beforetoggle', opens, { capture: true });
    });
    await button('Undo').hover();
    await expect(tip).toBeVisible();
    const waited = await button('Undo').evaluate((element) => element.waited);
    assert.ok(waited > 350, `the first one waits, and not for ${waited} ms`);
    await expect(tip).toHaveText(/^Undo/);
    await expect(tip.locator('kbd')).toHaveText(/Z$/);
    await expect(tip).not.toHaveAttribute('data-instant');
    await expect(tip, 'the button has the name already').toHaveAttribute('aria-hidden', 'true');

    await button('Copy link').hover();
    await expect(tip).toHaveText('Copy link');
    await expect(tip, 'the next one neither waits nor moves').toHaveAttribute('data-instant');
    const [at] = middle(await tip.boundingBox());
    const [over] = middle(await button('Copy link').boundingBox());
    assert.ok(Math.abs(at - over) <= 1, 'centered on its button');

    await button('Copy link').click();
    await expect(tip, 'a press is the answer').toBeHidden();
    await expect(root.getByRole('status')).toHaveText('The link is copied.');
    await page.keyboard.press('Tab');
    await expect(tip).toHaveText('Archive');
    await page.keyboard.press('Escape');
    await expect(tip).toBeHidden();
  },

  async button({ page, example, assert, expect }) {
    if (!inChromium) return;
    const root = await reveal(page, example, 'size-scale');
    const compact = root.getByRole('button', { name: 'Compact', exact: true });
    const regular = root.getByRole('button', { name: 'Regular', exact: true });
    await useFinger(page);
    // A finger gets 44px. What it sees keeps its proportions.
    await expect.poll(async () => (await regular.boundingBox()).height).toBe(48);
    await expect(regular).toHaveCSS('font-size', '16px');
    assert.equal((await compact.boundingBox()).height, 36);
    await expect(compact).toHaveCSS('font-size', '14px');
    const reached = await compact.evaluate((element) => {
      const { left, width, top, bottom } = element.getBoundingClientRect();
      return [top - 3, bottom + 3].map(
        (y) => document.elementFromPoint(left + width / 2, y) === element,
      );
    });
    assert.deepEqual(reached, [true, true], 'the target reaches past both edges');
  },

  async dropdown({ page, example, expect }) {
    const root = (await reveal(page, example, 'overview')).locator('[data-fui="dropdown"]').first();
    const trigger = root.locator('button[popovertarget]');
    const panel = root.locator('[data-part="panel"]');
    await trigger.click();
    await expect(panel).toBeVisible();
    await expect(panel).not.toHaveAttribute('data-instant');
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(panel, 'a key does not wait for a fade').toHaveAttribute('data-instant');
    await trigger.press('Enter');
    await expect(panel).toBeVisible();
    await expect(panel).toHaveAttribute('data-instant');
  },

  async tabs(tools) {
    const { page, example, expect } = tools;
    const list = (await reveal(page, example, 'overview')).getByRole('tablist').first();
    const tabs = list.getByRole('tab');
    // The mark glides to a click. The arrow keys are there before a glide would be.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await list.evaluate((element) => {
      element.glides = [];
      element.addEventListener('transitionrun', ({ pseudoElement, propertyName }) => {
        if (pseudoElement === '::before') element.glides.push(propertyName);
      });
    });
    const glides = () => list.evaluate((element) => element.glides.splice(0).sort().join(' '));
    await tabs.nth(1).click();
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    // In Firefox the mark is there at once, because an anchor that moves starts no transition.
    if (engine !== 'firefox') {
      await expect(list, 'it has arrived').not.toHaveAttribute('data-glide');
      expect(await glides()).toBe('left right');
    }
    await tabs.nth(1).press('Home');
    await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
    await page.waitForTimeout(100);
    expect(await glides()).toBe('');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const root = example().locator('[data-fui="tabs"]').first();
    await root.evaluate((element) => (element.style.inlineSize = '7rem'));
    await checkWhole(tools, list, false);
    await list.evaluate((element) => element.scrollTo({ left: 999, behavior: 'instant' }));
    await root.evaluate((element) => element.style.removeProperty('inline-size'));
    await checkWhole(tools, list);

    // A form in tabs. The panel in view comes first, and the other opens when it holds the problem.
    const words = ['Enter a slug.', 'Enter a headline.'];
    const tab = (name, on) => `<button type="button" role="tab" id="${name}-tab"
      aria-controls="${name}" aria-selected="${on}">${name}</button>`;
    const panel = (name, off, content) => `<div role="tabpanel" id="${name}"
      aria-labelledby="${name}-tab" ${off}>${content}</div>`;
    const scene = {
      html: `<form><div data-fui="tabs">
          <div role="tablist" aria-label="Parts">${tab('Address', false)}${tab('Text', true)}</div>
          ${panel('Address', 'hidden', fieldOf('slug', 'Slug', words[0]))}
          ${panel('Text', '', fieldOf('headline', 'Headline', words[1]))}
        </div><button>Save</button></form>`,
      jsx: `const [part, setPart] = useState('text');
        return <form><Tabs label="Parts" value={part} onValueChange={setPart} items={[
          { value: 'address', label: 'Address', content: ${fieldIn('slug', 'Slug', words[0])} },
          { value: 'text', label: 'Text', content: ${fieldIn('headline', 'Headline', words[1])} },
        ]} /><Button type="submit">Save</Button></form>;`,
    };
    const outsideToo = () => {
      document.querySelector('#outside').onclick = () =>
        document.querySelector('form').requestSubmit();
    };
    for (const from of ['save', 'outside']) {
      const { errors, [from]: send } = await openForm(tools, scene, outsideToo);
      const headline = page.locator('#headline');
      await send.click();
      await expect(headline, 'the first one that can be seen').toBeFocused();
      await expect(errors).toHaveText([words[1]]);
      await headline.fill('Storm');
      await send.click();
      await expect(page.locator('#slug'), 'its tab opens').toBeFocused();
      await expect(errors).toHaveText([words[0]]);
      await expect(page.getByRole('tab', { name: 'Address' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    }

    // A closed panel is no stop for Tab. A link into it opens its tab, as does the page search.
    const closed = page.locator('[role="tabpanel"][hidden]');
    await expect(closed).toHaveJSProperty('tabIndex', -1);
    await page.evaluate(() => (location.hash = '#headline'));
    const text = page.getByRole('tab', { name: 'Text' });
    await expect(text).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#headline')).toBeInViewport();
    await expect(closed).toHaveCount(1);
    // An app can refuse that one as well.
    await page.evaluate(() => {
      document.addEventListener(
        'fui:before-tab-change',
        (event) => {
          event.preventDefault();
          event.stopPropagation();
        },
        { capture: true },
      );
      location.hash = '#slug';
    });
    await expect(page.locator('#slug')).toBeHidden();
    await expect(text).toHaveAttribute('aria-selected', 'true');
  },

  async accordion(tools) {
    const { page, expect } = tools;
    const words = 'Enter a slug.';
    const { save, errors } = await openForm(tools, {
      html: `<form><details><summary>Address</summary>${fieldOf('slug', 'Slug', words)}</details>
        <button>Save</button></form>`,
      jsx: `return <form><details><summary>Address</summary>${fieldIn('slug', 'Slug', words)}
        </details><Button type="submit">Save</Button></form>;`,
    });
    await save.click();
    await expect(page.locator('details'), 'it opens for its problem').toHaveAttribute('open');
    await expect(page.locator('#slug')).toBeFocused();
    await expect(errors).toHaveText([words]);
  },

  async 'number-input'(tools) {
    const { page, expect } = tools;
    const { save, errors } = await openForm(tools, {
      html: `<form>
        <fieldset data-fui="checkbox-group" data-error-required="Choose a desk.">
          <legend>Desk</legend>
          <label><input type="checkbox" data-fui="checkbox" id="desk" required /> Culture</label>
        </fieldset>
        <label data-fui="settings-row">
          <span><strong>Rights</strong><small>For print.</small></span>
          <input type="checkbox" role="switch" data-fui="switch" id="rights" required
            data-error-required="Turn this on to print it." />
        </label>
        <div data-fui="number-input">
          <input type="number" id="pages" aria-label="Pages" max="8" value="9"
            data-error-max="Eight pages at most." />
          <button type="button" data-part="decrement" aria-label="Decrease"></button>
          <button type="button" data-part="increment" aria-label="Increase"></button>
        </div>
        <button>Save</button>
      </form>`,
      jsx: `return <form>
        <CheckboxGroup data-error-required="Choose a desk.">
          <legend>Desk</legend>
          <label><Checkbox id="desk" required /> Culture</label>
        </CheckboxGroup>
        <SettingsRow>
          <span><strong>Rights</strong><small>For print.</small></span>
          <Switch id="rights" required data-error-required="Turn this on to print it." />
        </SettingsRow>
        <NumberInput id="pages" aria-label="Pages" max={8} defaultValue={9}
          data-error-max="Eight pages at most." />
        <Button type="submit">Save</Button>
      </form>;`,
    });
    // Each says it in its own place, and the words are no part of the name of the switch.
    await save.click();
    const words = ['Choose a desk.', 'Turn this on to print it.', 'Eight pages at most.'];
    await expect(errors).toHaveText(words);
    await expect(page.locator('#desk')).toBeFocused();
    const rights = page.locator('#rights');
    await expect(rights).toHaveAccessibleName('Rights For print.');
    await expect(rights).toHaveAccessibleDescription(words[1]);
    await rights.check();
    await page.locator('#pages').fill('8');
    await expect(errors).toHaveText([words[0]]);
  },

  async checkbox({ page, example, assert }) {
    // On the middle of the capitals beside it, whatever the size of the type.
    const off = await (
      await reveal(page, example, 'overview')
    )
      .locator('[data-fui="checkbox"]')
      .first()
      .evaluate((control) => {
        const line = document.createElement('p');
        control.ownerDocument.body.append(line);
        const kinds = ['checkbox', 'switch', 'radio'];
        const measured = [12, 14, 20].flatMap((size) =>
          kinds.map((kind) => {
            line.style.fontSize = size + 'px';
            line.innerHTML =
              '<input type="checkbox" data-fui="' +
              kind +
              '"><b style="display:inline-block;inline-size:1px"></b> Hx';
            const { top, height } = line.firstChild.getBoundingClientRect();
            const baseline = line.children[1].getBoundingClientRect().bottom;
            return Math.abs(top + height / 2 - (baseline - 0.35 * size));
          }),
        );
        line.remove();
        return Math.max(...measured);
      });
    assert.ok(off < 0.25, 'off by ' + off + 'px');
  },

  async avatar({ page, example, expect, assert }) {
    const root = await reveal(page, example, 'badge-on-the-corner');
    const people = root.locator('[data-fui="avatar"]');
    await expect(people).toHaveCount(4);
    await expect(people.first(), 'the initials stay').toHaveText(/^\s*AF\s*3\s*$/);
    await expect(root.getByRole('img', { name: 'Ana Freitas, 3 new messages' })).toBeVisible();
    // In every size the badge sits on the edge of the circle, whole, and is as wide as it is high.
    const found = await people.evaluateAll((avatars) =>
      ['1.75rem', '2.25rem', '3rem', '6rem'].flatMap((size) =>
        avatars.map((avatar) => {
          avatar.style.setProperty('--fui-avatar-size', size);
          const [face, badge] = [avatar, avatar.querySelector('[data-fui="badge"]')].map((node) =>
            node.getBoundingClientRect(),
          );
          const across = badge.right - badge.height / 2 - (face.left + face.width / 2);
          const up = face.top + face.height / 2 - (badge.top + badge.height / 2);
          const gap = Math.hypot(across, up) - face.width / 2;
          return {
            whole: getComputedStyle(avatar).overflow === 'visible',
            onEdge: avatar.dataset.shape ? badge.top < face.top : Math.abs(gap) < badge.height / 2,
            round: badge.width >= badge.height - 0.5,
          };
        }),
      ),
    );
    for (const one of found) assert.deepEqual(one, { whole: true, onEdge: true, round: true });
  },

  async table({ page, example, assert }) {
    // A row with a button, a badge or a face is as high as a row of words.
    const heights = await (
      await reveal(page, example, 'overview')
    )
      .locator('[data-fui="table"]')
      .first()
      .evaluate((table) => {
        const [row] = table.tBodies[0].rows;
        const cell = row.cells[row.cells.length - 1];
        const measure = (html) => {
          cell.innerHTML = html;
          return Math.round(row.getBoundingClientRect().height);
        };
        return [
          'Words',
          '<span data-fui="badge" data-dot>Draft</span>',
          '<span data-fui="avatar" data-size="sm">AF</span>',
          '<button data-fui="button" data-size="sm">Open</button>',
        ].map(measure);
      });
    assert.equal(new Set(heights).size, 1, 'one height: ' + heights);
  },

  async slider({ page, mode, example, expect, assert }) {
    const root = await reveal(page, example, 'time-of-day');
    const range = root.getByRole('slider', { name: 'Send the newsletter at' });
    const output = root.locator('output');
    // Some engines put a narrow space before the letters.
    await expect(output).toHaveText(/^7:30\sAM$/);
    await expect(range).toHaveAttribute('aria-valuetext', /^7:30\sAM$/);
    await range.press('ArrowRight');
    await expect(output).toHaveText(/^7:45\sAM$/);
    await expect(range).toHaveAttribute('aria-valuetext', /^7:45\sAM$/);
    if (mode === 'React') return;
    // What the page wrote stays until its own code can answer, and the bare number is never seen.
    const texts = await root.evaluate(async (node) => {
      const slider = document.createElement('div');
      slider.innerHTML = `<label for="late">Start</label><output for="late">5:00 AM</output>
        <input id="late" type="range" min="300" max="720" value="300">`;
      const [output, range] = [slider.querySelector('output'), slider.querySelector('input')];
      const seen = [];
      new MutationObserver(() => seen.push(output.textContent)).observe(output, {
        childList: true,
        characterData: true,
        subtree: true,
      });
      slider.dataset.fui = 'slider';
      node.append(slider);
      const next = () => new Promise((resolve) => setTimeout(resolve, 50));
      await next();
      seen.push('started');
      range.value = 315;
      range.dispatchEvent(new Event('input', { bubbles: true }));
      await next();
      slider.remove();
      return seen;
    });
    assert.deepEqual(texts, ['started', '315']);
  },

  async textarea({ page, example, expect, assert }) {
    const field = (await reveal(page, example, 'overview')).locator('textarea').first();
    const accent = await field.evaluate((element) => {
      const probe = document.createElement('i');
      probe.style.color = 'var(--fui-accent)';
      element.after(probe);
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    });
    await expect(field).toHaveCSS('caret-color', accent);
    const drawn = await field.evaluate((element) => ({
      selection: getComputedStyle(element, '::selection').backgroundColor,
      thumb: getComputedStyle(element).scrollbarColor,
    }));
    assert.match(drawn.selection, /0\.13\)$/, 'a tint of the accent');
    assert.notEqual(drawn.thumb, 'auto');
  },
};
