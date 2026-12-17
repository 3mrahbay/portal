// ═══════════════════════════════════════════════════════════════
// İŞBAŞI "FATURAYI KES" — taslak penceresindeki kesim bölümü
// İki aşama (Logo, 11 Ara 2026): 1) Faturayı Kes → İşbaşı'nda TASLAK,
// 2) GİB'e Gönder → ayrı onay. Yanlış taslak GİB'e gitmeden silinebilir;
// GİB'e gitmiş e-Arşiv yalnız kurucu müdür tarafından gerekçeyle iptal edilir.
// GİB'e Gönder sonrası fatura İşbaşı'nda imza sırasına girer ("kuyrukta"); "GİB'e iletildi"
// yalnız İşbaşı'nda doğrulanınca gösterilir (17 Ara 2026 testi).
// Tüm kontroller ve kararlar sunucudadır (zeky-backend → isbasiFaturaV1).
// Bu dosya yalnız isteği gönderir ve sonucu gösterir; Firestore'a yazmaz.
// Açma/kapama: config/ozellikBayraklari.isbasiFaturaKes (varsayılan kapalı).
// ═══════════════════════════════════════════════════════════════
import {esc, para} from '../core.js?v=291';
import {faturaTarihAraligi, trTarih} from './sure.js?v=258';
import {engeller} from './core.js?v=251';

export const KESIM_BAYRAGI = 'isbasiFaturaKes';
export const KESIM_YETKILI_ROLLER = ['kurucu_mudur', 'mudur', 'muhasebe'];
// Sunucu bu sürümde yalnız Logo test ortamına bağlıdır; canlıya geçişte birlikte değişir.
export const KESIM_ORTAMI = 'test';
// İşbaşı'nı yormamak için toplu işlemde istekler arası bekleme (Logo önerisi)
export const TOPLU_ARALIK_MS = 1200;

export function kesimYetkili(ctx) { return !!ctx?.isAdmin || KESIM_YETKILI_ROLLER.includes(ctx?.rol); }
export function kapatmaYetkili(ctx) { return !!ctx?.isAdmin || ctx?.rol === 'kurucu_mudur'; }

// Kesim yalnız kaydedilmiş, "fatura kesilecek" + "kontrol edildi" taslaktan yapılır.
export function kesimEngeli(d) {
  const p = d?.decision || {};
  if (d?.unavailable || d?.stale) return 'Kaynak tahsilat değişti; taslağı yeniden kontrol edip kaydedin.';
  if (d?.mevcut) return "Bu tahsilat İşbaşı'nda zaten kesildi olarak işaretli.";
  // Tahsilat kaydından gelen engeller kaydetmekle çözülmez: önce bunlar söylenir.
  const kayitEngeli = engeller(d);
  if (kayitEngeli.length) return `Bu tahsilattan fatura kesilemez: ${kayitEngeli.map(engelAciklamasi).join(' ')}`;
  if (!d?.saved || !d.version) return 'Taslak henüz kaydedilmedi: “Fatura kesilecek” seçili iken alttaki iki kutuyu işaretleyip “Taslağı kaydet” ile kaydedin. Kaydedince “Faturayı Kes” düğmesi burada açılır.';
  if (p.requirement !== 'required') return '“Fatura kesilecek” seçilip alttaki iki kutu işaretlenerek “Taslağı kaydet” ile kaydedilmeli.';
  if (!p.reviewed || !p.taxApproved) return 'Alttaki iki kutu (hizmet/KDV ve taslak kontrolü) işaretlenip “Taslağı kaydet” ile kaydedilmeli. Kaydedince “Faturayı Kes” düğmesi burada açılır.';
  return '';
}

