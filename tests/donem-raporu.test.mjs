import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ayarBirlestir, yariyilSiniri, programKayitlari, bolumler, varsayilanRapor, tekTiklaDoldur,
  raporId, cumle, iyelik, raporSayfalariHtml, raporBelgesiHtml, esc
} from '../js/donem-raporu.mjs';

const alanlar = [{ id: 'mat', ad: 'Matematik', renk: '#C0392B', gruplar: [{ ad: 'Sayılar', dersler: ['Banka Oyunu', 'Kum Rakamlar'] }] },
  { id: 'dil', ad: 'Dil', renk: '#2E86C1', gruplar: [{ ad: 'Okuma', dersler: ['Kum Harfler'] }] }];
const ak = { alan: {}, kazanim: { 'mat__Sayılar__Banka Oyunu': 'Ondalık sistemi somut materyalle kavrar.' } };
const gel = {
  kayitlar: { 'mat__Sayılar__Banka Oyunu': 'U', 'mat__Sayılar__Kum Rakamlar': 'T', 'dil__Okuma__Kum Harfler': 'S' },
  tarihler: { 'mat__Sayılar__Banka Oyunu': '2026-11-20', 'mat__Sayılar__Kum Rakamlar': '2026-12-01', 'dil__Okuma__Kum Harfler': '2027-03-01' },
  detay: {
    'mat__Sayılar__Banka Oyunu': { durum: 'U', not: 'Bin küplerini kendi saydı.', fotoUrl: 'https://cdn.test/a.jpg', fotoDurum: 'onaylandi' },
    'mat__Sayılar__Kum Rakamlar': { durum: 'T', fotoUrl: 'https://cdn.test/b.jpg', fotoDurum: 'beklemede' }
  }
};

test('yarıyıl sınırı ve dönem dışı kayıtlar', () => {
  assert.equal(yariyilSiniri('2026-2027', '1'), '2027-02-01');
  const l = programKayitlari(gel, alanlar, ak, { sinir: yariyilSiniri('2026-2027', '1') });
  const dil = l.find(x => x.alan.id === 'dil');
  assert.equal(dil.kayitlar.length, 0, 'Mart kaydı 1. döneme girmez');
});

test('onaysız fotoğraf rapora girmez, tek tıkla en ileri aşama seçilir', () => {
  const veri = { montessori: programKayitlari(gel, alanlar, ak, { sinir: '2027-02-01' }) };
  const b = bolumler(veri);
  const mat = b.find(x => x.id === 'm_mat');
  assert.ok(mat);
  const kum = mat.kayitlar.find(k => k.ders === 'Kum Rakamlar');
  assert.equal(kum.fotoUrl, '', 'beklemedeki fotoğraf gizli');
  const r0 = varsayilanRapor({ ogrenciId: 'c1', ogrenciAd: 'Ada Yılmaz', sinif: 'Lavanta', donem: '2026-2027', yariyil: 1 }, b);
  assert.equal(r0.yariyil, '1'); assert.equal(r0.durum, 'taslak'); assert.equal(r0.tur, 'ana');
  const { rapor, dolanAlan } = tekTiklaDoldur(r0, b);
  assert.equal(dolanAlan, 1);
  assert.equal(rapor.secimler.m_mat, 'mat__Sayılar__Banka Oyunu');
  const k = mat.kayitlar.find(x => x.anahtar === rapor.secimler.m_mat);
  assert.match(cumle(rapor, 'm_mat', 'Ada', k), /Bin küplerini/);
  assert.equal(cumle({ ...rapor, cumleler: { m_mat: 'Öğretmen yazdı.' } }, 'm_mat', 'Ada', k), 'Öğretmen yazdı.');
});

test('fotoğrafsız alanda tek tıkla yazılı kayıt seçilir', () => {
  const veri = { montessori: programKayitlari(gel, alanlar, ak, { sinir: '2027-06-30' }) };
  const b = bolumler(veri);
  const { rapor, dolanAlan } = tekTiklaDoldur(varsayilanRapor({ ogrenciId: 'c1', ogrenciAd: 'Ada', sinif: 'L', donem: '2026-2027', yariyil: '2' }, b), b);
  assert.equal(dolanAlan, 2);
  assert.equal(rapor.secimler.m_dil, 'dil__Okuma__Kum Harfler');
});

test('rapor kimliği ve Türkçe iyelik', () => {
  assert.equal(raporId('c1', '2026-2027', '2'), 'c1__2026-2027__2');
  assert.equal(iyelik('Ada'), "Ada'nın");
  assert.equal(iyelik('Elif'), "Elif'in");
  assert.equal(iyelik('Umut'), "Umut'un");
});

test('ayarlar varsayılanla birleşir, boş listeler varsayılana döner', () => {
  const a = ayarBirlestir({ kurucuMudurAd: 'Emrah Bay', guclu: [] });
  assert.equal(a.kurucuMudurAd, 'Emrah Bay');
  assert.ok(a.guclu.length > 0);
  assert.ok(a.profil.length >= 6);
});

