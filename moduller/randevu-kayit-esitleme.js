// ══════════════════════════════════════════════════════════════
// PORTAL · RANDEVU KAYIT EŞİTLEME (3 Aralık 2026)
// --------------------------------------------------------------
// Sorun: "Randevuya açık öğrenci kaydı bulunamadı". Randevu servisi
// öğrenci listesini önceden yalnızca elle çalıştırılan veri köprüsünden
// alıyordu; sonradan kaydı yapılan / dönemi güncellenen öğrenciler ve
// `aktif` alanı yazılmamış onaylı veliler dışarıda kalıyordu.
//
// Kalıcı çözüm backend'de (randevuSorguV3 / randevuKomutV3):
//   • Onaylı veli her zaman aktiftir (yalnız bilinçli aktif:false kapatır).
//   • Dönem belgesinde durum:"aktif" YA DA (durum yoksa) aktif:true kabul.
//   • Veli randevu ekranını açtığında çocuklarının randevu kayıtları
//     kaynak kayıtlardan otomatik tazelenir.
//
// Bu modül yönetime "Tüm öğrencileri eşitle" düğmesi ekler: velisi ekranı
// henüz açmamış öğrenciler de personelin randevu listesine girer.
// Yalnız sayılar gösterilir; isim / e-posta dönmez. Hiçbir kayıt silinmez.
// Portal ve ZEKY aynı backend'i kullandığı için ikisinde de geçerlidir.
// ══════════════════════════════════════════════════════════════
import {
  callableCutoverAcikMi, randevuOturumDegisimiDinle, randevuServisiGetir
} from '../js/zeky-randevu-cutover-runtime.js';
import { yeniRandevuIstekAnahtari } from '../js/zeky-randevu-callable-adapter.js';

const KART_ID = 'randevuKayitEsitlemeKart';

function hataMetni(error) {
  const code = String(error?.code || '');
  if (code.includes('permission-denied')) return 'Bu işlem yalnız yönetim içindir.';
  if (code.includes('failed-precondition')) return 'Randevu sistemi şu anda yazmaya kapalı.';
  if (code.includes('unauthenticated')) return 'Oturum doğrulanamadı; sayfayı yenileyin.';
  return 'Eşitleme güvenli biçimde tamamlanamadı. Biraz sonra tekrar deneyin.';
}

function kartOlustur() {
  const kart = document.createElement('section');
  kart.id = KART_ID;
  kart.className = 'kart';
  kart.innerHTML = `
    <h2>Öğrenci kayıtlarını eşitle</h2>
    <p class="ikincil">Yeni kayıt, sınıf değişikliği ya da dönem güncellemesinden sonra
      öğrencilerin randevu listelerine doğru yansıması için kullanın. Veliler randevu
      ekranını açtığında kendi çocukları zaten otomatik eşitlenir.</p>
    <button type="button" class="birincil" data-esitle>
      <i data-lucide="refresh-cw"></i> Tüm öğrencileri eşitle</button>
    <p class="ikincil" data-sonuc role="status" aria-live="polite"></p>`;
  return kart;
}

// Sayfa önce randevu servisine bağlanır, sonra yönetim alanını (#uygulama)
// görünür yapar. Kart ancak o anda eklenir; erken kontrol "kapalı" sanıp
// vazgeçiyordu (zamanlama hatası, 3 Aralık 2026).
function hazirOlunca(yer, fn) {
  if (!yer.hidden && callableCutoverAcikMi()) { fn(); return; }
  const gozlem = new MutationObserver(() => {
    if (!yer.hidden && callableCutoverAcikMi()) { gozlem.disconnect(); fn(); }
  });
  gozlem.observe(yer, { attributes: true, attributeFilter: ['hidden'] });
}

function baslat() {
  const yer = document.getElementById('uygulama');
  if (!yer) return;
  hazirOlunca(yer, () => kartiKur(yer));
}

function kartiKur(yer) {
  if (document.getElementById(KART_ID)) return;
  const kart = kartOlustur();
  yer.appendChild(kart);
  try { globalThis.lucide?.createIcons(); } catch (_) { /* simge isteğe bağlı */ }
  const dugme = kart.querySelector('[data-esitle]');
  const sonuc = kart.querySelector('[data-sonuc]');
  let aktif = true;
  randevuOturumDegisimiDinle(() => { aktif = false; kart.remove(); });

  dugme.addEventListener('click', async () => {
    if (dugme.disabled) return;
    dugme.disabled = true;
    sonuc.textContent = 'Eşitleniyor…';
    try {
      const api = await randevuServisiGetir();
      const r = await api.randevuKayitlariniEsitle(yeniRandevuIstekAnahtari());
      if (!aktif) return;
      sonuc.textContent = `Tamamlandı · ${Number(r?.aktifOgrenci) || 0} aktif öğrenci ` +
        `randevuya açık (toplam ${Number(r?.ogrenciSayisi) || 0} kayıt), ` +
        `${Number(r?.guncellenenBelge) || 0} kayıt güncellendi.`;
    } catch (error) {
      if (aktif) sonuc.textContent = hataMetni(error);
    } finally {
      dugme.disabled = false;
    }
  });
}

baslat();
