export const SCENARIO = "2026-12-06";

export const STATUS = {
  pending: "Bekliyor", active: "Devam ediyor", verify: "Doğrulanacak", done: "Tamamlandı"
};
export const PRIORITY = { critical: "Kritik", high: "Yüksek", normal: "Orta", low: "Düşük" };
export const MEB_SYSTEMS = {mebbis:"MEBBİS", eokul:"e-Okul"};
export const OFFICIAL_MODULES = ["law", "mebCalendar", "mebTasks"];
export const IMPACT = { registration: "Kayıt", staffing: "Personel görevlendirme", operations: "Okul işleyişi" };
export const SCOPES = {
  toddler: "24–72 ay programı", montessori: "Montessori", forest: "Orman Okulu", bcdm: "BCDM® modülleri",
  portal: "ZEKY / Portal", seo: "SEO", billing: "Fatura entegrasyonu"
};
export const MODULES = {
  agenda: {title:"Yönetim gündemi", icon:"clipboard", color:"green", intro:"Haftalık yönetim kayıtları ve kurum içi takip."},
  law: {title:"Mevzuat takibi", icon:"scale", color:"purple", intro:"Günlük kontrol kayıtları, resmî belgeler ve okul için değerlendirilecek etkiler."},
  mebCalendar: {title:"Yıllık MEB takvimi", icon:"calendar", color:"green", intro:"Resmî tarihleri, okul etkinliği gününü ve hazırlık tarihini izleyin."},
  mebTasks: {title:"MEBBİS ve e-Okul", icon:"clipboard", color:"blue", intro:"Resmî sistem görevleri, süreler ve işlem doğrulaması."},
  registration: {title:"Kayıt hedefleri", icon:"target", color:"green", intro:"Toplam hedef, yaş grupları ve dönem başvuru hazırlıkları."},
  staff: {title:"Personel planlaması", icon:"users", color:"blue", intro:"Öğretmen kadrosu, açık pozisyonlar ve görev dağılımı."},
  decisions: {title:"Bekleyen kararlar", icon:"flag", color:"amber", intro:"Yönetim kararı gerektiren açık kayıtlar."},
  operations: {title:"Okul operasyonları", icon:"building", color:"rose", intro:"Tesis, bakım ve okulun günlük işleyişi."},
  events: {title:"Etkinlik takvimi", icon:"calendar", color:"green", intro:"Okul etkinlikleri, toplantılar ve hazırlık tarihleri."},
  family: {title:"Veli iletişimi", icon:"megaphone", color:"amber", intro:"Veli duyuruları ve gönderime hazırlanan örnek metinler."},
  education: {title:"Eğitim çalışma alanı", icon:"sprout", color:"green", intro:"24–72 ay programı, Montessori, Orman Okulu ve BCDM® çıktıları."},
  tech: {title:"Teknik projeler", icon:"code", color:"blue", intro:"ZEKY / Portal testleri, SEO ve fatura entegrasyonu."}
};
export const OFFICIAL = {
  annual:"https://istanbul.meb.gov.tr/www/2026-2027-egitim-ogretim-yili-calisma-takvimi/icerik/6380/tr",
  national:"https://www.meb.gov.tr/2026-2027-egitim-ogretim-yili-takvimi-aciklandi/haber/41057/tr",
  specialDays:"https://www.meb.gov.tr/belirli-gun-ve-haftalar-cizelgesi/duyuru/11814",
  mebbis:"https://mebbis.meb.gov.tr/",
  eokul:"https://e-okul.meb.gov.tr/",
  meb:"https://ookgm.meb.gov.tr/",
  directory:"https://ookgm.meb.gov.tr/www/2026-yili-genelge-ve-yazilar/icerik/2260/tr",
  rg:"https://www.resmigazete.gov.tr/",
  fees:"https://ookgm.meb.gov.tr/meb_iys_dosyalar/2026_11/6afafae5bf7cc677309002_document_-_2026-11-16T142008697.pdf",
  staffing:"https://ookgm.meb.gov.tr/meb_iys_dosyalar/2026_09/6abba01e33097368782407_Bah%C3%A7e_G%C3%B6revlileri_ile_Rehber_%C3%96%C4%9Fretmenler.pdf",
  law:"https://www.resmigazete.gov.tr/eskiler/2026/07/20260731-2.htm",
  guidance:"https://ookgm.meb.gov.tr/meb_iys_dosyalar/2026_08/6a79b4ba79921803903307_165817599.pdf"
};