test('rapor çıktısı: kaçış, imzalar, aile notu yok', () => {
  const veri = { montessori: programKayitlari(gel, alanlar, ak, { sinir: '2027-02-01' }) };
  const b = bolumler(veri);
  const r = tekTiklaDoldur(varsayilanRapor({ ogrenciId: 'c1', ogrenciAd: 'Ada <b>Yılmaz</b>', sinif: 'Lavanta', donem: '2026-2027', yariyil: '1', ogretmenler: 'Zeynep' }, b), b).rapor;
  r.mektup = 'Sevgili aile <script>alert(1)</script>';
  const html = raporSayfalariHtml({ rapor: r, bolumListesi: b, ayar: ayarBirlestir({}), ogrenci: { ad: 'Ada <b>Yılmaz</b>', sinif: 'Lavanta', yas: '5 yaş 2 ay' } });
  assert.ok(!html.includes('<script>alert'));
  assert.ok(!html.includes('<b>Yılmaz</b>'));
  assert.match(html, /Sınıf Öğretmenleri/);
  assert.match(html, /Veliler/);
  assert.ok(!/Ailenin notu/i.test(html));
  assert.match(html, /https:\/\/cdn\.test\/a\.jpg/);
  const belge = raporBelgesiHtml('Başlık', html);
  assert.match(belge, /<!DOCTYPE html>/i);
  assert.match(belge, /@page/);
  assert.equal(esc('"<&'), '&quot;&lt;&amp;');
});

test('fotoğraf göstermeme seçeneği', () => {
  const veri = { montessori: programKayitlari(gel, alanlar, ak, { sinir: '2027-02-01' }) };
  const b = bolumler(veri);
  const r = tekTiklaDoldur(varsayilanRapor({ ogrenciId: 'c1', ogrenciAd: 'Ada', sinif: 'L', donem: '2026-2027', yariyil: '1' }, b), b).rapor;
  const html = raporSayfalariHtml({ rapor: r, bolumListesi: b, ayar: ayarBirlestir({}), ogrenci: { ad: 'Ada' }, fotoGoster: false });
  assert.ok(!html.includes('cdn.test/a.jpg'));
});

test('modül: öğretmen yalnız kendi sınıfını görür, yetki kuralları', async () => {
  globalThis.window = globalThis.window || {};
  const m = await import('../moduller/donem-raporu.js');
  const ogrenciList = [{ id: 'a', ogrenciAdSoyad: 'Ali Kaya', sinif: 'Lavanta' }, { id: 'b', ogrenciAdSoyad: 'Bora Er', sinif: 'Yasemin' }, { id: 'c', ogrenciAdSoyad: 'Cem Ak', sinif: 'Lavanta' }];
  const ayarListesi = { a: { kayit: { sinif: 'Lavanta' } }, b: { kayit: { sinif: 'Yasemin' } }, c: { durum: 'pasif', kayit: { sinif: 'Lavanta' } } };
  const durum = (o, a) => a?.durum || 'aktif';
  const ogr = m.raporOgrencileri({ rol: 'ogretmen', siniflar: ['Lavanta'], ogrenciList, ayarListesi }, durum);
  assert.deepEqual(ogr.map(o => o.id), ['a']);
  const koord = m.raporOgrencileri({ rol: 'egitim_koordinator', ogrenciList, ayarListesi }, durum);
  assert.deepEqual(koord.map(o => o.id), ['a', 'b']);
  assert.equal(m.yetkiliMi({ rol: 'pdr' }), false);
  assert.equal(m.yetkiliMi({ rol: 'ingilizce_ogretmeni' }), true, 'program öğretmeni kendi program raporu için');
  assert.equal(m.yetkiliMi({ rol: 'muhasebe' }), false);
  assert.equal(m.anaRaporGorur({ rol: 'ingilizce_ogretmeni' }), false);
  assert.deepEqual(m.gorunurProgramlar({ rol: 'orman_ogretmeni' }), ['orman']);
  assert.deepEqual(m.gorunurProgramlar({ rol: 'ogretmen' }), ['orman', 'degerler', 'ingilizce']);
  assert.equal(m.programDuzenler({ rol: 'orman_ogretmeni' }, 'orman'), true);
  assert.equal(m.programDuzenler({ rol: 'orman_ogretmeni' }, 'degerler'), false);
  assert.equal(m.programDuzenler({ rol: 'mudur_yardimcisi' }, 'orman'), false);
  assert.deepEqual(m.raporOgrencileri({ rol: 'orman_ogretmeni', siniflar: ['Yasemin'], ogrenciList, ayarListesi }, durum).map(o => o.id), ['b'], 'program öğretmeni yalnız kendi sınıfları');
  assert.equal(m.yetkiliMi({ rol: 'yardimci_ogretmen' }), true);
  assert.equal(m.duzenleyebilirMi({ rol: 'ogretmen' }, 'onayda'), true);
  assert.equal(m.duzenleyebilirMi({ rol: 'ogretmen' }, 'onaylandi'), false);
  assert.equal(m.duzenleyebilirMi({ rol: 'mudur_yardimcisi' }, 'taslak'), false);
  assert.equal(m.onaylayabilirMi({ rol: 'egitim_koordinator' }), true);
  assert.equal(m.onaylayabilirMi({ rol: 'ogretmen' }), false);
  assert.equal(m.yasMetni('2021-10-05', new Date('2026-12-18')), '5 yaş 2 ay');
});

