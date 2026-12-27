/** A small, silent still from a local clip. Never leave a player in the grid. */
async function still(doc: Document, file: File, signal: AbortSignal) {
  const video = doc.createElement('video');
  const url = URL.createObjectURL(file);
  const once = (type: 'loadedmetadata' | 'seeked') =>
    new Promise<void>((ready, fail) => {
      video.addEventListener(type, () => ready(), { once: true });
      video.addEventListener('error', fail, { once: true });
      signal.addEventListener('abort', fail, { once: true });
    });
  try {
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    const known = once('loadedmetadata');
    video.src = url;
    await known;
    const { videoWidth, videoHeight, duration } = video;
    if (!videoWidth || !videoHeight) return;
    const frame = once('seeked');
    video.currentTime = Number.isFinite(duration) ? Math.min(1, duration / 10) : 0.1;
    await frame;
    const canvas = doc.createElement('canvas');
    const scale = Math.min(1, 480 / Math.max(videoWidth, videoHeight));
    canvas.width = Math.max(1, Math.round(videoWidth * scale));
    canvas.height = Math.max(1, Math.round(videoHeight * scale));
    const pixels = canvas.getContext('2d');
    if (!pixels) return;
    pixels.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.82));
    return blob && { blob, duration };
  } finally {
    URL.revokeObjectURL(url);
    video.removeAttribute('src');
    video.load();
  }
}

/** At most two decoders per field, including when a folder is dropped at once. */
export function videoStills(doc: Document) {
  const queue: (() => void)[] = [];
  let active = 0;
  return (
    file: File,
    signal: AbortSignal,
    show: (image: Blob, seconds: number) => Promise<void>,
  ) => {
    const cancel = () => {
      const index = queue.indexOf(run);
      if (index >= 0) queue.splice(index, 1);
    };
    const run = async () => {
      signal.removeEventListener('abort', cancel);
      active++;
      try {
        const stop = AbortSignal.any([signal, AbortSignal.timeout(8000)]);
        const result = await still(doc, file, stop);
        if (result && !stop.aborted) await show(result.blob, result.duration);
      } catch {
        // An unknown codec, an unreadable clip or a cancelled preview leaves the file itself alone.
      } finally {
        active--;
        queue.shift()?.();
      }
    };
    if (active < 2) void run();
    else {
      queue.push(run);
      signal.addEventListener('abort', cancel, { once: true });
    }
  };
}
