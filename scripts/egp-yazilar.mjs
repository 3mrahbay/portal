// EGP · Blog yazıları listesi: veli rehberi yazılarının başlıklarını sitelerin
// sitemap'lerinden toplar → js/egp/egp-yazilar.json (ZEKY'de www/js/egp/ altına da kopyalanır).
// Çalıştırma: node scripts/egp-yazilar.mjs   (yeni yazı yayınlandığında)
import { writeFileSync } from "node:fs";

const SITELER = [
  { site: "evdemontessori.com", sitemap: "https://evdemontessori.com/sitemap.xml", desen: /\/yazilar\/[^/]+\/$/ },
  { site: "montessoriokulu.com", sitemap: "https://montessoriokulu.com/sitemap.xml", desen: /\/rehber\/anne\/[^/]+$/ },
  { site: "bircicekkoleji.com", sitemap: "https://www.bircicekkoleji.com/sitemap.xml", desen: /\/veli-rehberi\/[^/]+$/ }
];
const coz = (t) => t.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const al = async (u) => { const r = await fetch(u, { headers: { "User-Agent": "BCKA-EGP" } }); if (!r.ok) throw new Error(`${u} → ${r.status}`); return r.text(); };
const meta = (s, k) => {
  const m = s.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]+content=["']([^"']*)`, "i"))
    || s.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${k}["']`, "i"));
  return m ? coz(m[1]).trim() : "";
};

const gruplar = [];
for (const { site, sitemap, desen } of SITELER) {
  const urller = [...(await al(sitemap)).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim()).filter((u) => desen.test(u));
  const yazilar = [];
  for (const url of urller) {
    const s = await al(url);
    const h1 = s.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const baslik = coz((h1 ? h1[1] : meta(s, "og:title")).replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
    if (baslik) yazilar.push({ site, url, baslik, gorsel: meta(s, "og:image") });
  }
  gruplar.push(yazilar);
}
// Siteleri sırayla karıştır: her sitenin yazısı öne çıksın
const liste = [];
for (let i = 0; gruplar.some((g) => i < g.length); i++) for (const g of gruplar) if (g[i]) liste.push(g[i]);
writeFileSync(new URL("../js/egp/egp-yazilar.json", import.meta.url), JSON.stringify({ guncelleme: new Date().toISOString().slice(0, 10), yazilar: liste }, null, 1) + "\n");
console.log(`${liste.length} yazı yazıldı:`, gruplar.map((g, i) => `${SITELER[i].site} ${g.length}`).join(", "));
