import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

// Synthetic DOM/render checks only. Browser geometry remains a separate check.
function documentHarness(ids = []) {
  const nodes = new Map(ids.map(id => [id, {id, innerHTML:'', textContent:'', classList:{add(){},remove(){}}}]));
  const styles = [];
  return {nodes, styles, document:{
    getElementById:id => nodes.get(id) || null,
    createElement:tag => ({tagName:tag, id:'', textContent:''}),
    head:{appendChild(node){nodes.set(node.id,node);styles.push(node);}}
  }};
}

test('monthly editor escapes text and has three fields', async () => {
  const {editor} = await import('../portal-yemek.js');
  const html = editor({title:'5 Ekim',k:'sabah',value:{yemek:'</textarea><img>',kalori:'100',alerjen:'Süt "ve" buğday'}});
  assert.ok(html.includes('&lt;/textarea&gt;&lt;img&gt;'));
  assert.ok(html.includes('Süt &quot;ve&quot; buğday'));
  assert.equal((html.match(/<input /g)||[]).length,2);
  assert.equal((html.match(/<textarea /g)||[]).length,1);
  assert.equal(read('index.html').split('stil/yemek.css').length,2);
});

test('meeting-note score controls move below labels on narrow phones and retain all five choices', () => {
  const source = read('moduller/gorusme-notlari.js');
  const styleFunction = source.slice(source.indexOf('function stilEkle() {'), source.indexOf('\nif (typeof window !== "undefined")'));
  const h = documentHarness();
  vm.runInNewContext(`${styleFunction}\nstilEkle(); stilEkle();`, {document:h.document});
  assert.equal(h.styles.length,1);
  const css = h.styles[0].textContent;
  assert.match(css, /@media \(max-width:480px\)[\s\S]*\.gn-olcut, \.gn-olcut-oku \{ grid-template-columns:minmax\(0,1fr\)/);
  assert.match(css, /\.gn-puanlar \{ flex-wrap:wrap; \}/);
  assert.match(css, /\.gn-puan \{ flex:0 0 34px; \}/);
  assert.match(css, /\.gn-puan-ad \{ grid-column:auto; margin-top:0; \}/);
  assert.match(source, /PUAN\.map\(x => `<button[^`]+data-gn-puan/);
  assert.equal((source.match(/\{ p: [1-5], ad:/g)||[]).length,5);
});

test('parent-activity and personnel details shrink long names and emails outside the dashboard shell', () => {
  const activity = read('moduller/veli-katilim.js');
  assert.match(activity, /\.vk-detay, \.vk-detay-govde, \.vk-detay-bas > div \{ min-width:0; \}/);
  assert.match(activity, /\.vk-detay-bas > div \{ max-width:100%; overflow-wrap:anywhere; \}/);
  assert.match(activity, /\.vk-kapat \{[^}]*flex-shrink:0/);
  const personnel = read('moduller/personel-ozluk.js');
  assert.match(personnel, /\.po-kutu \{[^}]*grid-template-columns:auto minmax\(0,1fr\)/);
  assert.match(personnel, /\.po-kutu-sayi, \.po-kutu-ad \{ min-width:0; overflow-wrap:anywhere; \}/);
  assert.match(personnel, /\.po-cekmece, \.po-c-govde, \.po-c-govde > \* \{ min-width:0; \}/);
  assert.match(personnel, /\.po-c-kim, \.po-c-govde \{ overflow-wrap:anywhere; \}/);
  assert.match(personnel, /\.po-kapat \{[^}]*flex-shrink:0/);
  assert.match(personnel, /\.po-sekmeler \{[^}]*overflow-x:auto/);
});
