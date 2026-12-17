import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { kartTamamlanma, imzalayanVelileri, alerjiMetni, sozlesmeEksikleri, sozlesmeAdimlari, kisaTarihSaat, servisKullaniyor, SERVIS_SECENEKLERI } from '../js/ogrenci-kart-yeni-core.js';

const tam = {ogrAyarTC: '1', ogrAyarAdSoyad: 'Ada', ogrAyarCinsiyet: 'Kız', ogrAyarDogumTarihi: '2022-03-04', ogrAyarEvAdresi: 'Tuzla',
  anneAyarAdSoyad: 'Elif', anneAyarTC: '2', anneAyarCepTel: '0555', kayitAyarSinif: 'Yasemin', kayitAyarProgram: 'Tam Gün',
  ogrAyarKanGrubu: 'A Rh+', ogrAyarYakin1Ad: 'Ayşe', ogrAyarYakin1Tel: '0555', ogrAyarYakin2Ad: 'Fatma', ogrAyarYakin2Tel: '0555'};

test('tamamlanma: hepsi dolu %100, eksikler kalem kalem', () => {
  assert.equal(kartTamamlanma(tam, 'Anne').yuzde, 100);
  const t = kartTamamlanma({...tam, ogrAyarKanGrubu: '', ogrAyarYakin2Ad: '', ogrAyarYakin2Tel: '  '}, 'Anne');
  assert.equal(t.yuzde, 80); // 12/15
  assert.deepEqual(t.kalemler.filter(k => !k.tamam).map(k => [k.id, k.sekme, k.eksikAlan]), [['kan', 'ogrenci', 'ogrAyarKanGrubu'], ['acil2', 'ogrenci', 'ogrAyarYakin2Ad']]);
});

test('tamamlanma: imzalayana göre veli alanları', () => {
  assert.deepEqual(imzalayanVelileri('Anne ve Baba'), ['anne', 'baba']);
  assert.deepEqual(imzalayanVelileri(''), ['anne']);
  const t = kartTamamlanma(tam, 'Anne ve Baba');
  const veli = t.kalemler.find(k => k.id === 'veli');
  assert.equal(veli.ad, 'Anne ve baba bilgisi');
  assert.equal(veli.tamam, false);
  assert.equal(veli.eksikAlan, 'babaAyarAdSoyad');
  assert.equal(kartTamamlanma(tam, 'Vasi').kalemler.find(k => k.id === 'veli').sekme, 'veli');
});

test('alerji metni ve sözleşme eksikleri', () => {
  assert.equal(alerjiMetni({ogrAyarGidaAlerji: ' Fıstık ', ogrAyarIlacAlerji: 'Penisilin'}), 'Fıstık · Penisilin');
  assert.equal(alerjiMetni({}), '');
  assert.deepEqual(sozlesmeEksikleri({ogrenci: {adSoyad: 'A', tcKimlik: '1', evAdresi: 'x', sinif: 'Y'}, anne: {adSoyad: 'E'}, baba: {}, odeme: {aylikAidat: 35000}}), []);
  assert.deepEqual(sozlesmeEksikleri({ogrenci: {}, anne: {}, baba: {}, odeme: {aylikAidat: 0}}).length, 6);
});

test('sözleşme adımları', () => {
  const a = sozlesmeAdimlari({eksikler: ['Ev adresi'], cikti: {tarih: '2026-12-16T11:20:00Z', kim: 'emrah@ornek.com', kimAd: 'Emrah Bay'}, imzali: false});
  assert.deepEqual(a.map(x => x.durum), ['uyari', 'tamam', 'bekliyor']);
  assert.equal(a[0].alt, '1 eksik');
  assert.equal(a[1].alt, '16 Ara 14:20 · Emrah Bay');
  assert.equal(sozlesmeAdimlari({cikti: {tarih: '2026-12-16T11:20:00Z', kim: 'mudur@ornek.com'}})[1].alt, '16 Ara 14:20 · mudur');
  assert.equal(sozlesmeAdimlari({imzali: true})[2].durum, 'tamam');
  assert.equal(kisaTarihSaat(''), '');
});

test('servis seçenekleri select değerleriyle aynı', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const i = html.indexOf('id="kayitAyarServisKullanim"');
  const sec = html.slice(i, html.indexOf('</select>', i));
  const degerler = [...sec.matchAll(/value="([^"]*)"/g)].map(m => m[1]);
  assert.deepEqual(SERVIS_SECENEKLERI.map(s => s.deger), degerler);
  assert.equal(servisKullaniyor('Kullanmıyor'), false);
  assert.equal(servisKullaniyor('Sadece Sabah'), true);
});

test('index: bayrak kapalı, kart açılışta hazırlanır, çıktı kaydı yalnız yeni kartta', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /yeniOgrenciKarti: false/);
  assert.match(html, /aidatYeniHazirla\(\);\n  ogrenciKartYeniHazirla\(\);\n\};/);
  assert.match(html, /if \(!currentOgrenci \|\| !ogrenciKartYeniKuruluMu\(\)\) return;/);
  // Taşınan alanların hepsi index'te tek
  for (const id of ['ogrAyarTC', 'anneAyarKurum', 'kayitAyarServisKullanim', 'sozlesmeImzalayan', 'sozlesmeTamDonemUcret', 'veliKopyaKart', 'ciktiOzet']) {
    assert.equal(html.split(`id="${id}"`).length - 1, 1, id);
  }
});
