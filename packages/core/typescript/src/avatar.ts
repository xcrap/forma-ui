/** A picture that cannot be shown makes way for the initials under it. */
export function enhanceAvatarPicture(image: HTMLImageElement) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const mark = (broken: boolean) => image.toggleAttribute('data-broken', broken);
  image.addEventListener('error', () => mark(true), { signal });
  image.addEventListener('load', () => mark(false), { signal });
  // It may have failed before this script ran.
  if (image.currentSrc && image.complete && !image.naturalWidth) mark(true);
  return () => {
    listeners.abort();
    mark(false);
  };
}
