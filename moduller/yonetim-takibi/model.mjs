import {SEED, MEB_SEED, MEB_SYSTEMS, SCENARIO, MODULES, SCOPES, PRIORITY, STATUS} from "./veri.mjs?v=2";

const DEMO_STORE = "portal-yonetim-demo-v1";
const PORTAL_STORE = "portal-yonetim-kayit-v1";
export const fmt = (date, options = {day:"numeric", month:"short"}) =>
  new Intl.DateTimeFormat("tr-TR", {...options, timeZone:"UTC"}).format(new Date(date.slice(0,10) + "T12:00:00Z"));
export const localDay = () => new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Istanbul"}).format(new Date());
export const shift = (date, n) => {
  const day = new Date(date + "T12:00:00Z");
  day.setUTCDate(day.getUTCDate() + n);
  return day.toISOString().slice(0, 10);
};
export const monday = date => shift(date,-((new Date(date+"T12:00:00Z").getUTCDay()+6)%7));
export const monthStep = (date, n) => {
  const day = new Date(date.slice(0,7)+"-01T12:00:00Z");
  day.setUTCMonth(day.getUTCMonth()+n);
  return day.toISOString().slice(0, 10);
};
export const fold = text => String(text).toLocaleLowerCase("tr-TR").replaceAll("ı","i").normalize("NFD").replace(/\p{Diacritic}/gu,"");
export function activeDeadline(r) {
  return r.module === "mebTasks" && validDay(r.deadline) &&
    (r.example || (r.sourceReference?.trim() && r.sourceStatus === "verified" && externalSource(r.source,true))) ? r.deadline : "";
}
export const dateOf = r => activeDeadline(r) || r.followup || r.schoolDate || r.date;
export const sourceLabels = {verified:"Kaynak doğrulandı", unchecked:"Kaynak kontrolü bekliyor", sample:"Sentetik kaynak", none:"Kaynak eklenmedi"};

const priorities = Object.keys(PRIORITY);
export const rank = (a,b) => priorities.indexOf(a.priority)-priorities.indexOf(b.priority) || dateOf(a).localeCompare(dateOf(b)) || a.title.localeCompare(b.title,"tr");
export const sortDay = (a,b) => a.date.localeCompare(b.date) || (a.time||"99:99").localeCompare(b.time||"99:99") || rank(a,b);
export const scopeLabel = r => SCOPES[r.scope] || MODULES[r.module].title;

function officialSeed(demo) {
  if (demo) return MEB_SEED;
  return MEB_SEED.filter(r=>r.module==="mebCalendar").map(r=>({
    ...r, example:false, schoolDate:"", followup:"", owner:"Okul yönetimi",
    note:"", status:"pending"
  }));
}

export function newStore({demo = true} = {}) {
  const records = structuredClone([...(demo ? SEED : []), ...officialSeed(demo)]);
  if (!demo) return {records,versions:[]};
  return {records:records.map(r=>({...r,followup:({ "MEB-01":"2026-12-08","MEB-02":"2026-12-11" })[r.id]||r.followup||""})),
    versions:[{id:"seed", when:"2026-12-06T08:00:00+03:00", action:"Demo veri seti oluşturuldu", title:"Başlangıç sürümü", before:null, after:null}]};
}

export function readStore(uid, {demo = true} = {}) {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(uid,demo)));
    if (saved && Array.isArray(saved.records) && Array.isArray(saved.versions)) {
      const ids = new Set(saved.records.map(r=>r.id));
      return {...saved,records:[...saved.records,...structuredClone(officialSeed(demo).filter(r=>!ids.has(r.id)))]};
    }
  } catch { /* Session state remains usable. */ }
  return null;
}

export function matches(r, q) {
  const terms = fold(q.trim()).split(/\s+/);
  const value = fold([r.id,r.title,r.owner,r.note,r.next,r.sourceName,r.source,r.extraSourceName,r.date,r.effective,r.checked,r.followup,r.deadline,r.schoolDate,r.dateEnd,r.verifier,r.sourceReference,MEB_SYSTEMS[r.system],scopeLabel(r),MODULES[r.module].title,STATUS[r.status],PRIORITY[r.priority],...Object.values(r.impact)].join(" "));
  return terms.every(term=>value.includes(term));
}
export const isOpenDecision = r => r.decision && r.status !== "done";
export const isRisk = r => r.risk && r.priority === "critical" && r.status !== "done";
export const needsVerification = r => r.status === "verify" || r.sourceStatus==="unchecked";

