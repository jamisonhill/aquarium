// Monoline icons in the SF Symbols style. The web can't embed Apple's SF
// Symbols font, so each glyph here is redrawn after its SF Symbols
// counterpart (named in the comment beside it): thin rounded strokes on a
// 24×24 grid, colored by `currentColor` so icons follow the button's text
// color (dim, accent, danger, hover) exactly like the label beside them.

import type { ReactNode } from 'react';

// Shared stroke style. Round caps and joins are what make SF Symbols read
// as soft and friendly rather than technical.
const STROKE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

// Each icon is just the SVG children for a 24×24 viewBox.
const ICONS = {
  // fish
  fish: (
    <>
      <path d="M7 12c2.4-3.6 5.1-5.2 8-5.2 2.8 0 4.8 1.8 6 5.2-1.2 3.4-3.2 5.2-6 5.2-2.9 0-5.6-1.6-8-5.2Z" />
      <path d="M7 12 2.5 8.2v7.6Z" />
      <circle cx="17.4" cy="10.9" r="0.95" fill="currentColor" stroke="none" />
    </>
  ),
  // xmark
  xmark: <path d="M6 6l12 12M18 6 6 18" />,
  // leaf
  leaf: (
    <>
      <path d="M5 19c0-8 5.5-13.5 14-14-0.5 8.5-6 14-14 14Z" />
      <path d="M5 19 13 11" />
    </>
  ),
  // water.waves
  waves: (
    <>
      <path d="M3 8c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0" />
      <path d="M3 12.5c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0" />
      <path d="M3 17c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0" />
    </>
  ),
  // sun.max
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
    </>
  ),
  // sun.horizon
  sunHorizon: (
    <>
      <path d="M7.5 16a4.5 4.5 0 0 1 9 0" />
      <path d="M3 16h18M6 20h12M12 6.5v2.2M4.6 9.6l1.6 1.4M19.4 9.6l-1.6 1.4" />
    </>
  ),
  // lightbulb
  lightbulb: (
    <>
      <path d="M9 17.5h6M10 21h4" />
      <path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V17.5h5.2V15.8c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z" />
    </>
  ),
  // drop
  drop: <path d="M12 3.2C9 7.2 6.5 10.4 6.5 14a5.5 5.5 0 0 0 11 0c0-3.6-2.5-6.8-5.5-10.8Z" />,
  // moon
  moon: <path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1Z" />,
  // dice
  dice: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <circle cx="8.6" cy="8.6" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15.4" cy="8.6" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="8.6" cy="15.4" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="15.4" cy="15.4" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  // trash
  trash: (
    <>
      <path d="M4 6.5h16M9.5 6.5V4.8c0-.7.5-1.3 1.2-1.3h2.6c.7 0 1.2.6 1.2 1.3v1.7" />
      <path d="M6 6.5l.9 12.6c.1 1 .9 1.9 2 1.9h6.2c1.1 0 1.9-.9 2-1.9L18 6.5M10 10.5v6.5M14 10.5v6.5" />
    </>
  ),
  // link
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3.2-3.2a4 4 0 0 0-5.7-5.7l-1.4 1.4" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3.2 3.2a4 4 0 0 0 5.7 5.7l1.4-1.4" />
    </>
  ),
  // speaker.wave.2
  speaker: (
    <>
      <path d="M4 9.5h3.2L12 5.2v13.6l-4.8-4.3H4z" />
      <path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.3 6.6a7.6 7.6 0 0 1 0 10.8" />
    </>
  ),
  // speaker.slash
  speakerSlash: (
    <>
      <path d="M4 9.5h3.2L12 5.2v13.6l-4.8-4.3H4z" />
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    </>
  ),
  // music.note
  music: (
    <>
      <path d="M9.5 17.5V5.5l10-2v11.5" />
      <circle cx="7" cy="17.5" r="2.5" />
      <circle cx="17" cy="15" r="2.5" />
    </>
  ),
  // tortoise
  tortoise: (
    <>
      <path d="M3 15.5h14c0-4.4-3.1-7.5-7-7.5s-7 3.1-7 7.5Z" />
      <path d="M17 15.5h1.8a2.2 2.2 0 0 0 0-4.4H17.6" />
      <path d="M6.5 15.5v2.5M13.5 15.5v2.5" />
    </>
  ),
  // chart.xyaxis.line
  chart: (
    <>
      <path d="M4 4v16h16" />
      <path d="M7.5 15l3.5-4.5 3 2.5 5-6.5" />
    </>
  ),
  // eye
  eye: (
    <>
      <path d="M2.5 12C4.6 7.8 8 5.5 12 5.5s7.4 2.3 9.5 6.5c-2.1 4.2-5.5 6.5-9.5 6.5s-7.4-2.3-9.5-6.5Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  // eye.slash
  eyeSlash: (
    <>
      <path d="M9.9 5.8A9.4 9.4 0 0 1 12 5.5c4 0 7.4 2.3 9.5 6.5a12 12 0 0 1-2.4 3.4M6.4 7.2A11.6 11.6 0 0 0 2.5 12c2.1 4.2 5.5 6.5 9.5 6.5 1.7 0 3.3-.4 4.7-1.2" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3.5 3.5l17 17" />
    </>
  ),
  // Fish food: pellets drifting down (no exact SF Symbol; drawn in the
  // style of circle.grid with a falling motion).
  pellets: (
    <>
      <circle cx="8" cy="7" r="2" />
      <circle cx="15.5" cy="10.5" r="2" />
      <circle cx="9.5" cy="15.5" r="2" />
      <path d="M17 17v3M14.5 18.5 17 21l2.5-2.5" />
    </>
  ),
  // video
  video: (
    <>
      <rect x="2.5" y="6.5" width="13" height="11" rx="2.5" />
      <path d="M15.5 10.5 21 7.5v9l-5.5-3" />
    </>
  ),
  // camera
  camera: (
    <>
      <path d="M3 9c0-1.1.9-2 2-2h2.3l1.5-2.2h6.4L16.7 7H19c1.1 0 2 .9 2 2v8.5c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2z" />
      <circle cx="12" cy="12.8" r="3.6" />
    </>
  ),
  // tv
  tv: (
    <>
      <rect x="2.5" y="4.5" width="19" height="13" rx="2.5" />
      <path d="M8 21h8" />
    </>
  ),
  // arrow.up.left.and.arrow.down.right
  fullscreen: (
    <>
      <path d="M4 10V4h6M4 4l6.5 6.5" />
      <path d="M20 14v6h-6M20 20l-6.5-6.5" />
    </>
  ),
  // slider.horizontal.3
  sliders: (
    <>
      <path d="M3.5 6.5h9M17.5 6.5h3M3.5 12h3M11.5 12h9M3.5 17.5h11M19.5 17.5h1" />
      <circle cx="15" cy="6.5" r="2.4" />
      <circle cx="9" cy="12" r="2.4" />
      <circle cx="17" cy="17.5" r="2.4" />
    </>
  ),
  // info.circle
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5" />
      <circle cx="12" cy="7.6" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  // plus
  plus: <path d="M12 5v14M5 12h14" />,
  // minus
  minus: <path d="M5 12h14" />,
  // envelope
  envelope: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
      <path d="m3.8 7 8.2 6.2L20.2 7" />
    </>
  ),
  // hand.draw — "drag to look around"
  hand: (
    <>
      <path d="M8.5 13V6.2a1.5 1.5 0 0 1 3 0V11m0-1.5V4.7a1.5 1.5 0 0 1 3 0V11m0-4.3a1.5 1.5 0 0 1 3 0V13" />
      <path d="M17.5 9.5a1.5 1.5 0 0 1 3 0v4.5a7 7 0 0 1-7 7h-1.3a6 6 0 0 1-4.6-2.2L4.3 15.9a1.5 1.5 0 0 1 2.2-2.1L8.5 15.5" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    // Decorative: the button around it carries the accessible label.
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...STROKE}>
      {ICONS[name]}
    </svg>
  );
}
