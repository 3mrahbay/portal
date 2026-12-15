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
