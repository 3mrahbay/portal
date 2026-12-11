import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EGP_VARSAYILAN, egpAyarlari, egpKartHtml, egpSayfaHtml, egpEgitimMi, egpEgitimleriSec, egpKitaplariSirala} from '../js/egp/egp.mjs';

const simdi = new Date('2026-12-11T12:00:00+03:00');

test('EGP varsayılanları: yalnız Kitap Kulübü ve Eğitimler açık; bayrak üzerine yazar', () => {
  assert.deepEqual({...EGP_VARSAYILAN}, {egp: true, egpAyinOnerileri: false, egpBlog: false, egpPodcast: false, egpKitapKulubu: true, egpEgitimler: true});
  assert.equal(egpAyarlari({egpBlog: true}).egpBlog, true);
  assert.equal(egpAyarlari({egpBlog: 'evet'}).egpBlog, false, 'boolean olmayan değer yok sayılır');
  assert.equal(egpAyarlari(null).egp, true);
});

test('EGP ekranı: kapalı bölümler bulanık ve "Yakında"; uydurma içerik yok', () => {
  const h = egpSayfaHtml({ayar: egpAyarlari({}), kitap: {erisim: true, kitaplar: []}, egitim: {yaklasan: [], gecmis: []}, simdi});
  for (const b of ['Ayın önerileri', 'Blog yazıları', 'Podcast'])
    assert.match(h, new RegExp(`aria-label="${b} — yakında"`), b);
  assert.equal((h.match(/egp-yakinda-rozet/g) || []).length, 3);
  assert.doesNotMatch(h, /Karışık yaş|Evde pratik yaşam|Uyku rutini/, 'tasarımdaki örnek başlıklar canlıya girmez');
  assert.match(h, /Planlanmış eğitim veya seminer yok/);
  const acik = egpSayfaHtml({ayar: egpAyarlari({egpBlog: true, egpPodcast: true, egpAyinOnerileri: true}), simdi});
  assert.doesNotMatch(acik, /egp-yakinda-rozet/);
  assert.doesNotMatch(egpSayfaHtml({baslik: false}), /egp-sh/);
});

test('Kitap Kulübü: erişimi olmayana kitap listesi yok; kitaplar sıradaki → geçmiş', () => {
  const yok = egpSayfaHtml({kitap: {erisim: false}, egitim: {yaklasan: [], gecmis: []}, simdi});
  assert.match(yok, /Annelere özel aylık kitap buluşmaları/);
  assert.doesNotMatch(yok, /data-egp-kitap=/);
  const s = egpKitaplariSirala([
    {id: 'a', title: 'A', date: '2026-10-22T19:00:00+03:00'},
    {id: 'b', title: 'B', date: '2026-12-24T19:00:00+03:00'},
    {id: 'c', title: 'C', date: '2026-11-26T19:00:00+03:00'}
  ], simdi);
  assert.deepEqual(s.map(k => [k.id, k.etiket]), [['b', 'Sıradaki buluşma'], ['c', 'Geçmiş buluşma'], ['a', 'Geçmiş buluşma']]);
  assert.equal(egpKitaplariSirala([{id: 'c', date: '2026-11-26T19:00:00+03:00'}], simdi)[0].etiket, 'Son buluşma');
  const h = egpSayfaHtml({kitap: {erisim: true, kitaplar: [{id: 'x', title: '<b>X</b>', date: '2026-12-24T19:00:00+03:00'}]}, egitim: {yaklasan: [], gecmis: []}, simdi});
  assert.match(h, /&lt;b&gt;X&lt;\/b&gt;/, 'başlık kaçışlı');
});

test('Eğitimler ve seminerler: tip "egitim" ya da başlıkta seminer/eğitim/atölye; kitap kulübü ve öğretim yılı hariç', () => {
  assert.equal(egpEgitimMi({tip: 'egitim', baslik: 'X'}), true);
  assert.equal(egpEgitimMi({kategori: 'Seminer', baslik: 'X'}), true);
  assert.equal(egpEgitimMi({tip: 'etkinlik', baslik: 'Anne eğitimi: uyku'}), true);
  assert.equal(egpEgitimMi({baslik: 'Montessori atölyesi'}), true);
  assert.equal(egpEgitimMi({baslik: 'Eğitim-öğretim yılı başlıyor'}), false);
  assert.equal(egpEgitimMi({baslik: 'Kış şenliği', tip: 'etkinlik'}), false);
  assert.equal(egpEgitimMi({kaynak: 'kitapKulubu', baslik: 'Kitap Kulübü semineri'}), false);
  const {yaklasan, gecmis} = egpEgitimleriSec([
    {id: 1, tip: 'egitim', tarih: '2026-12-18', baslangicSaat: '19:00'},
    {id: 2, tip: 'egitim', tarih: '2026-12-11'},
    {id: 3, tip: 'egitim', tarih: '2026-11-01'},
    {id: 4, tip: 'egitim', tarih: 'gecersiz'},
    {id: 5, tip: 'egitim', tarih: '2026-10-01'}, {id: 6, tip: 'egitim', tarih: '2026-09-01'}, {id: 7, tip: 'egitim', tarih: '2026-08-01'}
  ], simdi);
  assert.deepEqual(yaklasan.map(e => e.id), [2, 1], 'bugün dahil, yakın olan önce');
  assert.deepEqual(gecmis.map(e => e.id), [3, 5, 6], 'en fazla 3 geçmiş, yeni önce');
});

test('Ana sayfa kartı: küçültülebilir; logo ve giriş düğmesi', () => {
  const k = egpKartHtml({logo: 'img/egp-logo.webp'});
  assert.match(k, /data-egp-kucult/);
  assert.match(k, /Programa Giriş/);
  assert.match(k, /img\/egp-logo\.webp/);
  assert.match(egpKartHtml({kucuk: true}), /class="egp-kart kucuk"/);
});

test('Portal: veli ana sayfasında EGP kartı, EGP ekranı, menü ve bayraklar', () => {
  const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(h, /\$\{window\.KitapKulubu\?\.card\("portal"\)/);
  assert.match(h, /<div id="caHomeEgp"><\/div>/);
  assert.match(h, /\(caEkran === "egp"\) \? '<div class="ca-page" id="caEgpKok"><\/div>'/);
  assert.match(h, /\{ k:"egp", ad:"Ebeveyn Geliştirme Programı"/);
  assert.match(h, /egp: true, egpKitapKulubu: true, egpEgitimler: true,\s*egpAyinOnerileri: false, egpBlog: false, egpPodcast: false,/);
  assert.match(h, /<option value="egitim">🎓 Eğitim \/ seminer/);
});

test('EGP ortak dosyaları ZEKY ile birebir', { skip: !process.env.ZEKY_DIR }, () => {
  for (const f of ['egp.mjs', 'egp.css'])
    assert.equal(readFileSync(new URL(`../js/egp/${f}`, import.meta.url), 'utf8'), readFileSync(`${process.env.ZEKY_DIR}/www/js/egp/${f}`, 'utf8'), f);
});
