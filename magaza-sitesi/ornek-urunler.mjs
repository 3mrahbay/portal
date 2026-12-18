// Demodaki örnek ürünler (Ekim 2026). Portal Mağaza bölümündeki "Örnek ürünleri yükle"
// düğmesi bunları magazaUrunleri koleksiyonuna yazar; gerçek ürünler girilince silinebilir.
// Fiyat ve stoklar ÖRNEKTİR. Montessori materyalleri ve kitaplar pasif bölümlerde hazır bekler.
export const ORNEK_URUNLER = [
 {
  "id": "kk",
  "tur": "kiyafet",
  "alt": "gunluk",
  "ad": "Kısa kollu tişört",
  "fiyat": 390,
  "ill": "tshirt",
  "nakis": true,
  "aciklama": "Göğsünde okul logosu olan yumuşak pamuklu tişört. Hafta içi her gün giyildiği için iki ya da üç tane almanızı öneririz.",
  "bagimsiz": "Geniş yaka: çocuk başından kendisi geçirebilir.",
  "bakim": "30°C’de ters çevirerek yıkayın, logonun üzerine ütü yapmayın.",
  "stok": {
   "98": 6,
   "104": 12,
   "110": 9,
   "116": 3,
   "122": 5
  },
  "onSiparis": false,
  "sira": 10,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "uk",
  "tur": "kiyafet",
  "alt": "gunluk",
  "ad": "Uzun kollu tişört",
  "fiyat": 450,
  "ill": "longsleeve",
  "nakis": true,
  "aciklama": "Serin günler ve orman sabahları için kat kat giyime uygun uzun kollu tişört.",
  "bagimsiz": "Ribanalı manşet: kollar sıvandığında aşağı kaymaz, el yıkarken ıslanmaz.",
  "bakim": "30°C’de ters çevirerek yıkayın.",
  "stok": {
   "98": 4,
   "104": 8,
   "110": 0,
   "116": 6,
   "122": 2
  },
  "onSiparis": true,
  "sira": 20,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "alt",
  "tur": "kiyafet",
  "alt": "gunluk",
  "ad": "Eşofman altı",
  "fiyat": 520,
  "ill": "pants",
  "nakis": false,
  "aciklama": "Lastikli bel ve dizde rahat kesim. Yere oturarak çalışırken çocuğu kısıtlamaz.",
  "bagimsiz": "Bağcıksız lastikli bel: tuvalette yardım gerekmeden indirilip çekilir.",
  "bakim": "30°C’de yıkayın, kurutma makinesine atmayın.",
  "stok": {
   "98": 5,
   "104": 7,
   "110": 6,
   "116": 4,
   "122": 3
  },
  "onSiparis": false,
  "sira": 30,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "ust",
  "tur": "kiyafet",
  "alt": "dis",
  "ad": "Fermuarlı eşofman üstü",
  "fiyat": 690,
  "ill": "jacket",
  "nakis": true,
  "aciklama": "Okul logolu, önü fermuarlı üst. Sınıfta ve bahçede giyilir.",
  "bagimsiz": "Büyük fermuar çekeceği: küçük eller kolayca tutar.",
  "bakim": "Fermuarı kapatıp ters çevirerek yıkayın.",
  "stok": {
   "98": 3,
   "104": 5,
   "110": 2,
   "116": 0,
   "122": 1
  },
  "onSiparis": true,
  "sira": 40,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "yelek",
  "tur": "kiyafet",
  "alt": "dis",
  "ad": "Polar yelek",
  "fiyat": 640,
  "ill": "vest",
  "nakis": true,
  "aciklama": "Kolsuz, hafif polar yelek. Sabah serinliğinde tişörtün üzerine giyilir.",
  "bagimsiz": "Kolsuz olduğu için kat kat giyerken takılmaz.",
  "bakim": "30°C’de yıkayın, ütülemeyin.",
  "stok": {
   "98": 2,
   "104": 4,
   "110": 5,
   "116": 3,
   "122": 0
  },
  "onSiparis": false,
  "sira": 50,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "sapka",
  "tur": "kiyafet",
  "alt": "aksesuar",
  "ad": "Yazlık şapka",
  "fiyat": 280,
  "ill": "hat",
  "nakis": false,
  "bedenler": [
   "S",
   "M"
  ],
  "bedenEtiket": {
   "S": "2–4 yaş",
   "M": "4–7 yaş"
  },
  "aciklama": "Bahar ve yaz aylarında bahçe ve orman saatleri için geniş kenarlı şapka.",
  "bagimsiz": "Çıtçıtlı çene bandı: çocuk kendi takıp çıkarır.",
  "bakim": "Elde yıkayın.",
  "stok": {
   "S": 8,
   "M": 6
  },
  "onSiparis": false,
  "sira": 60,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "onluk",
  "tur": "kiyafet",
  "alt": "aksesuar",
  "ad": "Atölye önlüğü",
  "fiyat": 420,
  "ill": "apron",
  "nakis": true,
  "bedenler": [
   "Tek"
  ],
  "bedenEtiket": {
   "Tek": "Tek beden"
  },
  "aciklama": "Ahşap atölyesi ve sanat çalışmalarında giyilen, boyundan ayarlanan önlük.",
  "bagimsiz": "Arkası cırt cırtlı: çocuk yardımsız takıp çıkarır.",
  "bakim": "40°C’de yıkanabilir.",
  "stok": {
   "Tek": 10
  },
  "onSiparis": false,
  "sira": 70,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "canta",
  "tur": "kiyafet",
  "alt": "aksesuar",
  "ad": "Okul çantası",
  "fiyat": 750,
  "ill": "backpack",
  "nakis": true,
  "bedenler": [
   "Tek"
  ],
  "bedenEtiket": {
   "Tek": "Tek beden"
  },
  "aciklama": "Yedek kıyafet ve su matarası sığan küçük sırt çantası.",
  "bagimsiz": "Hafif ve tek bölmeli: çocuk kendi eşyasını kendisi yerleştirir.",
  "bakim": "Nemli bezle silin.",
  "stok": {
   "Tek": 7
  },
  "onSiparis": false,
  "sira": 80,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "pembe-kule",
  "tur": "materyal",
  "alt": "Duyu",
  "ad": "Pembe kule",
  "fiyat": 1450,
  "ill": "tower",
  "yas": "3–6 yaş",
  "stok": 4,
  "aciklama": "Kenarı 1 cm’den 10 cm’ye büyüyen on pembe küp.",
  "neIse": "Çocuk küpleri büyükten küçüğe dizerken boyut farkını gözüyle ve eliyle ayırt eder. Yanlış sıralanan kule göze yanlış görünür; çocuk hatasını kendisi fark eder.",
  "sunum": [
   "Küpleri tek tek, iki elle tutarak halının yanına taşıyın.",
   "En büyükten başlayarak kuleyi yavaşça dizin. Konuşmadan, hareketi göstererek.",
   "Kuleyi bozup sırayı çocuğa bırakın. Yanlışı siz düzeltmeyin."
  ],
  "icindekiler": "10 ahşap küp",
  "malzeme": "Boyalı kayın ağacı",
  "olcu": "En büyük küp 10 × 10 × 10 cm",
  "kucukParca": true,
  "sira": 90,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "sayi-cubuk",
  "tur": "materyal",
  "alt": "Matematik",
  "ad": "Sayı çubukları",
  "fiyat": 1850,
  "ill": "rods",
  "yas": "4–6 yaş",
  "stok": 2,
  "aciklama": "10 cm’den 1 metreye uzayan, kırmızı-mavi bölmeli on çubuk.",
  "neIse": "Çocuk 1’den 10’a kadar sayıları hem sayar hem uzunluk olarak görür. Her sayının bir öncekinden bir bölme uzun olduğunu fark eder.",
  "sunum": [
   "Çubukları halıya karışık yerleştirin. Uzun olanları yatay, iki elle taşıyın.",
   "En kısa çubuğu bulun, bölmeye dokunup “bir” deyin.",
   "Sonrakilerde bölmeleri birlikte sayın ve çubukları merdiven gibi dizin."
  ],
  "icindekiler": "10 ahşap çubuk",
  "malzeme": "Boyalı ahşap",
  "olcu": "En uzun çubuk 100 cm",
  "kucukParca": false,
  "sira": 100,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "zimpara-harf",
  "tur": "materyal",
  "alt": "Dil",
  "ad": "Zımparalı küçük harfler",
  "fiyat": 1250,
  "ill": "letter",
  "yas": "3–6 yaş",
  "stok": 6,
  "aciklama": "Türk alfabesinin 29 küçük harfi. Sesli harfler mavi, sessiz harfler pembe kartlarda.",
  "neIse": "Çocuk harfin şeklini iki parmağıyla izlerken sesini söyler. Harfi eliyle, gözüyle ve kulağıyla birlikte öğrenir; yazmaya da hazırlanır.",
  "sunum": [
   "Çocuğun adındaki iki üç harfle başlayın, hepsini birden vermeyin.",
   "İki parmağınızla harfi yazılış yönünde izleyin ve sesini söyleyin: harfin adını değil, sesini.",
   "Sıra çocukta: o izlesin, sesi birlikte söyleyin."
  ],
  "icindekiler": "29 harf kartı, saklama kutusu",
  "malzeme": "Ahşap kart, ince zımpara",
  "olcu": "Kart 16 × 12 cm",
  "kucukParca": false,
  "sira": 110,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "fermuar",
  "tur": "materyal",
  "alt": "Pratik yaşam",
  "ad": "Fermuarlı giyinme çerçevesi",
  "fiyat": 650,
  "ill": "frame",
  "yas": "2,5–4 yaş",
  "stok": 9,
  "aciklama": "Ahşap çerçeveye gerilmiş, büyük fermuarlı kumaş.",
  "neIse": "Çocuk fermuarı kendi montunda denemeden önce çerçevede çalışır. Okul kıyafetlerimizdeki büyük fermuarla aynı hareket.",
  "sunum": [
   "Çerçeveyi masaya, fermuar çocuğa dönük koyun.",
   "Fermuarı alttan tutup yavaşça açın; hareketi abartmadan gösterin.",
   "Kapatıp çocuğa verin. Sonra aynı hareketi kendi montunda denemesini önerin."
  ],
  "icindekiler": "1 ahşap çerçeve",
  "malzeme": "Kayın ağacı, pamuklu kumaş",
  "olcu": "30 × 30 cm",
  "kucukParca": false,
  "sira": 120,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "dokme",
  "tur": "materyal",
  "alt": "Pratik yaşam",
  "ad": "Dökme çalışması seti",
  "fiyat": 780,
  "ill": "pour",
  "yas": "2,5–4 yaş",
  "stok": 5,
  "aciklama": "Ahşap tepsi, iki küçük cam sürahi ve sünger.",
  "neIse": "Çocuk sürahiden sürahiye dökerken el-göz uyumunu ve dikkatini geliştirir. Döktüğünü süngerle kendisi temizler.",
  "sunum": [
   "Sürahilerden birine az miktarda su ya da kuru tane koyun.",
   "Sürahiyi iki elle tutup diğerine yavaşça dökün.",
   "Dökülen olursa süngerle silmeyi de gösterin. Temizlik de çalışmanın parçası."
  ],
  "icindekiler": "1 tepsi, 2 cam sürahi (150 ml), 1 sünger",
  "malzeme": "Ahşap, cam",
  "olcu": "Tepsi 30 × 20 cm",
  "kucukParca": false,
  "uyari": "Cam içerir. Montessori’de gerçek cam bilerek kullanılır; çocuk dikkatli taşımayı öğrenir. Yetişkin gözetiminde kullanın.",
  "sira": 130,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "kure",
  "tur": "materyal",
  "alt": "Kültür",
  "ad": "Zımparalı dünya küresi",
  "fiyat": 1150,
  "ill": "globe",
  "yas": "3–6 yaş",
  "stok": 0,
  "onSiparis": true,
  "aciklama": "Karaları pürüzlü, denizleri pürüzsüz dünya küresi.",
  "neIse": "Çocuk dünyanın kara ve sudan oluştuğunu eliyle hisseder. Coğrafyaya ilk adım.",
  "sunum": [
   "Küreyi iki elle taşıyıp masaya koyun.",
   "Pürüzlü yerlere dokunup “kara”, pürüzsüz yerlere dokunup “deniz” deyin.",
   "Çocuğun dokunarak keşfetmesine izin verin. Kıta adları sonra gelir."
  ],
  "icindekiler": "1 küre, ahşap ayaklı",
  "malzeme": "Boyalı ahşap, zımpara",
  "olcu": "Yükseklik 30 cm",
  "kucukParca": false,
  "sira": 140,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "ormanda",
  "tur": "kitap",
  "alt": "cocuk",
  "ad": "Ormanda Bir Gün",
  "fiyat": 240,
  "ill": "book",
  "renk": 1,
  "yas": "3–6 yaş",
  "stok": 12,
  "aciklama": "Yağmurlu bir sabah ormana çıkan bir sınıfın gün boyu gördükleri.",
  "neden": "Orman okulu günlerini evde konuşmak için. Resimlerde gerçek ağaçlar ve kuşlar var; çocuk tanıdıklarını gösterebilir.",
  "sorular": [
   "Sen ormanda en çok neyi seviyorsun?",
   "Yağmur yağınca ormanda neler değişiyor?"
  ],
  "yazar": "Örnek yazar",
  "yayinevi": "Örnek yayınevi",
  "sayfa": 32,
  "kapak": "Ciltli",
  "olcu": "22 × 22 cm",
  "sira": 150,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "kendim",
  "tur": "kitap",
  "alt": "cocuk",
  "ad": "Kendim Yapabilirim",
  "fiyat": 180,
  "ill": "book",
  "renk": 2,
  "yas": "2–4 yaş",
  "stok": 8,
  "aciklama": "Ayakkabısını giyen, bardağını taşıyan, çiçeğini sulayan bir çocuğun günü.",
  "neden": "Kalın karton sayfalar küçük ellerin çevirmesine uygun. Konusu evdeki bağımsızlık.",
  "sorular": [
   "Bugün kendin ne yaptın?",
   "Yarın neyi kendin yapmak istersin?"
  ],
  "yazar": "Örnek yazar",
  "yayinevi": "Örnek yayınevi",
  "sayfa": 20,
  "kapak": "Karton sayfa",
  "olcu": "18 × 18 cm",
  "sira": 160,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "mevsim",
  "tur": "kitap",
  "alt": "cocuk",
  "ad": "Mevsimler Dönerken",
  "fiyat": 260,
  "ill": "book",
  "renk": 3,
  "yas": "4–6 yaş",
  "stok": 5,
  "aciklama": "Aynı ağacın bir yıl boyunca değişimini izleyen resimli kitap.",
  "neden": "Sınıfta mevsim çalışmalarını ve doğa gözlemini evde sürdürmek için.",
  "sorular": [
   "Bahçemizdeki ağaç şimdi hangi mevsimde?",
   "Kışın ağaçlara ne oluyor?"
  ],
  "yazar": "Örnek yazar",
  "yayinevi": "Örnek yayınevi",
  "sayfa": 40,
  "kapak": "Ciltli",
  "olcu": "24 × 28 cm",
  "sira": 170,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "evde-mont",
  "tur": "kitap",
  "alt": "veli",
  "ad": "Evde Montessori: İlk Altı Yıl",
  "fiyat": 420,
  "ill": "book",
  "renk": 4,
  "yas": "Veliler için",
  "stok": 15,
  "kulup": true,
  "aciklama": "Evde hazırlanmış bir ortamın odalara göre nasıl kurulacağını anlatan rehber.",
  "neden": "Velilerimizin en sık sorusu “evde ne yapabilirim?”. Bu kitap mutfaktan çocuk odasına somut öneriler veriyor.",
  "yazar": "Örnek yazar",
  "yayinevi": "Örnek yayınevi",
  "sayfa": 240,
  "kapak": "Karton kapak",
  "olcu": "13,5 × 21 cm",
  "sira": 180,
  "aktif": true,
  "ornek": true
 },
 {
  "id": "dogada",
  "tur": "kitap",
  "alt": "veli",
  "ad": "Çocukla Doğada",
  "fiyat": 360,
  "ill": "book",
  "renk": 5,
  "yas": "Veliler için",
  "stok": 6,
  "aciklama": "Şehirde yaşayan ailelerin hafta sonu doğaya çıkması için mevsim mevsim fikirler.",
  "neden": "Orman okulunda yaptıklarımızı aileyle sürdürmek isteyen velilere.",
  "yazar": "Örnek yazar",
  "yayinevi": "Örnek yayınevi",
  "sayfa": 180,
  "kapak": "Karton kapak",
  "olcu": "13,5 × 21 cm",
  "sira": 190,
  "aktif": true,
  "ornek": true
 }
];

export const ORNEK_AYAR = {
 "reyon": {
  "kiyafet": true,
  "materyal": false,
  "kitap": false
 },
 "talep": true,
 "nakis": false,
 "nakisUcret": 90,
 "telefon": "0216 393 54 57",
 "duyuru": "Okul kıyafeti talepleriniz okula ulaşır; okul onaylayınca ve paketiniz hazır olunca e-postayla haber verilir. Ödeme ve teslim okulda yapılır.",
 "paket": {
  "ad": "Yeni kayıt paketi",
  "fiyat": 2620,
  "aciklama": "Okula başlarken gereken temel kıyafetler tek talepte. Paketteki her parça aynı bedende hazırlanır.",
  "parcalar": [
   {
    "id": "kk",
    "adet": 2
   },
   {
    "id": "uk",
    "adet": 1
   },
   {
    "id": "alt",
    "adet": 1
   },
   {
    "id": "ust",
    "adet": 1
   },
   {
    "id": "yelek",
    "adet": 1
   }
  ]
 }
};
