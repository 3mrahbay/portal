import { okulGunu } from './personel-puantaj-core.js?v=2';
import { DEVIR_NEDENLERI, nobetEmail, nobetGunEkle, nobetIzinCakisiyor, nobetKisiUygun, nobetPlanDegisikligi, sabahKorunur } from './personel-nobet-core.mjs?v=1';

const koleksiyon = 'personelNobetleri';
// Nöbet atama/devir: admin, kurucu müdür, müdür ve eğitim koordinatörü (firestore nobetYonetim() ile aynı)
export const nobetYonetebilir = state => Boolean(state.isAdmin || ['kurucu_mudur', 'mudur', 'egitim_koordinator'].includes(state.rol));
const veriler = snap => snap.docs.map(d => d.data());
const kisiAdi = p => p.adSoyad || [p.ad, p.soyad].filter(Boolean).join(' ') || p.email;

export function nobetPlanDinle({ db, fb }, bas, son, guncelle, hata) {
  const q = fb.query(fb.collection(db, koleksiyon), fb.where('tarih', '>=', bas), fb.where('tarih', '<=', son));
  return fb.onSnapshot(q, { includeMetadataChanges: true }, snap => {
    guncelle(new Map(veriler(snap).map(plan => [plan.tarih, plan])), !snap.metadata.fromCache);
  }, hata);
}

export function nobetHareketDinle({ db, fb }, bas, son, email, guncelle, hata) {
  const kosullar = bas === son ? [fb.where('tarih', '==', bas)]
    : [fb.where('tarih', '>=', bas), fb.where('tarih', '<=', son)];
  if (email) kosullar.push(fb.where('personelEmail', '==', email));
  return fb.onSnapshot(fb.query(fb.collection(db, 'puantaj'), ...kosullar), { includeMetadataChanges: true },
    snap => guncelle(veriler(snap), !snap.metadata.fromCache), hata);
}

export function nobetIzinDinle({ db, fb }, guncelle, hata) {
  return fb.onSnapshot(fb.collection(db, 'izinTalepleri'), { includeMetadataChanges: true },
    snap => guncelle(veriler(snap), !snap.metadata.fromCache), hata);
}

export async function nobetPersoneller(api) {
  const { db, fb } = api;
  const snap = await fb.getDocsFromServer(fb.collection(db, 'personeller'));
  return snap.docs.map(d => ({ ...d.data(), email: d.id })).filter(nobetKisiUygun)
    .map(p => ({ email: p.email, ad: kisiAdi(p) })).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
}

export async function nobetGecmisi({ db, fb }, tarih) {
  const q = fb.query(fb.collection(db, koleksiyon, tarih, 'islemler'), fb.orderBy('surum', 'desc'));
  return veriler(await fb.getDocsFromServer(q));
}

export async function nobetKaydet(api, { tarih, surum, email, kapali = false, neden = '' }) {
  const { db, fb, state } = api;
  if (!nobetYonetebilir(state)) throw new Error('Nöbet planı için yönetim yetkisi gerekir.');
  const oturum = state.currentUser;
  email = nobetEmail(email);
  const planRef = fb.doc(db, koleksiyon, tarih);
  const izRef = fb.doc(fb.collection(db, koleksiyon, tarih, 'islemler'));
  const izinSorgusu = kapali ? null : fb.query(fb.collection(db, 'izinTalepleri'), fb.where('personelEmail', '==', email));
  const izinler = izinSorgusu ? veriler(await fb.getDocsFromServer(izinSorgusu)) : [];
  return fb.runTransaction(db, async tx => {
    if (api.state.currentUser !== oturum) throw new Error('Oturum değişti. İşlemi yeniden açın.');
    const planSnap = await tx.get(planRef);
    const onceki = planSnap.exists() ? planSnap.data() : null;
    const simdi = new Date();
    let kisi = null;
    if (!kapali) {
      const bolumler = sabahKorunur(tarih, simdi) ? ['aksam'] : ['sabah', 'aksam'];
      if (izinler.some(izin => nobetIzinCakisiyor(izin, tarih, bolumler))) {
        throw new Error('Personelin nöbet saatiyle çakışan onaylı izni var.');
      }
      const staff = await tx.get(fb.doc(db, 'personeller', email));
      if (!staff.exists() || !nobetKisiUygun(staff.data())) throw new Error('Bu personel artık aktif değil.');
      kisi = { email, ad: String(kisiAdi({ ...staff.data(), email })).slice(0, 160) };
    }
    const plan = nobetPlanDegisikligi({ tarih, onceki, surum, kisi, kapali, neden, id: izRef.id, simdi });
    tx.set(planRef, plan);
    tx.set(izRef, {
      surum: plan.surum, zaman: fb.serverTimestamp(), yapan: nobetEmail(oturum.email),
      tur: kapali ? 'kapatma' : onceki?.gorevli ? 'devir' : 'atama',
      neden: onceki?.gorevli && !kapali && Object.hasOwn(DEVIR_NEDENLERI, neden) ? neden : '',
      onceki: onceki?.gorevli ?? null, yeni: plan.gorevli,
    });
    return plan;
  });
}

export function oncekiHaftadanNobetAdaylari(bas, onceki, guncel, bugun = okulGunu()) {
  return Array.from({ length: 7 }, (_, i) => nobetGunEkle(bas, i))
    .filter(tarih => tarih >= bugun && !guncel.has(tarih))
    .map(tarih => ({ tarih, email: onceki.get(nobetGunEkle(tarih, -7))?.gorevli?.email }))
    .filter(a => a.email);
}