const ENGEL_ACIKLAMALARI = {
  'Tekil tahsilat kimliği doğrulanmalı': "Bu ayın ödeme kaydında ayrı bir tahsilat hareketi yok (eski usulle ya da peşin ödemeden “ödendi” işaretlenmiş). Aynı para iki kez faturalanmasın diye kesim kapalı. Ödemenin faturası kesildiyse “İşbaşı'nda zaten kesildi” ya da gerekçesiyle “Fatura kesilmeyecek” seçin; kesilmediyse aşağıdaki “Tahsilat kaydına çevir” ile tekil kayda çevirin.",
  'Aynı tahsilat birden fazla kez görünüyor': 'Aynı tahsilat kaydı birden fazla görünüyor; Ödemeler ekranında mükerrer hareketi düzeltin.',
  'İade / düzeltme mutabakatı gerekli': 'Bu tahsilatta iade ya da düzeltme hareketi var; önce Ödemeler ekranında netleştirin.',
  'Öğrenci hareket toplamları uyuşmuyor': 'Öğrencinin ödeme hareketlerinin toplamı plandaki tutarla uyuşmuyor; Ödemeler ekranında kontrol edin.',
  'Banka hareketi ile eşleşme doğrulanmalı': 'Banka eşleştirmesi tahsilat tutarıyla uyuşmuyor; eşleştirmeyi düzeltin.'
};
export const engelAciklamasi = e => ENGEL_ACIKLAMALARI[e] || `${e}.`;

// Sunucudaki iş durumuna göre yapılabilecekler (sunucu aynı kuralları ayrıca uygular)
const KESILEBILIR = ['yok', 'reddedildi', 'silindi', 'iptal'];
export function eylemler(y, ctx) {
  const durum = y?.durum || 'yok', gib = y?.gibDurumu || null;
  return {
    kes: KESILEBILIR.includes(durum),
    gonder: durum === 'olusturuldu' && [null, 'reddedildi', 'belirsiz'].includes(gib),
    sil: ['olusturuldu', 'kontrol_gerekli'].includes(durum) && [null, 'reddedildi'].includes(gib),
    iptal: durum === 'olusturuldu' && gib === 'gonderildi' && kapatmaYetkili(ctx),
    kapat: durum === 'belirsiz' && kapatmaYetkili(ctx)
  };
}

// Sunucu yanıtı → ekranda gösterilecek durum
export function kesimDurumu(y) {
  const durum = y?.durum || 'yok', gib = y?.gibDurumu || null;
  let s = ['bilgi', 'Henüz kesilmedi', 'Bu taslak için İşbaşı işlemi yok.', 'Kesilmedi'];
  if (durum === 'gonderiliyor') s = ['bilgi', "İşbaşı'na iletiliyor", 'Birkaç dakika içinde durumu sorgulayın.', 'İletiliyor'];
  else if (durum === 'reddedildi') s = ['tehlike', 'Taslak oluşmadı', 'İşbaşı isteği reddetti; fatura oluşmadı. Sorunu düzeltip yeniden kesebilirsiniz.', 'Reddedildi'];
  else if (durum === 'belirsiz') s = ['dikkat', 'Sonuç belirsiz', "Bağlantıda sorun oldu; İşbaşı'nda taslak oluşmuş olabilir. Yeniden kesmeyin; “Durumu sorgula” ile arayın.", 'Belirsiz'];
  else if (durum === 'kontrol_gerekli') s = ['tehlike', 'Kontrol gerekli', "İşbaşı'ndaki taslak beklenenle uyuşmuyor. GİB'e göndermeyin; İşbaşı'nda kontrol edip gerekirse taslağı silin.", 'Kontrol'];
  else if (durum === 'silindi') s = ['bilgi', 'İşbaşı taslağı silindi', 'Gerekirse taslağı düzeltip yeniden kesebilirsiniz.', 'Silindi'];
  else if (durum === 'iptal') s = ['dikkat', 'Fatura iptal edildi', 'e-Arşiv fatura iptal edildi. Doğru fatura yeniden kesilebilir.', 'İptal'];
  else if (durum === 'olusturuldu') {
    if (gib === 'gonderildi') s = ['ok', "GİB'e iletildi", "İşbaşı'nda doğrulandı; fatura resmileşti.", 'GİB ✓'];
    else if (gib === 'kuyrukta') s = ['dikkat', 'İmza sırasında', "İşbaşı gönderimi aldı; fatura imzalanıp GİB'e iletilmeyi bekliyor. Birkaç dakika sonra “Durumu sorgula”ya basın. İletildiği doğrulanmadan iptal ya da silme yapılamaz.", 'Sırada'];
    else if (gib === 'gonderiliyor') s = ['bilgi', "GİB'e gönderiliyor", 'Birkaç dakika içinde durumu sorgulayın.', 'Gönderiliyor'];
    else if (gib === 'reddedildi') s = ['tehlike', "GİB'e gönderilemedi", "Taslak İşbaşı'nda duruyor. Sorunu giderip yeniden gönderebilir ya da taslağı silebilirsiniz.", 'GİB ✗'];
    else if (gib === 'belirsiz') s = ['dikkat', 'GİB gönderimi belirsiz', 'Gönderim sırasında bağlantı sorunu oldu. Birkaç dakika sonra durumu sorgulayın; gerekirse yeniden gönderin (aynı fatura ikinci kez oluşmaz).', 'GİB ?'];
    else s = ['bilgi', "İşbaşı'nda taslak oluştu", "GİB'e henüz gönderilmedi. İşbaşı'nda görüp “GİB'e Gönder”e basın; yanlışsa taslağı silin.", 'Taslak'];
  }
  const [ton, baslik, aciklama, kisa] = s;
  const ayrinti = [y?.faturaNo && `No ${y.faturaNo}`, y?.ettn && `ETTN ${y.ettn}`, y?.gibDurumKodu && `İşbaşı: ${y.gibDurumKodu}`, y?.gibMesaj, y?.mesaj].filter(Boolean).join(' · ');
  return {ton, baslik, aciklama, ayrinti, kisa, testMi: y?.ortam === 'test' || KESIM_ORTAMI === 'test'};
}

