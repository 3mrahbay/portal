import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {paraMetniMi, rgDugme} from '../js/finans/gizlilik.js';

test('para metni: ₺ ya da TL ile rakam birlikte', () => {
  for (const t of ['₺37.000,00', '45,3 bin ₺', 'Toplam: 1.200 TL', '%40 · plan 3,43 mn ₺']) assert.equal(paraMetniMi(t), true, t);
  for (const t of ['Tahsilat (KDV dahil, ₺)', '1 / 8', '%40', 'TLS 1.2 değil', '']) assert.equal(paraMetniMi(t), false, t);
});

test('göz düğmesi ve varsayılan gizli başlangıç', () => {
  assert.match(rgDugme(), /data-rg/); assert.match(rgDugme(), /Tutarları göster/);
  assert.doesNotMatch(rgDugme({kucuk: true}), /rg-yazi-goster/);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const bas = html.slice(0, html.indexOf('</head>'));
  assert.match(bas, /document\.documentElement\.classList\.add\("rakam-gizli"\)/, 'ilk boyamada gizli');
  assert.match(bas, /js\/finans\/gizlilik\.js\?v=1"\)\.then\(m => m\.rgKur\(\)\)/);
  assert.match(html, /\? RG_DUGME_KUCUK_HTML : ""\}/, 'Aidat Tahsilatı kartında');
  assert.match(html, /\? RG_DUGME_HTML : ""\}<button type="button" class="ozet-panel-etiket"/, 'Gelir, Gider & Tahsilat kutusunda');
  const hub = readFileSync(new URL('../js/finans/muhasebe/hub.js', import.meta.url), 'utf8');
  assert.match(hub, /<span class="mh-rg">\$\{rgDugme\(\)\}<\/span><\/nav>/);
  assert.match(hub, /setAttribute\('data-rg-kapsam', ''\); rgKur\(\)/);
  const g = readFileSync(new URL('../js/finans/gizlilik.js', import.meta.url), 'utf8');
  assert.match(g, /closest\('dialog/, 'açılan pencereler gizlenmez');
  assert.doesNotMatch(g, /\b(setDoc|updateDoc|addDoc|deleteDoc|localStorage)\b/, 'yalnız görünüm; kalıcı tercih yok');
});

test('muhasebe hesabının ana sayfası: grafik slaytları ve tutar gizleme', () => {
  const s = readFileSync(new URL('../js/finans/staff-home.js', import.meta.url), 'utf8');
  assert.match(s, /root\.setAttribute\('data-rg-kapsam',''\);rgKur\(\)/);
  assert.match(s, /\$\{rgDugme\(\)\}<\/div><\/header><section class="section muh-grafik">/);
  assert.match(s, /data-muh-ozet\]'\)\?\.addEventListener\('click',\(\)=>ctx\.git\('ozet'\)\)/);
  assert.match(s, /onData\(data\)\{anaGrafikYukle\(root\.querySelector\('#muhAnaGrafik'\),data,ctx\)/);
  assert.match(s, /g\.anaGrafikCiz\(el,\{data,faturaOku:inv\.yetkili\(ctx\)/);
  const e = readFileSync(new URL('../js/finans/portal-entry.js', import.meta.url), 'utf8');
  assert.match(e, /muhasebeAnaSayfa\(root,\{[^}]*rol:s\.rol,isAdmin:s\.isAdmin/);
});
