/*
  index.html links the stylesheets and paints with them. Only then is the script asked for, so on a
  slow line the two do not share it and the headline does not wait for the larger one. What the page
  in the address needs is asked for along with the script, not after it. Nothing is imported here in
  the usual way: that would be loaded before the first paint.
*/
import('./pages').then(({ currentRoute, fetchPage }) => fetchPage(currentRoute())).catch(() => {});
import('./main').catch(() => {
  // The header and the headline stay. A page that is not the overview has nothing else to show.
  if (document.querySelector('.still[data-front]')) delete document.documentElement.dataset.start;
  const note = document.createElement('div');
  note.className = 'page-intro not-loaded';
  note.setAttribute('role', 'alert');
  const text = document.createElement('p');
  text.textContent =
    'The rest of this page did not load. Check your connection, then reload the page.';
  const reload = document.createElement('button');
  reload.type = 'button';
  reload.dataset.fui = 'button';
  reload.textContent = 'Reload';
  reload.addEventListener('click', () => location.reload());
  note.append(text, reload);
  document.querySelector('.still .page-width')?.append(note);
});
