// ═══════════════════════════════════════════════════════════════
// İŞBAŞI "FATURAYI KES" — taslak penceresindeki kesim bölümü
// Tüm kontroller ve kararlar sunucudadır (zeky-backend → isbasiFaturaV1):
// taslak onayı, tahsilat, banka mutabakatı, alıcı, 7 gün kuralı, mükerrer kilidi.
// Bu dosya yalnız isteği gönderir ve sonucu gösterir; fatura numarası yazmaz.
// Açma/kapama: config/ozellikBayraklari.isbasiFaturaKes (varsayılan kapalı).
// ═══════════════════════════════════════════════════════════════
import {esc, para} from '../core.js?v=290';
import {faturaTarihAraligi, trTarih} from './sure.js?v=258';

export const KESIM_BAYRAGI = 'isbasiFaturaKes';
export const KESIM_YETKILI_ROLLER = ['kurucu_mudur', 'mudur', 'muhasebe'];
// Sunucu bu sürümde yalnız Logo test ortamına bağlıdır; canlıya geçişte birlikte değişir.
export const KESIM_ORTAMI = 'test';

export function kesimYetkili(ctx) { return !!ctx?.isAdmin || KESIM_YETKILI_ROLLER.includes(ctx?.rol); }
export function kapatmaYetkili(ctx) { return !!ctx?.isAdmin || ctx?.rol === 'kurucu_mudur'; }

// Kesim yalnız kaydedilmiş, "fatura kesilecek" + "kontrol edildi" taslaktan yapılır.
export function kesimEngeli(d) {
  const p = d?.decision || {};
  if (!d?.saved || !d.version) return 'Önce taslağı kaydedin.';
  if (d.unavailable || d.stale) return 'Kaynak tahsilat değişti; taslağı yeniden kontrol edip kaydedin.';
  if (d.mevcut) return "Bu tahsilat İşbaşı'nda zaten kesildi olarak işaretli.";
  if (p.requirement !== 'required') return '“Fatura kesilecek” seçilip kaydedilmeli.';
  if (!p.reviewed || !p.taxApproved) return 'Hizmet/KDV ve taslak kontrolü işaretlenip kaydedilmeli.';
  return '';
}

// Sunucu yanıtı → ekranda gösterilecek durum
const DURUMLAR = {
  olusturuldu: ['ok', 'Fatura oluşturuldu', "Fatura İşbaşı'nda oluştu."],
  gonderiliyor: ['bilgi', 'Gönderiliyor', "İstek İşbaşı'na iletildi. Birkaç dakika içinde durumu sorgulayın."],
  reddedildi: ['tehlike', 'Fatura kesilmedi', "İşbaşı isteği reddetti; fatura oluşmadı. Sorunu düzeltip yeniden deneyebilirsiniz."],
  belirsiz: ['dikkat', 'Sonuç belirsiz', "Bağlantı sırasında sorun oldu; fatura oluşmuş olabilir. Yeniden kesmeyin; “Durumu sorgula” ile İşbaşı'nda arayın."],
  kontrol_gerekli: ['tehlike', 'Kontrol gerekli', "İşbaşı'ndaki fatura beklenenle uyuşmuyor. İşbaşı'nda faturayı açıp kontrol edin."],
  yok: ['bilgi', 'Henüz kesilmedi', 'Bu taslak için fatura işlemi yok.']
};
export function kesimDurumu(y) {
  const [ton, baslik, aciklama] = DURUMLAR[y?.durum] || DURUMLAR.yok;
  const ayrinti = [y?.faturaNo && `No ${y.faturaNo}`, y?.ettn && `ETTN ${y.ettn}`, y?.mesaj].filter(Boolean).join(' · ');
  return {ton, baslik, aciklama, ayrinti, testMi: y?.ortam === 'test', tekrarKesilebilir: y?.durum === 'reddedildi' || !y?.durum || y?.durum === 'yok'};
}

export function hataMetni(e) {
  const kod = e?.details?.kod || '';
  if (kod === 'IC_HATA' || !e?.message) return 'Beklenmeyen bir hata oluştu. Durumu sorgulayın.';
  return String(e.message).replace(/^FirebaseError:\s*/, '');
}

let servis = null;
async function cagir(veri) {
  if (!servis) {
    const [{guvenliFunctionsGetir}, {httpsCallable}] = await Promise.all([
      import('../../zeky-randevu-cutover-runtime.js'),
      import('https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js')
    ]);
    const fn = httpsCallable(await guvenliFunctionsGetir(), 'isbasiFaturaV1', {timeout: 70000});
    servis = async v => (await fn(v)).data;
  }
  return servis(veri);
}

export async function kesimAcikMi(ctx) {
  if (!kesimYetkili(ctx)) return false;
  try {
    const s = await ctx.fb.getDoc(ctx.fb.doc(ctx.db, 'config', 'ozellikBayraklari'));
    return s.exists() && s.data()?.[KESIM_BAYRAGI] === true;
  } catch { return false; }
}

