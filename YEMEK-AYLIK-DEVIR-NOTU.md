# Aylık Yemek Menüsü — Devir Notu (18 Aralık 2026, Claude)

## Ne yapıldı
- **Yeni modül:** `moduller/yemek-aylik.js` (`modulYukle("yemek-aylik")` ile yüklenir).
  - Yönetim: ayın tüm iş günleri tek tabloda (satır = gün, sütun = Kahvaltı / Öğle / İkindi).
    Excel/Word tablosu yapıştırma (satır=gün veya satır=öğün düzenini kendisi anlar),
    sık kullanılan yemek önerileri, "tüm Pazartesilere / haftanın kalanına / ayın boş kutularına uygula",
    günü kopyala-yapıştır, önceki haftayı kopyala, geçen aydan kopyala, tatil günü, geri al, Ctrl+S.
  - Öğretmen: aynı ay salt okunur (`.yonetim-only` mantığıyla aynı: öğretmen düzenleyemez).
  - Veli: Haftalık / Aylık seçimi ve **Aylık PDF** (A4 dikey, logo, öğün saatleri, alerjen sütunu, Carlito Türkçe font).
- **index.html** (küçük bağlantılar):
  - Yönetim Yemek sekmesine `Aylık | Haftalık` seçici (`yemekGorunumSec`, `yemekPanelGoster`); seçim localStorage `yemekGorunum`, varsayılan Aylık.
  - Veli (`caYemekHTML`) ekranına `#caYemekAyArac`, `#caYemekAyBolum`; eski veli kartına "Aylık PDF" (`veliYemekAylikPdf`).
  - Haftalık veli kartları `tatil` gününü gösteriyor.
  - Haftalık düzenleme kaydı artık `{merge:true}` ve `tatil` alanını koruyor.
- **Test:** `tests/yemek-aylik.test.mjs` (7 test). Tüm test paketinde yeni kırılan test yok (önceden kırık olanlar aynı).

## Veri — DEĞİŞMEDİ
`yemekMenuleri/{haftanınPazartesiISO}` → `{ haftaBaslangic, gunler:[5]{ sabah|ogle|ikindi:{yemek,kalori,alerjen} }, guncellendi, guncelleyen }`
- Aylık ekran kaydederken yalnız o ayın günlerini yazar; aynı haftadaki komşu ay günlerini sunucudan taze okuyup korur (writeBatch).
- **Yeni isteğe bağlı alan:** `gunler[i].tatil` (metin).
- **Yeni ayar belgesi:** `ayarlar/yemekMenusu { ogunSaatleri:{sabah,ogle,ikindi}, ustNot, altNot }` — PDF'te görünür; okunamazsa varsayılanlar kullanılır.
  Firestore kuralı: yönetim yazabilmeli; veliler okuyamazsa PDF varsayılanla çıkar (hata vermez).

## ZEKY için yapılacak (tek sistem kuralı)
1. Veli yemek ekranı `gunler[i].tatil` doluysa "🎉 {tatil}" göstersin (şu an "menü girilmemiş" görünür).
2. Aynı Haftalık/Aylık görünüm ve Aylık PDF düğmesi ZEKY veli ekranına eklensin (aynı veri; PDF düzeni `pdfCiz` fonksiyonundan alınabilir).
3. ZEKY yönetim tarafındaki haftalık menü kaydı da `tatil` alanını korusun ve `{merge:true}` kullansın.
