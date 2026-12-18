// First-launch welcome: a one-time card that teaches the four things nobody
// would guess on their own — the scene is interactive, fish can be tapped,
// feeding exists, and the tank can be rebuilt. Shown once per device.

import { useState } from 'react';
import { Icon, type IconName } from './Icon';
import { isTouch } from '../platform/input';

// Versioned so a future redesign of the card can be shown again.
const SEEN_KEY = 'livingglass-welcome-v1';

function hasSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false; // storage blocked (private mode): show it, harmlessly
  }
}

export function Welcome() {
  const [open, setOpen] = useState(() => !hasSeen());
  if (!open) return null;

  const touch = isTouch();
  const tips: [IconName, string][] = [
    ['hand', touch ? 'Drag to look around. Pinch to zoom.' : 'Drag to look around. Scroll to zoom.'],
    ['fish', touch ? 'Tap a fish to meet it and follow it.' : 'Click a fish to meet it and follow it.'],
    ['pellets', 'Use the food button, then tap the water to feed.'],
    ['sliders', 'Build your own tank: fish, plants, decor and light.'],
  ];

  const dismiss = () => {
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      // storage blocked: the card just shows again next launch
    }
    setOpen(false);
  };

  return (
    <div className="welcome" role="dialog" aria-labelledby="welcome-title" onKeyDown={(e) => e.key === 'Escape' && dismiss()}>
      <h2 id="welcome-title">Welcome to Living Glass</h2>
      <ul>
        {tips.map(([icon, text]) => (
          <li key={icon}><Icon name={icon} size={22} /><span>{text}</span></li>
        ))}
      </ul>
      <button className="btn primary" onClick={dismiss} autoFocus>Start Watching</button>
    </div>
  );
}
