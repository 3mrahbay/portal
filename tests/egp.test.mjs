import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {egpPaylasGoster, egpBegendiMi, egpIlerleme, egpCalarListeAyarla, egpPodcastCal, egpPodcastGoster, EGP_VARSAYILAN, egpAyarlari, egpBagla, egpKartHtml, egpSayfaHtml, egpKitaplariSirala, egpKitapKapagi, egpEtkinlikDuzenle, egpEtkinlikleriSec, egpKayitAdresi, egpKitapKapaklariEsle, egpYazilariSec, EGP_KAYNAKLAR, egpIcerikDuzenle, egpIcerikleriBirlestir, egpIcerikleriYukle, egpIcerikOnbellek, egpAyinOnerileri} from '../js/egp/egp.mjs';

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
  assert.match(h, /m\.egpIcerikleriYukle\(\)\.then/, 'Blog ve Podcast sitelerin canlı akışından');
  assert.doesNotMatch(h, /fetch\(`js\/egp\/egp-yazilar\.json/);
});

test('EGP ortak dosyaları ZEKY ile birebir', { skip: !process.env.ZEKY_DIR }, () => {
  for (const f of ['egp.mjs', 'egp.css', 'egp-yazilar.json'])
    assert.equal(readFileSync(new URL(`../js/egp/${f}`, import.meta.url), 'utf8'), readFileSync(`${process.env.ZEKY_DIR}/www/js/egp/${f}`, 'utf8'), f);
});

// ── Blog yazıları ve Podcast: beş sitenin /egp.json akışı ──
const yazi = (o = {}) => ({kod: 'mo-a', tur: 'yazi', baslik: 'Uyku rutini', ozet: 'Kısa özet', yazar: 'Emrah Bay', yayin: '2026-12-10T10:00:00+03:00', url: 'https://montessoriokulu.com/rehber/anne/uyku', gorsel: 'https://montessoriokulu.com/k.jpg', okuma_dk: 5, ...o});
const bolum = (o = {}) => ({kod: 'ci-001', tur: 'podcast', baslik: 'Kelime Sayısı Değil, Karşılıklı Konuşma', yayin: '2026-12-09T12:00:00+03:00', url: 'https://montessoriokulu.com/podcast/kelime', gorsel: 'https://montessoriokulu.com/podcast/kapak.png', ses_url: 'https://montessoriokulu.com/podcast/ses/ci-001.mp3', sure_sn: 330, podcast: 'Çocuğu İzle Podcast', ...o});
const acik = egpAyarlari({egpBlog: true, egpPodcast: true, egpAyinOnerileri: true});

test('EGP akış kaynakları: beş site, kesin https adresleri', () => {
  assert.deepEqual(EGP_KAYNAKLAR.map((k) => k.adres), ['https://montessoriokulu.com/egp.json', 'https://www.evdemontessori.com/egp.json', 'https://tuzlakres.com.tr/egp.json', 'https://tuzlaanaokulu.com.tr/egp.json', 'https://tuzlaormanokulu.com/egp.json']);
});

test('EGP içerik: yalnız güvenli kayıtlar; adres akışın sitesinde, podcastin sesi https', () => {
  const i = egpIcerikDuzenle(yazi(), 'montessoriokulu.com');
  assert.equal(i.siteAd, 'Montessori Okulu');
  assert.equal(i.okuma, 5);
  assert.equal(egpIcerikDuzenle(yazi({url: 'https://kotu.example/x'}), 'montessoriokulu.com'), null, 'başka siteye giden adres');
  assert.equal(egpIcerikDuzenle(yazi({url: 'javascript:alert(1)'}), 'montessoriokulu.com'), null);
  assert.equal(egpIcerikDuzenle(yazi(), 'bilinmeyen.com'), null, 'listede olmayan kaynak');
  assert.equal(egpIcerikDuzenle(yazi({gorsel: 'http://x/k.jpg'}), 'montessoriokulu.com').gorsel, '', 'yalnız https görsel');
  assert.equal(egpIcerikDuzenle(bolum({ses_url: 'http://x.mp3'}), 'montessoriokulu.com'), null);
  assert.equal(egpIcerikDuzenle(yazi({url: 'https://www.evdemontessori.com/rehber/a/'}), 'evdemontessori.com').site, 'evdemontessori.com', 'www. eşleşir');
});

test('EGP içerik: gelecekteki yayın gösterilmez, yeni önce, aynı adres bir kez', () => {
  const l = egpIcerikleriBirlestir([
    {site: 'montessoriokulu.com', icerikler: [yazi(), yazi({kod: 'gelecek', url: 'https://montessoriokulu.com/rehber/anne/yarin', yayin: '2026-12-20T10:00:00+03:00'}), bolum(), yazi()]},
    {site: 'tuzlaormanokulu.com', icerikler: [yazi({url: 'https://tuzlaormanokulu.com/veli-rehberi/a', yayin: '2026-12-11T10:00:00+03:00'})]}
  ], simdi);
  assert.deepEqual(l.map((i) => i.url), ['https://tuzlaormanokulu.com/veli-rehberi/a', 'https://montessoriokulu.com/rehber/anne/uyku', 'https://montessoriokulu.com/podcast/kelime']);
});

test('EGP akış yükleme: okunamayan site önbellekten; hiçbiri yoksa hata', async () => {
  const depo = new Map(); const d = {getItem: (k) => depo.get(k) ?? null, setItem: (k, v) => depo.set(k, v)};
  const cevap = (v) => ({ok: true, json: async () => v});
  const getir1 = async (u) => u.includes('montessoriokulu') ? cevap({icerikler: [yazi()]}) : u.includes('tuzlakres') ? cevap({icerikler: [yazi({url: 'https://tuzlakres.com.tr/a/'})]}) : {ok: false, status: 404};
  const s1 = await egpIcerikleriYukle({getir: getir1, depo: d, simdi});
  assert.equal(s1.liste.length, 2);
  assert.equal(egpIcerikOnbellek(d, simdi).liste.length, 2);
  const getir2 = async (u) => u.includes('montessoriokulu') ? cevap({icerikler: []}) : Promise.reject(new Error('ağ yok'));
  const s2 = await egpIcerikleriYukle({getir: getir2, depo: d, simdi});
  assert.deepEqual(s2.liste.map((i) => i.site), ['tuzlakres.com.tr'], 'Kreş önbellekten, Montessori taze (boş)');
  const s3 = await egpIcerikleriYukle({getir: () => Promise.reject(new Error('x')), depo: {getItem: () => null, setItem() {}}, simdi});
  assert.deepEqual(s3, {liste: [], hata: true});
});

test('EGP açık: Blog ve Podcast kendi görselleriyle; dokununca yazı açılır, podcast çalar', () => {
  const liste = egpIcerikleriBirlestir([{site: 'montessoriokulu.com', icerikler: [yazi(), bolum()]}], simdi);
  const h = egpSayfaHtml({ayar: acik, icerik: {liste}, kitap: {erisim: false}, etkinlik: {liste: []}, simdi});
  const blog = h.slice(h.indexOf('<h3>Blog yazıları</h3>'), h.indexOf('<h3>Podcast</h3>'));
  assert.match(blog, /data-egp-yazi="https:\/\/montessoriokulu\.com\/rehber\/anne\/uyku"/);
  assert.match(blog, /<img src="https:\/\/montessoriokulu\.com\/k\.jpg"/);
  assert.match(blog, /data-egp-tumu="yazilar"/);
  const pod = h.slice(h.indexOf('<h3>Podcast</h3>'));
  assert.match(pod, /data-egp-podcast="https:\/\/montessoriokulu\.com\/podcast\/ses\/ci-001\.mp3"/);
  assert.match(pod, /Çocuğu İzle Podcast/);
  assert.match(pod, /6 dk/);
  assert.doesNotMatch(h, /egp-yakinda-rozet/);
  const yuk = egpSayfaHtml({ayar: acik, simdi});
  assert.match(yuk, /egp-c-kalip yukleniyor/);
  const hata = egpSayfaHtml({ayar: acik, icerik: {liste: [], hata: true}, simdi});
  assert.match(hata, /Blog yazıları yüklenemedi/);
  const bos = egpSayfaHtml({ayar: acik, icerik: {liste: []}, simdi});
  assert.match(bos, /Yeni yazılar yakında/);
  assert.match(bos, /Yeni bölümler yakında/);
});

test('EGP kapalıyken: canlı yazı başlıkları "Yakında" kutularında, açılmaz', () => {
  const liste = egpIcerikleriBirlestir([{site: 'tuzlaanaokulu.com.tr', icerikler: [yazi({url: 'https://tuzlaanaokulu.com.tr/a/', baslik: 'Okulda ne yaptı?'})]}], simdi);
  const h = egpSayfaHtml({icerik: {liste}, kitap: {erisim: false}, etkinlik: {liste: []}, simdi});
  assert.match(h, /data-egp-yakinda-yazi="Okulda ne yaptı\?"/);
  assert.match(h, /Tuzla Anaokulu/);
  assert.doesNotMatch(h, /data-egp-yazi=|data-egp-podcast=/);
  assert.doesNotMatch(egpSayfaHtml({gorunum: 'podcast', icerik: {liste}, simdi}), /data-egp-gorunum="podcast"/, 'bayrak kapalıyken alt ekran açılmaz');
});

test('Ayın önerileri: bu ayın podcastleri, her siteden en yeni yazı ve ayın sıradaki etkinliği', () => {
  const liste = egpIcerikleriBirlestir([
    {site: 'montessoriokulu.com', icerikler: [yazi(), yazi({url: 'https://montessoriokulu.com/rehber/anne/eski', yayin: '2026-12-02T10:00:00+03:00'}), bolum(), yazi({url: 'https://montessoriokulu.com/rehber/anne/kasim', yayin: '2026-11-20T10:00:00+03:00'})]},
    {site: 'evdemontessori.com', icerikler: [yazi({url: 'https://www.evdemontessori.com/a/', yayin: '2026-12-05T10:00:00+03:00'})]}
  ], simdi);
  const etk = [egpEtkinlikDuzenle(site({id: 'e1', date: '2026-12-18'})), egpEtkinlikDuzenle(site({id: 'e2', date: '2027-01-08'}))];
  const o = egpAyinOnerileri(liste, etk, simdi);
  assert.deepEqual(o.icerik.map((i) => i.url), ['https://montessoriokulu.com/rehber/anne/uyku', 'https://montessoriokulu.com/podcast/kelime', 'https://www.evdemontessori.com/a/']);
  assert.equal(o.etkinlik.id, 'e1');
  const h = egpSayfaHtml({ayar: acik, icerik: {liste}, kitap: {erisim: false}, etkinlik: {liste: etk}, simdi});
  const oneri = h.slice(h.indexOf('<h3>Ayın önerileri</h3>'), h.indexOf('Kitap Kulübü'));
  assert.match(oneri, /Aralık/);
  assert.match(oneri, /data-egp-etkinlik="e1"/);
  assert.doesNotMatch(oneri, /rehber\/anne\/kasim|rehber\/anne\/eski/);
  const yeniAy = egpAyinOnerileri(liste, [], new Date('2027-01-02T12:00:00+03:00'));
  assert.equal(yeniAy.icerik.length, 3, 'ay başında en yeni içeriklerle üçe tamamlanır');
  assert.match(egpSayfaHtml({ayar: acik, icerik: {liste: []}, etkinlik: {liste: []}, simdi}), /Bu ayın önerileri hazırlanıyor/);
});

test('Tümünü gör · Blog yazıları ve Podcast: site seçimi ve büyük kartlar', () => {
  const liste = egpIcerikleriBirlestir([
    {site: 'montessoriokulu.com', icerikler: [yazi(), bolum()]},
    {site: 'tuzlakres.com.tr', icerikler: [yazi({url: 'https://tuzlakres.com.tr/a/', baslik: 'Kreşte ilk hafta'})]}
  ], simdi);
  const y = egpSayfaHtml({gorunum: 'yazilar', ayar: acik, icerik: {liste}, simdi});
  assert.match(y, /data-egp-gorunum="yazilar"/);
  assert.match(y, /data-egp-site="tuzlakres\.com\.tr"/);
  assert.equal((y.match(/class="egp-ev egp-ic yazi"/g) || []).length, 2);
  const f = egpSayfaHtml({gorunum: 'yazilar', ayar: acik, icerik: {liste}, filtre: {site: 'tuzlakres.com.tr'}, simdi});
  assert.equal((f.match(/class="egp-ev egp-ic yazi"/g) || []).length, 1);
  assert.match(f, /Kreşte ilk hafta/);
  const p = egpSayfaHtml({gorunum: 'podcast', ayar: acik, icerik: {liste}, simdi});
  assert.match(p, /EGP · PODCAST/);
  assert.match(p, /— dinle/);
  assert.match(p, /class="egp-eylem acik"/, 'büyük kartta Beğen · Kaydet · Paylaş');
  assert.doesNotMatch(p, /data-egp-site=/, 'tek site varken seçim yok');
});

test('Tıklamalar: yazı, podcast ve site seçimi platforma iletilir', () => {
  const dinleyiciler = {};
  const kok = {addEventListener: (t, f) => { dinleyiciler[t] = f; }};
  const olay = [];
  egpBagla(kok, {yazi: (u) => olay.push(['yazi', u]), podcast: (p) => olay.push(['podcast', p.ses, p.kanal]), filtre: (f) => olay.push(['filtre', f.site])});
  const el = (ozellik, dataset) => ({closest: (s) => (s === `[${ozellik}]` ? {dataset} : null)});
  dinleyiciler.click({target: el('data-egp-yazi', {egpYazi: 'https://montessoriokulu.com/a'})});
  dinleyiciler.click({target: el('data-egp-podcast', {egpPodcast: 'https://montessoriokulu.com/s.mp3', egpKanal: 'Çocuğu İzle Podcast'})});
  dinleyiciler.click({target: el('data-egp-site', {egpSite: 'tuzlakres.com.tr'})});
  assert.deepEqual(olay, [['yazi', 'https://montessoriokulu.com/a'], ['podcast', 'https://montessoriokulu.com/s.mp3', 'Çocuğu İzle Podcast'], ['filtre', 'tuzlakres.com.tr']]);
});

test('Onaylı tasarım: Ayın önerileri büyük görselli kart, Beğen · Kaydet · Paylaş ve noktalar', () => {
  const liste = egpIcerikleriBirlestir([
    {site: 'montessoriokulu.com', icerikler: [yazi(), bolum()]},
    {site: 'evdemontessori.com', icerikler: [yazi({url: 'https://www.evdemontessori.com/a/', yayin: '2026-12-05T10:00:00+03:00'})]}
  ], simdi);
  const etk = [egpEtkinlikDuzenle(site({id: 'e1', date: '2026-12-18'}))];
  const h = egpSayfaHtml({ayar: acik, icerik: {liste}, kitap: {erisim: false}, etkinlik: {liste: etk}, simdi});
  const oneri = h.slice(h.indexOf('<h3>Ayın önerileri</h3>'), h.indexOf('Kitap Kulübü'));
  assert.equal((oneri.match(/class="egp-oneri /g) || []).length, 4, '3 içerik + ayın etkinliği');
  assert.match(oneri, /class="egp-oneri yazi"[^>]*role="button"/, 'iç düğmeler için kart button değil');
  assert.match(oneri, /class="egp-oneri-zemin" src="https:\/\/montessoriokulu\.com\/k\.jpg"/, 'yazının kendi görseli');
  assert.match(oneri, /class="egp-oneri-kare" src="https:\/\/montessoriokulu\.com\/podcast\/kapak\.png"/, 'podcast kapağı kesilmeden');
  assert.match(oneri, /Podcast · 6 dk/);
  assert.match(oneri, /Yazı · 5 dk/);
  assert.match(oneri, /data-egp-begen="https:\/\/montessoriokulu\.com\/rehber\/anne\/uyku"/);
  assert.match(oneri, /data-egp-kaydet="https:\/\/montessoriokulu\.com\/podcast\/kelime"/);
  assert.match(oneri, /data-egp-paylas="etkinlik:e1"/);
  assert.doesNotMatch(oneri, /data-egp-kaydet="etkinlik:/, 'etkinlik telefona kaydedilmez');
  assert.equal((oneri.match(/<i( class="on")?><\/i>/g) || []).length, 4, 'her kart için bir nokta');
  assert.doesNotMatch(h, /Bu ay\b/, 'kartta "Bu ay" yazısı yok');
  // Sıra: Ayın önerileri → Kitap Kulübü → Blog → Podcast → Eğitimler
  const sira = ['Ayın önerileri', 'Kitap Kulübü', 'Blog yazıları', 'Podcast', 'Eğitimler ve etkinlikler'].map((b) => h.indexOf(`<h3>${b}</h3>`));
  assert.deepEqual([...sira].sort((x, y) => x - y), sira);
  // Blog, Podcast ve Eğitimler satırları küçük kart
  const blog = h.slice(h.indexOf('<h3>Blog yazıları</h3>'), h.indexOf('<h3>Podcast</h3>'));
  assert.match(blog, /class="egp-c egp-ic yazi"/);
  assert.match(blog, /5 dk · Montessori Okulu/);
  const pod = h.slice(h.indexOf('<h3>Podcast</h3>'), h.indexOf('<h3>Eğitimler'));
  assert.match(pod, /class="egp-c egp-ic podcast"/);
  assert.match(pod, /egp-c-oynat/);
  assert.match(h.slice(h.indexOf('<h3>Eğitimler')), /class="egp-c etkinlik" data-egp-etkinlik="e1"/);
  const css = readFileSync(new URL(CSS_YOLU, import.meta.url), 'utf8');
  for (const s of ['.egp-oneri{', '.egp-noktalar', '.egp-c{', '.egp-paylas-izgara', '.egp-mini{', '.egp-calar-sayfa{', '.egp-anahtar', '.egp-ep{'])
    assert.ok(css.includes(s), s);
  assert.match(css, /\.egp-mini\{[^}]*bottom:var\(--egp-calar-alt/, 'küçük çalar alt menünün üstünde');
  assert.match(css, /\.egp-calar-sayfa\{[^}]*bottom:var\(--egp-calar-alt/, 'tam ekran çalar alt menüyü kapatmaz');
});

test('Beğen, Kaydet ve Paylaş kartı açmaz; beğeni cihazda saklanır', () => {
  const eski = globalThis.localStorage;
  const veri = {};
  globalThis.localStorage = {getItem: (k) => veri[k] ?? null, setItem: (k, v) => { veri[k] = String(v); }};
  try {
    const liste = egpIcerikleriBirlestir([{site: 'montessoriokulu.com', icerikler: [yazi()]}], simdi);
    egpSayfaHtml({ayar: acik, icerik: {liste}, simdi});
    const dinleyiciler = {};
    const olay = [];
    egpBagla({addEventListener: (t, f) => { dinleyiciler[t] = f; }}, {yazi: (u) => olay.push(['yazi', u]), paylas: (p) => olay.push(['paylas', p.url])});
    const el = (ozellik, dataset) => ({closest: (s) => (s === `[${ozellik}]` ? {dataset} : null)});
    let durdu = 0;
    const url = 'https://montessoriokulu.com/rehber/anne/uyku';
    dinleyiciler.click({target: el('data-egp-begen', {egpBegen: url}), stopPropagation: () => durdu++});
    assert.equal(egpBegendiMi(url), true);
    dinleyiciler.click({target: el('data-egp-paylas', {egpPaylas: url}), stopPropagation: () => durdu++});
    assert.deepEqual(olay, [['paylas', url]], 'yazı açılmadı, paylaş açıldı');
    assert.equal(durdu, 2);
    dinleyiciler.click({target: el('data-egp-begen', {egpBegen: url}), stopPropagation() {}});
    assert.equal(egpBegendiMi(url), false, 'ikinci dokunuş geri alır');
    veri['egp:ilerleme:v1'] = JSON.stringify({'https://a/s.mp3': {t: 120, s: 480, b: false}, 'https://a/b.mp3': {t: 9, s: 9, b: true}});
    assert.deepEqual(egpIlerleme('https://a/s.mp3'), {oran: 0.25, bitti: false, t: 120});
    assert.equal(egpIlerleme('https://a/b.mp3').bitti, true);
    assert.deepEqual(egpIlerleme('https://a/yok.mp3'), {oran: 0, bitti: false, t: 0});
  } finally { globalThis.localStorage = eski; }
});

test('Çalar ve paylaş: tarayıcı dışında güvenle hiçbir şey yapmaz; eski ad yeni çalara gider', async () => {
  assert.equal(egpPodcastGoster, egpPodcastCal);
  egpCalarListeAyarla([{tur: 'podcast', ses: 'https://a/s.mp3'}, {tur: 'yazi'}, {tur: 'podcast', ses: 'http://a/x.mp3'}]);
  assert.equal(await egpPodcastCal({ses: 'https://a/s.mp3'}), undefined);
  assert.equal(egpPaylasGoster({url: 'javascript:alert(1)'}), undefined);
});
