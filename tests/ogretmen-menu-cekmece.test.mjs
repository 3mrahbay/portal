import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');

test('öğretmen menüsü: stil dosyası bağlı ve önbellekte', () => {
  const html = read('index.html');
  assert.match(html, /<link rel="stylesheet" href="stil\/ogretmen-menu\.css\?v=\d+">/);
  const sw = read('serviceworker.js');
  assert.match(sw, /"\.\/stil\/ogretmen-menu\.css\?v=\d+"/);
  const surum = html.match(/window\.PORTAL_SURUM = "([^"]+)"/)?.[1];
  assert.ok(surum && sw.includes(`CACHE_VERSION = "${surum}"`));
});

test('öğretmen menüsü: yalnız öğretmen rolünde yüklenir, hata olursa eski menüye döner', () => {
  const html = read('index.html');
  assert.match(html, /if \(ogr\) \{\s*modulYukle\("ogretmen-menu"\)/);
  assert.match(html, /classList\.add\("ogretmen-menu-yok"\)/);
});

test('öğretmen menüsü: kapalı başlar, içerik tam genişlik, telefonda da çekmece', () => {
  const css = read('stil/ogretmen-menu.css');
  assert.match(css, /body\.rol-ogretmen:not\(\.ogretmen-menu-yok\) #modulBar\.crm-sidebar \{[\s\S]*?transform: translateX\(-105%\);[\s\S]*?visibility: hidden;/);
  assert.match(css, /body\.rol-ogretmen\.ogretmen-menu-acik:not\(\.ogretmen-menu-yok\) #modulBar\.crm-sidebar \{[\s\S]*?transform: translateX\(0\);/);
  assert.match(css, /#dashboard \.dash-container \{\s*margin-left: 0;/);
  assert.match(css, /#modulBar \.side-grup \{ flex-direction: column;/);
});

test('öğretmen menüsü: her kurulumda kapalı, seçim/Esc/perde ile kapanır', () => {
  const js = read('moduller/ogretmen-menu.js');
  assert.match(js, /export function kur\(\)[\s\S]*durumuYaz\(false\)/);
  assert.match(js, /e\.key === "Escape"/);
  assert.match(js, /closest\("\.side-item"\)[\s\S]*kapat\(false\)/);
  assert.match(js, /omc-perde[\s\S]*addEventListener\("click", \(\) => kapat\(\)\)/);
});
