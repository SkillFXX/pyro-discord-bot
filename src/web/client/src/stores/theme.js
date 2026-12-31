import { writable } from 'svelte/store';

// The dashboard "Couleur Principale" drives every accent that is orange by default.
export const primaryColor = writable('#ff6b35');

function toRgb(hex) {
  const clean = String(hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return null;
  return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16));
}

const toHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

export function applyTheme(color) {
  const rgb = toRgb(color);
  if (!rgb) return; // unknown or not loaded yet: keep the current theme

  const hex = toHex(rgb);
  const [r, g, b] = rgb;
  const root = document.documentElement.style;
  root.setProperty('--primary', hex);
  root.setProperty('--primary-hover', toHex(rgb.map((v) => v + (255 - v) * 0.12)));
  root.setProperty('--primary-subtle', `rgba(${r}, ${g}, ${b}, 0.12)`);
  root.setProperty('--primary-border', `rgba(${r}, ${g}, ${b}, 0.35)`);
  // Text written on top of the colour stays readable with light colours (yellow, cyan...)
  root.setProperty('--on-primary', 0.299 * r + 0.587 * g + 0.114 * b > 165 ? '#14161b' : '#ffffff');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', hex);
  primaryColor.set(hex);
}

// Same rule as the server (cardGeneratorService): the default orange of a card follows the main colour
export function themeCardColors(config, color) {
  const rgb = toRgb(color);
  if (!rgb || !config) return config;
  const bar = config.progressBar;
  const light = toHex(rgb.map((v) => v + (255 - v) * 0.4));
  const source = /^#(ef490b|ff6b35)$/i.test(bar?.fillColor) && /^#f1c40f$/i.test(bar?.fillColorEnd)
    ? { ...config, progressBar: { ...bar, fillColorEnd: light } }
    : config;
  return JSON.parse(
    JSON.stringify(source)
      .replace(/#(ef490b|ff6b35)(?![0-9a-f])/gi, toHex(rgb))
      .replace(/rgba\(\s*239\s*,\s*73\s*,\s*11\s*,/g, `rgba(${rgb.join(', ')},`)
  );
}