test('galeri fotoğrafları: yalnız çocuğa özel, onaylı, dönem içi; çalışmaya ya da alana bağlanır', async () => {
  const { galeriFotolari, fotolariBagla, secimOku, secimYaz, kartFotosu, kayitFotolari } = await import('../js/donem-raporu.mjs');
  const veri = { montessori: programKayitlari(gel, alanlar, ak, { sinir: '2027-02-01' }) };
  const b = bolumler(veri);
  const BO = 'mat__Sayılar__Banka Oyunu';
  const g = galeriFotolari([
    { id: 'g2', ogrenciId: 'c1', durum: 'onaylandi', program: 'montessori', kazanimAnahtari: BO, gozlemDurum: 'T', url: 'https://cdn.test/g2.jpg', egitimKaydi: true, tarih: '2026-11-15' },
    { id: 'g3', hedefOgrenciId: 'c1', durum: 'onaylandi', program: 'montessori', alanId: 'mat', albumTuru: 'egitim', url: 'https://cdn.test/g3.jpg', tarih: '2026-12-01' },
    { id: 'g4', ogrenciId: 'c1', durum: 'beklemede', program: 'montessori', kazanimAnahtari: BO, url: 'https://cdn.test/g4.jpg', egitimKaydi: true },
    { id: 'g5', ogrenciId: 'c1', durum: 'onaylandi', program: 'montessori', kazanimAnahtari: BO, url: 'https://cdn.test/g5.jpg', egitimKaydi: true, tarih: '2027-03-01' },
    { id: 'g6', hedefTur: 'sinif', hedefDeger: 'Lavanta', durum: 'onaylandi', program: 'montessori', albumTuru: 'egitim', url: 'https://cdn.test/g6.jpg' },
    { id: 'g7', ogrenciId: 'c1', durum: 'onaylandi', program: 'montessori', kazanimAnahtari: BO, dosyaTipi: 'video', url: 'https://cdn.test/v.mp4', egitimKaydi: true },
    { id: 'g8', ogrenciId: 'baska', durum: 'onaylandi', program: 'montessori', kazanimAnahtari: BO, url: 'https://cdn.test/g8.jpg', egitimKaydi: true }
  ], { ogrenciId: 'c1', sinir: '2027-02-01' });
  assert.deepEqual(g.map(x => x.id), ['g2', 'g3']);
  fotolariBagla(b, g);
  const mat = b.find(x => x.id === 'm_mat');
  const bo = mat.kayitlar.find(k => k.anahtar === BO);
  assert.deepEqual(bo.fotolar.map(f => f.url).sort(), ['https://cdn.test/a.jpg', 'https://cdn.test/g2.jpg']);
  assert.deepEqual(mat.ekFotolar.map(f => f.id), ['g3']);
  assert.equal(b.find(x => x.id === 'm_dil').ekFotolar.length, 0, 'alanı belli fotoğraf başka alana gitmez');
  // seçim
  let r = { secimler: { m_mat: BO } };
  assert.deepEqual(secimOku(r, 'm_mat'), { anahtar: BO, foto: '' });
  r = { secimler: secimYaz(r, 'm_mat', BO, 'g2') };
  assert.equal(kartFotosu(mat, bo, secimOku(r, 'm_mat')), 'https://cdn.test/g2.jpg');
  r = { secimler: secimYaz(r, 'm_mat', BO, 'g3') };
  assert.equal(kartFotosu(mat, bo, secimOku(r, 'm_mat')), 'https://cdn.test/g3.jpg');
  assert.equal(kartFotosu(mat, bo, { anahtar: BO, foto: 'onayi-kalkmis' }), bo.fotoUrl, 'onayı kalkan fotoğraf yerine varsayılan');
  assert.equal(secimYaz(r, 'm_mat', '').m_mat, undefined);
  // önizlemede değiştir düğmesi var, çıktıda yok
  const rapor = { ...varsayilanRapor({ ogrenciId: 'c1', ogrenciAd: 'Ada', sinif: 'L', donem: '2026-2027', yariyil: '1' }, b), secimler: r.secimler };
  const on = raporSayfalariHtml({ rapor, bolumListesi: b, ayar: ayarBirlestir({}), ogrenci: { ad: 'Ada' }, duzenle: true });
  const cikti = raporSayfalariHtml({ rapor, bolumListesi: b, ayar: ayarBirlestir({}), ogrenci: { ad: 'Ada' } });
  assert.match(on, /data-degis="m_mat"/);
  assert.ok(!/data-degis/.test(cikti));
  assert.match(cikti, /cdn\.test\/g3\.jpg/);
  // bekleyen fotoğraf sayılır
  const { bekleyen } = kayitFotolari({ asamalar: { T: { galeriId: 'x', fotoDurum: 'beklemede' } } }, 'k');
  assert.equal(bekleyen, 1);
});
