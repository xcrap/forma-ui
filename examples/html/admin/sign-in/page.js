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
// The button stays busy until the next page is here, which takes as long as a server would.
code.addEventListener('fui:action', (event) =>
  event.detail.waitUntil(new Promise(() => setTimeout(() => (location.href = '../'), 500))),
);
