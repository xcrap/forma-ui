import type { Media } from './library';

// These stay small enough for a grid. Originals keep their exact bytes and
// are opened separately, including when a browser can't decode a preview.
function thumbnail(source: HTMLVideoElement | HTMLImageElement) {
  const width = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const height = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  if (!width || !height) throw Error('Preview unavailable.');
  const scale = Math.min(1, 640 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/webp', 0.82);
}

function poster(src: string) {
  return new Promise<NonNullable<Media['poster']>>((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    const timer = setTimeout(fail, 8000);
    function cleanup() {
      clearTimeout(timer);
      video.onerror = video.onloadedmetadata = video.onseeked = null;
      video.removeAttribute('src');
      video.load();
    }
    function fail() {
      cleanup();
      reject();
    }
    video.onerror = fail;
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(0.1, video.duration / 2) || 0;
    };
    video.onseeked = () => {
      try {
        resolve({ src: thumbnail(video), duration: Math.round(video.duration) });
      } catch (e) {
        reject(e);
      } finally {
        cleanup();
      }
    };
    video.src = src;
  });
}

export async function preview(id: string, file: File): Promise<Media> {
  const media = { id, name: file.name, mime: file.type, size: file.size, src: '' };
  const src = URL.createObjectURL(file);
  try {
    if (file.type.startsWith('video/')) {
      const still = await poster(src);
      return { ...media, src: still.src, poster: still };
    }
    const image = new Image();
    image.src = src;
    await image.decode();
    return { ...media, src: thumbnail(image) };
  } catch {
    return media;
  } finally {
    URL.revokeObjectURL(src);
  }
}
