// ══════════════════════════════════════════════════════════════
// YENİ ÖĞRENCİ EKLE — yeni öğrenci kartıyla aynı görünüm (bayrak: yeniOgrenciKarti)
// Alanlar (aynı id'ler) dört karta taşınır: Öğrenci · Sınıf ve ücret · Anne · Baba.
// Kaydetme kodu (yeniOgrenciKaydet) değişmez. Kurulum sayfa başına bir kez.
// ══════════════════════════════════════════════════════════════
const $ = id => document.getElementById(id);
let kurulu = false;

const CSS = `
.yo-yeni.modal-large{max-width:1040px}
.yo-yeni .yo-govde{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;padding:12px 0 8px}
@media(max-width:820px){.yo-yeni .yo-govde{grid-template-columns:1fr}}
.yo-yeni .yo-kart{border:1px solid #E9EBF4;border-top:4px solid var(--yo-renk,#2B3674);border-radius:16px;background:#fff;padding:14px 16px 6px}
.yo-yeni .yo-kart h3{margin:0 0 10px;font-size:15px;font-weight:700;color:#1F2544;display:flex;justify-content:space-between;align-items:center;gap:8px}
.yo-yeni .yo-kart h3 small{font-size:12px;font-weight:500;color:#6B7390}
.yo-yeni .yo-kart > div{margin:0 0 12px !important}
.yo-yeni .yo-label{color:#4A5169}
.yo-yeni .yo-ipucu{grid-column:1/-1;margin:0;font-size:13px;color:#4A5169;background:#F7F8FC;border:1px solid #E9EBF4;border-radius:12px;padding:9px 12px}
.yo-yeni .yo-eski{margin-right:auto;border:0;background:none;color:#6B7390;font:inherit;font-size:13px;text-decoration:underline;cursor:pointer;padding:0}
.yo-yeni [data-yo-eski-baslik]{display:none !important}
`;

function kart(baslik, alt, renk) {
  const k = document.createElement('section');
  k.className = 'yo-kart';
  k.style.setProperty('--yo-renk', renk);
  k.innerHTML = `<h3>${baslik}${alt ? `<small>${alt}</small>` : ''}</h3>`;
  return k;
}
const sarmal = id => { const el = $(id); return el ? (el.closest('.yo-grid2') || el.parentElement) : null; };

export function yeniOgrenciFormuKur({eskiyeDon, eskiSon = ''} = {}) {
  if (kurulu) return;
  const modal = $('yeniOgrenciModal')?.querySelector('.modal');
  const govde = $('yoAdSoyad')?.closest('.modal > div:not(.modal-header):not(.modal-footer)');
  if (!modal || !govde) return;
  if (!document.getElementById('yoYeniCss')) {
    const s = document.createElement('style');
    s.id = 'yoYeniCss';
    s.textContent = CSS;
    document.head.append(s);
  }
  // Eski başlıklar (👧 Öğrenci Bilgileri, 👪 Veli Bilgileri ve alt yazıları) gizlenir
  [...govde.children].filter(c => /font-size:\s*(18|13)px/.test(c.getAttribute('style') || '') && !c.querySelector('input,select,textarea'))
    .forEach(c => c.setAttribute('data-yo-eski-baslik', ''));
  const ogr = kart('Öğrenci', 'Temel bilgiler', '#2B3674');
  ['yoAdSoyad', 'yoDogumTarihi', 'yoTcKimlik', 'yoEvAdresi'].forEach(id => { const w = sarmal(id); if (w) ogr.append(w); });
  const ucret = kart('Sınıf ve ücret', 'Bu dönem', '#4B32C3');
  ['yoSinif', 'yoAylikAidat', 'yoHesapTuru', 'yoUcretsizTuru'].forEach(id => { const w = sarmal(id); if (w) ucret.append(w); });
  const anne = kart('Anne', 'Portal girişi için e-posta önerilir', '#B4532A');
  ['yoAnneAd', 'yoAnneEposta', 'yoAnneTcKimlik', 'yoAnneEvAdresi'].forEach(id => { const w = sarmal(id); if (w) anne.append(w); });
  const baba = kart('Baba', '', '#B4532A');
  ['yoBabaAd', 'yoBabaEposta', 'yoBabaTcKimlik', 'yoBabaEvAdresi'].forEach(id => { const w = sarmal(id); if (w) baba.append(w); });
  const izgara = document.createElement('div');
  izgara.className = 'yo-govde';
  const ipucu = document.createElement('p');
  ipucu.className = 'yo-ipucu';
  ipucu.textContent = 'Kaydettikten sonra sağlık, acil durum yakınları, izinler ve sözleşme bilgilerini öğrenci kartında tamamlayabilirsiniz.';
  izgara.append(ogr, ucret, anne, baba, ipucu);
  govde.append(izgara);
  modal.classList.add('yo-yeni');
  const alt = modal.querySelector('.modal-footer');
  if (alt && eskiyeDon) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'yo-eski';
    b.textContent = eskiSon ? `Eski görünüme dön · ${eskiSon}` : 'Eski görünüme dön';
    b.addEventListener('click', eskiyeDon);
    alt.prepend(b);
  }
  kurulu = true;
}
