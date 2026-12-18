/* ============================================================
   BİR ÇİÇEK KOLEJİ — PWA SERVICE WORKER
   ------------------------------------------------------------
   Strateji (güvenli / "eski sürüme takılma" önleyici):
   - Navigasyon (HTML) ve uygulama kodu: NETWORK-FIRST
     → her zaman en güncel sürüm; internet yoksa cache'e düş.
   - Statik varlıklar (logo, fontlar, CDN kütüphaneleri): CACHE-FIRST
     → hızlı açılış, tekrar indirme yok.
   - Firebase/Firestore/Auth istekleri: HİÇ cache'lenmez (canlı veri).
   - Her dağıtımda CACHE_VERSION'ı artır → eski cache otomatik silinir.
   ============================================================ */

const CACHE_VERSION = "v335-haftalik";
const CACHE_NAME = `bircicek-portal-${CACHE_VERSION}`;

const PRECACHE = [
  "./moduller/personel-dijital-ozluk.js?v=v318-takip",
  "./moduller/personel-ozluk.js?v=v277-ozluk-dosyalari",
  "./moduller/personel-bordro.js?v=v277-ozluk-dosyalari",
  "./stil/personel-dijital-ozluk.css?v=3",
  "./js/personel-ozluk-belge-veri.mjs?v=3",
  "./stil/personel-nobet.css?v=1",
  "./moduller/personel-nobet.js?v=v275-nobet",
  "./js/personel-nobet-core.mjs?v=1",
  "./js/personel-nobet-veri.mjs?v=2",
  "./js/personel-puantaj-core.js?v=2",
  "./stil/yonetim-takibi.css?v=2",
  "./moduller/yonetim-takibi/panel.mjs?v=3",
  "./moduller/yonetim-takibi/model.mjs?v=3",
  "./moduller/yonetim-takibi/veri.mjs?v=2",
  "./moduller/yonetim-takibi/disa-aktar.mjs?v=3",
  "./moduller/yonetim-gundemi.mjs?v=5",
  "./moduller/yonetim-gundemi-kaynaklari.mjs?v=4",
  "./stil/yonetim-gundemi.css?v=5",
  "./stil/personel-sure.css?v=1",
  "./js/personel-sure-cubugu.js?v=1",
  "./js/personel-puantaj-core.js?v=1",
  "./moduller/personel-puantaj.js?v=v274",
  "./js/veli-arsiv-erisim.mjs?v=302",
  "./stil/ingilizce-siniflari.css?v=302",
  "./js/kitap-kulubu/notices.mjs",
  "./js/kitap-kulubu/polls-store.mjs",
  "./js/kitap-kulubu/polls-ui.mjs",
  "./js/egitim-gelisim-okuma.mjs?v=1",
  "./portal-mufredat.js?v=2",
  "./js/egitim-program-yetki.mjs?v=1",
  "./js/mufredat-gecmisi.js?v=1",
  "./js/mufredat-servis.js",
  "./js/galeri-silme.js?v=227",
  "./js/galeri-onay-lightbox.js?v=1",
  "./js/egitim-gruplari-core.mjs",
  "./js/egitim-gruplari-data.mjs?v=302",
  "./js/egitim-gruplari-ui.mjs?v=302",
  "./moduller/egitim-gruplari.js?v=302",
  "./js/galeri-toplu-onay.js?v=227",
  "./js/kayit-duyurulari.js?v=222",
  "./assets/kitap-kulubu/annelerle-kitap-kulubu-2026-12.jpeg",
  "./js/kitap-kulubu/page.mjs?v=265",
  "./js/kitap-kulubu/core.mjs",
  "./js/kitap-kulubu/poster.mjs?v=1",
  "./js/kitap-kulubu/gate.mjs?v=3",
  "./js/kitap-kulubu/ui.mjs?v=265",
  "./js/kitap-kulubu/menu.mjs",
  "./js/kitap-kulubu/club-notice-panel.mjs",
  "./js/kitap-kulubu/moderation.mjs",
  "./js/kitap-kulubu/portal-report.mjs",
  "./js/kitap-kulubu/member-activity.mjs",
  "./js/kitap-kulubu/member-directory.mjs",
  "./js/kitap-kulubu/private-notes.mjs",
  "./js/kitap-kulubu/photo.mjs",
  "./js/kitap-kulubu/adapter.mjs",
  "./js/kitap-kulubu/admin-ui.mjs?v=265",
  "./js/kitap-kulubu/admin-core.mjs",

  "./kitap-kulubu.html",
  "./js/kitap-kulubu/mail-status.mjs",
  "./kitap-kulubu-yonetim.html",
  "./js/kitap-kulubu/admin-page.mjs?v=265",
  "./js/kitap-kulubu/store.mjs?v=265",
  "./js/kitap-kulubu.js?v=2",
  "./js/kitap-kulubu.css?v=2",
  "./js/kitap-kulubu/club.css?v=9",
  "./js/galeri-onay-canli.js?v=186",
  "./js/galeri-onay-bildirimi.js?v=186",
  "./js/portal-google-login.js?v=178",
  "./moduller/veli-katilim.js?v=180",
  "./stil/arayuz-duzeltmeleri.css?v=5",
  "./stil/ogretmen-menu.css?v=1",
  "./stil/giris-sayfasi.css?v=5",
  "./js/giris-sayfasi.js?v=5",
  "./stil/veli-tema.css?v=5",
  "./js/finans/veli-ay-seridi.js?v=1",
  "./moduller/veli-zeky.js?v=v335-haftalik",
  "./moduller/veli-ana-takvim.js?v=v335-haftalik",
  "./moduller/veli-haftalik.js?v=v335-haftalik",
  "./moduller/haftalik-degerlendirme-yonetim.js?v=v335-haftalik",
  "./js/haftalik-degerlendirme-core.mjs?v=1",
  "./js/haftalik-degerlendirme-ui.mjs?v=1",
  "./img/giris/zeky-degerlendirme.webp",
  "./stil/randevu-sayfalari.css?v=2",
  "./js/galeri-klasorleri.js?v=227",
  "./js/portal-galeri-klasor-ui.js?v=227",
  "./js/ogretmen-sinif-core.js?v=173",
  "./js/ogrenci-liste-core.js?v=170",
  "./js/ogrenci-liste-xlsx.js?v=170",
  "./js/ogrenci-liste-yeni.js?v=3",
  "./js/ogrenci-liste-yeni-core.js?v=2",
  "./js/ogrenci-liste-kitap.js?v=1",
  "./js/finans/aidat-yeni.js?v=3",
  "./js/finans/aidat-yeni-core.js?v=1",
  "./js/finans/odemeler/toplu-tahsilat.js?v=1",
  "./js/finans/veli-ay-karti.js?v=1",
  "./js/veli-belgeler.js?v=1",
  "./js/ogrenci-kart-yeni.js?v=3",
  "./js/ogrenci-kart-yeni-core.js?v=1",
  "./js/personel-acilis-uyari.js?v=1",
  "./js/personel-takip-core.js?v=1",
  "./js/veli-destek-core.js?v=1",
  "./js/yeni-ogrenci-formu.js?v=1",
  "./js/personel-acilis-uyari-core.js?v=1",
  "./js/ogrenci-liste-disa-aktar.js?v=171",
  "./js/ogrenci-liste-pdf.js?v=170",
  "./js/sabah-yoklama-core.js?v=168",
  "./js/okul-zili-liste-core.js?v=168",
  "./moduller/sabah-girisi.js?v=v164",
  "./js/portal-galeri-canli.js?v=227",
  "./js/portal-galeri-medya.js?v=227",
  "./js/portal-galeri-etkilesim.js?v=255",
  "./js/portal-bildirim-yerlesim.js?v=165",
  "./js/portal-bildirim-basliklari.js?v=165",
  "./js/portal-mesaj-bildirim.js?v=164",
  "./js/portal-bildirim-merkezi.js?v=187",
  "./js/zeky-bildirim-koprusu.js?v=227",
  "./js/zeky-operasyon-push.js",
  "./js/sabah-giris-kaydi.js?v=2",
  "./js/personel-qr-devam.js?v=2",
  "./js/personel-devam-callable.js",
  "./js/personel-izin-core.js?v=2",
  "./js/okul-qr-core.js?v=1",
  "./js/finans/core.js?v=291",
  "./js/finans/receipts.js",
  "./js/finans/reconciliation.js",
  "./js/finans/account.js",
  "./js/finans/data.js",
  "./js/finans/dashboard.js",
  "./js/finans/payment-actions.js",
  "./js/finans/payment-workspace.js",
  "./js/finans/payment-workspace.css",
  "./js/finans/payment-plan.js",
  "./js/finans/staff-home.js",
  "./js/finans/analytics.js",
  "./js/finans/parent.js",
  "./js/finans/portal-entry.js",
  "./js/finans/ui.css",
  "./",
  "./index.html",
  "./aidat-donem-genislet.js",
  "./veli-randevu.html",
  "./veli-randevu-callable.html",
  "./randevu-talepleri.html",
  "./randevu-talepleri-callable.html",
  "./randevu-ayarlar.html",
  "./moduller/randevu-kayit-esitleme.js?v=2",
  "./moduller/eksik-dersler.js?v=v335-haftalik",
  "./js/eksik-dersler.mjs?v=3",
  "./js/zeky-randevu-cutover-config.js",
  "./js/zeky-randevu-cutover-runtime.js",
  "./js/zeky-randevu-callable-adapter.js",
  "./js/zeky-randevu-parent-page.js",
  "./js/zeky-randevu-staff-page.js",
  "./js/zeky-randevu-modal-koprusu.js?v=227",
  "./js/zeky-veli-odeme-ozeti.js",
  "./js/zeky-hava.js?v=1",
  "./js/zeky-yol.js?v=4",
  "./js/zeky-galeri-filigran-koprusu.js?v=227",
  "./js/zeky-galeri-onay-egitim.js?v=227",
  "./js/galeri-gozlem-metadata.js?v=216",
  "./js/zeky-veli-egitim-koprusu.js?v=9",
  "./js/zeky-veli-ogrenme-deneyimi.js?v=4",
  "./js/zeky-egitim-portfolyo.js?v=2",
  "./js/zeky-veli-donem-raporu.js?v=1",
  "./js/veli-egitim-gorunum.js?v=1",
  "./js/zeky-ogrenci-guvenlik-koprusu.js?v=7",
  "./js/zeky-aktif-donem-senkron.js?v=3",
  "./js/zeky-gozlem-modal-modern.js?v=1",
  "./moduller/veli-egitim-gelisim.js?v8",
  "./portal-data.js?v8",
  "./moduller/ogretmen-egitim-gozlem.js?v=11",
  "./js/egitim-onay-sonucu.js?v=1",
  "./moduller/sabah-girisi.js",
  "./moduller/veli-izinleri.js",
  "./moduller/pickup-yetkilileri.js",
  "./moduller/danisma-randevulari.js",
  "./moduller/pdr.js",
  "./moduller/program-belgeleme.js",
  "./moduller/geri-bildirim.js",
  "./moduller/veli-galeri.js?v=v227",
  "./js/portal-galeri-lightbox-ui.js",
  "./js/bunny-stream-upload.js?v=192",
  "./okul_logo.png",
  "./manifest.json",
];

