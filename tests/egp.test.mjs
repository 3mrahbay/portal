import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EGP_VARSAYILAN, egpAyarlari, egpBagla, egpKartHtml, egpSayfaHtml, egpKitaplariSirala, egpKitapKapagi, egpEtkinlikDuzenle, egpEtkinlikleriSec, egpKayitAdresi, egpKitapKapaklariEsle, egpYazilariSec} from '../js/egp/egp.mjs';

const CSS_YOLU = '../js/egp/egp.css';
const simdi = new Date('2026-12-11T12:00:00+03:00');

const site = (o = {}) => ({status: 'published', title: 'Uyku rutini', date: '2026-12-18', startTime: '19:00', type: 'egitim', images: ['https://firebasestorage.googleapis.com/x.jpg'], capacity: 20, filledSpots: 14, katilimciTuru: 'anneler', audience: 'bircicekli', location: 'Okul lobisi, Tuzla', ...o});

test('EGP varsayılanları: yalnız Kitap Kulübü ve Eğitimler açık; bayrak üzerine yazar', () => {
  assert.deepEqual({...EGP_VARSAYILAN}, {egp: true, egpAyinOnerileri: false, egpBlog: false, egpPodcast: false, egpKitapKulubu: true, egpEgitimler: true});
  assert.equal(egpAyarlari({egpBlog: true}).egpBlog, true);
  assert.equal(egpAyarlari({egpBlog: 'evet'}).egpBlog, false, 'boolean olmayan değer yok sayılır');
  assert.equal(egpAyarlari(null).egp, true);
});

