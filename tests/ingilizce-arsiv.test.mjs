import test from 'node:test';
import assert from 'node:assert/strict';
import {groupFixture} from '../qa/egitim-gruplari-fixture.mjs';
import {archiveMembership,assignStudent,resolveGroupAudience} from '../js/egitim-gruplari-data.mjs';

test('archive ends only the current membership with one immutable history entry',async()=>{
  const {api,records,writes}=groupFixture();
  const archive=()=>api.fb.runTransaction(api.db,tx=>archiveMembership(tx,api,'ada',api.state.aktifDonem,'manager'));
  await archive(); await archive();
  assert.equal(writes.length,2);
  const key='egitimGrupUyelikleri/2026-2027__ingilizce__ada';
  const member=records.get(key);
  assert.equal(member.grupId,'');
  assert.equal(records.get(key+'/gecmis/'+member.sonIslemId).oncekiGrupId,'g4');
  assert.equal(records.get('egitimGrupUyelikleri/2026-2027__ingilizce__defne').grupId,'g5');
});
test('ignore confirmed archives only, reject stale assignment and missing records',async()=>{
  const {api,records}=groupFixture();
  await assignStudent(api,'ege','g4');
  const student=records.get('ogrenciler/ada');
  student.durum='aktif';student.aktifDonemDurum='arsiv';
  assert.deepEqual((await resolveGroupAudience(api,'g4')).ogrenciIds,['ege']);
  await assert.rejects(assignStudent(api,'ada','g5'),/aktif dönem/);
  student.aktifDonem='2025-2026';
  await assert.rejects(resolveGroupAudience(api,'g4'),/eksik/);
  records.delete('ogrenciler/ada');
  await assert.rejects(resolveGroupAudience(api,'g4'),/eksik/);
});
test('empty audience never sends',async()=>{
  const {api,records}=groupFixture();
  records.get('ogrenciler/ada').aktifDonemDurum='arsiv';
  await assert.rejects(resolveGroupAudience(api,'g4'),/aktif öğrenci yok/);
});
