# store.bircicekkoleji.com — okul mağazası (veli ekranı)

Velilerin okul kıyafetlerini (ileride Montessori materyali ve kitap) görüp **talep** gönderdiği sayfa.
Satış yok: ödeme ve teslim okulda. Okul tarafı portaldaki **Mağaza** bölümündedir (`moduller/magaza.js`).

| Dosya | Ne yapar |
|---|---|
| `index.html`, `magaza.css`, `magaza.js` | Veli ekranı (Google ile giriş, ürünler, talep listesi, Taleplerim) |
| `cekirdek.mjs` | Ortak kurallar: beden, stok özeti, paket, talep belgesi, stok düşümü. Portal modülü de bunu kullanır |
| `cizimler.mjs` | Fotoğrafı olmayan ürünlerin çizimleri |
| `ornek-urunler.mjs` | Demodaki örnek ürünler (portaldaki "Örnek ürünleri yükle" düğmesi yazar) |
| `_headers`, `robots.txt` | Cloudflare Pages: arama motorlarına kapalı |

- Barındırma: Cloudflare Pages, kök klasör `magaza-sitesi`, derleme yok.
- Firebase Authentication › Authorized domains listesinde `store.bircicekkoleji.com` olmalı.
- Firestore kuralları: `security/magaza.rules.snippet` (canlı metne `security/prepare-magaza-rules.mjs` ile eklenir).
- Bu klasör GitHub Pages'te de yayında olur; `index.html` portal adresinden açılırsa store adresine yönlendirir.
- Yayın: `main` dalına `magaza-sitesi/` değişikliği birleşince Cloudflare otomatik yayınlar. Yayın gelmezse Cloudflare › bircicek-magaza › Settings › Build › Git repository › Manage ile GitHub bağlantısını yenileyin (18 Aralık 2026'da yenilendi).