export function weekReport(records, start) {
  const end = shift(start,6);
  const scheduled = records.filter(r=>dateOf(r)>=start && dateOf(r)<=end).sort(rank);
  const open = records.filter(r=>r.status!=="done" && dateOf(r)<=end &&
    (r.module!=="law" || r.followup || r.id==="MEB-04" || r.date>=start) &&
    (r.module!=="mebCalendar" || r.schoolDate || r.followup) &&
    (r.module!=="mebTasks" || activeDeadline(r) || r.followup));
  const decisions = open.filter(isOpenDecision).sort(rank);
  const risks = open.filter(isRisk).sort(rank);
  const top = open.filter(r=>r.next.trim()).sort(rank).slice(0,5);
  const overdue = open.filter(r=>dateOf(r)<start);
  return {end,scheduled,decisions,risks,top,overdue,done:scheduled.filter(r=>r.status==="done").length};
}
export function defaultWeek({demo = true} = {}) {
  return monday(demo ? shift(SCENARIO,1) : localDay());
}

function storageKey(uid,demo) {
  return (demo ? DEMO_STORE : PORTAL_STORE) + ":" + encodeURIComponent(uid);
}

export function writeStore(uid, value, {demo = true} = {}) {
  try {
    localStorage.setItem(storageKey(uid,demo), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function saveRevision(db, record, before, action, id, when) {
  const records = before ? db.records.map(r => r.id === record.id ? record : r) : [...db.records, record];
  return { records, versions: [{ id, when, title: record.title, action, before, after: record }, ...db.versions] };
}

export function externalSource(value, official = false) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return "";
    if (official && !/(^|\.)gov\.tr$/.test(url.hostname)) return "";
    return url.href;
  } catch {
    return "";
  }
}

export function validDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T12:00:00Z");
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0,10) === value;
}

export function findRecords(records, filters) {
  const { mode, module, status, priority, owner, scope, date, impact, system, year, q } = filters;
  return records.filter(r =>
    (!module || (module === "decisions" ? isOpenDecision(r) : r.module === module)) &&
    (mode !== "verify" || needsVerification(r)) &&
    (!status || r.status === status) && (!priority || r.priority === priority) &&
    (!owner || r.owner === owner) && (!scope || r.scope === scope) &&
    (!system || r.system === system) &&
    (!year || schoolYear(r.date) === year) &&
    (!date || [r.date,r.effective,r.followup,r.schoolDate,r.deadline].includes(date) ||
      (r.module === "mebCalendar" && r.date <= date && date <= r.dateEnd) ||
      (module === "law" && r.checked === date)) &&
    (!impact || Boolean(r.impact[impact])) && matches(r, q || "")
  ).sort(rank);
}

export function schoolYear(date) {
  const year = Number(date.slice(0,4)) - (date.slice(5,7) < "09" ? 1 : 0);
  return String(year);
}

export function mebDeadlineSummary(records, today) {
  const due = records.filter(r=>r.status!=="done" && activeDeadline(r))
    .sort((a,b)=>a.deadline.localeCompare(b.deadline) || rank(a,b));
  return {
    overdue:due.filter(r=>r.deadline<today),
    upcoming:due.filter(r=>r.deadline>=today && r.deadline<=shift(today,7))
  };
}

export function yonetimMebTakvimKayitlari(uid, options) {
  const {records} = readStore(uid,options) || newStore(options);
  return records.flatMap(r=>{
    const event = r.module === "mebCalendar" && r.sourceStatus === "verified";
    const deadline = activeDeadline(r);
    const tarih = event ? r.schoolDate : deadline;
    if (!validDay(tarih)) return [];
    const qualifier = r.example ? "Örnek · " : "";
    const rol = event ? r.owner : [MEB_SYSTEMS[r.system],r.owner].filter(Boolean).join(" · ");
    return [{baslik:qualifier+r.title,tarih,tumGun:!event||!r.time,baslangicSaat:event?r.time:"",
      tip:event?"mebEtkinligi":"resmiSonTarih",kaynak:"resmiIsler",kaynakId:r.id,
      durumEtiketi:STATUS[r.status],gorusecekRol:rol,sabit:true}];
  });
}
