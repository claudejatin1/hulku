// Joins src/ into one self-contained index.html.  npm install && npm run build
import { build } from 'esbuild';
import { readFileSync as read, writeFileSync } from 'node:fs';
const lib = await build({ entryPoints: ['src/lib-entry.mjs'], bundle: true, minify: true, format: 'iife', globalName: 'LIB', write: false, target: 'es2020', legalComments: 'none' });
const font = (family, weight, file) => `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${read(`node_modules/@fontsource/${file}`).toString('base64')}) format("woff2")}`;
const fonts = [font('Bungee', 400, 'bungee/files/bungee-latin-400-normal.woff2'), font('Saira Condensed', 600, 'saira-condensed/files/saira-condensed-latin-600-normal.woff2'), font('Saira Condensed', 800, 'saira-condensed/files/saira-condensed-latin-800-normal.woff2')].join('\n');
const game = ['1-core', '2-city', '3-world', '3b-mesh', '4a-kharvold', '4b-moves', '5-audio', '6-main'].map((f) => read(`src/${f}.js`, 'utf8')).join('\n');
const put = (html, mark, text) => html.replace(mark, () => text);
let html = read('src/page.html', 'utf8');
html = put(html, '<!--PWA-->', '<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" type="image/png" href="icon.png">\n<link rel="apple-touch-icon" href="icon.png">');
html = put(html, '/*FONTS*/', fonts); html = put(html, '/*CSS*/', read('src/style.css', 'utf8'));
html = put(html, '/*LIB*/', '/* three.js (MIT) and cannon-es (MIT), minified; built from src/lib-entry.mjs */\n' + lib.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
html = put(html, '/*GAME*/', game);
writeFileSync('index.html', html); console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
