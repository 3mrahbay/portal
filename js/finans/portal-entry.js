import {muhasebeAnaSayfa} from './staff-home.js';
import {dashboard} from './dashboard.js?v=263';
import {veliEkrani} from './parent.js';
function css(){if(document.getElementById('financeCss'))return;const l=document.createElement('link');l.id='financeCss';l.rel='stylesheet';l.href='./js/finans/ui.css';document.head.append(l);}
export async function portalFinans(root){css();const p=window.PortalAPI,s=p.state;if(!s.isAdmin&&!['kurucu_mudur','kurucu','mudur','mudur_yardimcisi','muhasebe'].includes(s.rol)){root.textContent='Bu bölüme erişim yetkiniz yok.';return;}await dashboard(root,{fb:p.fb,db:p.db,email:s.currentUser?.email||'',uid:s.currentUser?.uid||p.auth?.currentUser?.uid||'',rol:s.rol,isAdmin:s.isAdmin,donem:s.aktifDonem});}
export async function portalVeli(root,opts={}){css();const p=window.PortalAPI,s=p.state;let ayKarti=null;if(opts.ayKarti){try{const m=await import('./veli-ay-karti.js?v=1');ayKarti=v=>m.veliAyKartiHtml(v);}catch(e){console.warn('Ay kartı yüklenemedi:',e?.message);}}const students=[...(s.veliOgrenciler||[])].sort((a,b)=>a.id===s.veliAktifOgrenci?.id?-1:b.id===s.veliAktifOgrenci?.id?1:0);await veliEkrani(root,{fb:p.fb,db:p.db,email:s.currentUser?.email||'',donem:s.aktifDonem,ogrenciler:students,ayKarti,kartTalepAc:(id,donem)=>window.veliKartTalepAc(id,donem)});}

export async function portalMuhasebeAnaSayfa(root){css();const p=window.PortalAPI,s=p.state;if(s.rol!=='muhasebe'){root.textContent='Bu ekran muhasebe hesabına özeldir.';return;}await muhasebeAnaSayfa(root,{fb:p.fb,db:p.db,email:s.currentUser?.email||'',uid:s.currentUser?.uid||p.auth?.currentUser?.uid||'',rol:s.rol,isAdmin:s.isAdmin,donem:s.aktifDonem,git:h=>window.muhasebeAc?.(h),islem(k){const paths={mesaj:'mesajlasma',ozluk:'profilim',devam:'profilim',personel:'ozluk',gider:'muhasebe'};if(k==='fis')window.giderTalepAc();else if(paths[k])window.modulSec(paths[k]);}});}
// Sol menü › Faturalar ve öğrencinin aidat kutucuğundaki "Faturasını kes"
const faturaCtx=()=>{const p=window.PortalAPI,s=p.state;return {fb:p.fb,db:p.db,email:s.currentUser?.email||'',uid:s.currentUser?.uid||p.auth?.currentUser?.uid||'',rol:s.rol,isAdmin:s.isAdmin,donem:s.aktifDonem};};
export async function portalFaturalar(root){css();const m=await import('./invoices/sayfa.js?v=269');await m.faturalarSayfasi(root,faturaCtx());}
export async function portalFaturaKes(opts){css();const m=await import('./invoices/sayfa.js?v=269');await m.faturaKes(faturaCtx(),opts);}
export async function portalAidatFaturaDurumlari(ogrenciId){const m=await import('./invoices/sayfa.js?v=269');return m.aidatFaturaDurumlari(faturaCtx(),ogrenciId);}
// Sol menü › Ödemeler: çocuk × kalem ödeme takibi, hatırlatma ve fatura akışı (7 Ara 2026)
export async function portalOdemeler(root){css();const m=await import('./odemeler/sayfa.js?v=13');await m.odemelerSayfasi(root,faturaCtx());}
// Sol menü › Muhasebe: tek çatı (Özet · Ödemeler · Faturalar · Gelir & Gider · Talepler · Raporlar) (9 Ara 2026)
export async function portalAnaGrafik(el,kayitlar){const ctx=faturaCtx();const [m,inv,od]=await Promise.all([import('./muhasebe/ana-grafik.js?v=5'),import('./invoices/sayfa.js?v=269'),import('./odemeler/sayfa.js?v=13')]);return m.anaGelirGider(el,{kayitlar,ctx,faturaOku:inv.yetkili(ctx)?data=>od.faturaKayitlariOku(ctx,data):null});}
export async function portalMuhasebe(root){css();const m=await import('./muhasebe/hub.js?v=9');return m.muhasebeHub(root,faturaCtx());}
