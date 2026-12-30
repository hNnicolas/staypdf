// Renders the icons and the sharing images from the favicon and the translated home title.
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync, rmSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (file, encoding = 'utf8') => readFileSync(new URL(file, root), encoding);
// Images are always made with the light colours.
const mark = read('public/favicon.svg').replace(/@media[^{]*\{(?:[^{}]*\{[^}]*\})*[^}]*\}/, '');
const sized = (size) => mark.replace('<svg ', `<svg width="${size}" height="${size}" `);
const font = (weight) => {
  const file = `node_modules/@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-${weight}-normal.woff2`;
  return `@font-face{font-family:S;font-weight:${weight};src:url(data:font/woff2;base64,${read(file, 'base64')})}`;
};

const browser = await chromium.launch();
const page = await browser.newPage();
async function shot(html, width, height, file, omitBackground = false) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>${font(400)}${font(700)}html,body{margin:0}</style>${html}`);
  await page.evaluate(() => Promise.all([document.fonts.load('40px S'), document.fonts.load('700 40px S')]));
  await page.screenshot({ path: new URL(`public/${file}`, root).pathname, omitBackground });
}

for (const size of [192, 512]) {
  await shot(`<div style="display:flex">${sized(size)}</div>`, size, size, `icon-${size}.png`, true);
}
await shot(
  `<div style="width:512px;height:512px;background:#fdfcf7;display:grid;place-items:center">${sized(300)}</div>`,
  512,
  512,
  'icon-maskable.png',
);
const locales = readdirSync(new URL('src/i18n/', root)).flatMap((file) => /^(\w+)\.json$/.exec(file)?.[1] ?? []);
for (const locale of locales) {
  const text = JSON.parse(read(`src/i18n/${locale}.json`));
  await shot(
    `<div lang="${locale}" style="width:1200px;height:630px;box-sizing:border-box;padding:76px 90px;font-family:S,system-ui,sans-serif;word-break:${locale === 'ko' ? 'keep-all' : 'normal'};background:#fdfcf7;color:#1c1e2b;border-left:28px solid #26307f">
      <div style="display:flex;align-items:center;gap:24px;font-size:52px;font-weight:700">${sized(88)}StayPDF</div>
      <p style="margin:64px 0 0;font-size:72px;line-height:1.08;font-weight:700;letter-spacing:-0.015em;color:#26307f">${text['home.title']}</p>
      <p style="margin:36px 0 0;font-size:36px;color:#4d5063">${text['home.lead']}</p></div>`,
    1200,
    630,
    `og-${locale}.png`,
  );
}
rmSync(new URL('public/og.png', root), { force: true });
await browser.close();
