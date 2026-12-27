import { desk, save } from '../data.js';
import { find, submit, say, start } from '../folio.js';

const form = find('#settings');
find('#publication-name').value = desk.name;
form.elements.stage.value = desk.status;
form.elements.cover.checked = desk.requireCover;
submit(form, (data) => {
  const name = data.get('publication-name').trim();
  if (!name) return 'Enter a publication name.';
  const error = save((next) => {
    next.name = name;
    next.status = data.get('stage');
    next.requireCover = data.has('cover');
  });
  if (error) return error;
  find('#publication').textContent = desk.name;
  say('Settings saved');
});
start();
