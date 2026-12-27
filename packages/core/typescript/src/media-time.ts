/** A position in a clip. Short ones read 0:09, longer ones 1:02:09. */
export function mediaTime(seconds: number) {
  const time = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const minutes = Math.floor(time / 60);
  const two = (n: number) => String(n).padStart(2, '0');
  return (
    (minutes < 60 ? minutes : Math.floor(minutes / 60) + ':' + two(minutes % 60)) +
    ':' +
    two(time % 60)
  );
}
