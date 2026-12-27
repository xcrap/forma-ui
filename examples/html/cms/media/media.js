import { desk, save, articlesUsing } from '../data.js';
import { find, copy, picture, submit, edit, say, start } from '../folio.js';

const dialog = find('#asset');
const form = find('form', dialog);
const file = find('#file');
const remove = find('#remove');
const preview = find('#preview');
let image;

function draw() {
  find('#photos').replaceChildren(
    ...desk.photos.map((photo) => {
      const figure = copy('#photo');
      picture(find('img', figure), photo);
      find('strong', figure).textContent = photo.name;
      const n = articlesUsing(photo.id).length;
      find('p', figure).textContent = n === 1 ? '1 article' : n + ' articles';
      const button = find('button', figure);
      button.dataset.id = photo.id;
      button.setAttribute('aria-label', 'Edit ' + photo.name);
      return figure;
    }),
  );
}

edit(dialog, (id) => {
  image = desk.photos.find((p) => p.id === id);
  find('#asset-heading').textContent = image ? 'Edit image' : 'Add image';
  find('#upload').hidden = !!image;
  file.disabled = !!image;
  preview.hidden = !image;
  if (image) picture(preview, image);
  find('#image-name').value = image?.name ?? '';
  find('#alt').value = image?.alt ?? '';
  remove.hidden = !image?.image;
});
file.addEventListener('change', () => {
  if (file.files.length && !find('#image-name').value)
    find('#image-name').value = file.files[0].name.replace(/\.[^.]+$/, '').slice(0, 60);
});
remove.onclick = () => {
  const id = image.id;
  const error = articlesUsing(id).length
    ? 'Remove this cover from its articles first.'
    : save((next) => {
        next.photos = next.photos.filter((p) => p.id !== id);
      });
  if (error) {
    find('[role="alert"]', form).textContent = error;
    return;
  }
  dialog.close();
  draw();
  find('button[data-dialog-open="asset"]').focus();
  say('Image removed');
};

async function readFile(file) {
  const value = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  const photo = new Image();
  photo.src = value;
  await photo.decode();
  return value;
}
submit(form, async (data) => {
  const name = data.get('image-name').trim();
  const alt = data.get('alt').trim();
  if (!name || !alt) return 'Give the image a name and a description.';
  const current = image;
  const photo = { ...current, id: current?.id ?? crypto.randomUUID(), name, alt };
  if (!current) {
    const selected = file.files[0];
    if (
      !selected?.size ||
      !['image/png', 'image/jpeg', 'image/webp'].includes(selected.type) ||
      selected.size > 1000000
    )
      return 'Choose a JPEG, PNG or WebP image up to 1 MB.';
    try {
      photo.image = await readFile(selected);
    } catch {
      return 'This image could not be opened. Try another file.';
    }
    if (!dialog.open || image !== current || selected !== file.files[0]) return;
  }
  const error = save((next) => {
    if (current) next.photos[next.photos.findIndex((p) => p.id === photo.id)] = photo;
    else next.photos.unshift(photo);
  });
  if (error) return error;
  dialog.close();
  draw();
  find('button[data-id="' + photo.id + '"]').focus();
  say('Image saved');
});
draw();
start();
