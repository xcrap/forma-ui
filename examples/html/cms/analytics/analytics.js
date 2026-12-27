import { desk, authorOf } from '../data.js';
import { find, copy, count, start } from '../folio.js';

// Split each article’s sample traffic over the past month, preserving its total.
const traffic = [
  15, 21, 30, 22, 32, 28, 21, 23, 41, 20, 19, 25, 32, 27, 36, 32, 37, 48, 38, 44, 36, 34, 41, 58,
  50, 45, 57, 51, 60, 66,
];
const sum = (items) => items.reduce((a, b) => a + b, 0);
const weightTotal = sum(traffic);
const days = traffic.map((_, i) => {
  const day = new Date();
  day.setDate(day.getDate() - traffic.length + i + 1);
  return day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
});
const published = desk.articles.filter((a) => a.status === 'Published');
function draw() {
  const period = parseInt(find('[name="period"]:checked').value, 10);
  const chart = copy('#series');
  const body = find('#best tbody');
  body.replaceChildren();
  const selected = published.toSorted((a, b) => b.readers - a.readers);
  const totals = Array(period).fill(0);
  for (const article of selected) {
    let acc = 0;
    const readings = traffic
      .map((weight) => {
        const before = acc;
        acc += weight;
        return (
          Math.round((article.readers * acc) / weightTotal) -
          Math.round((article.readers * before) / weightTotal)
        );
      })
      .slice(-period);
    readings.forEach((value, i) => (totals[i] += value));
    const row = body.insertRow();
    const title = row.appendChild(document.createElement('th'));
    title.scope = 'row';
    title.textContent = article.title;
    const author = row.insertCell();
    author.className = 'author';
    author.textContent = authorOf(article).name;
    const views = row.insertCell();
    views.className = 'amount';
    views.dataset.label = 'Reads';
    views.dataset.numeric = '';
    views.textContent = count(sum(readings));
  }
  totals.forEach((value, i) => {
    const row = find('tbody', chart).insertRow();
    const date = row.appendChild(document.createElement('th'));
    date.scope = 'row';
    date.textContent = days.at(i - period);
    const views = row.insertCell();
    views.dataset.numeric = '';
    views.textContent = value;
  });
  find('#chart').replaceChildren(chart);
  find('#reads').textContent = count(sum(totals));
  find('#published').textContent = count(published.length);
  find('#waiting').textContent = count(desk.articles.filter((a) => a.status === 'Review').length);
}
for (const button of document.getElementsByName('period')) button.onchange = draw;
draw();
start();