function sample(id, module, title, status, priority, date, owner, note, next, extra = {}) {
  return {id, module, title, status, priority, date, owner, note, next,
    checked:"2026-12-06", source:"#kaynak/" + id, sourceName:"Demo çalışma notu",
    sourceStatus:"sample", scope:"", decision:false, risk:false, time:"", effective:"",
    impact:{registration:"", staffing:"", operations:""}, ...extra};
}

export const SEED = [
  sample("OPS-01","operations","Çatı terası izolasyon incelemesi","active","critical","2026-12-07","Operasyon sorumlusu","Demo senaryosunda terasın iki noktasında su birikmesi gözlendi. Keşif ve teklif kapsamı hazırlanıyor.","Keşif randevusunu ve karşılaştırılabilir teklif kapsamını netleştir.",{risk:true,decision:true}),
  sample("MEB-01","law","Erken kayıt duyurusu ve ücret artışı kontrolü","verify","high","2026-11-16","Kurucu müdür","16 Kasım 2026 tarihli ÖÖKGM yazısı, ücret ilanı öncesi artış içeren erken kayıt duyuruları ile ilgili uygulamayı açıklıyor. Okul içi değerlendirme demo kaydıdır.","Duyuru taslağını ve ücret ilanı kontrol listesini kaynakla karşılaştır.",{source:OFFICIAL.fees,sourceName:"MEB ÖÖKGM · 16.11.2026 tarihli yazı",sourceStatus:"verified",impact:{registration:"Yeni ilan yapılmadan önce erken kayıt metni ve yenileme koşulları incelenecek.",staffing:"Belgenin konusu ücret ve kayıt. Demo personel planına iş açılmadı.",operations:"Yönetim ve muhasebe ücret ilanı kontrol adımlarını birlikte gözden geçirecek."}}),
  sample("MEB-02","law","5580 sayılı Kanun değişikliği","active","high","2026-07-31","Kurucu müdür","7590 sayılı Kanunun 18 ve 19. maddeleri, kurum türüne uygun programlar ve öğretmen görevlendirme niteliklerine ilişkin hükümleri değiştiriyor.","Kurum izin kapsamını ve öğretmen görevlendirme kontrol listesini ayrı ayrı incele.",{source:OFFICIAL.law,sourceName:"Resmî Gazete · 31.07.2026 / 33326",sourceStatus:"verified",extraSource:OFFICIAL.guidance,extraSourceName:"MEB ÖÖKGM · Uygulama yazısı",effective:"2026-07-31",impact:{registration:"Milletlerarası okullara özgü kayıt hükmü bu demo anaokulu için uygulanabilir olarak işaretlenmedi.",staffing:"Kaynak yükseköğretim programı ve Bakanlığın belirlediği nitelikleri görev dosyası kontrolünde incele.",operations:"Kurum türü ve faaliyet izni ile yürütülen programların uyumu için iç kontrol planla."}}),
  sample("MEB-03","law","Bahçe görevlisi ve rehber öğretmen yazısı","done","normal","2026-09-29","İnsan kaynakları","29 Eylül tarihli yazıda yer alan bahçe görevlisi hükmü ve yazının atıf yaptığı genel rehber öğretmen yükümlülüğü okul öncesi kurumları hariç tutuyor.","Dayanak yazının kapsam notunu personel planında sakla.",{source:OFFICIAL.staffing,sourceName:"MEB ÖÖKGM · 29.09.2026 tarihli yazı",sourceStatus:"verified",impact:{registration:"Kayıt sürecine ilişkin bir hüküm belirlenmedi.",staffing:"Yazıdaki okul öncesi istisnası personel planına işlendi.",operations:"Bahçe görev dağılımı okulun iç ihtiyaçları doğrultusunda ayrıca değerlendirilecek."}}),
  sample("MEB-04","law","Günlük resmî kaynak taraması","pending","normal","2026-12-06","Mevzuat sorumlusu","06 Aralık için örnek kontrol görevi. Tarama sonucu manuel olarak girilir.","Resmî Gazete ve ÖÖKGM duyurularını aç, bulguyu bu kayda ekle.",{source:OFFICIAL.rg,sourceName:"Resmî Gazete · Günlük yayın",sourceStatus:"unchecked",extraSource:OFFICIAL.meb,extraSourceName:"MEB ÖÖKGM · Duyurular",checked:"2026-12-05"}),
  sample("KYT-01","registration","2026–2027 toplam kayıt hedefi","active","high","2026-12-08","Kayıt sorumlusu","Örnek toplam 46 kayıt, dönem hedefi 70. Sayılar okul kayıt sisteminden alınmamıştır.","Yaş gruplarına göre örnek boş kontenjan dağılımını güncelle.",{metric:"registration",current:46,target:70}),
  sample("KYT-02","registration","İkinci dönem 24–36 ay görüşme akışı","pending","high","2026-12-09","Kayıt sorumlusu","Aile tanışma görüşmesi ve uyum planına ait sentetik örnek süreç.","Görüşme akışını ve örnek veli bilgilendirmesini onaya hazırla.",{decision:true}),
  sample("KYT-03","registration","Yaş gruplarına göre kontenjan tablosu","done","normal","2026-12-04","Kayıt sorumlusu","Örnek kontenjan görünümü test edildi.","Aylık örnek hedef güncellemesine ekle."),
  sample("PRS-01","staff","Öğretmen kadrosu planı","active","high","2026-12-09","İnsan kaynakları","Örnek kadro planında 10 öğretmen pozisyonundan 8’i dolu.","İki açık pozisyon için görüşme takvimini hazırla.",{metric:"staff",current:8,target:10}),
  sample("PRS-02","staff","Görevlendirme dosyalarının kontrolü","verify","high","2026-12-11","İnsan kaynakları","İki anonim, tamamen sentetik dosya kontrol listesinde bekliyor.","Örnek görev dosyalarındaki belge alanlarını gözden geçir.",{sourceStatus:"unchecked"}),
  sample("PRS-03","staff","Haftalık izin ve görev dağılımı","done","low","2026-12-04","İnsan kaynakları","Örnek vardiya çizelgesi oluşturuldu.","Bir sonraki hafta için devir planını hazırla."),
  sample("OPS-02","operations","Soğuk hava kapanış kontrolü","active","normal","2026-12-10","Operasyon sorumlusu","Giriş kapısı ve pencere kapanışını içeren örnek tur listesi hazırlandı.","Kapanış listesini sorumlu rollere göre tamamla."),
  sample("OPS-03","operations","Yedek ısıtma planının kontrolü","verify","critical","2026-12-12","Operasyon sorumlusu","Örnek bakım senaryosunda servis teyidi ve yedek alan planı bekliyor.","Servis teyidi ve yedek alan planını senaryoda doğrula.",{risk:true,sourceStatus:"unchecked"}),
  sample("KRR-01","decisions","Ocak atölye malzemesi bütçesi","pending","normal","2026-12-10","Kurucu müdür","İki örnek malzeme sepeti karşılaştırılacak.","Onaylanacak sepeti ve teslim tarihini seç.",{decision:true}),
  sample("YNT-03","agenda","Haftalık hazırlık ve görev kontrolü","active","normal","2026-12-06","Okul yönetimi","Örnek günlük yönetim kontrolünde haftalık işler ve sorumlu roller gözden geçiriliyor.","Eksik sorumluları ve teslim tarihlerini haftalık gündeme ekle.",{time:"16:00"}),
  sample("YNT-01","agenda","Haftalık yönetim toplantısı","pending","high","2026-12-07","Kurucu müdür","Gündemde kayıt, personel planı, izolasyon ve teknik iş akışları yer alıyor.","Karar başlıklarını sorumlulara bağla.",{time:"09:00"}),
  sample("YNT-02","agenda","Haftalık kapanış ve devir","pending","normal","2026-12-11","Kurucu müdür","Açık işlerin sonraki haftaya aktarımı için örnek kontrol.","Öncelikli adımları ve açık doğrulamaları gözden geçir."),
  sample("ETK-01","events","Veli atölyesi hazırlık toplantısı","pending","normal","2026-12-09","Etkinlik sorumlusu","Etkinlik malzemeleri ve oturma düzeni için örnek hazırlık.","Malzeme ve görev listesini tamamla.",{time:"14:00"}),
  sample("ETK-02","events","Kendimi Açan Bir Çiçek","active","normal","2026-12-16","Etkinlik sorumlusu","Veliler için sanat odaklı atölye senaryosu.","Malzemeleri ve mekân planını kontrol et.",{time:"17:30"}),
  sample("ETK-03","events","Mizaç eğitimi · veli oturumu","pending","normal","2026-12-20","Etkinlik sorumlusu","Tarih ve saat demo takviminde örnek olarak gösteriliyor.","Katılım listesi şablonunu hazırla.",{time:"11:00"}),
  sample("ETK-04","events","Dönem sonu veli toplantısı","pending","normal","2026-12-26","Okul yönetimi","Her grup için örnek görüşme aralıkları planlanacak.","Toplantı akışını ve örnek görüşme aralıklarını oluştur.",{time:"10:00"}),
  sample("ETK-05","events","Anneler Kitap Kulübü","pending","low","2026-12-30","Veli iletişim ekibi","Ay sonu akşam buluşması için sentetik etkinlik kaydı.","Oturum gündemini taslak olarak hazırla.",{time:"19:30"}),
  sample("VEL-01","family","Aralık veli takvimi taslağı","verify","normal","2026-12-08","Veli iletişim ekibi","Değerli velilerimiz, aralık ayı buluşmalarımız için planlanan tarihleri bilgilerinize sunarız. Son saatler ekip kontrolünden sonra eklenecek.","Saat, başlık ve imla kontrolü yap.",{sourceStatus:"unchecked"}),
  sample("VEL-02","family","Orman Okulu kıyafet hatırlatması","done","low","2026-12-03","Veli iletişim ekibi","Yağmurluk, uygun bot ve yedek çorap hatırlatması için örnek metin.","Bir sonraki seans tarihine göre taslağı güncelle."),
  sample("EGT-01","education","Toddler uyum programı","active","normal","2026-12-08","Eğitim koordinatörü","24–36 ay için kısa karşılama rutini ve kademeli geçiş materyalleri.","Öğretmen rehberini anonim sınıf senaryosuyla gözden geçir.",{scope:"toddler"}),
  sample("EGT-02","education","Montessori materyal ve sunum hazırlığı","done","normal","2026-12-05","Montessori ekibi","Günlük yaşam ve duyu materyallerinin örnek raf dizilimi hazırlandı.","Haftalık çalışma döngüsüne yerleştir.",{scope:"montessori"}),
  sample("EGT-03","education","Orman Okulu gözlem kartları","active","normal","2026-12-10","Orman Okulu ekibi","Kış izleri ve yaprak gözlemi için örnek kart seti.","Açık hava uygulaması için öğretmen yönergelerini tamamla.",{scope:"forest"}),
  sample("EGT-04","education","BMCM® · Montessori öğretmen rehberi","active","normal","2026-12-09","Eğitim koordinatörü","Aylık rehber ve etkinlik kartları örnek çalışma dosyasında.","Materyal listesini ve baskı kontrolünü tamamla.",{scope:"bcdm"}),
  sample("EGT-05","education","BFLM® · Orman kart seti","done","low","2026-12-05","Orman Okulu ekibi","Baskıya uygun örnek kart sayfaları düzenlendi.","Kartları öğretmen rehberiyle eşleştir.",{scope:"bcdm"}),
  sample("EGT-06","education","BVLM® · Değerler etkinlik akışı","active","normal","2026-12-11","Değerler eğitimi ekibi","Nezaket ve günlük ritüeller için örnek akış.","Çember etkinliğinin uygulama adımlarını tamamla.",{scope:"bcdm"}),
  sample("EGT-07","education","BELM® · İngilizce öğretmen notları","verify","normal","2026-12-14","İngilizce ekibi","Dil girdisi ve hikâye tekrarı için sentetik örnek notlar.","Yaş gruplarına uygun yönergeleri kontrol et.",{scope:"bcdm"}),
  sample("EGT-08","education","BWLM® · Ahşap atölyesi şablonu","pending","low","2026-12-15","Atölye sorumlusu","20 × 20 cm plaka için örnek ürün sayfası ve şablon planı.","Parça yerleşimini ve öğretmen kartını gözden geçir.",{scope:"bcdm"}),
  sample("TEK-01","tech","ZEKY duyuru bildirimi testleri","verify","high","2026-12-07","Teknik ekip","Sentetik senaryoda bildirimden açılan duyuru ekranının yüklenmesi ve geri dönüş akışı test edilecek.","iOS, Android ve Portal senaryoları için ayrı sonuç gir.",{scope:"portal",sourceStatus:"unchecked"}),
  sample("TEK-02","tech","Portal rol ve arşiv erişimi testi","active","high","2026-12-10","Teknik ekip","Örnek veli rolleri için aktif çocuk bulunan ve bulunmayan sentetik senaryolar.","Rol matrisi ve beklenen ekran durumlarını tamamla.",{scope:"portal"}),
  sample("TEK-03","tech","SEO · canonical ve yönlendirme kontrolü","active","normal","2026-12-10","Dijital içerik ekibi","Tuzla Montessori ve Orman Okulu sayfaları için örnek URL listesi kullanılıyor.","Demo URL tablosunda yönlendirme zincirlerini işaretle.",{scope:"seo"}),
  sample("TEK-04","tech","LOG İşbaşı API erişimi ve test planı","pending","high","2026-12-11","Muhasebe ve teknik ekip","Muhasebe ekranındaki örnek Faturayı kes akışı için yalnızca sentetik ödeme ve fatura durumları kullanılıyor.","API erişimi durumunu teyit et ve deneme senaryolarını sırala.",{scope:"billing",decision:true,source:"https://developers.isbasi.com/",sourceName:"LOG İşbaşı geliştirici portalı",sourceStatus:"unchecked"})
];