test('EGP ekranı: kapalı bölümler bulanık değil, başlık + boş kutu; dokununca "Yakında yayında"', () => {
  const h = egpSayfaHtml({ayar: egpAyarlari({}), kitap: {erisim: true, kitaplar: []}, etkinlik: {liste: []}, simdi});
  for (const b of ['Ayın önerileri', 'Blog yazıları', 'Podcast'])
    assert.match(h, new RegExp(`<h3>${b}</h3><span class="egp-yakinda-rozet">Yakında</span>`), b);
  assert.equal((h.match(/egp-yakinda-rozet/g) || []).length, 3);
  assert.match(h, /data-egp-yakinda="Blog yazıları"/);
  assert.doesNotMatch(h, /<img/, 'yayına girmeyen bölümde görsel yok');
  const css = readFileSync(new URL(CSS_YOLU, import.meta.url), 'utf8');
  assert.doesNotMatch(css, /filter:blur\(2/, 'bulanıklık kaldırıldı');
  assert.doesNotMatch(h, /Karışık yaş|Evde pratik yaşam|Uyku rutini/, 'tasarımdaki örnek başlıklar canlıya girmez');
  assert.match(h, /Eğitimler ve etkinlikler/);
  assert.match(h, /Planlanmış eğitim veya etkinlik yok/);
  const acik = egpSayfaHtml({ayar: egpAyarlari({egpBlog: true, egpPodcast: true, egpAyinOnerileri: true}), simdi});
  assert.doesNotMatch(acik, /egp-yakinda-rozet/);
  assert.doesNotMatch(egpSayfaHtml({baslik: false}), /egp-sh/);
});

test('Blog yazıları: gerçek başlıklar resimsiz kutularda; dokununca yazı adıyla Yakında penceresi', () => {
  const json = JSON.parse(readFileSync(new URL(CSS_YOLU.replace('egp.css', 'egp-yazilar.json'), import.meta.url), 'utf8'));
  const sec = egpYazilariSec(json);
  assert.equal(sec.length, 8);
  assert.ok(json.yazilar.length >= sec.length);
  assert.deepEqual(egpYazilariSec([{baslik: 'x', url: 'javascript:1'}, {baslik: '', url: 'https://a'}]), [], 'yalnız https ve başlıklı');
  const h = egpSayfaHtml({yazilar: json, kitap: {erisim: false}, etkinlik: {liste: []}, simdi});
  const blog = h.slice(h.indexOf('<h3>Blog yazıları</h3>'), h.indexOf('<h3>Podcast</h3>'));
  assert.match(blog, new RegExp(`<strong>${sec[0].baslik.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, '&#39;')}</strong>`));
  assert.match(blog, /data-egp-yakinda-yazi="/);
  assert.doesNotMatch(blog, /<img/, 'yayına girene kadar görsel yok');
});

test('Kitap Kulübü: erişimi olmayana liste yok; sıradaki → geçmiş; kapak görseli kitap görünümünde', () => {
  const yok = egpSayfaHtml({kitap: {erisim: false}, etkinlik: {liste: []}, simdi});
  assert.match(yok, /Annelere özel aylık kitap buluşmaları/);
  assert.doesNotMatch(yok, /data-egp-kitap=/);
  assert.doesNotMatch(egpSayfaHtml({gorunum: 'kitaplar', kitap: {erisim: false}, simdi}), /data-egp-kitap=/);
  const s = egpKitaplariSirala([
    {id: 'a', title: 'A', date: '2026-10-22T19:00:00+03:00'},
    {id: 'b', title: 'B', date: '2026-12-24T19:00:00+03:00'},
    {id: 'c', title: 'C', date: '2026-11-26T19:00:00+03:00'}
  ], simdi);
  assert.deepEqual(s.map(k => [k.id, k.etiket]), [['b', 'Sıradaki buluşma'], ['c', 'Geçmiş buluşma'], ['a', 'Geçmiş buluşma']]);
  assert.equal(egpKitaplariSirala([{id: 'c', date: '2026-11-26T19:00:00+03:00'}], simdi)[0].etiket, 'Son buluşma');
  const h = egpSayfaHtml({kitap: {erisim: true, kitaplar: [{id: 'x', title: '<b>X</b>', date: '2026-12-24T19:00:00+03:00'}]}, etkinlik: {liste: []}, simdi});
  assert.match(h, /&lt;b&gt;X&lt;\/b&gt;/, 'başlık kaçışlı');
  assert.match(egpKitapKapagi({title: 'K', kapak: 'data:image/jpeg;base64,AAAA'}), /<span class="egp-kapak"><img src="data:image\/jpeg;base64,AAAA" alt="K kapağı"/);
  assert.match(egpKitapKapagi({title: 'K', kapak: 'javascript:alert(1)'}), /egp-kapak cizim/, 'güvensiz kaynak yerine çizilmiş kapak');
});

test('Kitap kapağı: etkinlikler sitesinde aynı güne girilen buluşmanın kapağı', () => {
  const kap = 'https://firebasestorage.googleapis.com/kapak.jpg';
  const liste = [egpEtkinlikDuzenle(site({id: 'k', title: 'Annelerle Kitap Kulübü: Beni Ödülle Cezalandırma', date: '2026-12-30', kitapKapagi: kap})),
    egpEtkinlikDuzenle(site({id: 'z', title: 'Başka', date: '2026-12-30'}))];
  const [a, b] = egpKitapKapaklariEsle([{id: 'b', title: 'Beni Ödülle Cezalandırma', date: '2026-12-30T19:00:00+03:00'}, {id: 'c', title: 'Eski', date: '2026-11-26T19:00:00+03:00'}], liste);
  assert.equal(a.kapak, kap);
  assert.equal(b.kapak, undefined);
  assert.equal(egpEtkinlikDuzenle(site({kitapKapagi: 'http://x'})).kitapKapagi, '', 'yalnız https');
  const h = egpSayfaHtml({gorunum: 'kitaplar', kitap: {erisim: true, kitaplar: [{id: 'b', title: 'Beni Ödülle Cezalandırma', date: '2026-12-30T19:00:00+03:00'}]}, etkinlik: {liste}, simdi});
  assert.match(h, /<span class="egp-kapak buyuk"><img src="https:\/\/firebasestorage\.googleapis\.com\/kapak\.jpg"/);
});

test('Kitaplarımız (Tümünü gör): sıradaki buluşma "Okumaya geç", okuduklarımız ızgarada', () => {
  const h = egpSayfaHtml({gorunum: 'kitaplar', kitap: {erisim: true, kitaplar: [
    {id: 'b', title: 'Sıradaki', authors: 'Y', date: '2026-12-30T19:00:00+03:00', place: 'Okul lobisi', leader: 'PDR'},
    {id: 'c', title: 'Eski', date: '2026-11-26T19:00:00+03:00'}
  ]}, simdi});
  assert.match(h, /Sıradaki buluşma/);
  assert.match(h, /30 Aralık · 19\.00/);
  assert.match(h, /data-egp-kitap="b">Okumaya geç/);
  assert.doesNotMatch(h, /Kulüp alanına git/);
  assert.match(h, /Okuduklarımız<\/h3><div class="egp-izgara"><button type="button" class="egp-kc genis" data-egp-kitap="c">/);
});

test('Etkinlikler sitesi kaydı: yalnız yayındakiler; alanlar ve kontenjan', () => {
  assert.equal(egpEtkinlikDuzenle(site({status: 'draft'})), null);
  assert.equal(egpEtkinlikDuzenle({baslik: 'Portal takvimi', tarih: '2026-12-18'}), null, 'portal takvim kaydı alınmaz');
  assert.equal(egpEtkinlikDuzenle(site({date: ''})), null);
  const e = egpEtkinlikDuzenle(site(), 'evt-1');
  assert.equal(e.id, 'evt-1');
  assert.equal(e.saat, '19.00');
  assert.equal(e.kalan, 6);
  assert.equal(e.katilimci, 'Annelere özel');
  assert.equal(e.konum, 'Okul lobisi');
  assert.equal(egpEtkinlikDuzenle(site({images: ['javascript:x']})).gorsel, '', 'yalnız https veya görsel verisi');
  assert.equal(egpEtkinlikDuzenle(site({type: 'bilinmeyen'})).tur, 'atolye');
  assert.equal(egpKayitAdresi('evt 1'), 'https://etkinlikler.bircicekkoleji.com/?etkinlik=evt%201');
  const liste = [site({id: 'a', date: '2026-12-21', type: 'atolye', capacity: 10, filledSpots: 10}), site({id: 'b'}), site({id: 'c', date: '2026-11-01', type: 'gezi'}), site({id: 'd', date: '2026-12-11', startTime: '10:00'})].map(k => egpEtkinlikDuzenle(k));
  const sec = egpEtkinlikleriSec(liste, simdi);
  assert.deepEqual(sec.yaklasan.map(e => e.id), ['d', 'b', 'a'], 'bugün dahil, yakın önce');
  assert.deepEqual(sec.gecmis.map(e => e.id), ['c']);
  assert.deepEqual(sec.turler, ['egitim', 'atolye', 'gezi']);
  assert.deepEqual(egpEtkinlikleriSec(liste, simdi, 'atolye').yaklasan.map(e => e.id), ['a']);
  const ana = egpSayfaHtml({kitap: {erisim: false}, etkinlik: {liste}, simdi});
  assert.match(ana, /data-egp-etkinlik="d"/);
  assert.match(ana, /src="https:\/\/firebasestorage\.googleapis\.com\/x\.jpg"/, 'sitedeki kapak görseli');
  assert.match(ana, /data-egp-tumu="etkinlikler"/);
  const tum = egpSayfaHtml({gorunum: 'etkinlikler', etkinlik: {liste}, filtre: {tur: 'atolye'}, simdi});
  assert.match(tum, /data-egp-tur="atolye" aria-pressed="true"/);
  assert.match(tum, /Kontenjan dolu/);
  assert.match(tum, /İncele/);
  assert.doesNotMatch(tum, /data-egp-etkinlik="b"/, 'filtre dışı');
  const gec = egpSayfaHtml({gorunum: 'etkinlikler', etkinlik: {liste}, filtre: {donem: 'gecmis'}, simdi});
  assert.match(gec, /data-egp-etkinlik="c"/);
  assert.match(gec, /Tamamlandı/);
  assert.doesNotMatch(gec, /Kayıt ol/);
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
  assert.doesNotMatch(h, /<option value="egitim">/, 'eğitimler takvimden değil etkinlikler sitesinden gelir');
  assert.match(h, /getDocs\(collection\(db, "etkinlikler"\)\)/);
  assert.match(h, /window\.open\(m\.egpKayitAdresi\(id\), "_blank", "noopener"\)/);
});

test('EGP ortak dosyaları ZEKY ile birebir', { skip: !process.env.ZEKY_DIR }, () => {
  for (const f of ['egp.mjs', 'egp.css', 'egp-yazilar.json'])
    assert.equal(readFileSync(new URL(`../js/egp/${f}`, import.meta.url), 'utf8'), readFileSync(`${process.env.ZEKY_DIR}/www/js/egp/${f}`, 'utf8'), f);
});
