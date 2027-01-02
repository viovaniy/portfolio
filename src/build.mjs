// Builds the site from the components in this folder into the repository root.
// Run: npm install && npm run bundle. The results (index.html, fliq.html, canvas-flow.html,
// request.html, site.js, fonts) are committed, so Vercel has nothing to build.
import { readFileSync as read, writeFileSync as write, copyFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { parseFragment } from 'parse5';

process.chdir(import.meta.dirname);
const NAMES = ['Home', 'Fliq', 'Canvas', 'Request', 'Form', 'Player'];
const PAGES = [
  { name: 'Home', file: 'index', path: '/', title: 'Viovaniy, motion designer', text: 'Motion design for SaaS, digital products and experts.', css: ['Player', 'Form', 'Home'] },
  { name: 'Fliq', file: 'fliq', path: '/fliq', title: 'Fliq, a launch film by Viovaniy', text: 'A launch film for a tool that turns a single prompt into AI product shots.', image: 'fliq-poster', css: ['Player', 'Fliq'] },
  { name: 'Canvas', file: 'canvas-flow', path: '/canvas-flow', title: 'Canvas Flow, a product film by Viovaniy', text: 'A product film about Canvas Flow in ChatGPT, where one chat grows into a canvas of connected ideas.', image: 'canvas-flow-poster', css: ['Player', 'Canvas'] },
  { name: 'Request', file: 'request', path: '/request', title: 'Request a project, Viovaniy', text: 'Tell me about your product and the video you need.', css: ['Request', 'Form'] }
];
const part = (s, tag) => s.slice(s.indexOf(`<${tag}>`) + tag.length + 2, s.lastIndexOf(`</${tag}>`)).trim();

// {{ name }} in the markup becomes a value from renderVals()
const path = (p, own) => { p = p.trim(); if (p === 'true' || p === 'false') return p; return own.includes(p.split('.')[0]) ? p : `v.${p}`; };
function value(text, own) {
  const only = /^\{\{([^}]*)\}\}$/.exec(text.trim());
  if (only) return path(only[1], own);
  return text.split(/(\{\{[^}]*\}\})/).filter(Boolean).map((x) => x.startsWith('{{') ? path(x.slice(2, -2), own) : JSON.stringify(x)).join(' + ');
}
const kids = (n, own) => (n.content || n).childNodes.map((c) => node(c, own)).filter(Boolean).join(', ');
function node(n, own) {
  if (n.nodeName === '#text') { const t = n.value.replace(/\s+/g, ' '); return t ? (/\{\{/.test(t) ? `'' + ` : '') + (t.trim() === t ? value(t, own) : value(t + '\u0000', own).replace('\\u0000', '')) : ''; }
  if (n.nodeName === '#comment') return '';
  const a = Object.fromEntries(n.attrs.map((x) => [x.name, x.value])), tag = n.tagName;
  if (tag === 'dc-import') { const { name, ...rest } = a; return `h(${name}, ${Object.keys(rest).length ? JSON.stringify(rest) : 'null'})`; }
  if (tag === 'sc-if') return `(${value(a.value, own)} ? h(Fragment, null, ${kids(n, own)}) : null)`;
  if (tag === 'sc-for') return `${value(a.list, own)}.map((${a.as}) => h(Fragment, { key: ${a.as}.name }, ${kids(n, [...own, a.as])}))`;
  const typed = tag === 'textarea' || (tag === 'input' && a.type !== 'radio');
  const props = Object.entries(a).map(([k, x]) => {
    if (k === 'onchange' && typed) k = 'oninput';
    return `${JSON.stringify(k)}: ${/\{\{/.test(x) ? value(x, own) : x === '' && !['value', 'alt'].includes(k) && !k.startsWith('data-') ? 'true' : JSON.stringify(x)}`;
  });
  return `h(${[JSON.stringify(tag), `{ ${props.join(', ')} }`, kids(n, own)].filter(Boolean).join(', ')})`;
}

// Canvas holds only its markup; the style and the script of a case page live in Fliq.html
const source = (name) => name === 'Canvas' ? source('Fliq').replace(/<template>[^]*<\/template>/, () => `<template>${part(read('Canvas.html', 'utf8'), 'template')}</template>`).replace('class Fliq extends', 'class Canvas extends') : read(`${name}.html`, 'utf8');

const css = {};
const components = {
  name: 'components',
  setup(b) {
    b.onResolve({ filter: /^part:/ }, (x) => ({ path: x.path.slice(5), namespace: 'part' }));
    b.onLoad({ filter: /.*/, namespace: 'part' }, ({ path: name }) => {
      const s = source(name), js = part(s, 'script'), end = js.lastIndexOf('}'), tpl = parseFragment(part(s, 'template'));
      const uses = NAMES.filter((x) => s.includes(`<dc-import name="${x}"`)).map((x) => `import ${x} from 'part:${x}';`).join('\n');
      return { resolveDir: import.meta.dirname, contents: `import { h, Fragment, Component } from 'preact';\n${uses}\n${js.slice(0, end)}\n  render() { const v = this.renderVals(); return h(Fragment, null, ${kids(tpl, [])}); }\n}\nexport default ${name};` };
    });
  }
};
for (const name of NAMES) css[name] = part(source(name), 'style');

const imports = PAGES.map((p) => `import ${p.name} from 'part:${p.name}';`).join('\n'), list = `{ ${PAGES.map((p) => p.name).join(', ')} }`;
const bundle = (contents, more) => build({ stdin: { contents, resolveDir: import.meta.dirname }, bundle: true, format: 'esm', target: 'es2020', charset: 'utf8', plugins: [components], write: false, ...more }).then((r) => r.outputFiles[0].contents);
const [client, server] = await Promise.all([
  bundle(`import { h, hydrate } from 'preact';\nimport { noteSource } from './brief.js';\n${imports}\nnoteSource();\nconst root = document.getElementById('root');\nhydrate(h(${list}[root.dataset.page], null), root);`, { minify: true }),
  bundle(`import { h } from 'preact';\nimport { renderToString } from 'preact-render-to-string';\n${imports}\nexport default (name) => renderToString(h(${list}[name], null));`, { platform: 'node' })
]);
mkdirSync('node_modules/.out', { recursive: true });
write('node_modules/.out/server.mjs', server);
const render = (await import(`${pathToFileURL('node_modules/.out/server.mjs')}?${Date.now()}`)).default;

mkdirSync('../assets/fonts', { recursive: true });
const FONTS = { latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD', cyrillic: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116' };
const faces = Object.entries(FONTS).map(([set, range]) => {
  copyFileSync(`node_modules/@fontsource-variable/inter/files/inter-${set}-opsz-normal.woff2`, `../assets/fonts/inter-${set}.woff2`);
  return `@font-face{font-family:Inter;font-style:normal;font-display:swap;font-weight:100 900;src:url(/assets/fonts/inter-${set}.woff2) format("woff2");unicode-range:${range}}`;
}).join('\n');
copyFileSync('node_modules/@fontsource-variable/inter/LICENSE', '../assets/fonts/Inter-LICENSE.txt');

const stamp = createHash('sha256').update(client).digest('hex').slice(0, 10), SITE = 'https://www.viovaniy.com';
write('../site.js', client);
for (const p of PAGES) write(`../${p.file}.html`, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${p.title}</title>
<meta name="description" content="${p.text}">
<meta name="theme-color" content="#ffffff">
<link rel="canonical" href="${SITE}${p.path}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${p.path}">
<meta property="og:title" content="${p.title}">
<meta property="og:description" content="${p.text}">
<meta property="og:image" content="${SITE}/assets/${p.image || 'share'}.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<style>
${faces}
${p.css.map((n) => css[n]).join('\n')}
${read('ui.css', 'utf8').trim()}
</style>
<script type="module" src="/site.js?v=${stamp}"></script>
</head>
<body><div id="root" data-page="${p.name}">${render(p.name)}</div></body>
</html>
`);
console.log('built', stamp, client.length);