function annual(id, title, start, end, source, schoolDate = "", followup = "") {
  const sourceName = source === OFFICIAL.specialDays ? "MEB · EK-8" : "MEB · 2026–2027 çalışma takvimi";
  return sample(id,"mebCalendar",title,"pending","normal",start,"Eğitim koordinatörü",
    schoolDate ? "Okul uygulama günü ve hazırlık tarihi ön izleme örneğidir." : "",
    "Okul planına alınacaksa uygulama gününü ve hazırlık tarihini belirle.",
    {dateEnd:end,schoolDate,followup,source,sourceName,sourceStatus:"verified",example:Boolean(schoolDate)});
}

export const MEB_SEED = [
  annual("MEB-TAK-01","Okul öncesi uyum eğitimi","2026-09-07","2026-09-11",OFFICIAL.national),
  annual("MEB-TAK-09","Birinci dönemin başlangıcı","2026-09-14","2026-09-14",OFFICIAL.national),
  annual("MEB-TAK-02","Birinci ara tatil","2026-11-16","2026-11-20",OFFICIAL.national),
  annual("MEB-TAK-03","Tutum, Yatırım ve Türk Malları Haftası","2026-12-12","2026-12-18",OFFICIAL.specialDays,"2026-12-15","2026-12-11"),
  annual("MEB-TAK-10","Birinci dönemin son günü","2027-01-22","2027-01-22",OFFICIAL.national),
  annual("MEB-TAK-04","Yarıyıl tatili","2027-01-25","2027-02-05",OFFICIAL.national),
  annual("MEB-TAK-05","İkinci dönemin başlangıcı","2027-02-08","2027-02-08",OFFICIAL.national),
  annual("MEB-TAK-06","İkinci ara tatil","2027-03-08","2027-03-12",OFFICIAL.national),
  annual("MEB-TAK-07","Orman Haftası","2027-03-21","2027-03-26",OFFICIAL.specialDays),
  annual("MEB-TAK-08","Eğitim yılının son günü","2027-06-25","2027-06-25",OFFICIAL.national),
  sample("MEB-IS-01","mebTasks","e-Okul kayıt bilgisi kontrolü","pending","high","2026-12-06","Okul müdürü",
    "Örnek görev. Bu, MEB tarafından verilmiş bir son tarih değildir.",
    "Yetkili hesapla e-Okul’da kontrol et ve sonucu Portal’a işle.",
    {system:"eokul",deadline:"2026-12-09",example:true,source:OFFICIAL.eokul,sourceName:"e-Okul · resmî giriş",sourceStatus:"sample"}),
  sample("MEB-IS-02","mebTasks","MEBBİS çalışma izni kontrolü","verify","high","2026-12-01","Personel sorumlusu",
    "Örnek geciken görev. Kaynak, işlem ekranına yönlendirir.",
    "MEBBİS’te çalışma iznini kontrol et ve işlem teyidini kaydet.",
    {system:"mebbis",deadline:"2026-12-04",example:true,source:OFFICIAL.mebbis,sourceName:"MEBBİS · resmî giriş",sourceStatus:"sample"}),
  sample("MEB-IS-03","mebTasks","e-Okul dönem sonu kontrolü","pending","normal","2026-12-06","Okul müdürü",
    "İşlem kapsamı ve resmî süre okul için teyit edilecek.",
    "İlçe MEM yazısının tarih ve sayısını kayda ekle.",
    {system:"eokul",source:OFFICIAL.eokul,sourceName:"e-Okul · resmî giriş",sourceStatus:"unchecked"})
];
