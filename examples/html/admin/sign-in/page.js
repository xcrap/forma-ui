import { find } from '../admin.js';

const [password, code] = [find('#password'), find('#code')];
function step(from, to, focus) {
  from.hidden = true;
  to.hidden = false;
  focus.focus();
}
password.addEventListener('submit', (event) => {
  event.preventDefault();
  find('#where').textContent = password.elements.email.value;
  step(password, code, find('#digits'));
});
find('#back').addEventListener('click', () => step(code, password, find('#email')));
code.addEventListener('submit', (event) => {
  event.preventDefault();
  const button = find('[type="submit"]', code);
  button.setAttribute('aria-busy', 'true');
  button.setAttribute('aria-disabled', 'true');
  // As long as a server would take.
  setTimeout(() => (location.href = '../'), 500);
});
