import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = name => readFile(new URL(name, root), 'utf8');
const [template, bundle, rawSave] = await Promise.all([
  read('index.html'), read('garden.bundle.js'), read('recovered-garden.json')
]);
const snapshot = JSON.parse(rawSave);
const script = /<script\b[^>]*\bsrc=["'](?:\.\/)?garden\.bundle\.js["'][^>]*>\s*<\/script>/i;
if (!script.test(template)) throw new Error('找不到花园脚本入口');
const seed = JSON.stringify(snapshot).replaceAll('<', '\\u003c');
const safeBundle = bundle.replace(/<\/script/gi, '<\\/script');
const html = template.replace(script, () =>
  '<script type="application/json" id="garden-portable-save">' + seed + '</script>\n' +
  '<script id="garden-app-bundle">' + safeBundle + '</script>');
await writeFile(new URL('七瓣花园.html', root), html);
console.log('已生成 七瓣花园.html');