const NO_CACHE_HOSTS = [
  "firestore.googleapis.com",
  "firebaseinstallations.googleapis.com",
  "firebaseappcheck.googleapis.com",
  "recaptchaenterprise.googleapis.com",
  "identitytoolkit.googleapis.com",
  "securetoken.googleapis.com",
  "www.googleapis.com",
  "script.google.com",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('bircicek-portal-') && k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET") return;
  if (NO_CACHE_HOSTS.some((h) => url.hostname.includes(h))) return;

  // CDN photos, attachments and remote API responses can contain private data.
  // Cache only this app's shell/code; authentication does not clear Cache Storage.
  if (url.origin !== self.location.origin) return;
  const isShellAsset = /\.(?:html|m?js|css|woff2?|ttf)$/.test(url.pathname) ||
    /\/(?:okul_logo\.png|logo-daire\.png|manifest\.json)$/.test(url.pathname);
  if (req.mode !== 'navigate' && !isShellAsset) return;

  const isNavigation =
    req.mode === "navigate" || req.destination === "document" ||
    url.pathname.endsWith(".html") || url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".css") || url.pathname.endsWith(".mjs");

  if (isNavigation) {
    // cache:'no-cache' → tarayıcının HTTP önbelleği (GitHub Pages 10 dk) atlanır, sunucuya sorulur
    // (değişmediyse 304, ucuz). Böylece yeni sürüm yayınlanınca eski ve yeni dosyalar karışmaz.
    event.respondWith(
      fetch(req, { cache: "no-cache" })
        .catch(() => fetch(req))
        .then((res) => {
          if (res && res.ok && url.origin === self.location.origin) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          if (req.mode === 'navigate' || req.destination === 'document') {
            const shell = await caches.match('./index.html');
            if (shell) return shell;
          }
          // Returning HTML for a missing module breaks imports and conceals the cause.
          return new Response('Çevrimdışı: kaynak bulunamadı.', {status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}});
        })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => cached);
    })
  );
});
