#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { Resvg } = require('../app/node_modules/@resvg/resvg-js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_SVG = path.join(ROOT, 'app', 'assets', 'brand', 'logo.svg');
const OUT_DIR = path.join(ROOT, 'app', 'assets', 'images');

const fullSvg = fs.readFileSync(SOURCE_SVG, 'utf8');

// Foreground-only SVG (no rounded navy background) scaled cleanly into Android's
// 66% adaptive-icon safe zone (centered at 512,512) so circular/squircle masks never clip it.
const foregroundSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <mask id="crescent-mask">
      <rect width="1024" height="1024" fill="#ffffff" />
      <circle cx="598" cy="434" r="236" fill="#000000" />
    </mask>
  </defs>
  <g transform="translate(512 512) scale(0.68) translate(-512 -512)">
    <circle cx="486" cy="536" r="286" fill="#E8E6F5" mask="url(#crescent-mask)" />
    <circle cx="696" cy="328" r="42" fill="#F6B93B" />
  </g>
</svg>`;

const splashSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <mask id="crescent-mask">
      <rect width="1024" height="1024" fill="#ffffff" />
      <circle cx="598" cy="434" r="236" fill="#000000" />
    </mask>
  </defs>
  <g transform="translate(512 512) scale(0.84) translate(-512 -512)">
    <circle cx="486" cy="536" r="286" fill="#E8E6F5" mask="url(#crescent-mask)" />
    <circle cx="696" cy="328" r="42" fill="#F6B93B" />
  </g>
</svg>`;

function renderPng(svg, width, outName) {
  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: width } });
  const png = resvg.render().asPng();
  const dest = path.join(OUT_DIR, outName);
  fs.writeFileSync(dest, png);
  console.log(`Wrote ${path.relative(ROOT, dest)} (${width}x${width}, ${png.length} bytes)`);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
renderPng(fullSvg, 1024, 'icon.png');
renderPng(foregroundSvg, 1024, 'android-icon-foreground.png');
renderPng(splashSvg, 512, 'splash-icon.png');
renderPng(fullSvg, 48, 'favicon.png');
