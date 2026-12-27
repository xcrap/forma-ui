import { glyph } from '../advanced-forms/shared.js';
import { enhanceSlider } from '../essentials/slider.js';
import { made } from '../enhance.js';
import { mediaTime } from '../media-time.js';

type Labels = (name: string, values?: Record<string, string | number>) => string;

interface PlaybackOptions {
  dialog: HTMLDialogElement;
  frame: HTMLElement;
  link: HTMLAnchorElement;
  name: string;
  time: number;
  say: Labels;
  control: (name: string, icon: string) => HTMLButtonElement;
  measure: (width: number, height: number) => void;
  fail: () => void;
}

/** Only the open slide has a player. Its controls are outside the surface that takes swipes. */
export function playback({
  dialog,
  frame,
  link,
  name,
  time,
  say,
  control,
  measure,
  fail,
}: PlaybackOptions) {
  const doc = dialog.ownerDocument;
  const win = doc.defaultView!;
  const life = new AbortController();
  const { signal } = life;
  const video = doc.createElement('video');
  video.playsInline = true;
  video.preload = 'metadata';
  video.setAttribute('aria-label', name);
  const poster = frame.querySelector('img');
  if (poster) {
    video.poster = poster.src;
    poster.setAttribute('aria-hidden', 'true');
  }

  const bar = made(doc.createElement('div'));
  bar.dataset.part = 'playback';
  bar.dir = 'ltr';
  const play = control('play', 'play');
  const elapsed = doc.createElement('span');
  const duration = doc.createElement('span');
  elapsed.setAttribute('aria-hidden', 'true');
  duration.setAttribute('aria-hidden', 'true');
  const slider = made(doc.createElement('div'));
  slider.dataset.fui = 'slider';
  slider.dataset.size = 'sm';
  const seek = doc.createElement('input');
  Object.assign(seek, { type: 'range', min: '0', max: '0', step: 'any', disabled: true });
  seek.setAttribute('aria-label', say('seekLabel'));
  slider.append(seek);
  const mute = control('mute', 'volume-2');
  bar.append(play, elapsed, slider, duration, mute);

  // Copy only caption and subtitle tracks. A template stays inert until this clip is opened.
  const media = link.querySelector<HTMLTemplateElement>('template[data-part="media"]');
  if (media) {
    for (const item of media.content.querySelectorAll<HTMLTrackElement>('track[src]')) {
      if (item.kind !== 'captions' && item.kind !== 'subtitles') continue;
      const track = doc.createElement('track');
      Object.assign(track, { kind: item.kind, label: item.label, srclang: item.srclang });
      track.src = item.getAttribute('src')!;
      video.append(track);
    }
  }
  const tracks = Array.from(video.textTracks);
  if (tracks.length) {
    const captions = control('captions', 'captions');
    const sync = () => {
      const shown = tracks.find((track) => track.mode === 'showing');
      captions.setAttribute('aria-pressed', String(!!shown));
      captions.setAttribute(
        'aria-label',
        [say('captionsLabel'), shown?.label || shown?.language].filter(Boolean).join(', '),
      );
    };
    captions.onclick = () => {
      const next = tracks.findIndex((track) => track.mode === 'showing') + 1;
      tracks.forEach((track, at) => (track.mode = at === next ? 'showing' : 'disabled'));
      sync();
    };
    video.textTracks.addEventListener('change', sync, { signal });
    sync();
    bar.append(captions);
  }

  // The range keeps its own keys and focus. A tick of the clock never seeks the file again.
  const clock = () => {
    const now = mediaTime(video.currentTime);
    const total = mediaTime(video.duration);
    if (elapsed.textContent !== now) elapsed.textContent = now;
    if (duration.textContent !== total) duration.textContent = total;
    seek.setAttribute('aria-valuetext', say('timeLabel', { now, total }));
    seek.value = String(video.currentTime);
    seek.defaultValue = seek.value;
  };
  seek.oninput = () => {
    video.currentTime = seek.valueAsNumber;
    clock();
  };
  seek.onkeydown = (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const step = video.duration > 60 ? 5 : 1;
    const change = ['ArrowLeft', 'ArrowDown'].includes(event.key) ? -step : step;
    video.currentTime = Math.min(video.duration, Math.max(0, video.currentTime + change));
    clock();
  };
  video.ondurationchange = () => {
    const known = Number.isFinite(video.duration) && video.duration > 0;
    seek.max = known ? String(video.duration) : '0';
    seek.disabled = !known;
    clock();
  };
  video.onloadedmetadata = () => {
    if (time && video.paused && time < video.duration) video.currentTime = time;
    if (video.videoWidth && video.videoHeight) measure(video.videoWidth, video.videoHeight);
  };
  video.ontimeupdate = clock;
  clock();
  const dispose = enhanceSlider(slider);

  let timer = 0;
  function reveal() {
    win.clearTimeout(timer);
    delete bar.dataset.idle;
    if (!video.paused) timer = win.setTimeout(() => (bar.dataset.idle = ''), 2500);
  }
  dialog.addEventListener(
    'pointermove',
    ({ pointerType }) => {
      if (pointerType === 'mouse') reveal();
    },
    { signal },
  );
  const button = (node: HTMLButtonElement, label: string, icon: string) => {
    node.setAttribute('aria-label', say(label));
    node.replaceChildren(glyph(doc, icon));
  };
  const change = () => {
    button(play, video.paused ? 'playLabel' : 'pauseLabel', video.paused ? 'play' : 'pause');
    reveal();
  };
  video.onplay = video.onpause = change;
  video.onvolumechange = () =>
    button(mute, video.muted ? 'unmuteLabel' : 'muteLabel', video.muted ? 'volume-x' : 'volume-2');
  function toggle(touch = false) {
    if (touch && win.getComputedStyle(bar).opacity === '0') return reveal();
    if (!video.paused) return video.pause();
    // Closing or stepping away interrupts a pending play. A blocked request can be tried again.
    video.play().catch(() => {
      if (!signal.aborted && video.error) fail();
    });
  }
  play.onclick = () => toggle();
  mute.onclick = () => (video.muted = !video.muted);
  video.onerror = () => {
    if (!signal.aborted) fail();
  };
  frame.append(video);
  dialog.append(bar);
  video.src = link.href;
  return {
    bar,
    toggle,
    mute: () => mute.click(),
    pause: () => video.pause(),
    destroy() {
      const position = video.currentTime;
      life.abort();
      win.clearTimeout(timer);
      dispose();
      if (bar.matches(':focus-within') && dialog.open) dialog.focus({ preventScroll: true });
      bar.remove();
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.remove();
      return position;
    },
  };
}
