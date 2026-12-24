/*
  The stylesheets come first, and index.html paints with them. Only then is the script asked for,
  so on a slow line the two do not share it and the headline does not wait for the larger one.
  The order of these files is the order of the cascade.
*/
import '@forma-ui/core/styles.css';
import './styles/documentation.css';
import './styles/shell.css';
import './styles/gallery.css';
import './styles/pages.css';
import './styles/theme-editor.css';
import './styles/marked-up.css';
import './styles/showcase.css';

import('./main').catch(() => {
  // The header and the headline stay. A page that is not the overview has nothing else to show.
  delete document.documentElement.dataset.start;
  const note = document.createElement('div');
  note.className = 'page-intro not-loaded';
  note.setAttribute('role', 'alert');
  const text = document.createElement('p');
  text.textContent =
    'The rest of this page did not load. Check your connection, then reload the page.';
  const reload = document.createElement('button');
  reload.type = 'button';
  reload.dataset.ui = 'button';
  reload.textContent = 'Reload';
  reload.addEventListener('click', () => location.reload());
  note.append(text, reload);
  document.querySelector('.still .page-width')?.append(note);
});
