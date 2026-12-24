/*
  A tile of a glaze: its color, a little light from above, and darker at the foot, where glaze gathers
  when it melts. The large one has the fine specks of the clay as well.
*/
import { glazes } from './data.js';

/** The address of a picture. */
export function tile(glaze, { large } = {}) {
  const [color, shade] = glazes[glaze] ?? glazes.Salt;
  const all = 'width="240" height="240"';
  const specks = `<filter id="b"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .16 0 0 0 0 .12 0 0 0 0 .1 0 0 0 7 -4.7"/></filter><rect ${all} filter="url(#b)" opacity=".28"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" ${all}><linearGradient id="a" x2=".25" y2="1"><stop stop-color="#fff" stop-opacity=".2"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="${shade}" stop-opacity="0"/><stop offset="1" stop-color="${shade}" stop-opacity=".85"/></linearGradient><rect ${all} fill="${color}"/><rect ${all} fill="url(#a)"/>${large ? specks : ''}</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
