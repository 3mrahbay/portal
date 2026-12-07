import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  arsivAcik, belgeDeposu, bitisDurumu, bordroEslesmeGecerli,
  dosyaMetasi, hazirlaDosya
} from '../js/personel-ozluk-belge-veri.mjs';

const pdf = new File(['%PDF-1.7\nÖrnek belge'], 'test.pdf');
const kisi = 'personel@example.invalid';

function ornekDepo({ etkin = true } = {}) {
  const store = new Map([['personelBelgeArsivi/_ayar', { etkin }]]);
  const auth = { currentUser: { uid: 'yonetim' } };
  const snapshot = ad => ({ data: () => store.get(ad), exists: () => store.has(ad) });
  const yol = (...parts) => parts.filter(Boolean).join('/');
  const fb = {
    doc: yol, collection: yol, getDocFromServer: async ad => snapshot(ad), serverTimestamp: () => 1,
    async runTransaction(db, callback) {
      const staged = [];
      const tx = {
        get: async ad => snapshot(ad),
        set: (ad, veri) => staged.push([ad, veri]),
        update: (ad, veri) => staged.push([ad, { ...store.get(ad), ...veri }])
      };
      const result = await callback(tx);
      for (const [ad, veri] of staged) store.set(ad, veri);
      return result;
    }
  };
  const api = { db: '', fb, auth };
  return { store, api, depo: belgeDeposu(api, kisi, true) };
}

test('bordro dönemini, geçerlilik tarihini ve uzantıya uygun içeriği doğrular', async () => {
  assert.throws(() => dosyaMetasi({ ad: 'Belge', klasor: 'bordro', donem: '2026-13' }));
  assert.throws(() => dosyaMetasi({ ad: 'Belge', klasor: 'meb', bitis: '2026-02-29' }));
  await assert.rejects(hazirlaDosya(new File(['başka içerik'], 'test.pdf'), { klasor: 'ise_alim' }), /uzantısıyla/);
  assert.equal(bitisDurumu('2026-12-30', '2026-12-07'), 'yaklasan');
  assert.equal(bitisDurumu('2026-12-06', '2026-12-07'), 'gecmis');
});

test('aynı dosyayı tekrar yüklerken kopya yaratmaz veya dönem ve klasörü ezmez', async () => {
  const { depo, store } = ornekDepo();
  const belge = await hazirlaDosya(pdf, { klasor: 'bordro', donem: '2026-12' });
  assert.equal(await depo.ekle(belge), true);
  assert.equal(await depo.ekle(belge), false);
  assert.equal(store.size, 4);
  await assert.rejects(depo.ekle({ ...belge, meta: { ...belge.meta, donem: '2026-11' } }), /farklı/);
  const yuklenen = await depo.icerik({ id: belge.meta.hash });
  assert.equal(await yuklenen.dosya.text(), await pdf.text());
});

test('arşivleme paylaşımı kaldırır ve eski sürümden gelen düzenlemeyi reddeder', async () => {
  const { depo, store } = ornekDepo();
  const belge = await hazirlaDosya(pdf, { klasor: 'sozlesme', personeleAcik: true });
  await depo.ekle(belge);
  const kayit = { id: belge.meta.hash, surum: 1 };
  await depo.guncelle(kayit, { arsiv: true, personeleAcik: false }, 'arsivle');
  const yol = `personelBelgeArsivi/${kisi}/belgeler/${kayit.id}`;
  assert.equal(store.get(yol).personeleAcik, false);
  assert.equal(store.get(yol + '/islemler/2').tur, 'arsivle');
  await assert.rejects(depo.guncelle(kayit, { ad: 'Eski düzenleme' }, 'duzenle'), /başka bir oturumda/);
  await assert.rejects(depo.ekle(belge), /arşivde/);
});

test('kurtarma sırasında oturum değiştiğinde yazma durur', async () => {
  const { depo, store, api } = ornekDepo({ etkin: false });
  assert.equal(await arsivAcik(api), false);
  const belge = await hazirlaDosya(pdf, { klasor: 'egitim' });
  api.auth.currentUser = { uid: 'farkli-oturum' };
  await assert.rejects(depo.ekle(belge), /Oturum değişti/);
  assert.equal(store.size, 1);
});

test('bordro eşleştirmesi her sayfa için farklı aktif kişi ve onay gerektirir', () => {
  const personeller = new Set([kisi, 'ikinci@example.invalid']);
  const secili = { email: kisi, onay: true };
  assert.equal(bordroEslesmeGecerli([secili, { email: 'ikinci@example.invalid', onay: true }], personeller), true);
  assert.equal(bordroEslesmeGecerli([secili, secili], personeller), false);
  assert.equal(bordroEslesmeGecerli([{ ...secili, onay: false }], personeller), false);
  assert.equal(bordroEslesmeGecerli([{ ...secili, email: 'ayrilan@example.invalid' }], personeller), false);
});
