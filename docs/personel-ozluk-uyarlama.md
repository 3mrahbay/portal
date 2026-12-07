# Bir Çiçek Koleji · Personel yönetimi uyarlaması

Referans menüsü ve ürün ekranları [Personellerim Özellikler](https://www.personellerim.com/pdks-ozellikler) üzerinden incelendi. Tasarımda Bir Çiçek’in yeşil paleti, durum etiketleri, aylık cetvel ve mobilde yatay kaydırılabilen tablolar kullanıldı. Personellerim ekranlarındaki örnek veriler Portal’a alınmadı.

## Özelliklerin Portal ve ZEKY karşılığı

| Referans özelliği | Bir Çiçek uyarlaması | Durum |
| --- | --- | --- |
| Puantaj listesi, cetvel, mesai notları ve dışa aktarım | Mevcut personel özeti, ayın tüm günleri ve seçilen hafta. Hücreden saat, mola, kayıt yöntemi, düzeltme ve inceleme notu açılır. Görünüm ve filtreye göre Excel ile açılabilir CSV. | Taslakta |
| Personel zaman kullanımı | Personel kartında günlük giriş, mola, dönüş ve çıkış akışı. Aylık takvimden geçmiş güne inilir. Yemek süresi ancak ayrı hareket türü kaydedildiğinde ayrıştırılır. | Taslakta |
| Anlık durum | İçeride, molada, izinli ve çıktı sayaçları. Kayıt sorunu olan kişilere filtre ve kişi ayrıntısı. | Taslakta |
| Giriş çıkış yönetimi | Mevcut ZEKY giriş ve çıkışları ile Portal düzeltme akışı. Cetvelde ham hareket ve kayıt kaynağı görünür. | Mevcut akışa bağlı |
| Genel, saatlik izin ve izin hak edişi | ZEKY talepleri, Portal kararları ve kişi kartındaki izin özeti. Onaylı izin, saatlik izin ve kısmi onay cetvelde ayrı görünür. Resmî izin bakiyesi hesabı bu cetvelden üretilmez. | Mevcut akışa bağlı |
| Maaş dönemi ve hesap ayrıntısı | Referans ücret, dönem neti, fazla mesai, maaş kesintisi, SGK/vergi, brüt ve işveren maliyeti aynı kişi kartında. Yalnızca kayıtlı alanlar gösterilir. Ödeme durumu ve ödeme senaryosu ayrı bölümlerdir. | Taslakta |
| Vardiya ve toplu planlama | Haftalık ekip görünümü ve izin örtüşmelerini görme. Sonraki işte sınıf, danışma, mutfak, branş ve Orman Okulu için görev şablonları, haftayı kopyalama ve atama çakışması kontrolü. | Haftalık görünüm taslakta. Atama kaydı ve onay akışı bekliyor. |
| Avans talepleri, ek kazanç ve kesintiler | Ödeme önizlemesinde onaylı tutarları girmek mümkün. ZEKY’den avans talebi, yönetim kararı, muhasebe ödemesi ve bordroya bir kez mahsup için aynı kayıt üzerinden ilerlenir. | Önizleme taslakta. Talep ve mahsup akışı bekliyor. |
| Dijital özlük ve personel yönetimi | Mevcut kişi kartı, rolü ve özlük bilgileri. Belge klasörleri sözleşme, diploma/sertifika, görevlendirme, bordro ve rapor olarak açılır. Belge türüne göre okuma yetkisi ve son geçerlilik tarihi tanımlanır. | Bilgiler mevcut. Klasör ve belge geçerlilik takibi bekliyor. |
| Personel görev takibi | Orman Okulu hazırlığı, danışma devri ve atölye planı için sorumlu, son tarih, tekrarlama ve tamamlama kaydı. Kurum iş akışı olarak yürütülür. | Tasarım önerisi |
| Raporlar | Puantaj özetinde açık mesai ve inceleme gerektiren günler. Ekip, izin ve görev raporları ilgili kayıt üzerinden açılır. Personel performansına dair karar bu kayıtlardan türetilmez. | Çalışma süreleri ve CSV taslakta |
| Toplu veri transferi | Önce dönem, kişi ve kayıt eşleşmesi önizlenir. Hatalı satırlar raporlanır, çift kayıtlar işlenmez. İçe aktarma için onaylı örnek dosya biçimi gerekir. | CSV dışa aktarma taslakta. İçe aktarma bekliyor. |
| Ziyaretçi yönetimi | Danışmada mevcut aday veli randevusu işleyişine gerçek geliş, çıkış ve sorumlu kişi eklenebilir. | Tasarım önerisi |
| Anket | Personel geri bildiriminde okul içi anket akışına kurum ekibi hedefi ve toplu sonuç görünümü eklenebilir. | Mevcut anket altyapısı üzerinden değerlendirilecek |
| Bildirimler ve mobil yönetim | İzin kararı, görev hatırlatması ve eksik hareket için ZEKY uygulama içi bildirim. SMS ve e-posta ancak ilgili kullanım tanımlandığında eklenir. | ZEKY altyapısı mevcut. Yeni tetikler bekliyor. |
| Kurum ayarları ve iş akdi | Okulun operasyon takvimi, çalışma şablonları, izin ve ödeme kuralları kurum ayarında tanımlanır. Personel bazında istisnalar tarih aralığıyla kaydedilir. | Çalışma planı ve mali müşavir kuralları bekliyor. |
| Kullanıcı, rol ve yetki | Portal ile ZEKY yönetim, muhasebe ve personelin kendi kayıtları için mevcut erişim ayrımını kullanır. Hassas özlük belgelerinin kuralları ayrı belirlenir. | Mevcut yetkiler kullanılıyor |
| Çoklu lokasyon | Okul, Orman Okulu ve dış görevlendirme yalnızca plan ya da iş yeri bağlamı olarak gösterilir. | Görevlendirme modeliyle birlikte |
| Telefon kamerasıyla sabit QR | Portal Okul QR ve ZEKY okutma, mevcut hareket kaydına bağlanır. | Mevcut |
| Ekranda yenilenen QR | Okul girişinde sabit QR yeterli gelmezse geçerlilik süresi olan kod için kart ve cihaz kapsamı belirlenir. | İhtiyaca bağlı |
| Kamerasız QR ve RFID kart | Bu seçenekler saha okuyucusu ya da kart cihazı gerektirir. Danışmada donanım ihtiyacı doğarsa değerlendirilir. | Donanım kararı bekliyor |
| Konum doğrulama | Konum zorunluluğu ancak okul ve Orman Okulu senaryosu gerçek ihtiyaç olarak netleşirse kullanılır. | İhtiyaca bağlı |
| Uzaktan çalışma | Uygun idari görevler için yönetimin onayladığı dış görev veya uzaktan çalışma kaydı puantajda kaynak etiketiyle görünür. | Tasarım önerisi |
| Mikro ERP entegrasyonu | Kurumun muhasebe akışında önce muhasebecinin kabul ettiği CSV biçimi ve onay adımı belirlenir. İşbaşı fatura entegrasyonundan bağımsız ele alınır. | Hedef sistem ve aktarım biçimi bekliyor |

## Görsellerden alınan ekran örüntüleri

- [Puantaj](https://personellerim.com/ozellikler/puantajlar) üstte dönem ve süre özeti, altta günlük satır ve durum işareti gösteriyor. Bir Çiçek’te haftalık ekip ve aylık cetvel aynı kaynağı kullanır. Eksik kayıt, inceleme etiketi alır.
- [Maaş](https://personellerim.com/ozellikler/maas-hesaplama) günlük kayıt düzeltmesinin hangi mali kalemi etkilediğini örneklendiriyor. Bir Çiçek’te kayıtlı bordro kalemleri ve onaylı tutarlarla yapılan ödeme önizlemesi ayrı gösterilir. Çalışılan dakikadan otomatik kesinti ya da fazla mesai hükmü üretilmez.
- [Vardiya](https://personellerim.com/ozellikler/vardiya-yonetimi) gün ve vardiyayı renkli hücrelere yerleştiriyor. Haftalık ekip görünümü bugünkü kayıtları gösterir. Sonraki ekranda aynı yapıda planlanan görev ile gerçekleşen hareket yan yana görünür.
- [Talepler](https://www.personellerim.com/ozellikler/personel-talepleri-yonetimi) tür, dönem ve onay durumunu aynı kuyrukta gösteriyor. Bir Çiçek’te onaylı izinler cetvele yansır.
- [Dijital özlük](https://www.personellerim.com/ozellikler/dijital-ozluk) dosyaya personel kartından erişim ve toplu bordro dağıtımı örneği gösteriyor. Bir Çiçek’te dağıtım öncesi dönem ve doğru personel eşleşmesi onaylanır.

## Ortak veri akışı

- Giriş, mola, dönüş ve çıkış için Portal ve ZEKY aynı puantaj kayıtlarını kullanır. Cetvel ve kişi özeti ortak süre hesabına dayanır.
- İzin kaydı puantaja açıklama olarak yansır. Tam gün ve saatlik kayıtlar birbirine dönüştürülmez. Kısmi onayın tarihleri bilinmiyorsa doğrulama uyarısı gösterilir.
- Bordroda ZEKY’nin dönem neti (`net` veya `hakEdisNet`) referans ücret (`netMaas`) ile ayrı gösterilir. Çift kayıt veya dönem neti eksikse bordro toplamına dahil edilmez.
- Resmî bordro hesabı için personel sözleşmesi, onaylı fazla mesai, dönem istisnaları ve mali müşavirden gelen ücret/kesinti kalemleri gerekir. [Çalışma ve Sosyal Güvenlik Bakanlığı, İş Kanunu soru ve yanıtları](https://csgb.gov.tr/sikca-sorulan-sorular/calisma-genel-mudurlugu/%C4%B1s-kanunu/).
