# Dönem Sonu Gelişim Raporu — 1. aşama devir notu (18 Aralık 2026)

Dal: `feat/donem-sonu-raporu-faz1` · main'e birleştirilmedi · kural yayınlanmadı.
Hedef: Aralık son haftasındaki veli görüşmelerinde her çocuğun raporu basılı/PDF olarak verilsin.
Onaylı tasarım (etkileşimli prototip): Emrah'ın Claude artifact'i "Dönem sonu raporu" (Ana rapor sekmesi = bu aşama).

## Bu aşamada ne var

| Parça | Dosya | Not |
|---|---|---|
| Ortak çekirdek (saf, DOM'suz) | `js/donem-raporu.mjs` | ZEKY'ye birebir kopyalanacak (eksik-dersler.mjs düzeni). Kayıt okuma, tek tıkla doldurma, cümle önceliği, rapor HTML'i, A4 belge. |
| Ekran | `moduller/donem-raporu.js` | Eğitim › **Dönem Sonu Raporları** sekmesi. Liste → düzenleyici + canlı önizleme → PDF/Yazdır (`js/cikti/sozlesme-yazdir.js` htmlYazdir). |
| Bağlantılar | `index.html` | Sekme düğmesi + panel, `SEKME_YETKILERI.donemRaporu`, `MODUL_HARITASI.egitim.tablar`, sekme tıklaması, `sekmeyeErisim` bayrak kapısı, `OZELLIK_VARSAYILAN.donemRaporu:false` + etiket + Özellik Yönetimi listesi, `ozellikleriArayuzeUygula` düğme tazeleme. |
| Kural | `security/donem-raporlari.rules.snippet` + `security/prepare-donem-raporlari-rules.mjs` | Canlı kural metnine ekler, genel yönetici kuralını bu koleksiyondan ayırır. |
| Testler | `tests/donem-raporu.test.mjs` (8/8), `tests/donem-raporlari-rules.cjs` (emülatör, 37 kontrol geçti) | `tests/eksik-dersler.test.mjs` sekme regex'i yeni sekmeye izin verecek şekilde gevşetildi. |

## Veri

`donemRaporlari/{ogrenciId}__{donem}__{yariyil}` (yariyil `'1' | '2'`):
`ogrenciId, ogrenciAd, sinif, donem, yariyil, tur:'ana', durum, secimler{bolumId: kazanimAnahtari}, cumleler{bolumId: metin}, profil{baslik: 1-4}, ilgi{bolumId: 1-4}, ozelIlgi, mektup, guclu[], destek[], ev[], ogretmenler, surum, olusturan, olusturuldu, guncelleyen, guncellendi, onaylayan, onayTarihi, verildiTarihi`.
Bölüm kimlikleri: Montessori `m_{alanId}`, programlar `p_orman | p_degerler | p_ingilizce`.
Fotoğraflar kopyalanmaz: rapor yalnız anahtarı tutar, fotoğraf `ogrenciGelisim.*.detay[anahtar].fotoUrl` üzerinden ve **yalnız galeride onaylıysa** gelir. `fotoIzinleri/{id}.izin === false` ise fotoğraf hiç gösterilmez.
Ayarlar (isteğe bağlı): `ayarlar/donemRaporu` → `kurucuMudurAd`, `profil`, `duzeyler`, `guclu`, `destek`, `evOnerileri` (boşsa varsayılan).
**Resim / çalışma değiştir (18 Ara 2026):** Her bölümde ve önizlemedeki her kartta "Resmi / çalışmayı değiştir" penceresi. Kaynak: gelişim belgesindeki aşama fotoğrafları + `galeri` (yalnız `durum=='onaylandi'`, çocuğa özel `ogrenciId`/`hedefOgrenciId`, eğitim kaydı, fotoğraf, dönem içi). Kazanımlı fotoğraf o çalışmaya; kazanımsız eğitim fotoğrafı aynı alanın "diğer fotoğraflar"ına (yalnız resmi değiştirir). Sınıf fotoğrafları (başka çocuklar) gelmez. Seçim: `secimler[bolumId]` metin (yalnız çalışma) ya da `{anahtar, foto}` (`foto` = galeri kimliği); onayı kalkan fotoğraf yerine çalışmanın varsayılan fotoğrafı görünür. Kural değişikliği gerekmedi (`secimler` map).
Kayıt: yeni belge `setDoc`, var olan `updateDoc` (iç içe birleştirme olmasın diye; kaldırılan seçim gerçekten silinir). 1,5 sn gecikmeli otomatik kayıt, sıralı kuyruk.

## Program raporları (18 Ara 2026, 2. aşamanın ilk parçası)

Düzenleyicide sekmeler: Ana rapor · Orman Okulu · Değerler · İngilizce. Çekirdek `js/donem-raporu-program.mjs` (saf; ZEKY'ye kopyalanacak), iki A4 sayfa.
- Belge: `donemRaporlari/{ogrenciId}__{donem}__{yariyil}__{orman|degerler|ingilizce}`, `tur` = program, `durum` taslak/tamam. Alanlar: hazirlayan, not, ozet (boşsa otomatik), kareler [{anahtar, foto}] ≤3, notSec ≤3 (orman), davranislar {ay: [index]} (değerler), kelimeler {en: 0|1|2}, kaliplar, beceriler {dinle|konus|sarki|katil: 1–4} (ingilizce).
- Okunan veri: orman `ayarlar/ormanBecerileri` (yoksa 9 varsayılan beceri), `ogrenciGelisim.orman.beceriler/oturumNotlari`, `ormanMufredat/{YYYY-MM}.month.name`; değerler `ayarlar/degerlerProgram`, `ogrenciGelisim.degerlerAylik` (S/T/U) ve `degerlerGozlem/{YYYY-MM}` (portal gozlendi/gelisiyor/destek, ZEKY T/P/I → S/T/U); ingilizce `ayarlar/ingilizceProgram` (dönem aylarındaki üniteler). Dönem ayları: 1. dönem Eylül–Ocak, 2. dönem Şubat–Haziran.
- Yazan: yönetim/koordinatör, çocuğun sınıf öğretmeni, o programın öğretmeni (kendi sınıfları). Program öğretmeni ana raporu görmez; listede kendi program raporunun durumunu görür.
- Ana rapora: kaydedilmiş program raporunun özeti program kartının altına gelir. "Tümünü yazdır" = ana rapor + bilgi olan program raporları.
- Kural: rol her kontrolde bir kez okunur (`drOkur(personelRol())` vb.) — aksi hâlde program öğretmeninde 1000 ifade sınırı aşılıyordu.

## Roller ve akış

taslak → onayda (öğretmen gönderir) → onaylandi (koordinatör/müdür/kurucu) → verildi (görüşmede verildi).
- Sınıf öğretmeni / yardımcı öğretmen: yalnız kendi sınıfı; taslak ↔ onayda; onaylıya dokunamaz.
- Eğitim koordinatörü, müdür, kurucu müdür: tüm sınıflar; düzenler, onaylar, geri alır.
- Müdür yardımcısı: yalnız okur. PDR, branş öğretmenleri, muhasebe, veli: hiçbir erişim yok.
- PDR verisi bu belgeye hiç yazılmaz (2. aşamada ayrı koleksiyon/rapor).

## Yayın sırası (Emrah onayıyla)

1. Console'daki güncel kural metnini al → `node security/prepare-donem-raporlari-rules.mjs canli.rules aday.rules` → emülatör testi → Console'da yayınla → aynı gün zeky-backend `gizlilik-kurallar` kaynağına işle (KURAL-SENKRON.md).
2. Bu dalı main'e birleştir (bayrak kapalı gelir; yalnız kurucu müdür görür ve dener).
3. Emrah deneyince Personel › Özellik Yönetimi'nden "Dönem sonu raporları" bayrağını aç.
Kural yayınlanmadan kurucu müdür ekranı açabilir ama okuma/yazma "yetki yok" verir (ekranda açık uyarı çıkar).

## Bilerek yapılmayanlar / 2. aşama

- Bu ekranda yeni fotoğraf yükleme yok (fotoğraf Eğitim › gözlem akışıyla gelir ve onaydan geçer; pencerede "Listeyi yenile" ile gelir).
- Orman/Değerler/İngilizce ayrı raporları, PDR raporu (veli/kurum nüshası), Yönetim sınıf analizi, ZEKY ekranları, veliye yayın (`yayinda` durumu + dondurulmuş PDF + veli okuma kuralı).
- `serviceworker.js` önbellek listesine eklenmedi (sürüm numarası ChatGPT'nin sürüm işleriyle çakışmasın). Not: `tests/eksik-dersler.test.mjs` "PWA" testi main'de de kırık (sürüm uyuşmazlığı), bu dalla ilgisi yok.
- Açık kararlar: dönem planına göre yüzde, "Nasıl öğreniyor" başlıklarının BCDM eşlemesi, S/T/U'nun veli dilindeki adları.
