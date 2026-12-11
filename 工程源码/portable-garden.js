import { gardenStorage, plazaReceipt } from './garden-storage.js';

// Capture before the scene constructs any live controls, meshes or editor options.
const bundledSource = document.currentScript?.gardenBundleSource;
const cleanPage = document.documentElement.cloneNode(true);
const recordKeys = [
  'pastel-garden-seven-lobes-v1', 'pastel-garden-seven-lobes-deleted-v1',
  'pastel-garden-seven-lobes-pigments-v1', 'pastel-garden-preset-colours-v1',
  'pastel-garden-gradient-draft-v1', 'pastel-garden-ground-color-v1'
];

export function setupGardenExport() {
  const button = document.getElementById('export-garden');
  const status = document.getElementById('status');
  button.onclick = async () => {
    button.disabled = true;
    try {
      const page = cleanPage.cloneNode(true);
      page.querySelector('#garden-portable-save')?.remove();
      const script = page.querySelector('#garden-app-bundle,script[src$="garden.bundle.js"]') ||
        [...page.querySelectorAll('script')].find(node => node.type !== 'application/json' && node.textContent.length > 10000);
      if (!script) throw new Error('找不到场景脚本。');
      if (script.hasAttribute('src')) {
        try {
          let code;
          if (bundledSource) code = bundledSource();
          else {
            const response = await fetch(new URL(script.getAttribute('src'), document.baseURI));
            if (!response.ok) throw new Error();
            code = await response.text();
          }
          script.removeAttribute('defer');
          script.removeAttribute('src');
          script.textContent = code.replace(/<\/script/gi, '<\\/script');
        } catch {
          throw new Error('源码页面请通过本地 HTTP 服务打开，或使用分享包首页「七瓣花园.html」导出。');
        }
      }
      script.id = 'garden-app-bundle';
      const records = {};
      for (const key of recordKeys) {
        const raw = gardenStorage.getItem(key);
        if (raw !== null) records[key] = JSON.parse(raw);
      }
      const revision = 'copy-' + Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8,'0')).join('');
      const snapshot = { revision, records, plazaCleared: gardenStorage.getItem(plazaReceipt) === '1' };
      const seed = document.createElement('script');
      seed.type = 'application/json'; seed.id = 'garden-portable-save';
      seed.textContent = JSON.stringify(snapshot).replaceAll('<', '\\u003c');
      script.before(seed);
      const blob = new Blob(['<!doctype html>\n',page.outerHTML], {type:'text/html;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = url; link.download = '七瓣花园-我的编辑版.html';
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      status.textContent = '已导出当前花园，可以将下载的 HTML 发给别人。';
    } catch (error) { status.textContent = '导出未完成。' + error.message; }
    finally { button.disabled = false; }
  };
}
