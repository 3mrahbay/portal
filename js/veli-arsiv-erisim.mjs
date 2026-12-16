// The student archive and parent approvals must commit together. Read sibling
// documents inside the transaction so concurrent sibling archives are retried.
export async function arsivErisiminiUygula({ db, fb, ogrenciId, seciliDonem, veliKayitlariCikar, arsivYaz }) {
  const { doc, collection, getDocsFromServer, runTransaction, query, where } = fb;
  const [students, parents] = await Promise.all([
    getDocsFromServer(collection(db, "ogrenciler")),
    getDocsFromServer(collection(db, "veliler"))
  ]);
  const linked = new Map();
  const norm = value => String(value || "").trim().toLowerCase();
  function contacts(student) {
    const entries = new Map();
    for (const p of veliKayitlariCikar(student)) entries.set(norm(p.email), p.yakinlik || "Veli");
    for (const role of ["anne", "baba", "vasi"]) {
      const email = norm(student[role]?.eposta || student[role]?.email);
      if (email) entries.set(email, role);
    }
    return entries;
  }
  for (const student of students.docs) {
    for (const email of contacts(student.data()).keys()) {
      if (!linked.has(email)) linked.set(email, new Set());
      linked.get(email).add(student.id);
    }
  }
  return runTransaction(db, async tx => {
    const settings = await tx.get(doc(db, "ayarlar", "donem"));
    const currentTerm = settings.data()?.aktif;
    if (!currentTerm) throw new Error("Okulun aktif dönemi doğrulanamadı.");
    const root = doc(db, "ogrenciler", ogrenciId);
    const term = doc(root, "donemler", seciliDonem);
    const [student, period] = await Promise.all([tx.get(root), tx.get(term)]);
    if (!student.exists()) throw new Error("Öğrenci bulunamadı.");
    const data = period.data() || {};
    if (!arsivYaz && data.durum !== "arsiv" &&
        (period.exists() || student.data().aktifDonem !== seciliDonem || student.data().aktifDonemDurum !== "arsiv"))
      throw new Error("Öğrencinin arşiv durumu doğrulanamadı.");
    const accounts = new Map([...contacts(student.data()), ...contacts(data)]);
    for (const parent of parents.docs) {
      if (parent.data().ogrenciIds?.includes(ogrenciId) && !accounts.has(parent.id))
        accounts.set(parent.id, parent.data().rol || "Veli");
    }
    const checks = [], writes = [];
    const active = new Map();
    async function isActive(id) {
      if (!active.has(id)) {
        const r = doc(db, "ogrenciler", id);
        const [s, p] = await Promise.all([tx.get(r), tx.get(doc(r, "donemler", currentTerm))]);
        const value = p.data(), summary = s.data();
        active.set(id, s.exists() && (p.exists()
          ? (value.durum || (value.aktif === false ? "arsiv" : "aktif")) === "aktif"
          : summary.aktifDonem === currentTerm && (summary.aktifDonemDurum || summary.durum || "aktif") === "aktif"));
      }
      return active.get(id);
    }
    for (const [email, relation] of accounts) {
      const ref = doc(db, "veliler", email);
      const account = (await tx.get(ref)).data();
      const children = new Set([...(account?.ogrenciIds || []), ...(linked.get(email) || []), ogrenciId]);
      // Legacy users/{uid} links are also consulted by the parent dashboard.
      const legacy = await getDocsFromServer(query(collection(db, "users"), where("email", "==", email)));
      for (const user of legacy.docs) {
        const latest = await tx.get(user.ref);
        for (const id of latest.data()?.ogrenciIds || []) children.add(id);
      }
      let hasActive = false;
      for (const id of children) {
        if (id === ogrenciId && seciliDonem === currentTerm) continue;
        if (await isActive(id)) { hasActive = true; break; }
      }
      if (account && !hasActive && (account.onaylandi === true || account.aktif === true)) writes.push(ref);
      const role = /^(anne|baba|vasi)$/i.test(relation) ? relation : account?.rol || relation;
      checks.push({ email, role, allowed: hasActive && account?.onaylandi === true });
    }
    if (arsivYaz) await arsivYaz(tx, term, period, currentTerm === seciliDonem);
    for (const ref of writes) tx.update(ref, { onaylandi: false, aktif: false });
    return checks;
  });
}
