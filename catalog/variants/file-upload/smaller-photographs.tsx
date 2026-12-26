import { FileUpload } from 'formafui/react';

/** A photograph as WebP, at most 2400 pixels long. A small file stays as it is. */
async function toWebp(file: File) {
  if (file.size < 300_000) return;
  // Turned the way the camera was held.
  const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const { width, height } = picture;
  if (Math.min(width, height) < 400) throw new Error(`${file.name} is too small to print.`);
  const scale = Math.min(1, 2400 / Math.max(width, height));
  const canvas = new OffscreenCanvas(Math.round(width * scale), Math.round(height * scale));
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  // Safari cannot write WebP, so there a JPEG stays one.
  for (const type of ['image/webp', file.type]) {
    const blob = await canvas.convertToBlob({ type, quality: 0.82 });
    if (blob.type !== type) continue;
    // Some pictures do not get smaller.
    if (blob.size >= file.size) return;
    const name = type === file.type ? file.name : file.name.replace(/\.\w+$/, '') + '.webp';
    return new File([blob], name, { type, lastModified: file.lastModified });
  }
}

export default function Example() {
  return (
    <FileUpload
      id="smaller-photographs-files"
      label="Photographs for the story"
      name="photos"
      multiple
      previewImages
      transform={toWebp}
      accept="image/jpeg,image/png,image/webp"
      dropLabel="Add photographs"
      hint="Large ones are made smaller before they are sent."
    />
  );
}
