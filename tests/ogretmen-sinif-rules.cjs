// Uses only a local Firestore emulator with synthetic student and staff records.
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const fb = require('firebase/firestore');

(async () => {
  const endpoint = process.env.FIRESTORE_EMULATOR_HOST || '';
  const baseRules = process.env.OGRETMEN_RULES_FILE;
  if (!/^127\.0\.0\.1:\d+$/.test(endpoint) || !baseRules) {
    throw Error('Yerel Firestore emülatörü ve OGRETMEN_RULES_FILE gerekli.');
  }
  const [, port] = endpoint.split(':');
  const { ogretmenSinifRulesPatch } = await import('../security/prepare-ogretmen-sinif-rules.mjs');
  const rules = ogretmenSinifRulesPatch(readFileSync(baseRules, 'utf8'));
  const env = await initializeTestEnvironment({
    projectId: 'demo-ogretmen-sinif',
    firestore: { host: '127.0.0.1', port: Number(port), rules }
  });
  const teacherRoles = ['ogretmen', 'yardimci_ogretmen', 'ingilizce_ogretmeni', 'degerler_ogretmeni', 'orman_ogretmeni', 'brans_ogretmeni'];
  const classA = 'Yasemin Çiçekleri Sınıfı';
  const classB = 'Lavanta Çiçekleri Sınıfı';
  const email = id => id + '@example.test';
  const people = Object.fromEntries(teacherRoles.map(rol => [rol, { rol, durum: 'aktif', sinifAtamalari: [classA] }]));
  Object.assign(people, {
    archived: { rol: 'ogretmen', durum: 'arsiv', sinifAtamalari: [classA] },
    empty: { rol: 'ogretmen', durum: 'aktif', sinifAtamalari: [], siniflar: [classA] },
    legacy: { rol: 'ogretmen', durum: 'aktif', siniflar: [classA] },
    multi: { rol: 'ogretmen', durum: 'aktif', sinifAtamalari: [classA, classB] },
    manager: { rol: 'mudur', durum: 'aktif' },
    accounting: { rol: 'muhasebe', durum: 'aktif' },
    pdr: { rol: 'pdr', durum: 'aktif' },
    reception: { rol: 'danisma', durum: 'aktif' }
  });
  const roster = db => fb.collection(db, 'ogrenciler');
  const single = (db, id) => fb.getDocFromServer(fb.doc(roster(db), id));
  const list = db => fb.getDocsFromServer(roster(db));
  const byClass = (db, name) => fb.getDocsFromServer(fb.query(roster(db), fb.where('sinif', '==', name)));
  const as = id => env.authenticatedContext(id, { email: email(id) }).firestore();

  try {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      const batch = fb.writeBatch(db);
      for (const [id, fields] of Object.entries(people)) {
        batch.set(fb.doc(db, 'personeller', email(id)), fields);
      }
      batch.set(fb.doc(roster(db), 'student-a'), { sinif: classA });
      batch.set(fb.doc(roster(db), 'student-b'), { sinif: classB });
      batch.set(fb.doc(roster(db), 'student-without-class'), { sinif: '' });
      batch.set(fb.doc(db, 'veliler', email('parent')), { onaylandi: true, ogrenciIds: ['student-a'] });
      await batch.commit();
    });

    for (const id of [...teacherRoles, 'legacy']) {
      const db = as(id);
      assert.deepEqual((await assertSucceeds(byClass(db, classA))).docs.map(doc => doc.id), ['student-a']);
      assert.equal((await assertSucceeds(single(db, 'student-a'))).exists(), true);
      await assertFails(list(db));
      await assertFails(byClass(db, classB));
      await assertFails(single(db, 'student-b'));
      await assertFails(single(db, 'student-without-class'));
    }

    for (const id of ['empty', 'archived']) await assertFails(byClass(as(id), classA));
    for (const className of [classA, classB]) await assertSucceeds(byClass(as('multi'), className));
    await assertFails(list(as('multi')));
    for (const id of ['manager', 'accounting', 'pdr', 'reception']) assert.equal((await assertSucceeds(list(as(id)))).size, 3);
    await assertSucceeds(single(as('parent'), 'student-a'));
    await assertFails(single(as('parent'), 'student-b'));

    console.log('Öğretmen sınıf erişimi, çoklu atama, atamasız ve arşiv hesaplar ile yönetim ve veli izinleri doğrulandı.');
  } finally {
    await env.cleanup();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
