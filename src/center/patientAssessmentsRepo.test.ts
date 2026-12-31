import { expect, it } from 'vitest'
import { createDemoOperationsRepository } from './operationsRepo'
import { createDemoPatientAssessmentsRepository } from './patientAssessmentsRepo'
import { parsePatientAssessment, parsePatientAssessmentMutation } from '../../shared/centerPatientAssessments'
async function fixture() {
 const map = new Map<string, string>(), storage = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v) } }, ops = createDemoOperationsRepository(storage), repo = createDemoPatientAssessmentsRepository(storage), patientId = crypto.randomUUID()
 await ops.mutate({ action: 'upsertPerson', requestId: crypto.randomUUID(), expectedVersion: 0, person: { id: patientId, kind: 'patient', name: '가상 대상', status: '수급중', category: '3등급', start: '', end: '', examination: '', notes: { 기초평가: '기존 단일 메모' } } })
 const assessment = { id: crypto.randomUUID(), kind: 'needs' as const, date: '2026-10-23', assessor: '가상 작성자', origin: 'nhis' as const, choices: { disease: ['있음'] }, texts: { disease: '가상 질환' }, sourceText: '보유질환 ■ 있음(가상 질환)' }, input = { action: 'save' as const, requestId: crypto.randomUUID(), patientId, expectedVersion: 0, assessment }
 return { storage, ops, repo, patientId, input, assessment }
}
it('동일 날짜 여러 기록·작성자·재시도·재진입 및 기존 메모를 보존한다', async () => {
 const f = await fixture(), before = await f.ops.list(), a = await f.repo.save(f.input)
 expect(a.state.entries[0]).toEqual({ ...f.assessment, archived: false, writer: '시연 관리자' }); expect(await f.repo.save(f.input)).toEqual(a)
 const b = await f.repo.save({ ...f.input, requestId: crypto.randomUUID(), expectedVersion: 1, assessment: { ...f.assessment, id: crypto.randomUUID(), assessor: '두 번째' } }); expect(b.state.entries).toHaveLength(2); expect(await f.ops.list()).toEqual(before)
 const person = before.people[0]; await f.ops.mutate({ action: 'upsertPerson', requestId: crypto.randomUUID(), expectedVersion: 1, person: { ...person, name: '이름 변경' } }); expect(await createDemoPatientAssessmentsRepository(f.storage).inspect(f.patientId)).toEqual(b.state)
})
it('버전충돌·작성자 위조·보관 수정·쓰기실패는 기록을 변경하지 않는다', async () => {
 const f = await fixture(); await f.repo.save(f.input)
 await expect(f.repo.save({ ...f.input, requestId: crypto.randomUUID() })).rejects.toThrow('변경')
 expect(() => parsePatientAssessment({ ...f.assessment, writer: '위조' })).toThrow(); expect(() => parsePatientAssessment({ ...f.assessment, assessor: ' ' })).toThrow(); expect(() => parsePatientAssessment({ ...f.assessment, date: '2026-02-30' })).toThrow(); expect(() => parsePatientAssessmentMutation({ ...f.input, organizationCode: 'OTHER' })).toThrow()
 const archive = { action: 'archive' as const, requestId: crypto.randomUUID(), patientId: f.patientId, expectedVersion: 1, id: f.assessment.id }; const a = await f.repo.save(archive); expect(a.state.entries[0].archived).toBe(true)
 await expect(f.repo.save({ ...f.input, requestId: crypto.randomUUID(), expectedVersion: 2 })).rejects.toThrow('보관')
 const failing = createDemoPatientAssessmentsRepository({ getItem: f.storage.getItem, setItem: () => { throw new Error('쓰기 실패') } }); await expect(failing.save({ ...f.input, requestId: crypto.randomUUID(), expectedVersion: 2, assessment: { ...f.assessment, id: crypto.randomUUID() } })).rejects.toThrow('쓰기 실패'); expect((await f.repo.inspect(f.patientId)).version).toBe(2)
})
