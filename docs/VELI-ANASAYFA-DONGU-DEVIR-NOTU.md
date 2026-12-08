# Devir notu — Veli ana sayfası yenilenme döngüsü (v283, 8 Aralık 2026)

Bu not, portal üzerinde çalışan diğer asistanlar (ChatGPT / Codex) için yazıldı.
Aşağıdaki iki kural bozulursa sorun geri gelir.

## Belirti

Bazı veliler telefonda (Safari ve Chrome) giriş yaptıktan 2–3 saniye sonra sayfa
kendiliğinden yeniden yükleniyor, yeniden giriş yapıyor ve döngü sürüyordu.
İlk kez giriş yapan yeni kayıtlı veliler de etkilendi. Masaüstünde görünmüyordu.

## Kök sebep

`js/zeky-veli-ogrenme-deneyimi.js` → `anaSayfayiZenginlestir()`:

- `document.body` üzerindeki MutationObserver her DOM değişikliğinde
  `anaSayfayiPlanla()` çağırır (80 ms sonra `anaSayfayiZenginlestir`).
- Fonksiyon önce `#zekyHomeSonSunum` ve `#zekyHomeGunlukAkisBolum` içine
  "yükleniyor…" yazıyordu. Bu yazma işlemi de bir DOM değişikliği olduğundan gözlemciyi
  yeniden tetikliyordu.
- 80 ms sonra yeni çağrı `++anaSayfaIstek` yapıp yeni Firestore okumaları başlatıyor,
  önceki okumanın sonucu `istek !== anaSayfaIstek` diye atılıyordu.
- Kutular hiç "hazir" olamıyor, saniyede onlarca okuma ve ~100 MB bellek artışı oluyordu.
  Masaüstü Chrome'da 2+ GB ölçüldü. Telefon tarayıcısı sekmeyi bellek yüzünden
  çökertip otomatik yeniden yüklüyor, oturum kalıcı olduğu için döngü sürüyordu.

## Düzeltme

1. Aynı çocuk için iki kutu da `data-zvo-durum="yukleniyor"` iken fonksiyon hemen
   döner. Yeni okuma başlatmaz ve DOM'a yazmaz.
2. `const istek=++anaSayfaIstek;` bu korumadan **sonra** çalışır. Önce çalışırsa
   süren okumanın sonucu atılır ve ekran sonsuza kadar "yükleniyor"da kalır.

Bu iki kuralı kaldırmayın veya sıralarını değiştirmeyin. Testi:
`tests/zeky-veli-ogrenme-deneyimi.test.mjs` →
"veli ana sayfası okuma sürerken kendi "yükleniyor" yazısıyla yeniden başlamaz".

**Genel kural:** `document.body` (subtree) gözlemcisiyle çalışan bir fonksiyon,
gözlediği alana yazıyorsa ya kendi yazdığı değişikliği yok saymalı ya da süren işi
yeniden başlatmamalıdır. Aksi halde kendini besleyen bir döngü oluşur.

## İkinci düzeltme: service worker kurulamıyordu

`serviceworker.js` içindeki `PRECACHE` listesinde
`./js/zeky-bildirim-koprusu.js?v=227` iki kez geçiyordu. `Cache.addAll()`
tekrarlanan istek görünce kurulumu reddeder. Bu yüzden 7 Kasım'dan (v227) beri yeni
service worker hiçbir tarayıcıda etkinleşmiyordu; tarayıcılarda hâlâ v224 çalışıyordu.
Tekrarlanan satır kaldırıldı.

**Kural:** `PRECACHE`'e satır eklerken aynı adresin (sorgu dizesi dahil) listede
olmadığından emin olun. Test: "service worker ön belleğinde aynı adres iki kez yok".

Bu dağıtımdan sonra service worker ilk kez etkinleşecek. Mevcut `controllerchange`
kodu nedeniyle her tarayıcıda oturum başına **bir kez** otomatik yenileme olur. Bu
beklenen davranıştır, döngü değildir: `sessionStorage` anahtarı `portalSwReload_v283`.

## Sürüm

`CACHE_VERSION = "v283-veli-dongu"`, `serviceworker.js?v=283`,
`window.PORTAL_SURUM = "v283-veli-dongu"`. Bir sonraki dağıtım v284'ten devam etmeli.
