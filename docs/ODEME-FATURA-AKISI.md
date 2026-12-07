# Ödeme → Fatura akışı ve otomasyon altyapısı — 7 Aralık 2026

## Bugün (bu sürümle)

Sol menü › **Ödemeler** (`js/finans/odemeler/`), yalnız kurucu müdür, müdür, muhasebe.

1. **Ödeme girilir:** öğrenci hesabından tahsilat hareketi olarak, aidat kutucuğundan ya da veli bildirimi onayıyla. Kayıt yeri değişmedi: `ogrenciler/{id}/donemler/{donem}` (`aylikOdemeler`, `digerOdemeler`, `hareketler`).
2. **Ödemeler sayfası** aynı kayıttan hesaplar (`cekirdek.js`, DOM yok, ZEKY de kullanabilir). Sayfa hiçbir tutar yazmaz; test bunu kontrol eder.
   - Çocuk × kalem tablosu (peşinat, aylar, kırtasiye/kıyafet/servis…). Durumlar: ödendi, kısmi (eksik), fazla, bekliyor, gecikti, vadesi gelmedi.
   - Kesik çerçeve: tutar elle girilmiş, tahsilat hareketi yok. Bu kayıt otomatik kesime alınmaz.
   - Mavi nokta: velinin ödeme bildirimi onay bekliyor.
   - **F** rozeti: o tahsilatın fatura durumu. Faturalar sayfasıyla aynı satırlardan okunur (kesildi / taslak-hazır / bekliyor / gecikti / kontrol).
3. **Aylara göre · fatura akışı:** her ayın tahsilat oranı ve o ayın faturaları (kesildi / taslak / bekliyor / gecikti), fatura son günü (izleyen ayın 7'si) ve “Sıradaki işler” kuyruğu (`faturaIsKuyrugu`).
4. **Hatırlatmalar:** vadesi geçmiş borcu olan çocuklar. Veli bildirimi bekleyenler ve son N gün içinde hatırlatılanlar baştan seçilmez (N = `ayarlar/odemeTakibi.hatirlatmaAraligiGun`, yoksa 7). Tekli ya da toplu gönderim mevcut onaylı akışla yapılır (`hatirlatmaTaslagi` → önizleme → onay kutusu → `hatirlatmaGonder` → `mailLoglari`). Otomatik yeniden deneme yoktur.
5. Hücreden **Faturasını kes**: Faturalar penceresinin aynısını açar. Gerçek kesim kapalıdır; İşbaşı'nda kesilip numarayla eşleştirilir.

## Sonraki aşamalar (İşbaşı API test erişimi gelince)

| Aşama | Ne olur | Nerede | Güvence |
|---|---|---|---|
| A. Otomatik taslak | Yeni tahsilat hareketi → `faturaHazirlik` taslağı varsayılanlarla (öğrenci adına, B00006 / 40512467, KDV %10, hizmet dönemi = kalem ayı). `reviewed:false` | Cloud Function, `donemler` yazımına tetik (sunucu) | Yalnız tekil `hareketId` + banka mutabakatı olan hareket. Elle girilen tutar ve iade/düzeltme taslağa düşer, kesime gitmez |
| B. Toplu kontrol | Muhasebe “Seçilenleri kontrol ettim” → `reviewed:true` | Faturalar sayfası | Sürüm (`version`) çakışması reddedilir; history kaydı |
| C. Faturayı kes | Yetkili “Faturayı Kes” onayı → callable function İşbaşı `integrationInvoices` | Sunucu (Secret Manager, App Check) | Dış referans = taslak ID (idempotent). Önce İşbaşı'nda aynı öğrenci + ay araması (mükerrer). Durum makinesi `sending → submitted → issued`; sonuç belirsizse yeniden gönderim kapalı, `IntegrationInvoiceReport` ile mutabakat. Fatura tarihi en fazla 7 gün geri |
| D. Geri yazım | Fatura No / ETTN / PDF bağlantısı yalnız sunucu alanına yazılır | `faturaHazirlik` (istemci yazamaz) | Ödemeler'deki F rozeti kendiliğinden “kesildi” olur |
| E. Veliye bildirim | “Faturanız kesildi” + PDF, Portal/ZEKY bildirim merkezi | Sunucu | Veli yalnız kendi çocuğunu görür |
| F. Hatırlatma önerisi | Her sabah vadesi geçenler hesaplanır, muhasebeye “bugün hatırlatılacaklar” listesi olarak gelir. Gönderim yine tek onayla | Zamanlanmış function | Otomatik gönderim ancak okul ayarıyla açılır (ör. vade + 3 gün, aralık 7 gün, en çok 3 kez) |

Kural kaynakları: `docs/ISBASI-INVOICE-INTEGRATION.md`, `js/finans/invoices/sure.js` (süre), `security/invoice-drafts.rules.snippet`.
