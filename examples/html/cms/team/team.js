import { desk, save } from '../data.js';
import { find, copy, submit, edit, say, start } from '../folio.js';

const dialog = find('#member');
const form = find('form', dialog);
const assigned = (id) => desk.articles.filter((a) => a.author === id);
let member;

function draw() {
  find('tbody').replaceChildren(
    ...desk.team.map((person) => {
      const row = copy('#person').rows[0];
      find('[data-fui="avatar"]', row).textContent = person.name
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0])
        .join('')
        .toUpperCase();
      find('strong', row).textContent = person.name;
      find('small', row).textContent = person.email;
      find('[data-fui="badge"]', row).textContent = person.role;
      row.cells[2].textContent = assigned(person.id).length;
      const button = find('button', row);
      button.dataset.id = person.id;
      button.setAttribute('aria-label', 'Edit ' + person.name);
      return row;
    }),
  );
}
edit(dialog, (id) => {
  member = desk.team.find((p) => p.id === id);
  find('#member-heading').textContent = member ? 'Edit member' : 'Add member';
  find('#person-name').value = member?.name ?? '';
  find('#email').value = member?.email ?? '';
  form.elements.role.value = member?.role ?? 'Reader';
});
submit(form, (data) => {
  const name = data.get('person-name').trim();
  const email = data.get('email').trim();
  const role = data.get('role');
  const id = member?.id ?? crypto.randomUUID();
  if (!name) return 'Enter a name.';
  if (desk.team.some((p) => p.id !== id && p.email.toLowerCase() === email.toLowerCase()))
    return 'This email is already in the team.';
  if (role !== 'Editor' && !desk.team.some((p) => p.id !== id && p.role === 'Editor'))
    return 'Keep at least one editor on the team.';
  if (role === 'Reader' && assigned(id).length)
    return 'Reassign this member’s articles before making them a reader.';
  if (role === 'Writer' && assigned(id).some((a) => a.status === 'Published'))
    return 'Reassign this member’s published articles before making them a writer.';
  const error = save((next) => {
    const person = { id, name, email, role };
    if (member) next.team[next.team.findIndex((p) => p.id === id)] = person;
    else next.team.push(person);
  });
  if (error) return error;
  dialog.close();
  draw();
  find('button[data-id="' + id + '"]').focus();
  say('Member saved');
});
draw();
start();
