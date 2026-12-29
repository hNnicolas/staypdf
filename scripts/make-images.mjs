// Renders the PWA icons, the Mac app icon and the social sharing image from SVG with Playwright.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const root = new URL('../public/', import.meta.url);
const favicon = readFileSync(new URL('favicon.svg', root), 'utf8');
const font = `data:font/woff2;base64,${readFileSync(new URL('../node_modules/@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-600-normal.woff2', import.meta.url)).toString('base64')}`;

const browser = await chromium.launch();
const page = await browser.newPage();
async function shot(html, width, height, file, transparent = false) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>@font-face{font-family:S;src:url(${font})}html,body{margin:0}</style>${html}`);
  await page.evaluate(async () => {
    await document.fonts.load('40px S');
    await document.fonts.ready;
  });
  await page.screenshot({ path: new URL(file, root).pathname, omitBackground: transparent });
}
const icon = (size, pad) =>
  `<div style="width:${size}px;height:${size}px;background:#26307f;display:grid;place-items:center"><div style="width:${size - pad * 2}px;height:${size - pad * 2}px">${favicon.replace('<svg ', '<svg width="100%" height="100%" ')}</div></div>`;
await shot(icon(192, 0), 192, 192, 'icon-192.png');
await shot(icon(512, 0), 512, 512, 'icon-512.png');
await shot(icon(512, 80), 512, 512, 'icon-maskable.png');
await shot(
  `<div style="width:1200px;height:630px;box-sizing:border-box;padding:80px 90px 80px 150px;font-family:S;color:#1a2160;
    background:linear-gradient(to right,transparent 99px,#c8322d88 99px,#c8322d88 101px,transparent 101px),linear-gradient(#e6e9f2 1px,transparent 1px),linear-gradient(90deg,#e6e9f2 1px,transparent 1px),#fdfcf7;background-size:100% 100%,30px 30px,30px 30px">
    <div style="display:flex;align-items:center;gap:24px;font-size:56px">${favicon.replace('<svg ', '<svg width="96" height="96" ')}StayPDF</div>
    <p style="font-size:76px;line-height:1.1;margin:56px 0 0"><span style="background:linear-gradient(transparent 55%,#ffe94d 55%)">Your PDFs stay with you.</span></p>
    <p style="font-size:34px;margin:36px 0 0;color:#4d5063">Fix text in its own font · Sign · Compress · Merge<br>Free, open source, nothing uploaded.</p></div>`,
  1200,
  630,
  'og.png',
);
// macOS app icon: the rounded square sits on Apple's 824/1024 grid with a transparent margin.
await shot(
  `<div style="width:1024px;height:1024px;display:grid;place-items:center"><div style="width:824px;height:824px;border-radius:185px;overflow:hidden">${icon(824, 30)}</div></div>`,
  1024,
  1024,
  '../desktop/app-icon.png',
  true,
);
await browser.close();