const STIL = `.ft-kesim{background:#fff;border:1px solid #e0d9fb;border-radius:14px;padding:12px;display:grid;gap:8px}
.ft-kesim h3{margin:0;font-size:14px;display:flex;gap:6px;align-items:center}
.ft-kesim p{margin:0;border-radius:12px;padding:9px 12px;font-size:12.5px;line-height:1.5}
.ft-kesim .tehlike{background:#fdeeee;color:#b42318;border:1px solid #f6caca}.ft-kesim .dikkat{background:#fff7e7;color:#7a4e00;border:1px solid #f3d08a}
.ft-kesim .bilgi{background:#f1efff;color:#3b2a8f;border:1px solid #e0d9fb}.ft-kesim .ok{background:#ecfdf3;color:#067647;border:1px solid #abefc6}
.ft-kesim [data-kesim-form]{display:grid;gap:8px}.ft-kesim label{display:grid;gap:4px;font-size:12.5px}
.ft-kesim .ft-dugmeler{display:flex;flex-wrap:wrap;gap:8px}.ft-kesim .ft-hata:empty{display:none}`;
function stilEkle() {
  if (document.getElementById('kesimCss')) return;
  const st = document.createElement('style'); st.id = 'kesimCss'; st.textContent = STIL; document.head.append(st);
}

// Bölümü kurar. kirli(): pencerede kaydedilmemiş değişiklik var mı.
export async function kesimBolumu(el, ctx, d, {kirli = () => false, cagri = cagir} = {}) {
  if (!el || !(await kesimAcikMi(ctx))) return;
  stilEkle();
  const engel = kesimEngeli(d);
  const {enErken, enGec} = faturaTarihAraligi();
  let busy = false;
  el.hidden = false;
  el.innerHTML = `<h3><b>🧾</b>Faturayı Kes</h3>
   ${KESIM_ORTAMI === 'test' ? '<p class="dikkat"><b>İşbaşı TEST ortamı.</b> Gerçek fatura oluşmaz; alıcı yerine test alıcısı gider. Bu sonuç taslağa yazılmaz.</p>' : ''}
   <div data-kesim-durum role="status" aria-live="polite"></div>
   <div data-kesim-form>
    ${engel ? `<p class="bilgi">${esc(engel)}</p>` : `
    <label>Fatura tarihi<input type="date" name="kesimTarihi" min="${esc(enErken)}" max="${esc(enGec)}" value="${esc(enGec)}"><small>En erken ${esc(trTarih(enErken))}, en geç bugün</small></label>
    <p class="bilgi">${esc(para(d.amountMinor / 100))} · KDV %${esc(String((d.decision.taxRateBps ?? 0) / 100))} · ${esc(d.decision.servicePeriod || '')}</p>
    <label class="ft-onay"><input type="checkbox" name="kesimOnay"><span>Bilgileri kontrol ettim; fatura kaydedilmiş taslaktan kesilsin</span></label>
    <button type="button" class="invoice-primary" data-kes>Faturayı Kes</button>`}
   </div>
   <div class="ft-dugmeler"><button type="button" class="ft-ikincil" data-sorgula>Durumu sorgula</button><button type="button" class="ft-ikincil" data-kapat hidden>İşbaşı'nda yok, kapat</button></div>
   <p role="alert" class="ft-hata" data-kesim-hata></p>`;
  const durumEl = el.querySelector('[data-kesim-durum]'), hataEl = el.querySelector('[data-kesim-hata]');
  const formEl = el.querySelector('[data-kesim-form]'), kapatBtn = el.querySelector('[data-kapat]');
  const goster = y => {
    const s = kesimDurumu(y);
    durumEl.innerHTML = `<p class="${s.ton}"><b>${esc(s.baslik)}${s.testMi ? ' (test)' : ''}.</b> ${esc(s.aciklama)}${s.ayrinti ? `<br><small>${esc(s.ayrinti)}</small>` : ''}</p>`;
    formEl.hidden = !s.tekrarKesilebilir;
    kapatBtn.hidden = !(y?.durum === 'belirsiz' && kapatmaYetkili(ctx));
  };
  const calis = async (dugme, veri) => {
    if (busy) return null;
    busy = true; hataEl.textContent = ''; el.querySelectorAll('button').forEach(b => { b.disabled = true; });
    try { const y = await cagri(veri); goster(y); return y; }
    catch (e) {
      if (e?.details?.kod === 'IS_YOK') { goster({durum: 'yok'}); return null; }
      hataEl.textContent = hataMetni(e);
      // Zaten işlenmişse mevcut durumu göster
      if (e?.details?.kod === 'ZATEN_ISLENDI') { busy = false; await calis(null, {islem: 'durum', taslakId: d.id}); }
      return null;
    } finally { busy = false; el.querySelectorAll('button').forEach(b => { b.disabled = false; }); }
  };
  el.querySelector('[data-sorgula]').onclick = () => calis(null, {islem: 'durum', taslakId: d.id});
  kapatBtn.onclick = () => {
    if (!confirm("İşbaşı'nda bu referansla fatura bulunmadığını kontrol ettiniz mi? İş kapatılır ve taslak yeniden kesilebilir.")) return;
    calis(kapatBtn, {islem: 'belirsizKapat', taslakId: d.id, onay: 'ISBASI_DA_YOK'});
  };
  const kes = el.querySelector('[data-kes]');
  if (kes) kes.onclick = () => {
    hataEl.textContent = '';
    if (kirli()) { hataEl.textContent = 'Pencerede kaydedilmemiş değişiklik var. Önce “Taslağı kaydet”e basın.'; return; }
    if (!el.querySelector('[name=kesimOnay]').checked) { hataEl.textContent = 'Kesmeden önce bilgileri kontrol ettiğinizi işaretleyin.'; return; }
    const tarih = el.querySelector('[name=kesimTarihi]').value;
    if (!tarih || tarih < enErken || tarih > enGec) { hataEl.textContent = `Fatura tarihi ${trTarih(enErken)} ile bugün arasında olmalı.`; return; }
    calis(kes, {islem: 'kes', taslakId: d.id, surum: d.version, faturaTarihi: tarih});
  };
}
