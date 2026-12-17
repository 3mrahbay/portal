import test from "node:test";
import assert from "node:assert/strict";

globalThis.window ??= globalThis;
const m = await import("../moduller/ogrenci-etkinlik-onayi.js");

const e = { id: "evt-1", status: "published", katilimciTuru: "ogrenciler", date: "2026-12-16", startTime: "11:00", endTime: "12:30", title: "Rengarenk Trafik", katilmayanSiniflar: ["Mimoza", "İlk Adımlar"] };

test("katılmayan sınıflar kısa adla eşleşir", () => {
  assert.equal(m.sinifKatilmiyorMu(e, "Mimoza Çiçekleri Sınıfı"), true);
  assert.equal(m.sinifKatilmiyorMu(e, "İlk Adımlar Sınıfı"), true);
  assert.equal(m.sinifKatilmiyorMu(e, "Yasemin Çiçekleri Sınıfı"), false);
  assert.equal(m.sinifKatilmiyorMu(e, ""), false);
  assert.equal(m.sinifKatilmiyorMu({}, "Mimoza Çiçekleri Sınıfı"), false);
});

test("uygun çocuklar katılmayan sınıfları dışarıda bırakır", () => {
  const c = [{ id: "a", sinif: "Mimoza Çiçekleri Sınıfı" }, { id: "b", sinif: "Lavanta Çiçekleri Sınıfı" }];
  assert.deepEqual(m.uygunCocuklar(e, c).map(o => o.id), ["b"]);
});

test("son yanıt geçerlidir", () => {
  const k = [
    { eventId: "evt-1", katilimciTuru: "ogrenciler", ogrenciId: "a", timestamp: "2026-12-15T10:00:00Z", katilimDurumu: "katilacak" },
    { eventId: "evt-1", katilimciTuru: "ogrenciler", ogrenciId: "a", timestamp: "2026-12-15T11:00:00Z", katilimDurumu: "katilmayacak" }
  ];
  assert.equal(m.sonYanitlar(k, "evt-1").a.katilimDurumu, "katilmayacak");
});

test("yanıt etkinlik başlayana kadar açık", () => {
  assert.equal(m.yanitAcikMi(e, new Date("2026-12-16T10:59:00")), true);
  assert.equal(m.yanitAcikMi(e, new Date("2026-12-16T11:01:00")), false);
  assert.equal(m.ogrenciEtkinlikleri([e], new Date("2026-12-15T12:00:00")).length, 1);
});

test("pencere yalnız yanıt bekleyen uygun çocuk varsa açılır", () => {
  const simdi = new Date("2026-12-15T16:00:00");
  const c = [{ id: "a", sinif: "Lavanta" }, { id: "b", sinif: "Mimoza" }];
  assert.deepEqual(m.yanitBekleyenler([e], [], c, o => o.sinif, simdi).map(x => x.id), ["evt-1"]);
  const k = [{ eventId: "evt-1", katilimciTuru: "ogrenciler", ogrenciId: "a", timestamp: "t", katilimDurumu: "katilmayacak" }];
  assert.equal(m.yanitBekleyenler([e], k, c, o => o.sinif, simdi).length, 0);
  assert.equal(m.yanitBekleyenler([e], [], [{ id: "b", sinif: "Mimoza" }], o => o.sinif, simdi).length, 0);
  assert.equal(m.yanitBekleyenler([e], [], c, o => o.sinif, new Date("2026-12-16T11:30:00")).length, 0);
});

test("yönetim kartı özet kutularını ve çocuk kartlarını üretir", () => {
  const oz = m.sinifOzeti([{ id: "a", ad: "Ali", sinif: "Lavanta" }, { id: "b", ad: "Ece", sinif: "Lavanta" }, { id: "c", ad: "Can", sinif: "Yasemin" }],
    { a: { katilimDurumu: "katilacak", timestamp: "2026-12-15T12:00:00Z" } });
  const html = m.yonetimEtkinlikHTML(e, oz, ["Mimoza"], t => String(t));
  for (const d of ["katilacak", "katilmayacak", "yanitYok"]) assert.ok(html.includes(`data-oeo-filtre="${d}"`));
  assert.equal((html.match(/data-oeo-durum=/g) || []).length, 3);
  assert.ok(html.indexOf("Ali") < html.indexOf("Ece"), "katılacaklar önce gelir");
});

