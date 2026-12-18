// Ürün çizimleri — fotoğrafı olmayan ürünlerde gösterilir (Ekim 2026 demosundan).
// Renkler sayfanın CSS değişkenlerinden gelir (--ill-*, --cov-*). Hem mağaza sitesi hem portal kullanır.
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function logoK(x, y) { return '<g transform="translate(' + x + " " + y + ')"><circle r="6" fill="var(--ill-3)"/>' + [0, 72, 144, 216, 288].map(function (a) { return '<ellipse rx="1.6" ry="2.8" cy="-2.6" transform="rotate(' + a + ')" fill="var(--ill-1)"/>'; }).join("") + '<circle r="1.3" fill="var(--ill-2)"/></g>'; }
function satirla(metin, n) {
  var k = String(metin).split(" "), out = [], cur = "";
  k.forEach(function (w) { if ((cur + " " + w).trim().length > n && cur) { out.push(cur); cur = w; } else cur = (cur + " " + w).trim(); });
  if (cur) out.push(cur); return out.slice(0, 4);
}
function kapak(ad, renk) {
  var c = "var(--cov-" + (renk || 1) + ")";
  var t = satirla(ad, 11).map(function (l, i) { return '<text x="62" y="' + (38 + i * 11) + '" text-anchor="middle" font-family="Quicksand, sans-serif" font-weight="700" font-size="9.5" fill="var(--cov-ink)">' + esc(l) + "</text>"; }).join("");
  return '<rect x="30" y="12" width="64" height="96" rx="3" fill="' + c + '"/><rect x="30" y="12" width="6" height="96" fill="var(--ill-2)" opacity=".25"/>' + t +
    '<g transform="translate(62 90)">' + [0, 72, 144, 216, 288].map(function (a) { return '<ellipse rx="2.6" ry="4.4" cy="-4" transform="rotate(' + a + ')" fill="var(--cov-ink)" opacity=".9"/>'; }).join("") + '<circle r="2.2" fill="var(--sun)"/></g>';
}
export function ill(ad, renk, baslik) {
  var o = '<svg class="ill" viewBox="0 0 120 120" aria-hidden="true">';
  var g = {
    tshirt: '<path d="M38 24 L52 18 Q60 27 68 18 L82 24 L101 38 L91 53 L82 47 L82 102 L38 102 L38 47 L29 53 L19 38 Z" fill="var(--ill-1)"/><path d="M52 18 Q60 27 68 18" fill="none" stroke="var(--ill-2)" stroke-width="3"/>' + logoK(70, 44),
    longsleeve: '<path d="M38 24 L52 18 Q60 27 68 18 L82 24 L95 32 L104 88 L92 91 L83 50 L82 102 L38 102 L37 50 L28 91 L16 88 L25 32 Z" fill="var(--ill-1)"/><path d="M52 18 Q60 27 68 18" fill="none" stroke="var(--ill-2)" stroke-width="3"/><path d="M16 88 L28 91 M92 91 L104 88" stroke="var(--ill-2)" stroke-width="4"/>' + logoK(70, 44),
    pants: '<path d="M36 18 L84 18 L91 104 L68 104 L60 48 L52 104 L29 104 Z" fill="var(--ill-2)"/><rect x="36" y="16" width="48" height="8" rx="2" fill="var(--ill-1)"/><path d="M29 104 L52 104 M68 104 L91 104" stroke="var(--ill-1)" stroke-width="4"/>',
    jacket: '<path d="M38 24 L50 17 L60 20 L70 17 L82 24 L95 32 L104 88 L92 91 L83 50 L82 102 L38 102 L37 50 L28 91 L16 88 L25 32 Z" fill="var(--ill-2)"/><path d="M60 21 L60 102" stroke="var(--ill-3)" stroke-width="2" stroke-dasharray="3 2"/><rect x="57" y="30" width="6" height="9" rx="2" fill="var(--ill-3)"/><path d="M50 17 L52 26 L60 21 L68 26 L70 17" fill="var(--ill-1)"/>' + logoK(73, 46),
    vest: '<path d="M42 18 L52 16 Q60 30 68 16 L78 18 Q78 40 90 46 L88 102 L32 102 L30 46 Q42 40 42 18 Z" fill="var(--ill-1)"/><path d="M60 26 L60 102" stroke="var(--ill-3)" stroke-width="2" stroke-dasharray="3 2"/>' + logoK(73, 52),
    hat: '<ellipse cx="60" cy="74" rx="46" ry="14" fill="var(--ill-1)"/><path d="M34 72 Q34 36 60 36 Q86 36 86 72 Z" fill="var(--ill-2)"/><rect x="34" y="62" width="52" height="7" fill="var(--ill-1)"/>' + logoK(60, 50),
    apron: '<path d="M46 14 Q60 4 74 14" fill="none" stroke="var(--ill-wood-2)" stroke-width="4"/><path d="M44 16 L76 16 L76 38 Q92 40 94 52 L90 106 L30 106 L26 52 Q28 40 44 38 Z" fill="var(--ill-wood)"/><rect x="44" y="64" width="32" height="20" rx="4" fill="var(--ill-wood-2)"/><path d="M26 50 L10 58 M94 50 L110 58" stroke="var(--ill-wood-2)" stroke-width="4" stroke-linecap="round"/>' + logoK(60, 30),
    backpack: '<path d="M44 26 Q44 12 60 12 Q76 12 76 26" fill="none" stroke="var(--ill-2)" stroke-width="5"/><rect x="28" y="24" width="64" height="82" rx="18" fill="var(--ill-1)"/><path d="M28 50 Q60 64 92 50 L92 42 Q92 24 74 24 L46 24 Q28 24 28 42 Z" fill="var(--ill-2)"/><rect x="40" y="72" width="40" height="24" rx="8" fill="var(--ill-2)"/>' + logoK(60, 44),
    tower: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(function (n, i, arr) { var w = n * 8, h = n * 1.5 + 1.8, y = 110; for (var k = 0; k < i; k++) y -= arr[k] * 1.5 + 1.8; return '<rect x="' + (60 - w / 2) + '" y="' + (y - h) + '" width="' + w + '" height="' + h + '" rx="1.5" fill="' + (i % 2 ? "var(--ill-pink-2)" : "var(--ill-pink)") + '"/>'; }).join(""),
    rods: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n, i) { var y = 12 + i * 10, s = ""; for (var k = 0; k < n; k++) s += '<rect x="' + (10 + k * 10) + '" y="' + y + '" width="10" height="7" fill="' + (k % 2 ? "var(--ill-blue-2)" : "var(--ill-red)") + '"/>'; return s; }).join(""),
    letter: '<rect x="24" y="18" width="72" height="88" rx="8" fill="var(--ill-blue)"/><text x="60" y="84" text-anchor="middle" font-family="Quicksand, sans-serif" font-weight="700" font-size="66" fill="var(--ill-sand)">a</text><circle cx="40" cy="30" r="3" fill="var(--ill-3)"/>',
    frame: '<rect x="18" y="18" width="84" height="84" rx="6" fill="var(--ill-wood)"/><rect x="28" y="28" width="64" height="64" fill="var(--ill-1)"/><path d="M60 28 L60 92" stroke="var(--ill-3)" stroke-width="3" stroke-dasharray="2 2"/><rect x="55" y="54" width="10" height="16" rx="3" fill="var(--ill-3)"/><circle cx="60" cy="74" r="4" fill="none" stroke="var(--ill-3)" stroke-width="2"/>',
    pour: '<rect x="12" y="78" width="96" height="14" rx="5" fill="var(--ill-wood)"/><path d="M26 44 L50 44 L48 78 L28 78 Z" fill="var(--ill-glass)"/><path d="M28 62 L48 62 L48 78 L28 78 Z" fill="var(--ill-blue)"/><path d="M50 50 Q58 52 50 62" fill="none" stroke="var(--ill-glass)" stroke-width="4"/><path d="M68 44 L92 44 L90 78 L70 78 Z" fill="var(--ill-glass)"/><path d="M92 50 Q100 52 92 62" fill="none" stroke="var(--ill-glass)" stroke-width="4"/>',
    globe: '<path d="M60 92 L60 104 M44 106 L76 106" stroke="var(--ill-wood-2)" stroke-width="5" stroke-linecap="round"/><path d="M28 50 A34 34 0 0 0 92 66" fill="none" stroke="var(--ill-wood)" stroke-width="4"/><circle cx="60" cy="52" r="32" fill="var(--ill-blue)"/><path d="M42 34 Q52 28 58 36 Q62 46 52 50 Q44 54 40 46 Z M64 56 Q76 52 80 62 Q78 74 68 74 Q60 70 64 56 Z M66 26 Q74 28 76 34 Q70 38 64 32 Z" fill="var(--ill-sand)"/>',
    book: kapak(baslik || "Kitap", renk),
    bookstack: '<rect x="22" y="78" width="76" height="14" rx="2" fill="var(--cov-4)"/><rect x="28" y="64" width="66" height="14" rx="2" fill="var(--cov-2)"/><rect x="18" y="50" width="72" height="14" rx="2" fill="var(--cov-1)"/><rect x="40" y="18" width="36" height="32" rx="2" fill="var(--cov-3)"/><path d="M58 18 L58 50" stroke="var(--cov-ink)" stroke-width="1.5" opacity=".6"/>',
    box: '<rect x="20" y="44" width="80" height="56" rx="4" fill="var(--ill-wood)"/><rect x="16" y="34" width="88" height="14" rx="3" fill="var(--ill-wood-2)"/><rect x="52" y="58" width="16" height="8" rx="2" fill="var(--ill-wood-2)"/>',
    bundle: '<g transform="translate(-14 4) scale(.72)"><path d="M38 24 L52 18 Q60 27 68 18 L82 24 L101 38 L91 53 L82 47 L82 102 L38 102 L38 47 L29 53 L19 38 Z" fill="var(--ill-1)"/></g><g transform="translate(46 30) scale(.62)"><path d="M36 18 L84 18 L91 104 L68 104 L60 48 L52 104 L29 104 Z" fill="var(--ill-2)"/></g><g transform="translate(20 34) scale(.66)"><path d="M42 18 L52 16 Q60 30 68 16 L78 18 Q78 40 90 46 L88 102 L32 102 L30 46 Q42 40 42 18 Z" fill="var(--ill-2)" opacity=".85"/></g>' + logoK(36, 44)
  };
  return o + (g[ad] || g.box) + "</svg>";
}
export const ILL_LISTESI = ["tshirt", "longsleeve", "pants", "jacket", "vest", "hat", "apron", "backpack", "tower", "rods", "letter", "frame", "pour", "globe", "book", "bookstack", "box", "bundle"];
