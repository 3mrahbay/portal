# Firestore kuralları — senkron kuralı

Bu not, Bir Çiçek Koleji Firebase projesinin (`bcka-site`) Firestore güvenlik
kuralları üzerinde çalışan herkes içindir: Emrah, ChatGPT ve Claude. Aynı not
`3mrahbay/portal` ve `3mrahbay/zeky-backend` repolarının kökünde durur.

## Tek kaynak

| Nerede | Ne |
|---|---|
| Firebase Console → Firestore → Rules | **Canlı (yayınlanmış) kurallar** |
| `zeky-backend` → `prod-work/rules-gizlilik/firestore.rules` (dal `gizlilik-kurallar`) | **Kaynak dosya** — her zaman canlıyla birebir aynı olmalı |
| `portal` → `security/*.rules.snippet` | Bir özelliğin kural parçası; tek başına hiçbir şeyi korumaz |

## Neden önemli (8 Aralık 2026)

Kaynak dosya 30 Eylül 2026'dan (rev 1.0.23) sonra güncellenmedi. İki ay boyunca
yeni özelliklerin kuralları yalnızca Console'a ya da `security/*.snippet`
dosyalarına eklendi. Sonuçta:

- Nöbet planının kuralı (`personelNobetleri`) hiç yayınlanmadı; koleksiyon genel
  `match /{collection}/{document=**}` kuralına düştü ve yalnızca admin/kurucu
  müdür okuyabildi. Öğretmenler "Nöbet planı yüklenemedi" gördü, yönetim
  hesabında hata görünmediği için fark edilmedi.
- Kaynak dosya canlının çok gerisinde kaldı (86 KB / 122 KB). O dosyadan
  yapılacak bir yayın, kitap kulübü, eğitim grupları, fatura hazırlık, personel
  belge arşivi ve nöbet kurallarını silecekti.

8 Aralık'ta kaynak dosya Console'daki metinle değiştirildi ve SHA-256 ile
birebir aynı olduğu doğrulandı (zeky-backend PR #34).

## Her kural değişikliğinde

1. **Başlangıç noktası Console'daki yayınlanmış metindir.** Eski bir kopyadan,
   hafızadan ya da boş şablondan başlanmaz.
2. **Aynı değişiklik aynı gün kaynak dosyaya işlenir**
   (`zeky-backend/prod-work/rules-gizlilik/firestore.rules`) ve
   `gizlilik-kurallar` dalına ayrı PR olarak açılır.
3. **Yeni koleksiyon kullanan bir özellik, kuralı Console'da yayınlanmadan
   bitmiş sayılmaz.** Snippet yazıp kodu birleştirmek yetmez. Yayından sonra
   özellik yönetici olmayan bir rolle (öğretmen, eğitim koordinatörü, danışma)
   bir kez denenir — admin hesabı genel kurala takılmadığı için sorunu göstermez.
4. **Yayından sonra Console metni ile kaynak dosya karşılaştırılır**; fark
   çıkmamalı (satır sonu boşlukları hariç).
5. **Deploy / Publish'e Emrah basar.** Kural değişikliklerini yayından önce
   ChatGPT gözden geçirir. Hassas veri ve yetki kararları Emrah'ındır.

## Kontrol listesi (PR açıklamasına kopyalanabilir)

- [ ] Değişiklik Console'daki güncel metnin üzerine yapıldı
- [ ] Console'da yayınlandı (Emrah)
- [ ] `zeky-backend/prod-work/rules-gizlilik/firestore.rules` güncellendi, PR açıldı
- [ ] Console metni = kaynak dosya (karşılaştırıldı)
- [ ] Özellik yönetici olmayan bir rolle denendi