test("veli bildirimi etkinlik bitince kalkar, yönetim süreyi değiştirebilir", () => {
  assert.equal(m.etkinlikDurumu(e, new Date("2026-12-16T12:29:00")), "acik");
  assert.equal(m.etkinlikDurumu(e, new Date("2026-12-16T12:31:00")), "bitti");
  assert.equal(m.ogrenciEtkinlikleri([e], new Date("2026-12-16T23:47:00")).length, 0, "aynı gün akşam artık görünmez");
  const uzat = { ...e, veliBildirimBitis: "2026-12-17T18:00" };
  assert.equal(m.ogrenciEtkinlikleri([uzat], new Date("2026-12-17T10:00:00")).length, 1);
  assert.equal(m.yanitAcikMi(uzat, new Date("2026-12-17T10:00:00")), false, "yanıt yine başlangıçta kapanır");
  const kisalt = { ...e, veliBildirimBitis: "2026-12-15T20:00" };
  assert.equal(m.ogrenciEtkinlikleri([kisalt], new Date("2026-12-15T21:00:00")).length, 0);
  assert.equal(m.etkinlikDurumu({ ...e, endTime: "" }, new Date("2026-12-16T11:30:00")), "bitti", "bitiş yoksa başlangıç");
});

test("elle sonlandırılan etkinlik velilere görünmez ama yönetimde kalır", () => {
  const kapali = { ...e, sonlandirildi: { zaman: "2026-12-15T13:00:00Z", kim: "y@x" } };
  const simdi = new Date("2026-12-15T14:00:00");
  assert.equal(m.etkinlikDurumu(kapali, simdi), "sonlandirildi");
  assert.equal(m.ogrenciEtkinlikleri([kapali], simdi).length, 0);
  assert.equal(m.yanitAcikMi(kapali, simdi), false);
  assert.equal(m.yanitBekleyenler([kapali], [], [{ id: "a", sinif: "Lavanta" }], o => o.sinif, simdi).length, 0);
  assert.deepEqual(m.yonetimEtkinlikleri([kapali], simdi).map(x => x.id), ["evt-1"]);
});

test("yönetim listesi: açık olanlar önce, geçmiş yeni önce; ay ay gruplanır", () => {
  const ev = (id, date) => ({ ...e, id, date });
  const simdi = new Date("2026-12-15T12:00:00");
  const l = [ev("eski", "2026-10-02"), ev("yakin", "2026-12-20"), ev("gecen", "2026-11-05"), ev("uzak", "2027-01-10"), { id: "x", status: "published", katilimciTuru: "anneler", date: "2026-12-20" }];
  assert.deepEqual(m.yonetimEtkinlikleri(l, simdi).map(x => x.id), ["yakin", "uzak", "gecen", "eski"]);
  const g = m.aylaraGore(m.yonetimEtkinlikleri(l, simdi));
  assert.deepEqual(g.map(x => x.baslik), ["Ocak 2027", "Aralık 2026", "Kasım 2026", "Ekim 2026"]);
});

test("yönetim kartı kapalıyken yalnız başlık ve sayılar görünür", () => {
  const oz = m.sinifOzeti([{ id: "a", ad: "Ali", sinif: "Lavanta" }], {});
  const kapali = m.yonetimEtkinlikHTML(e, oz, [], t => String(t), { acik: false, simdi: new Date("2026-12-15T12:00:00") });
  assert.ok(kapali.includes("Velilere açık"));
  assert.ok(kapali.includes('aria-expanded="false"'));
  assert.equal((kapali.match(/data-oeo-durum=/g) || []).length, 0);
  const acik = m.yonetimEtkinlikHTML(e, oz, [], t => String(t), { acik: true, simdi: new Date("2026-12-15T12:00:00") });
  assert.ok(acik.includes("Etkinliği sonlandır"));
  assert.ok(acik.includes('type="datetime-local"'));
  const son = m.yonetimEtkinlikHTML({ ...e, sonlandirildi: { zaman: "2026-12-15T13:00:00" } }, oz, [], t => String(t), { acik: true });
  assert.ok(son.includes("Sonlandırıldı") && son.includes("Yeniden aç"));
});

test("veli kartı: seçim yoksa bütün yanıtlar verilince küçük başlar", () => {
  assert.equal(m.kartKucukMu(null, false), false);
  assert.equal(m.kartKucukMu(null, true), true);
  assert.equal(m.kartKucukMu("0", true), false);
  assert.equal(m.kartKucukMu("1", false), true);
  assert.equal(m.kisaOzet([{ id: "a", ogrenciAdSoyad: "Ali Can" }, { id: "b", ogrenciAdSoyad: "Ece" }], { a: { katilimDurumu: "katilacak" } }), "Ali: Katılacak · Ece: Yanıt bekleniyor");
});
