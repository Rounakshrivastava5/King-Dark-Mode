import type { Settings } from '../shared/settings';

// Things that should look like the original: invert them a second time.
// SVG <img>s are left out on purpose: they're usually dark icons/logos
// that only stay visible on a dark page if they get inverted with it.
const MEDIA = [
  'img:not([src*=".svg"])',
  'video',
  'canvas',
  'embed',
  'object',
  'iframe[src*="youtube.com"]',
  'iframe[src*="youtube-nocookie.com"]',
  'iframe[src*="player.vimeo.com"]',
  'iframe[src*="google.com/maps"]',
  '[style*="background-image: url"]',
  '[style*="background-image:url"]',
  '[style*="background: url"]',
  '[style*="background:url"]',
].join(',\n');

const REVERT = 'invert(1) hue-rotate(180deg)';

export function buildCss(s: Settings): string {
  const filter = [
    REVERT,
    s.brightness !== 100 && `brightness(${s.brightness / 100})`,
    s.contrast !== 100 && `contrast(${s.contrast / 100})`,
    s.sepia !== 0 && `sepia(${s.sepia / 100})`,
    s.grayscale !== 0 && `grayscale(${s.grayscale / 100})`,
  ]
    .filter(Boolean)
    .join(' ');

  return `
/* King Dark Mode */
html {
  filter: ${filter} !important;
  color-scheme: light !important;
}
/* Pages with a transparent root get a white base, which inverts to black.
   :where() has zero specificity, so any background the site sets wins. */
:where(html) {
  background-color: #fff;
}
${MEDIA} {
  filter: ${REVERT} !important;
}
/* Media nested inside already-reverted media must not flip back again. */
:is(${MEDIA}) :is(${MEDIA}) {
  filter: none !important;
}
`;
}
