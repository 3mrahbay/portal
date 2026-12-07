import { aylikOzet, okulGunu, dakikaYaz, csvHucre } from '../js/personel-puantaj-core.js?v=1';
import { ayTarihleri, izinleriDiz, cetvelHtml, gunDetayHtml, cetvelCsv } from './personel-cetvel.js?v=1';
import { personelSureCubugu } from '../js/personel-sure-cubugu.js?v=1';
const esc = x => String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let generation=0;
export async function panelRender(kapId, personeller, ay = okulGunu().slice(0,7)) {
  const kap=document.getElementById(kapId), api=window.PortalAPI, seq=++generation;
  if (!kap) return;
  if (!api?.state?.isAdmin && !['kurucu_mudur','mudur','muhasebe'].includes(api?.state?.rol)) {kap.textContent='Bu alan için yetkiniz yok.';return;}
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ay)) {kap.textContent='Geçerli bir ay seçin.';return;}
  stilEkle();
  const arac=document.getElementById('ozlukAraclar');
  arac.innerHTML=`<label class="pp-ay">Rapor dönemi <input aria-label="Rapor dönemi" type="month" value="${ay}"></label>`;
  const ayAlan = arac.querySelector('input');
  ayAlan.addEventListener('change', () => {
    if (ayAlan.value) window.ozlukPuantajAyDegis(ayAlan.value);
    else ayAlan.value = ay;
  });
  kap.innerHTML='<div class="pp-bos" role="status">Seçilen ayın kayıtları yükleniyor…</div>';
  try {
    const {fb,db}=api;
    const tarihler = ayTarihleri(ay);
    const [snap, izinler] = await Promise.all([
      fb.getDocs(fb.query(fb.collection(db,'puantaj'), fb.where('tarih','>=',tarihler[0]), fb.where('tarih','<=',tarihler.at(-1)))),
      fb.getDocs(fb.collection(db,'izinTalepleri')).catch(() => null)
    ]);
    if (seq!==generation || !ayAlan.isConnected || ayAlan.value!==ay) return;
    const satirlar=aylikOzet(personeller,snap.docs.map(d=>d.data()),ay);
    const izinHaritasi = izinleriDiz(izinler?.docs.map(d => d.data()) || [], tarihler);
    const bugun = okulGunu();
    const haftalar = [];
    for (const k of tarihler) {
      const pazartesi = new Date(k + "T12:00:00Z").getUTCDay() === 1;
      if (!haftalar.length || pazartesi) haftalar.push([]);
      haftalar.at(-1).push(k);
    }
    let hafta = Math.max(0, haftalar.findIndex(h => h.includes(bugun)));
    let ara = "", yalnizSorun = false, gorunum = "liste", secim = null;
    const toplam=k=>satirlar.reduce((n,s)=>n+s[k],0);
    const saatOlcegi=Math.max(1,...satirlar.flatMap(s=>s.gunler.map(g=>g.net+g.mola)));
    const ciz=()=>{
      const filtre=satirlar.filter(s=>(!yalnizSorun||s.sorunlu||s.uzunGun) && `${s.ad} ${s.rol}`.toLocaleLowerCase('tr').includes(ara.toLocaleLowerCase('tr')));
      const odak=kap.querySelector('input:focus')?.selectionStart;
      const tarihAraligi = gorunum === "hafta" ? haftalar[hafta] : tarihler;
      kap.innerHTML=`<section class="pp-rapor" aria-label="Aylık puantaj raporu">
        <header class="pp-bas"><div><span class="pp-kucuk">PERSONEL • ${esc(ay)}</span><h2>Aylık çalışma özeti</h2><p>Kayıtlı süreleri inceleyin ve gün bazında hareketleri açın.</p></div><button type="button" data-export>${gorunum === "liste" ? "Özeti CSV indir" : "Cetveli CSV indir"}</button></header>
        <div class="pp-kartlar">${[['Kayıtlı net süre',dakikaYaz(toplam('net'))],['Mola',dakikaYaz(toplam('mola'))],['Kontrol gereken gün',toplam('sorunlu')],['Açık mesai',toplam('acik')]].map(([l,v])=>`<div class="pp-kart"><span>${l}</span><strong>${v}</strong></div>`).join('')}</div>
        <div class="pp-not">Bu rapor bordro değildir. Açık mesailer raporun açıldığı ana kadardır; eksik hareket içeren günler kısmi toplamdır. Kayıt bulunmaması devamsızlık kararı değildir. İzin bakiyesi ve ücret hesabı ayrı değerlendirilir.</div>
        <div class="pp-arac"><label>Çalışan ara<input type="search" placeholder="Ad veya görev" value="${esc(ara)}"></label><label class="pp-check"><input type="checkbox" ${yalnizSorun?'checked':''}> Yalnız kontrol gerekenler</label><span role="status">${filtre.length} / ${satirlar.length} çalışan</span><button type="button" data-correct>Düzeltmeleri aç</button></div>
        <div class="pp-gorunum" role="group" aria-label="Puantaj görünümü">
          ${[["liste", "Personel özeti"], ["cetvel", "Aylık cetvel"], ["hafta", "Haftalık ekip"]].map(([k, ad]) => `<button type="button" data-pp-gorunum="${k}" aria-pressed="${gorunum === k}">${ad}</button>`).join("")}
          ${gorunum === "hafta" ? `<label>Hafta <select data-pp-hafta>${haftalar.map((h, i) => `<option value="${i}"${i === hafta ? " selected" : ""}>${h[0].slice(-2)}–${h.at(-1).slice(-2)} · ${ay}</option>`).join("")}</select></label>` : ""}
        </div>
        ${gorunum !== "liste" && !izinler ? '<p class="pp-not" role="status">İzin kayıtları yüklenemedi. Cetvel giriş, çıkış ve mola kayıtlarını gösteriyor.</p>' : ""}
        ${gorunum === "hafta" ? '<p class="pp-dip">Kayıtlı hareketler ve onaylı izinler. Görevlendirme saatleri ayrıca planlanır.</p>' : ""}
        ${gorunum !== "liste" ? (filtre.length ? cetvelHtml(filtre, tarihAraligi, izinHaritasi, secim, bugun) : '<p class="pp-bos">Bu filtreye uygun çalışan bulunamadı.</p>') : `<div class="personel-sure-anahtar"><span class="calisma">Çalışma</span><span class="mola">Mola</span></div>
        <div class="pp-liste">${filtre.length?filtre.map(s=>`<article class="pp-kisi"><div class="pp-kim"><strong>${esc(s.ad)}</strong><span>${esc(s.rol)}</span></div><dl>${[['Net süre',dakikaYaz(s.net)],['Mola',dakikaYaz(s.mola)],['Giriş olan gün',s.gun]].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl><div class="pp-durum ${s.sorunlu||s.uzunGun?'pp-uyari':''}">${s.sorunlu?`${s.sorunlu} gün kontrol gerekli`:s.acik?'Mesai açık':s.gun?'Kayıtlar eşleşiyor':'Kayıt yok'}${s.uzunGun?`<small>${s.uzunGun} gün 11 saati aşıyor · inceleyin</small>`:''}</div>
          ${s.gunler.length?`<details><summary>Günlük hareketleri incele</summary><div class="pp-gunler">${s.gunler.map(g=>`<div><strong>${esc(g.tarih)}</strong><span>${dakikaYaz(g.net)} net · ${dakikaYaz(g.mola)} mola</span><span>${esc(g.sorunlar.join(' · ')||(g.acik?'Açılış anındaki süre':'Giriş-çıkış tamam'))}</span>${personelSureCubugu(g.dilimler,saatOlcegi)}</div>`).join('')}</div></details>`:''}</article>`).join(''):'<p class="pp-bos">Bu filtreye uygun çalışan bulunamadı.</p>'}</div>`}
        <p class="pp-dip">Saat dilimi: Türkiye (Europe/Istanbul). 11 saat uyarısı inceleme içindir; sözleşme, haftalık çalışma, yasal istisnalar ve izinler ayrıca değerlendirilmelidir.</p></section>`;
      kap.querySelector('input[type=search]').addEventListener('input',e=>{ara=e.target.value;ciz();});
      kap.querySelector('input[type=checkbox]').addEventListener('change',e=>{yalnizSorun=e.target.checked;ciz();kap.querySelector('input[type=checkbox]').focus();});
      kap.querySelector('[data-correct]').addEventListener('click',()=>window.ozlukSekme('duzeltme'));
      kap.querySelectorAll("[data-pp-gorunum]").forEach(b => b.addEventListener("click", () => {
        gorunum = b.dataset.ppGorunum;
        ciz();
        kap.querySelector(`[data-pp-gorunum="${gorunum}"]`)?.focus();
      }));
      kap.querySelector("[data-pp-hafta]")?.addEventListener("change", e => {
        hafta = Number(e.target.value);
        secim = null;
        ciz();
        kap.querySelector("[data-pp-hafta]")?.focus();
      });
      const detay = kap.querySelector("[data-pp-gun-detay]");
      const seciliSatir = secim && filtre.find(s => s.email === secim.email);
      if (detay && seciliSatir && tarihAraligi.includes(secim.tarih)) {
        detay.innerHTML = gunDetayHtml(seciliSatir, secim.tarih, izinHaritasi);
      }
      kap.querySelector(".pp-cetvel-kaydir")?.addEventListener("click", e => {
        const b = e.target.closest("[data-pp-tarih]");
        if (!b) return;
        secim = { email: b.dataset.ppKisi, tarih: b.dataset.ppTarih };
        kap.querySelector(".pp-cetvel-kaydir button[aria-pressed=true]")?.setAttribute("aria-pressed", "false");
        b.setAttribute("aria-pressed", "true");
        detay.innerHTML = gunDetayHtml(filtre.find(s => s.email === secim.email), secim.tarih, izinHaritasi);
        detay.querySelector("h3")?.focus();
      });
      kap.querySelector('[data-export]').addEventListener('click',()=>{
        const rows = gorunum === "liste"
          ? [['Dönem','Personel','Net dakika','Mola dakika','Giriş olan gün','Kontrol gereken gün','Açık mesai'],...filtre.map(s=>[ay,s.ad,Math.round(s.net),Math.round(s.mola),s.gun,s.sorunlu,s.acik])]
          : cetvelCsv(filtre, tarihAraligi, izinHaritasi, bugun);
        const blob=new Blob(['\uFEFF'+rows.map(r=>r.map(csvHucre).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8;'});
        const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`puantaj-${ay}-${gorunum}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      });
      if(odak!=null){const input=kap.querySelector('input[type=search]');input.focus();input.setSelectionRange(odak,odak);}
    };
    ciz();
  } catch(e) {
    if(seq!==generation || !ayAlan.isConnected || ayAlan.value!==ay)return;
    kap.innerHTML='<div class="pp-bos" role="alert">Puantaj yüklenemedi. Eksik veriyle rapor üretilmedi. Bağlantınızı ve erişim yetkinizi kontrol edip yeniden deneyin. <button type="button">Yeniden dene</button></div>';
    kap.querySelector('button').addEventListener('click',()=>panelRender(kapId,personeller,ay));
  }
}
export function panelDurdur(){generation++;}
function stilEkle(){
  if(document.getElementById('puantajRaporStil'))return;
  const s=document.createElement('style');s.id='puantajRaporStil';s.textContent=`
.pp-gorunum{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:10px 0 16px}.pp-rapor .pp-gorunum button[aria-pressed=true]{background:#214b3a;color:white;border-color:#214b3a}
.pp-gorunum label{margin-left:auto;font-size:13px}.pp-gorunum select{font:inherit;color:#214b3a;padding:8px;border-radius:8px;border:1px solid #c8d7cd;background:white}
.pp-cetvel-lejant{display:flex;gap:8px 15px;flex-wrap:wrap;margin:8px 0;font-size:12px;color:#42594b}
.pp-cetvel-lejant span{display:inline-flex;align-items:center;gap:5px}.pp-cetvel-lejant i{min-width:27px;padding:2px 4px;border-radius:4px;text-align:center;font-style:normal}
.pp-cetvel-kaydir{overflow:auto;border:1px solid #dce5df;border-radius:12px;background:#fff}
.pp-cetvel table{width:100%;border-collapse:separate;border-spacing:0;font-size:12px}.pp-cetvel th,.pp-cetvel td{border-bottom:1px solid #e7eee9;padding:3px;text-align:center}
.pp-cetvel thead th{background:#f1f7f3;padding:7px 3px}.pp-cetvel thead span{display:block;color:#56685e}.pp-cetvel th:first-child{position:sticky;left:0;z-index:1;min-width:160px;max-width:180px;text-align:left;padding:8px;background:#f6fbf7;box-shadow:1px 0 #dce5df}
.pp-cetvel th small{display:block;font-weight:400;color:#56685e;overflow-wrap:anywhere}
.pp-cetvel .pp-cetvel-kaydir button{min-width:44px;min-height:39px;padding:3px;border:1px solid transparent;border-radius:7px;font-size:12px;white-space:nowrap}
.pp-cetvel .pp-cetvel-kaydir button:hover,.pp-cetvel .pp-cetvel-kaydir button[aria-pressed=true]{border-color:#2d5e3e}.pp-cetvel .pp-cetvel-kaydir button[aria-pressed=true]{box-shadow:inset 0 0 0 1px #2d5e3e}
.pp-cetvel .pp-hucre-calisti{background:#e5f4ea;color:#205639}.pp-cetvel .pp-hucre-acik{background:#dff2f4;color:#235963}.pp-cetvel .pp-hucre-izin{background:#eae9f6;color:#48437b}
.pp-cetvel .pp-hucre-kontrol{background:#fff1d3;color:#745019}.pp-cetvel .pp-hucre-bos,.pp-cetvel .pp-hucre-yok{background:#f4f6f5;color:#5d6a62}
.pp-gun-detay{margin-top:12px;padding:12px 14px;background:#f3f8f5;border:1px solid #dce5df;border-radius:12px;font-size:13px}.pp-gun-detay header{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}.pp-gun-detay h3{margin:0;font-size:15px}.pp-gun-detay li{padding:4px}.pp-gun-detay small{color:#4b6457}.pp-gun-uyari{color:#82540c}
@media(max-width:520px){.pp-gorunum label{margin-left:0}.pp-cetvel th:first-child{min-width:100px;max-width:100px;overflow-wrap:anywhere}}

.pp-rapor{color:#243b31;max-width:1440px;margin:auto}.pp-rapor *,.pp-ay *{box-sizing:border-box}.pp-bas{display:flex;justify-content:space-between;align-items:center;gap:16px;margin:18px 0}.pp-bas h2{font-size:24px;margin:5px 0}.pp-bas p,.pp-dip{color:#56685e;font-size:13px;line-height:1.6}.pp-kucuk{font-size:11px;letter-spacing:1.2px;font-weight:750}.pp-rapor button,.pp-ay input{min-height:44px;padding:10px 15px;border:1px solid #c8d7cd;border-radius:12px;background:#fff;color:#264f38;font:inherit;cursor:pointer}.pp-bas button{background:#2d5e3e;color:#fff}.pp-kartlar{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.pp-kart{padding:18px;border:1px solid #dce5df;border-radius:16px;background:linear-gradient(130deg,#f2f7f3,#fff);display:flex;flex-direction:column;gap:12px}.pp-kart span{font-size:13px;color:#56685e}.pp-kart strong{font-size:23px;font-variant-numeric:tabular-nums}.pp-not{border-left:3px solid #b58b37;background:#fff9ec;padding:14px 16px;margin:18px 0;font-size:13px;line-height:1.6;color:#715018;border-radius:4px 12px 12px 4px}.pp-arac{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin:18px 0}.pp-arac label{display:flex;gap:7px;font-size:13px;align-items:center}.pp-arac input[type=search]{min-height:44px;border:1px solid #c8d7cd;border-radius:12px;padding:10px;font:inherit;max-width:100%}.pp-arac input[type=checkbox]{width:20px;height:20px;accent-color:#2d5e3e}.pp-arac>span{font-size:12px;color:#56685e}.pp-liste{display:grid;gap:10px}.pp-kisi{display:grid;grid-template-columns:minmax(180px,1fr) minmax(300px,1.7fr) minmax(150px,.8fr);align-items:center;gap:16px;padding:18px;border:1px solid #dce5df;border-radius:15px;background:#fff}.pp-kim{display:flex;flex-direction:column;gap:5px;overflow-wrap:anywhere}.pp-kim>span{font-size:12px;color:#56685e}.pp-kisi dl{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:0}.pp-kisi dt{font-size:11px;color:#56685e}.pp-kisi dd{margin:5px 0 0;font-weight:700;font-size:14px}.pp-durum{font-size:12px;color:#346347;background:#edf6ef;padding:10px;border-radius:10px}.pp-durum small{display:block;margin-top:5px}.pp-uyari{background:#fff2d9;color:#805300}.pp-kisi details{grid-column:1/-1;font-size:13px;border-top:1px solid #edf0ed;padding-top:10px}.pp-kisi summary{cursor:pointer;min-height:36px;display:list-item;padding:8px}.pp-gunler>div{display:grid;grid-template-columns:110px 1fr 1fr;gap:12px;border-top:1px solid #edf0ed;padding:10px 0;font-size:12px}.pp-gunler .personel-sure-cubugu{grid-column:1/-1;margin:0}.pp-bos{padding:32px;text-align:center;color:#56685e}.pp-ay{display:flex;align-items:center;gap:12px;font-size:13px}.pp-rapor :focus-visible{outline:3px solid #6a9980;outline-offset:3px}@media(max-width:900px){.pp-kisi{grid-template-columns:1fr auto}.pp-kisi dl{grid-row:2;grid-column:1/-1}.pp-kartlar{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:480px){.pp-bas{align-items:flex-start;flex-direction:column}.pp-bas h2{font-size:22px}.pp-kart{padding:13px}.pp-kart strong{font-size:19px}.pp-arac{gap:12px}.pp-arac label:first-child{flex-direction:column;align-items:stretch;width:100%}.pp-kisi{grid-template-columns:minmax(0,1fr);padding:14px}.pp-kisi dl{grid-row:auto;gap:8px}.pp-durum{grid-row:3}.pp-gunler>div{grid-template-columns:1fr}.pp-rapor{padding-bottom:env(safe-area-inset-bottom)}}`;document.head.appendChild(s);
}
