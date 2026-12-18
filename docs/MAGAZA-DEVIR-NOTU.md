# Okul mağazası — devir notu (18 Ara 2026, Claude)

**Ne:** store.bircicekkoleji.com veli talep sitesi + portalda **Mağaza** bölümü. Satış yok; veli talep eder, ödeme ve teslim okulda (ETBİS dışı, 21 Eki 2026 kararı).

## Dosyalar
- `magaza-sitesi/` — veli sitesi (Cloudflare Pages, kök klasör bu, derleme yok). `cekirdek.mjs` ortak kurallar (portal da kullanır), `cizimler.mjs`, `ornek-urunler.mjs`.
- `moduller/magaza.js` — okul paneli: talepler (onayla → hazırlandı [stok düşer, veliye e-posta] → teslim; karşılanamadı [neden + e-posta, hazırdan sonra stok geri]), ürün/stok/fotoğraf, ayarlar (bölümler, talep alma, isim işleme, paket, duyuru), sol menü rozeti.
- `index.html` — menü öğesi `magaza`, sekme paneli `#tab-magaza`, `SEKME_YETKILERI.magaza = [kurucu_mudur, mudur, muhasebe]`, `MODUL_HARITASI.magaza`, girişte `rozetBaslat()`. Sürüm `v322-magaza` (serviceworker ile aynı).
- `security/magaza.rules.snippet` + `security/prepare-magaza-rules.mjs` — kurallar. `tests/magaza-rules.cjs` — emülatör denemesi (48 durum).
- `qa/magaza-panel.html` — yalnız yerel deneme sayfası (sahte Firebase ile).

## Firestore
- `magazaUrunleri/{id}`: tur (kiyafet|materyal|kitap), alt, ad, fiyat, stok (kıyafette {beden: adet}, diğerlerinde sayı), bedenler?, aktif, onSiparis, nakis, sira, foto (Bunny URL), türe özel alanlar.
- `magazaAyar/genel`: reyon{kiyafet,materyal,kitap}, talep, nakis, nakisUcret, paket{ad,fiyat,aciklama,parcalar[{id,adet}]}, duyuru, telefon.
- `magazaTalepleri/{no}` (no = belge kimliği, ör. T-261218-K7QM): veliEmail, veliAd, ogrenciIds, satirlar[], teslim (danisma|canta), not, durum (talep|onaylandi|hazir|teslim|iptal|red), gecmis{alindi,onaylandi,hazir,teslim,iptal,red}, toplam, okulNotu, redNeden, stokDustu.

## Kurallar özeti
Ürün/ayar: onaylı veli + mağaza ekibi okur, ekip yazar. Talep: veli yalnız kendi e-postası ve kendi çocukları (veliOgrencisi) için `talep` durumunda yaratır, yalnız kendininkini okur, onaydan önce yalnız `iptal` yapabilir. Ekip veliyi/satırları değiştiremez. Silme yalnız admin.
Canlı kurala eklerken: `node security/prepare-magaza-rules.mjs canli.rules aday.rules` (KURAL-SENKRON kuralı: aynı gün zeky-backend kaynağına da işlenir).

## Henüz yapılmayan
- ZEKY'de Mağaza ekranı yok (portalda var). Veliye ZEKY bildirimi yok; e-posta var.
- Beden değişimi talebi sitede yok (okulda yüz yüze).
- Ödeme Muhasebe'ye otomatik işlenmez; teslim penceresi hatırlatır.
