// Component validation, using the real host's local theme installer and CSS.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser } from './browser.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const appRoot = resolve(process.env.FIREBIRD_ROOT || resolve(root, '../firebird'));
const require = createRequire(resolve(appRoot, 'package.json'));
const css = await readFile(resolve(root, 'theme.css'), 'utf8');
require('postcss').parse(css);
const manifest = JSON.parse(await readFile(resolve(root, 'manifest.json'), 'utf8'));
assert.equal(manifest.type, 'theme');
assert.equal(manifest.script, 'theme.js');
const script = await readFile(resolve(root, manifest.script), 'utf8');
let pack;
let cleaned = false;
const cleanup = new Function('LastWave', 'pluginId', script)({ ui: {
  registerIconPack(icons, id) { assert.equal(id, manifest.id); pack = icons; return () => { cleaned = true; }; }
} }, manifest.id);
const iconSource = await readFile(resolve(appRoot, 'src/ui/theme/WaveIcon.svelte'), 'utf8');
const expected = [...iconSource.split('type IconFont')[0].matchAll(/\| '([^']+)'/g)].map(match => match[1]);
assert.deepEqual(Object.keys(pack).sort(), expected.sort(), 'Pack must cover every host icon name');
for (const [name, svg] of Object.entries(pack)) {
  assert(svg.includes('xmlns="http://www.w3.org/2000/svg"') && svg.includes('viewBox="0 0 24 24"'), name);
  assert(!/script|foreignObject|\bon\w+=|href=|url\(/i.test(svg), name + ': unexpected active SVG content');
}
assert.equal(typeof cleanup, 'function');
cleanup();
assert(cleaned);
console.log(`PASS ${expected.length} host icon names, standalone script registration and cleanup`);
assert(!/@import/i.test(css), 'Theme must be self-contained');
for (const url of css.matchAll(/url\("([^"]*)"\)/g)) assert(url[1].startsWith('data:image/svg+xml,'), 'Only embedded SVG assets allowed');

function luminance(hex) {
  const rgb = hex.match(/\w\w/g).map(c => parseInt(c, 16) / 255)
    .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
}
for (const [label, foreground, background] of [
  ['primary text', 'f4ede5', '332b25'], ['secondary text', 'beb0a3', '332b25'],
  ['tertiary text', 'ab9b8d', '332b25'], ['accent text', 'f28a49', '332b25'],
  ['filled button', '141110', 'f28a49'], ['focus ring', 'f2c078', '332b25']
]) {
  const a = luminance(foreground), b = luminance(background);
  const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  assert(ratio >= 4.5, label + ' contrast below 4.5:1');
  console.log(`PASS ${label}: ${ratio.toFixed(2)}:1`);
}

const port = Number(process.env.PORT || 5194);
const server = spawn(process.execPath, ['scripts/preview.mjs'], {
  cwd: root, env: { ...process.env, FIREBIRD_ROOT: appRoot, PORT: String(port) },
  stdio: ['ignore', 'pipe', 'pipe']
});
let browser;
try {
  await new Promise((resolve, reject) => {
    let log = '';
    const timer = setTimeout(() => reject(new Error('Preview startup timed out: ' + log)), 15000);
    const fail = error => { clearTimeout(timer); reject(error); };
    server.once('error', fail);
    server.once('exit', code => fail(new Error('Preview exited: ' + code + '\n' + log)));
    server.stderr.on('data', data => { log += data; });
    server.stdout.on('data', data => {
      log += data;
      if (log.includes('Theme preview:')) { clearTimeout(timer); resolve(); }
    });
  });
  browser = await openBrowser();
  async function visit(query = '', width = 1280, height = 800) {
    await browser.command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await browser.command('Page.navigate', { url: `http://127.0.0.1:${port}/__ember?test&native&${query}` });
    await browser.evaluate(`new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Preview timed out: '+document.title)),12000);
      const observer=new MutationObserver(check);
      function check(){if(document.title.startsWith('theme-error:')){clearTimeout(timer);observer.disconnect();reject(new Error(document.title));}
      else if(document.documentElement?.dataset.previewReady==='true'){clearTimeout(timer);observer.disconnect();resolve();}}
      observer.observe(document,{subtree:true,childList:true,attributes:true,characterData:true});check();
    })`);
    return browser.evaluate('window.emberPreview.measure({simulateKeyboard:false})');
  }
  for (const [name, query, width, height] of [
    ['library', '', 1280, 800], ['settings', 'view=settings', 1280, 800],
    ['store', 'view=store', 1280, 800], ['now-playing', 'view=now-playing', 1280, 800],
    ['empty', 'view=empty', 1280, 800], ['narrow', 'collapsed', 800, 600],
    ['scaled', 'zoom=1.25', 1280, 800], ['dialog', 'dialog&long', 1280, 800]
  ]) {
    const result = await visit(query, width, height);
    assert.equal(result.id, manifest.id);
    assert(result.themeStylePresent && result.persisted, name + ': theme not active/saved');
    const status = await browser.evaluate('window.emberPreview.iconStatus()');
    assert.equal(status.owner, manifest.id, 'Icon pack must register through real host');
    assert.equal(status.count, expected.length);
    assert.equal(status.masks.length, expected.length, 'Every SVG must produce a host mask');
    assert.equal(result.background, 'rgb(27, 23, 21)');
    const typography = await browser.evaluate(`({
      body: getComputedStyle(document.body).fontFamily,
      control: document.querySelector('.lw-select-trigger') ? getComputedStyle(document.querySelector('.lw-select-trigger')).fontFamily : null,
      icon: document.querySelector('.lw-glyph') ? getComputedStyle(document.querySelector('.lw-glyph')).fontFamily : null
    })`);
    if (typography.control) assert.equal(typography.control, typography.body, 'Control typography must match native system font');
    const shapes = await browser.evaluate(`(() => {
      const style = selector => { const el = document.querySelector(selector); return el ? getComputedStyle(el) : null; };
      const play = document.querySelector('.dock-play');
      return {
        button: style('.lw-btn-label:not(.rounded-full)')?.borderRadius,
        chip: style('.lw-btn-label.rounded-full')?.borderRadius,
        select: style('.lw-select-trigger')?.borderRadius,
        playRadius: style('.dock-play')?.borderRadius,
        playSquare: play ? play.offsetWidth === play.offsetHeight : null,
        switchTrack: style('.lw-switch-track')?.borderRadius,
        switchKnob: style('.lw-switch-knob')?.borderRadius,
        heading: style('h1')?.fontFamily,
      };
    })()`);
    if (shapes.button) assert.equal(shapes.button, '6px');
    if (shapes.chip) assert.equal(shapes.chip, '999px');
    if (shapes.select) assert.equal(shapes.select, '6px');
    if (shapes.playRadius) { assert.equal(shapes.playRadius, '50%'); assert(shapes.playSquare); }
    if (shapes.switchTrack) { assert.equal(shapes.switchTrack, '999px'); assert.equal(shapes.switchKnob, '999px'); }
    if (shapes.heading) {
      assert(shapes.heading.startsWith('"Space Grotesk"'));
      assert(await browser.evaluate(`document.fonts.load('600 24px "Space Grotesk"').then(faces => faces.length > 0 && faces.every(face => face.status === 'loaded'))`), 'Bundled heading font must load');
    }
    assert(!result.documentOverflow, name + ': horizontal overflow');
    if (result.rows) assert.deepEqual(result.rowHeights, [54]);
    if (result.dialog) {
      assert.equal(result.dialog.radius, '8px');
      assert(result.dialog.scrollTop > 0 && result.dialog.headerMoved < 1);
      assert(result.dialog.height <= height);
    }
    if (['library', 'settings', 'store'].includes(name)) {
      const image = await browser.command('Page.captureScreenshot', { format: 'png' });
      await mkdir(resolve(root, 'previews'), { recursive: true });
      await writeFile(resolve(root, 'previews', name + '.png'), Buffer.from(image.data, 'base64'));
    }
    console.log('PASS ' + name + ': active, saved, no overflow' + (result.rows ? ', 54px rows' : ''));
  }
  await visit('view=icons', 1280, 1800);
  const gallery = await browser.evaluate('window.emberPreview.iconStatus()');
  assert.equal(gallery.rendered.length, expected.length);
  assert(gallery.rendered.every(icon => icon.mask.startsWith('url(')), 'Gallery icons must use actual masks');
  const galleryImage = await browser.command('Page.captureScreenshot', { format: 'png' });
  await writeFile(resolve(root, 'previews/icons.png'), Buffer.from(galleryImage.data, 'base64'));
  console.log(`PASS all ${expected.length} icons rendered through host masks at 16/20/24px`);
  await visit();
  const playCenter = await browser.evaluate(`(() => {const r=document.querySelector('.dock-play').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await browser.command('Input.dispatchMouseEvent', { type: 'mouseMoved', ...playCenter });
  const tooltip = await browser.evaluate(`new Promise((resolve,reject) => {
    const timer=setTimeout(()=>{observer.disconnect();reject(new Error('Tooltip did not open'));},3000);
    const observer=new MutationObserver(check);
    function check(){const el=document.querySelector('.lw-tooltip:popover-open, .lw-tooltip[data-open="true"]');
      if(el){clearTimeout(timer);observer.disconnect();const s=getComputedStyle(el);resolve({radius:s.borderRadius,background:s.backgroundColor});}}
    observer.observe(document,{childList:true,subtree:true,attributes:true});check();
  })`);
  assert.equal(tooltip.radius, '4px');
  assert.equal(tooltip.background, 'rgb(37, 32, 28)');
  await browser.command('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
  console.log('PASS softened controls, pill chips, circular playback/toggles, bundled heading font, and hovered tooltip');
  const likedMask = await browser.evaluate(`getComputedStyle(document.querySelector('[data-lw="track-row"] button[aria-label="Unlike track"] > span')).maskImage`);
  assert(likedMask.includes('data:image/svg+xml,'));
  await browser.evaluate('window.emberPreview.libraryStore.likedIds = []');
  const unlikedMask = await browser.evaluate(`getComputedStyle(document.querySelector('[data-lw="player-bar"] button[aria-label="Like"] > span')).maskImage`);
  assert.notEqual(likedMask, unlikedMask, 'Liked and unliked hearts must have distinct silhouettes');
  console.log('PASS liked hearts filled; unliked hearts outlined');
  await browser.evaluate('window.emberPreview.libraryStore.likedIds = window.emberPreview.libraryStore.tracks.map(t => t.id)');
  await browser.evaluate('window.emberPreview.measure({simulateKeyboard:false})');
  // Exercise real keyboard input instead of dispatching a synthetic DOM event.
  await browser.evaluate('window.emberPreview.prepareKeyboard()');
  await browser.command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 });
  await browser.command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 });
  const keyboard = await browser.evaluate('window.emberPreview.measure({simulateKeyboard:false})');
  assert(keyboard.keyboardEvent?.trusted && keyboard.keyboardFocusVisible);
  assert.equal(keyboard.keyboardFocusColor, 'rgb(242, 192, 120)');
  console.log('PASS real keyboard focus uses gold');

  await browser.evaluate('window.emberPreview.toggle(false)');
  assert.equal(await browser.evaluate('!!document.getElementById("lw-active-theme")'), false);
  const disabled = await browser.evaluate('window.emberPreview.iconStatus()');
  assert.equal(disabled.owner, null);
  assert.equal(disabled.count, 0);
  assert.notEqual(await browser.evaluate('getComputedStyle(document.body).backgroundColor'), 'rgb(27, 23, 21)');
  await browser.evaluate('window.emberPreview.toggle(true)');
  assert.equal((await browser.evaluate('window.emberPreview.iconStatus()')).count, expected.length);
  const restored = await visit('restore');
  assert.equal(restored.id, manifest.id);
  assert(restored.themeStylePresent && restored.persisted);
  assert.equal((await browser.evaluate('window.emberPreview.iconStatus()')).count, expected.length);
  console.log('PASS disable, re-enable, and activation after page reload');
} finally {
  if (browser) await browser.close();
  if (server.exitCode === null) {
    const exited = new Promise(resolve => server.once('close', resolve));
    server.kill('SIGTERM');
    const timer = setTimeout(() => server.kill('SIGKILL'), 5000);
    await exited;
    clearTimeout(timer);
  }
  console.log('Preview server and browser stopped.');
}
