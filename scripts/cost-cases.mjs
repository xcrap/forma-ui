import assert from 'node:assert/strict';

/*
  How many elements Chrome styles again after a small change. It keeps one list of what may change
  for all rules that ask `:has()` of a parent, one for all `:nth-…( of …)` and one for all brothers.
  A single rule that ends in something without a name (`> *`, `:disabled`, `:not(…)`) makes such a
  list mean "everything inside", also on a page that has nothing to do with the rule. The numbers do
  not depend on how fast the machine is.
*/
const rows = 100;
const row = (index) =>
  `<tr><td><input type="checkbox" aria-label="Row ${index}" data-fui="checkbox"></td>
    <th scope="row">Row ${index}</th><td>Open</td>
    <td data-part="actions"><button data-fui="button">Edit</button></td></tr>`;
const table = `<table data-fui="table"><thead><tr><td></td><th scope="col">Name</th>
  <th scope="col">State</th><td></td></tr></thead>
  <tbody>${Array.from({ length: rows }, (_, index) => row(index)).join('')}</tbody></table>`;
const scroll = `<div data-fui="table-scroll">${table}</div>`;
const places = {
  'on its own': scroll,
  'with a fixed head': `<div data-fui="table-scroll" data-sticky="head">${table}</div>`,
  'with a fixed column': `<div data-fui="table-scroll" data-sticky="both">${table}</div>`,
  'in tabs': `<div data-fui="tabs"><div role="tablist" aria-label="Views">
    <button role="tab" aria-selected="true" aria-controls="all" id="tab">All</button></div>
    <div role="tabpanel" id="all" aria-labelledby="tab">${scroll}</div></div>`,
  'in an accordion': `<div data-fui="accordion"><details open><summary>Orders</summary>
    <div>${scroll}</div></details></div>`,
  'in a dialog': `<dialog open data-fui="dialog"><h2>Orders</h2>${scroll}</dialog>`,
  // The controls in a card are asked for again, because they lie above its link. Not the cells.
  'in a card': `<article data-fui="card">${scroll}</article>`,
};
const changes = {
  'a new text': (body) => (body.rows[9].cells[2].textContent = 'Late'),
  'a chosen row': (body) => body.rows[7].setAttribute('aria-selected', 'true'),
  'a new last row': (body) => body.append(body.rows[5].cloneNode(true)),
  'a hidden row': (body) => (body.rows[20].hidden = true),
  'a class on the body': () => document.body.classList.add('any'),
  'rows on their way': (body) => body.parentElement.setAttribute('aria-busy', 'true'),
};

export async function checkRestyles(browser, url) {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(url + 'examples/html/');
  const slow = [];
  for (const [place, body] of Object.entries(places)) {
    await page.setContent(
      `<!doctype html><html lang="en" data-fui="page"><head>
        <link rel="stylesheet" href="/forma/styles/index.css"></head><body>${body}</body></html>`,
      { waitUntil: 'load' },
    );
    const most = place === 'in a card' ? rows * 9 : rows * 3;
    const counts = await count(page);
    for (const [change, elements] of Object.entries(counts))
      if (elements > most) slow.push(`${change}, table ${place}: ${elements}`);
    assert.ok(counts['a new last row'] > 0, 'the count works, table ' + place);
  }
  assert.deepEqual(slow, [], 'Chrome styles too much again');
  await context.close();
}

async function count(page) {
  const client = await page.context().newCDPSession(page);
  const events = [];
  client.on('Tracing.dataCollected', ({ value }) => events.push(...value));
  await client.send('Tracing.start', {
    transferMode: 'ReportEvents',
    categories: 'devtools.timeline,blink.user_timing',
  });
  for (const [name, change] of Object.entries(changes))
    await page.evaluate(
      ([name, change]) => {
        document.body.getBoundingClientRect();
        performance.mark('start ' + name);
        (0, eval)('(' + change + ')')(document.querySelector('tbody'));
        document.body.getBoundingClientRect();
        performance.mark('end');
      },
      [name, String(change)],
    );
  const done = new Promise((resolve) => client.once('Tracing.tracingComplete', resolve));
  await client.send('Tracing.end');
  await done;
  await client.detach();
  const counts = Object.fromEntries(Object.keys(changes).map((name) => [name, 0]));
  let now;
  for (const { name, args } of events.sort((a, b) => a.ts - b.ts))
    if (name.startsWith('start ')) now = name.slice(6);
    else if (name === 'end') now = undefined;
    else if (now && name === 'UpdateLayoutTree') counts[now] += args.elementCount;
  return counts;
}
