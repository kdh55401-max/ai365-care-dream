import { describe, expect, it } from 'vitest'
import { assessmentCoverage, assessmentGaps, DEMENTIA_EVIDENCE, emptyAssessment, NEEDS_CHOICES, NEEDS_NARRATIVES, parsePatientAssessment, readNhisNeeds, readNhisRecognition, type PatientAssessment, type StoredPatientAssessment } from './centerPatientAssessments.js'
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const stored = (a: PatientAssessment): StoredPatientAssessment => ({ ...a, archived: false, writer: 'x' })
const risk = (n: number, kind: 'fall' | 'cognition', date: string, texts = {}): PatientAssessment => ({ ...emptyAssessment(id(n), kind, date), assessor: '가상', texts: { tool: '가상 도구', result: '10점', ...texts } })
/** 별지 제24호서식 배치를 따른 가상 자료 */
const FORM = `1. 기본정보
수급자 성명 가상 대상 장기요양등급 3등급
방문일시 2026. 3. 4. (10:00 ~ 11:00)
2. 욕구조사
가. 보유질환 □ 없음
■ 있음(고혈압, 당뇨(제2형))
나. 영양상태 □ 양호
■ 불량 [√] 식욕부진 [ ] 체중감소 [ ] 체중과다 [ ] 기타( )
다. 신체상태
1) 보행상태 □ 자립보행 가능 ■ 보장구를 사용하여 자립보행 가능
□ 부축해주면 보행 가능 □ 보장구를 사용하여 부축을 받아 보행 가능
□ 보행 불가
2) 신체기능 바닥에 앉은 상태
에서 일어서기 □ 혼자수행 ■ 지시(준비)도움 □ 직접(부축)도움 □ 전혀 수행할 수 없음
누운 상태에서 몸 일으켜 앉기 ■ 혼자수행 □ 지시(준비)도움
3) 배뇨기능 □ 양호 ■ 요실금 □ 배뇨곤란(배뇨 시 통증, 배뇨지연 등)
4) 배변기능 ■ 양호 □ 변실금
라. 일상생활기능 ※ 0 혼자 할 수 있음, 1 지시(준비)도움
1) 식사하기 0
2) 세수하기 1
3) 양치질하기(틀니관리) 2
4) 화장실(이동변기) 사용하기 3
마. 인지 및 행동증상
1) 인지기능 □ 양호 ■ 기억력 저하([v]단기, [ ]장기) □ 지남력 저하([ ]시간, [ ]장소, [ ]사람)
2) 행동증상 ■ 없음 □ 있음( )
바. 동거인 □ 독거 ■ 배우자 □ 자녀 ■ 손자녀
3. 수급자의 심신상태 및 환경변화
가. 식사 및 영양상태 ■ 유지`
describe('공단 욕구조사 읽기', () => {
  it('서식의 표시된 보기만 옮긴다', () => {
    const r = readNhisNeeds(FORM, '가상 대상')
    expect(r.missing).toEqual([]); expect(r.warnings).toEqual([]); expect(r.date).toBe('2026-03-04')
    expect(r.choices).toEqual({ disease: ['있음'], nutrition: ['불량', '식욕부진'], walking: ['보장구를 사용하여 자립보행 가능'], standUp: ['지시(준비)도움'], sitUp: ['혼자수행'], urination: ['요실금'], defecation: ['양호'], eating: ['혼자 할 수 있음'], washing: ['지시(준비)도움'], brushing: ['직접(부축)도움'], toilet: ['전혀 수행할 수 없음'], cognitive: ['기억력 저하', '단기'], behavior: ['없음'], household: ['배우자', '손자녀'] })
    expect(r.texts).toEqual({ disease: '고혈압, 당뇨(제2형)' })
  })
  it('항목: 값 형태를 읽고 모르는 값은 비운다', () => {
    const r = readNhisNeeds('보유질환: 있음(고혈압)\n영양상태\t양호\n배뇨기능: 요실금, 기타(야간뇨)\n보행상태: 잘 걸으심\n식사하기 0 1 2 3')
    expect(r.choices).toEqual({ disease: ['있음'], nutrition: ['양호'], urination: ['요실금', '기타'] }); expect(r.texts).toEqual({ disease: '고혈압', urination: '야간뇨' }); expect(r.missing).toContain('보행상태')
  })
  it('모순 표시·미표시·다른 이름은 추정하지 않고 알린다', () => {
    const r = readNhisNeeds('보유질환 ■ 없음 ■ 있음(가상)\n영양상태 □ 양호 □ 불량', '가상 대상')
    expect(r.choices).toEqual({}); expect(r.warnings.join()).toContain('보유질환'); expect(r.warnings.join()).toContain('이름이 없습니다'); expect(r.warnings.join()).toContain('실시일')
  })
})
it('인정서 글에서 등급·번호·기간을 옮기고 둘 이상이면 비운다', () => {
  expect(readNhisRecognition('장기요양등급 3등급\n인정번호 L0000000001-201\n유효기간 2026.01.02 ~ 2027.01.01')).toEqual({ grade: '3등급', number: 'L0000000001', sequence: '201', periodStart: '2026-01-02', periodEnd: '2027-01-01', missing: [] })
  expect(readNhisRecognition('2026년 1월 2일부터 2027년 1월 1일까지 인지지원등급')).toMatchObject({ grade: '인지지원등급', periodStart: '2026-01-02', periodEnd: '2027-01-01', missing: ['인정번호', '확장값'] })
  expect(readNhisRecognition('이전 4등급 → 현재 3등급').grade).toBe('')
})
it('입력 규칙: 단독 보기·미등록 보기·도구 누락·유효기간 오용을 거절한다', () => {
  const base = { ...emptyAssessment(id(1), 'needs', '2026-03-04'), assessor: '가상' }
  expect(() => parsePatientAssessment(base)).toThrow('하나 이상')
  for (const choices of [{ nutrition: ['양호', '불량'] }, { walking: ['자립보행 가능', '보행 불가'] }, { walking: ['임의'] }, { other: [] }]) expect(() => parsePatientAssessment({ ...base, choices })).toThrow()
  expect(() => parsePatientAssessment({ ...base, assessor: ' ', choices: { disease: ['없음'] } })).toThrow('작성자')
  expect(() => parsePatientAssessment(risk(1, 'fall', '2026-03-04', { result: '' }))).toThrow('평가도구')
  expect(() => parsePatientAssessment(risk(1, 'fall', '2026-03-04', { validUntil: '2026-12-01' }))).toThrow('유효기간')
})
it('욕구조사는 연, 위험도는 반기로 보고 미래·보관·빈 항목을 구분한다', () => {
  const full: PatientAssessment = { ...emptyAssessment(id(1), 'needs', '2026-02-01'), assessor: '가상', choices: Object.fromEntries(NEEDS_CHOICES.map(f => [f.key, [f.options[0]]])), texts: Object.fromEntries(NEEDS_NARRATIVES.map(n => [n.key, '가상'])) }
  expect(assessmentGaps(full)).toEqual([])
  expect(assessmentGaps({ ...full, choices: { ...full.choices, disease: ['있음'] } })).toEqual(['보유질환'])
  const states = (entries: StoredPatientAssessment[], day: string) => assessmentCoverage(entries, day).map(c => c.state)
  const all = [stored(full), stored(risk(2, 'fall', '2026-05-01')), stored(risk(3, 'cognition', '2026-05-01', { tool: DEMENTIA_EVIDENCE, validUntil: '2026-12-25' }))]
  expect(states(all, '2026-06-30')).toEqual(['recorded', 'recorded', 'none', 'recorded'])
  expect(states(all, '2026-07-01')).toEqual(['recorded', 'none', 'none', 'recorded'])
  expect(states(all, '2027-01-01')).toEqual(['none', 'none', 'none', 'none'])
  expect(states(all, '2026-01-15')).toEqual(['none', 'none', 'none', 'none'])
  expect(states([stored({ ...full, texts: {} })], '2026-06-30')[0]).toBe('partial')
  expect(states([{ ...stored(full), archived: true }], '2026-06-30')[0]).toBe('none')
})
