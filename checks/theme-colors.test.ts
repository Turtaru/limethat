import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const css = read('../src/lib/ui-kit/styles/tokens.css');
const tokens = (block: string) => Object.fromEntries(
  [...block.matchAll(/--([\w-]+):\s*(#[\da-f]+);/g)].map(([, name, hex]) => [name, hex]),
);
const dark = tokens(css.split(":root[data-theme='light']")[0]);
const light = { ...dark, ...tokens(css.split(":root[data-theme='light']")[1].split('}')[0]) };

function luminance(hex: string) {
  const full = hex.length === 4 ? hex.slice(1).split('').map(char => char + char).join('') : hex.slice(1);
  const [r, g, b] = full.match(/../g)!.map(channel => {
    const value = parseInt(channel, 16) / 255;
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}

function contrast(a: string, b: string) {
  const values = [luminance(a), luminance(b)].sort((a, b) => b - a);
  return (values[0] + .05) / (values[1] + .05);
}

for (const [name, palette] of Object.entries({ dark, light })) {
  test(`${name} palette keeps text and control borders readable on both surfaces`, () => {
    for (const surface of ['bg', 'panel']) {
      for (const text of ['ink', 'muted', 'accent', 'danger']) {
        assert.ok(contrast(palette[text], palette[surface]) >= 4.5, `${name}: ${text} on ${surface}`);
      }
      assert.ok(contrast(palette.line, palette[surface]) >= 3, `${name}: line on ${surface}`);
    }
    assert.ok(contrast(palette.bg, palette.accent) >= 4.5, `${name}: primary button text`);
  });
}

test('dock text stays readable over the brightest dark-mode and darkest light-mode backdrops', () => {
  const opacities = [...css.matchAll(/--dock-surface-opacity:\s*(\d+)%;/g)].map(match => Number(match[1]) / 100);
  assert.equal(opacities.length, 2);
  for (const [index, palette] of [dark, light].entries()) {
    const panel = palette.panel.length === 4 ? palette.panel.slice(1).split('').map(char => char + char).join('') : palette.panel.slice(1);
    const backdrop = index === 0 ? 255 : 0;
    const composite = '#' + panel.match(/../g)!.map(channel => {
      const value = Math.round(parseInt(channel, 16) * opacities[index] + backdrop * (1 - opacities[index]));
      return value.toString(16).padStart(2, '0');
    }).join('');
    assert.ok(contrast(palette.ink, composite) >= 4.5);
  }
});

test('browser and installed app colors match the theme backgrounds', () => {
  const manifest = JSON.parse(read('../public/manifest.webmanifest'));
  assert.equal(manifest.background_color, dark.bg);
  assert.equal(manifest.theme_color, dark.bg);
  assert.ok(read('../index.html').includes(`<meta name="theme-color" content="${dark.bg}"`));
  assert.ok(read('../src/App.svelte').includes(`session.theme === 'light' ? '${light.bg}' : '${dark.bg}'`));
  assert.ok(read('../src/lib/ui-kit/styles/components/dialog.css').includes(`var(--bg, ${dark.bg})`));
});
