import { build, context } from 'esbuild';

// Keep the executable source available to the export button when file:// blocks fetch.
const options = {
  entryPoints: ['garden.js'], outfile: 'garden.bundle.js', bundle: true, minify: true,
  loader: {'.png': 'dataurl', '.jpg': 'dataurl'},
  banner: {js: '(function runGardenApp(){if(document.currentScript)document.currentScript.gardenBundleSource=()=>"("+runGardenApp.toString()+")();";'},
  footer: {js: '})();'}
};
if (process.argv.includes('--watch')) {
  const watcher = await context(options);
  await watcher.watch();
} else {
  await build(options);
}