// "17 Ara 10:42" (İstanbul saati)
export function kisaZaman(ms) {
  if (!Number.isFinite(ms)) return '';
  try { return new Intl.DateTimeFormat('tr-TR', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul'}).format(new Date(ms)); }
  catch { return ''; }
}
const kimZaman = (zaman, kim) => [kisaZaman(zaman), kim].filter(Boolean).join(' · ');

// Adım çizelgesi: her adım tamam | aktif (sıradaki iş) | isleniyor | uyari | hata | bekliyor | iptal
export function adimlar(y, {engel = ''} = {}) {
  const durum = y?.durum || 'yok', gib = y?.gibDurumu || null;
  const no = y?.faturaNo ? `No ${y.faturaNo}` : '';
  let a1 = {hal: 'aktif', not: 'Sıradaki adım: kontrol edip “Faturayı Kes”e basın'};
  if (durum === 'gonderiliyor') a1 = {hal: 'isleniyor', not: "İşbaşı'na iletiliyor…"};
  else if (durum === 'belirsiz') a1 = {hal: 'uyari', not: 'Sonuç belirsiz · “Durumu sorgula” ile arayın'};
  else if (durum === 'reddedildi') a1 = {hal: 'hata', not: 'Oluşmadı · sorunu düzeltip yeniden kesin'};
  else if (durum === 'kontrol_gerekli') a1 = {hal: 'uyari', not: "Kontrol gerekli · İşbaşı'nda inceleyin"};
  else if (durum === 'silindi') a1 = {hal: 'aktif', not: 'İşbaşı taslağı silindi · yeniden kesilebilir'};
  else if (durum === 'olusturuldu' || durum === 'iptal') a1 = {hal: 'tamam', not: [no, kimZaman(y?.kesimZamani, y?.kesen)].filter(Boolean).join(' · ')};
  // Kesilebilir ama taslak hazır değil: ne yapılacağı açıkça yazılır
  if (engel && ['aktif', 'hata'].includes(a1.hal)) a1 = {hal: 'aktif', not: engel};
  let a2 = {hal: 'bekliyor', not: 'Taslak oluşunca'};
  if (durum === 'iptal') a2 = {hal: 'tamam', not: kimZaman(y?.gibZamani, y?.gonderen)};
  else if (durum === 'olusturuldu') {
    if (gib === 'gonderildi') a2 = {hal: 'tamam', not: ["İşbaşı'nda doğrulandı", kimZaman(y?.gibZamani, y?.gonderen)].filter(Boolean).join(' · ')};
    else if (gib === 'kuyrukta') a2 = {hal: 'uyari', not: ['İmza sırasında · doğrulanıyor', kimZaman(y?.gibZamani, y?.gonderen)].filter(Boolean).join(' · ')};
    else if (gib === 'gonderiliyor') a2 = {hal: 'isleniyor', not: "GİB'e gönderiliyor…"};
    else if (gib === 'belirsiz') a2 = {hal: 'uyari', not: 'Gönderim belirsiz · durumu sorgulayın'};
    else if (gib === 'reddedildi') a2 = {hal: 'hata', not: 'Gönderilemedi · nedeni aşağıda'};
    else a2 = {hal: 'aktif', not: "Sıradaki adım: İşbaşı'nda kontrol edip “GİB'e Gönder”e basın"};
  } else if (durum === 'kontrol_gerekli') a2 = {hal: 'bekliyor', not: 'Kontrol bitmeden gönderilmez'};
  const liste = [
    {ad: "İşbaşı'nda taslak", ...a1},
    {ad: "GİB'e iletim", ...a2}
  ];
  if (durum === 'iptal') liste.push({ad: 'e-Arşiv iptali', hal: 'iptal', not: 'Fatura iptal edildi'});
  return liste;
}
const ADIM_ISARET = {tamam: '✓', aktif: '•', isleniyor: '', uyari: '!', hata: '✕', bekliyor: '', iptal: '⊘'};
export function adimlarHtml(y, secenek = {}) {
  return `<ol class="ft-adimlar">${adimlar(y, secenek).map((a, i) => `<li data-hal="${a.hal}"><span class="ft-nokta" aria-hidden="true">${a.hal === 'isleniyor' ? '<i class="ft-don"></i>' : ADIM_ISARET[a.hal] || String(i + 1)}</span><div><b>${i + 1} · ${esc(a.ad)}</b>${a.not ? `<small>${esc(a.not)}</small>` : ''}</div></li>`).join('')}</ol>`;
}

export function hataMetni(e) {
  const kod = e?.details?.kod || '';
  if (kod === 'IC_HATA' || !e?.message) return 'Beklenmeyen bir hata oluştu. Durumu sorgulayın.';
  return String(e.message).replace(/^FirebaseError:\s*/, '');
}

let servis = null;
export async function cagir(veri) {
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

export const STIL = `.ft-kesim{background:#fff;border:1px solid #e0d9fb;border-radius:14px;padding:12px;display:grid;gap:8px}
.ft-kesim h3,.ft-kesim h4{margin:0;font-size:14px;display:flex;gap:6px;align-items:center}.ft-kesim h4{font-size:13px;margin-top:4px}
.ft-kesim p,.fk-toplu p.fk-not{margin:0;border-radius:12px;padding:9px 12px;font-size:12.5px;line-height:1.5}
.ft-kesim .tehlike,.fk-toplu .tehlike{background:#fdeeee;color:#b42318;border:1px solid #f6caca}.ft-kesim .dikkat,.fk-toplu .dikkat{background:#fff7e7;color:#7a4e00;border:1px solid #f3d08a}
.ft-kesim .bilgi,.fk-toplu .bilgi{background:#f1efff;color:#3b2a8f;border:1px solid #e0d9fb}.ft-kesim .ok,.fk-toplu .ok{background:#ecfdf3;color:#067647;border:1px solid #abefc6}
.ft-kesim [data-blok]{display:grid;gap:8px}.ft-kesim label{display:grid;gap:4px;font-size:12.5px}
.ft-kesim .ft-onay{display:flex;gap:8px;align-items:flex-start}.ft-kesim .ft-dugmeler{display:flex;flex-wrap:wrap;gap:8px}
.ft-kesim .ft-hata:empty,.fk-toplu .ft-hata:empty{display:none}.ft-kesim .ft-hata,.fk-toplu .ft-hata{color:#b42318;font-size:12.5px;margin:0}
.ft-kesim .fk-tehlikeli{border-color:#f6caca;color:#b42318}
.ft-kesim [hidden],.fk-toplu [hidden]{display:none!important}
.ft-adimlar{list-style:none;margin:0;padding:0;display:grid;gap:6px}.ft-adimlar li{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border-radius:12px;border:1px solid #ece8fb;background:#faf9ff}
.ft-adimlar b{font-size:13px;display:block}.ft-adimlar small{font-size:12px;color:#5b5675;display:block;margin-top:2px;line-height:1.4}
.ft-nokta{flex:0 0 26px;height:26px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:13px;background:#ece8fb;color:#6b6788}
.ft-adimlar [data-hal=tamam]{background:#ecfdf3;border-color:#abefc6}.ft-adimlar [data-hal=tamam] .ft-nokta{background:#12b76a;color:#fff}
.ft-adimlar [data-hal=aktif]{background:#f1efff;border-color:#b9acf5;box-shadow:0 0 0 2px #e4defd}.ft-adimlar [data-hal=aktif] .ft-nokta{background:#5b3fd6;color:#fff}
.ft-adimlar [data-hal=isleniyor] .ft-nokta{background:#5b3fd6;color:#fff}
.ft-adimlar [data-hal=uyari]{background:#fff7e7;border-color:#f3d08a}.ft-adimlar [data-hal=uyari] .ft-nokta{background:#f79009;color:#fff}
.ft-adimlar [data-hal=hata]{background:#fdeeee;border-color:#f6caca}.ft-adimlar [data-hal=hata] .ft-nokta{background:#d92d20;color:#fff}
.ft-adimlar [data-hal=iptal]{background:#f4f4f5;border-color:#d4d4d8}.ft-adimlar [data-hal=iptal] .ft-nokta{background:#71717a;color:#fff}
.ft-adimlar [data-hal=bekliyor]{opacity:.6}
.ft-yukleme{height:4px;border-radius:4px;background:#ece8fb;overflow:hidden}.ft-yukleme span{display:block;width:40%;height:100%;border-radius:4px;background:#5b3fd6;animation:ftKay 1.1s ease-in-out infinite}
@keyframes ftKay{0%{transform:translateX(-110%)}100%{transform:translateX(260%)}}
.ft-don{display:inline-block;width:12px;height:12px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:ftDon .8s linear infinite;vertical-align:-2px}
.ft-kesim button .ft-don,.fk-toplu .ft-don{margin-right:6px}@keyframes ftDon{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.ft-yukleme span,.ft-don{animation-duration:3s}}
.ft-kesim button[aria-busy=true]{opacity:1;cursor:progress}`;
export const YAVAS_MS = 20000;
export function stilEkle() {
  if (document.getElementById('kesimCss')) return;
  const st = document.createElement('style'); st.id = 'kesimCss'; st.textContent = STIL; document.head.append(st);
}

// Bölümü kurar. kirli(): pencerede kaydedilmemiş değişiklik var mı.
// Eski usul (hareketsiz) "Ödendi" ay: kesim kartından tahsilat hareketine dönüştürülebilir.
export const donusturulebilir = d => d?.source?.hareketId === 'legacy-summary' && engeller(d).includes('Tekil tahsilat kimliği doğrulanmalı') && !d?.mevcut && !d?.unavailable && d?.amountMinor > 0 && /^\d{4}-\d{2}-\d{2}$/.test(d?.date || '');

export async function kesimBolumu(el, ctx, d, {kirli = () => false, cagri = cagir, yenile = null, donustur = null} = {}) {
  if (!el || !(await kesimAcikMi(ctx))) return;
  stilEkle();
  const engel = kesimEngeli(d);
  const {enErken, enGec} = faturaTarihAraligi();
  let busy = false, son = null;
  el.hidden = false;
  el.innerHTML = `<h3><b>🧾</b>Faturayı Kes</h3>
   ${KESIM_ORTAMI === 'test' ? '<p class="dikkat"><b>İşbaşı TEST ortamı.</b> Gerçek fatura oluşmaz; alıcı yerine test alıcısı gider. Bu sonuç taslağa yazılmaz.</p>' : ''}
   <div data-kesim-adimlar></div>
   <div class="ft-yukleme" data-yukleme hidden><span></span></div>
   <p class="bilgi" data-yavas hidden>İşbaşı yanıt vermekte gecikiyor. Sayfayı kapatmayın ve yeniden basmayın; sonuç birazdan burada görünecek.</p>
   <div data-kesim-durum role="status" aria-live="polite"><p class="bilgi">Durum okunuyor…</p></div>
   ${donusturulebilir(d) ? `<div data-blok="donustur" class="ft-donustur">
    <p class="dikkat"><b>Eski kayıt.</b> Bu ay ${esc(para(d.amountMinor / 100))} · ${esc(trTarih(d.date))} olarak “Ödendi” işaretlenmiş ama ayrı bir tahsilat kaydı yok. Ödeme gerçekten alındıysa tahsilat kaydına çevirin; tutar ve tarih değişmez. Sonra taslağı kontrol edip faturayı kesebilirsiniz.</p>
    <label class="ft-onay"><input type="checkbox" name="donusturOnay"><span>Bu ödemenin ${esc(para(d.amountMinor / 100))} olarak ${esc(trTarih(d.date))} tarihinde gerçekten alındığını kontrol ettim</span></label>
    <button type="button" class="invoice-primary" data-donustur>Tahsilat kaydına çevir</button>
   </div>` : ''}
   <div data-blok="kes" hidden>
    ${engel ? '' : `
    <h4>1 · İşbaşı'nda taslak oluştur</h4>
    <label>Fatura tarihi<input type="date" name="kesimTarihi" min="${esc(enErken)}" max="${esc(enGec)}" value="${esc(enGec)}"><small>En erken ${esc(trTarih(enErken))}, en geç bugün</small></label>
    <p class="bilgi">${esc(para(d.amountMinor / 100))} · KDV %${esc(String((d.decision.taxRateBps ?? 0) / 100))} · ${esc(d.decision.servicePeriod || '')}</p>
    <label class="ft-onay"><input type="checkbox" name="kesimOnay"><span>Bilgileri kontrol ettim; fatura kaydedilmiş taslaktan kesilsin</span></label>
    <button type="button" class="invoice-primary" data-kes>Faturayı Kes</button>`}
   </div>
   <div data-blok="gonder" hidden>
    <h4>2 · GİB'e gönder</h4>
    <label class="ft-onay"><input type="checkbox" name="gonderOnay"><span>İşbaşı'ndaki taslağı kontrol ettim; GİB'e gönderilsin (geri alınamaz, yalnız iptal edilebilir)</span></label>
    <button type="button" class="invoice-primary" data-gonder>GİB'e Gönder</button>
   </div>
   <div data-blok="iptal" hidden>
    <h4>e-Arşiv iptali (kurucu müdür)</h4>
    <label>İptal gerekçesi<input name="iptalGerekce" maxlength="200" placeholder="Örn. Tutar hatalı girildi"></label>
    <button type="button" class="ft-ikincil fk-tehlikeli" data-iptal>Faturayı iptal et</button>
   </div>
   <div class="ft-dugmeler"><button type="button" class="ft-ikincil" data-sorgula>Durumu sorgula</button><button type="button" class="ft-ikincil fk-tehlikeli" data-sil hidden>İşbaşı taslağını sil</button><button type="button" class="ft-ikincil" data-kapat hidden>İşbaşı'nda yok, kapat</button></div>
   <p role="alert" class="ft-hata" data-kesim-hata></p>`;
  const $ = s => el.querySelector(s);
  const durumEl = $('[data-kesim-durum]'), hataEl = $('[data-kesim-hata]');
  const goster = y => {
    son = y;
    const s = kesimDurumu(y), e = eylemler(y, ctx);
    $('[data-kesim-adimlar]').innerHTML = adimlarHtml(y, {engel: e.kes ? engel : ''});
    durumEl.innerHTML = `<p class="${s.ton}"><b>${esc(s.baslik)}${s.testMi ? ' (test)' : ''}.</b> ${esc(s.aciklama)}${s.ayrinti ? `<br><small>${esc(s.ayrinti)}</small>` : ''}</p>`;
    $('[data-blok="kes"]').hidden = !e.kes;
    $('[data-blok="gonder"]').hidden = !e.gonder;
    $('[data-blok="iptal"]').hidden = !e.iptal;
    $('[data-sil]').hidden = !e.sil;
    $('[data-kapat]').hidden = !e.kapat;
  };
  const kayitliDurum = async () => {
    const r = await cagri({islem: 'durumlar', taslakIdler: [d.id]});
    goster(r?.durumlar?.[d.id] ? {...r.durumlar[d.id], ortam: r.ortam} : {durum: 'yok', ortam: r?.ortam});
  };
  // İşlem sürerken: basılan düğmede dönen işaret + ne yapıldığı, üstte kayan çubuk,
  // tüm düğmeler kilitli (ikinci basış yok); 20 sn'yi geçerse "gecikiyor" uyarısı.
  const yukleniyor = (dugme, etiket) => {
    const dugmeler = [...el.querySelectorAll('button')];
    const eski = dugme ? dugme.innerHTML : '';
    dugmeler.forEach(b => { b.disabled = true; });
    if (dugme) { dugme.innerHTML = `<i class="ft-don"></i>${esc(etiket)}`; dugme.setAttribute('aria-busy', 'true'); }
    el.setAttribute('aria-busy', 'true');
    $('[data-yukleme]').hidden = false;
    const zamanlayici = setTimeout(() => { $('[data-yavas]').hidden = false; }, YAVAS_MS);
    return () => {
      clearTimeout(zamanlayici);
      $('[data-yukleme]').hidden = true; $('[data-yavas]').hidden = true;
      el.removeAttribute('aria-busy');
      if (dugme) { dugme.innerHTML = eski; dugme.removeAttribute('aria-busy'); }
      dugmeler.forEach(b => { b.disabled = false; });
    };
  };
  const calis = async (veri, dugme = null, etiket = 'İşleniyor…') => {
    if (busy) return;
    busy = true; hataEl.textContent = '';
    const bitir = yukleniyor(dugme, etiket);
    let tazele = false;
    try { goster(await cagri(veri)); }
    catch (e) {
      const kod = e?.details?.kod;
      if (kod === 'IS_YOK') goster({durum: 'yok'});
      else hataEl.textContent = hataMetni(e);
      // Başka bir işlem önce davrandıysa güncel durumu göster
      tazele = ['ZATEN_ISLENDI', 'GIB_ZATEN', 'GONDERILEMEZ', 'SILINEMEZ', 'IPTAL_EDILEMEZ', 'MUKERRER'].includes(kod);
    } finally { busy = false; bitir(); }
    if (tazele) { try { await kayitliDurum(); } catch { /* hata zaten gösterildi */ } }
  };
  // Açılışta kayıtlı durum (İşbaşı'na gitmez)
  try { await kayitliDurum(); } catch (e) { goster({durum: 'yok'}); hataEl.textContent = hataMetni(e); }

  $('[data-sorgula]').onclick = e => calis({islem: 'durum', taslakId: d.id}, e.currentTarget, "İşbaşı'na soruluyor…");
  $('[data-kapat]').onclick = e => {
    const dugme = e.currentTarget;
    if (!confirm("İşbaşı'nda bu referansla fatura bulunmadığını kontrol ettiniz mi? İş kapatılır ve taslak yeniden kesilebilir.")) return;
    calis({islem: 'belirsizKapat', taslakId: d.id, onay: 'ISBASI_DA_YOK'}, dugme, 'Kapatılıyor…');
  };
  $('[data-sil]').onclick = e => {
    const dugme = e.currentTarget;
    if (!confirm("İşbaşı'ndaki bu TASLAK silinecek (GİB'e gitmemiş). Taslağı düzeltip yeniden kesebilirsiniz. Devam edilsin mi?")) return;
    calis({islem: 'sil', taslakId: d.id, onay: 'ISBASI_TASLAGINI_SIL'}, dugme, 'Siliniyor…');
  };
  $('[data-gonder]').onclick = e => {
    const dugme = e.currentTarget;
    hataEl.textContent = '';
    if (!$('[name=gonderOnay]').checked) { hataEl.textContent = 'Göndermeden önce taslağı kontrol ettiğinizi işaretleyin.'; return; }
    calis({islem: 'gonder', taslakId: d.id}, dugme, "GİB'e gönderiliyor…");
  };
  $('[data-iptal]').onclick = e => {
    const dugme = e.currentTarget;
    hataEl.textContent = '';
    const g = $('[name=iptalGerekce]').value.trim();
    if (g.length < 5) { hataEl.textContent = 'İptal gerekçesini yazın (en az 5 karakter).'; return; }
    if (!confirm(`Fatura ${son?.faturaNo || ''} iptal edilecek. Bu işlem geri alınamaz. Devam edilsin mi?`)) return;
    calis({islem: 'iptal', taslakId: d.id, gerekce: g}, dugme, 'İptal ediliyor…');
  };
  const donBtn = $('[data-donustur]');
  if (donBtn) donBtn.onclick = async e => {
    hataEl.textContent = '';
    if (!$('[name=donusturOnay]').checked) { hataEl.textContent = 'Önce ödemenin gerçekten alındığını kontrol ettiğinizi işaretleyin.'; return; }
    if (kirli()) { hataEl.textContent = 'Pencerede kaydedilmemiş değişiklik var. Önce “Vazgeç” ile kapatıp yeniden açın.'; return; }
    if (busy) return;
    busy = true;
    const bitir = yukleniyor(e.currentTarget, 'Tahsilat kaydına çevriliyor…');
    try {
      const cevir = donustur || (async () => {
        const {eskiKaydiHareketeCevir} = await import('../odemeler/tahsilat.js?v=3');
        return eskiKaydiHareketeCevir({fb: ctx.fb, db: ctx.db, email: ctx.email || ctx.user?.email || ''}, {ogrenciId: d.source.ogrenciId, donem: d.source.donem, kalemId: d.source.kalemId, tutarKurus: d.amountMinor, tarih: d.date});
      });
      await cevir();
      busy = false; bitir();
      yenile?.('Ödeme tahsilat kaydına çevrildi. Taslağı yeniden açıp kontrol edin; “Faturayı Kes” düğmesi açılacak.');
    } catch (err) { busy = false; bitir(); hataEl.textContent = err?.message || 'Dönüştürülemedi.'; }
  };
  const kes = $('[data-kes]');
  if (kes) kes.onclick = e => {
    const dugme = e.currentTarget;
    hataEl.textContent = '';
    if (kirli()) { hataEl.textContent = 'Pencerede kaydedilmemiş değişiklik var. Önce “Taslağı kaydet”e basın.'; return; }
    if (!$('[name=kesimOnay]').checked) { hataEl.textContent = 'Kesmeden önce bilgileri kontrol ettiğinizi işaretleyin.'; return; }
    const tarih = $('[name=kesimTarihi]').value;
    if (!tarih || tarih < enErken || tarih > enGec) { hataEl.textContent = `Fatura tarihi ${trTarih(enErken)} ile bugün arasında olmalı.`; return; }
    calis({islem: 'kes', taslakId: d.id, surum: d.version, faturaTarihi: tarih}, dugme, "İşbaşı'nda taslak oluşturuluyor…");
  };
}
