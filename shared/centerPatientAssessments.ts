/** 수급자 기초평가: 욕구조사(사정)와 낙상·욕창·인지기능 평가.
 *
 * - 선택 항목: 장기요양급여 제공기준 고시 별지 제24호서식 「2. 욕구조사」(개정 2025. 7. 1.)의 항목·보기 그대로.
 * - 서술 항목·실시 주기: 2026년 재가급여(방문요양) 평가 매뉴얼(2025. 12.) 15번(욕구사정 연 1회)·16번(위험도 평가 반기별 1회).
 * 기록 유무만 표시하며 공단 평가 충족 판정·점수 계산·공단 전송을 하지 않는다.
 */
import { assignmentId } from './centerAssignments.js'
import { isCenterDate } from './centerOperations.js'

export type AssessmentKind = 'needs' | 'fall' | 'ulcer' | 'cognition'
export type AssessmentOrigin = 'center' | 'nhis'
export const ASSESSMENT_KINDS: readonly { id: AssessmentKind; label: string; cycle: 'year' | 'half' }[] = [
  { id: 'needs', label: '욕구조사', cycle: 'year' },
  { id: 'fall', label: '낙상위험도 평가', cycle: 'half' },
  { id: 'ulcer', label: '욕창위험도 평가', cycle: 'half' },
  { id: 'cognition', label: '인지기능 평가', cycle: 'half' },
]
export const DEMENTIA_EVIDENCE = '치매진단 확인자료(처방전 등)'
/** 매뉴얼 16번이 예시로 든 도구. 다른 검증된 도구는 직접 입력한다. */
export const ASSESSMENT_TOOLS: Record<Exclude<AssessmentKind, 'needs'>, readonly string[]> = {
  fall: ['Bobath Memorial Hospital Fall Risk Assessment Scale', 'Morse Fall Scale'],
  ulcer: ['Braden scale', 'Norton scale', 'Gosnell scale', 'Knoll scale'],
  cognition: ['CIST(인지선별검사)', 'K-MMSE', 'MMSE-K', DEMENTIA_EVIDENCE],
}

export interface NeedsChoice {
  key: string; group: string; label: string; multiple: boolean; options: readonly string[]
  /** 단독으로만 고를 수 있는 보기(양호·독거 등) */
  exclusive?: string
  /** 괄호 안 내용을 적는 보기 */
  detailOption?: string
  /** 붙여넣은 글에서 이 항목을 찾는 제목 */
  heading: string
}
const HELP = ['혼자수행', '지시(준비)도움', '직접(부축)도움', '전혀 수행할 수 없음'] as const
/** 서식의 0·1·2·3 */
const ADL = ['혼자 할 수 있음', '지시(준비)도움', '직접(부축)도움', '전혀 수행할 수 없음'] as const
export const NEEDS_CHOICES: readonly NeedsChoice[] = [
  { key: 'disease', group: '가. 보유질환', label: '보유질환', multiple: false, options: ['없음', '있음'], detailOption: '있음', heading: '보유질환' },
  { key: 'nutrition', group: '나. 영양상태', label: '영양상태', multiple: true, options: ['양호', '불량', '식욕부진', '체중감소', '체중과다', '기타'], exclusive: '양호', detailOption: '기타', heading: '영양상태' },
  { key: 'walking', group: '다. 신체상태', label: '보행상태', multiple: false, options: ['자립보행 가능', '보장구를 사용하여 자립보행 가능', '부축해주면 보행 가능', '보장구를 사용하여 부축을 받아 보행 가능', '보행 불가'], heading: '보행상태' },
  { key: 'standUp', group: '다. 신체상태', label: '바닥에 앉은 상태에서 일어서기', multiple: false, options: HELP, heading: '일어서기' },
  { key: 'sitUp', group: '다. 신체상태', label: '누운 상태에서 몸 일으켜 앉기', multiple: false, options: HELP, heading: '일으켜 앉기' },
  { key: 'urination', group: '다. 신체상태', label: '배뇨기능', multiple: true, options: ['양호', '요실금', '배뇨곤란', '요의 느끼지 못함', '기타'], exclusive: '양호', detailOption: '기타', heading: '배뇨기능' },
  { key: 'defecation', group: '다. 신체상태', label: '배변기능', multiple: true, options: ['양호', '변실금', '잦은 설사', '변비', '변의 느끼지 못함', '기타'], exclusive: '양호', detailOption: '기타', heading: '배변기능' },
  { key: 'eating', group: '라. 일상생활기능', label: '식사하기', multiple: false, options: ADL, heading: '식사하기' },
  { key: 'washing', group: '라. 일상생활기능', label: '세수하기', multiple: false, options: ADL, heading: '세수하기' },
  { key: 'brushing', group: '라. 일상생활기능', label: '양치질하기(틀니관리)', multiple: false, options: ADL, heading: '양치질하기' },
  { key: 'toilet', group: '라. 일상생활기능', label: '화장실(이동변기) 사용하기', multiple: false, options: ADL, heading: '화장실' },
  { key: 'cognitive', group: '마. 인지 및 행동증상', label: '인지기능', multiple: true, options: ['양호', '기억력 저하', '단기', '장기', '지남력 저하', '시간', '장소', '사람', '판단력 저하', '이해력 저하', '주의력 저하'], exclusive: '양호', heading: '인지기능' },
  { key: 'behavior', group: '마. 인지 및 행동증상', label: '행동증상', multiple: false, options: ['없음', '있음'], detailOption: '있음', heading: '행동증상' },
  { key: 'household', group: '바. 동거인', label: '동거인', multiple: true, options: ['독거', '배우자', '자녀', '며느리·사위', '형제·자매', '손자녀', '부모', '친척', '기타'], exclusive: '독거', detailOption: '기타', heading: '동거인' },
]
/** 화면 표시용. 세부 보기는 단독으로는 뜻이 불명확하다. */
export function choiceLabel(option: string): string {
  return ['단기', '장기'].includes(option) ? `기억력(${option})` : ['시간', '장소', '사람'].includes(option) ? `지남력(${option})` : option
}

export interface NeedsNarrative { key: string; label: string; hint: string }
export const NEEDS_NARRATIVES: readonly NeedsNarrative[] = [
  { key: 'body', label: '1) 신체상태', hint: '일상생활동작 수행능력과 도움이 필요한 까닭' },
  { key: 'illness', label: '2) 질병상태', hint: '과거병력, 현 진단명' },
  { key: 'mind', label: '3) 인지상태', hint: '정신상태, 감정' },
  { key: 'communication', label: '4) 의사소통', hint: '청취능력, 발음능력' },
  { key: 'diet', label: '5) 영양상태', hint: '음식섭취 패턴, 배설 양상' },
  { key: 'avoidFood', label: '5) 기피식품', hint: '종교·건강·기호로 섭취하기 어려운 식품. 없으면 없음으로 기록' },
  { key: 'family', label: '6) 가족 및 환경상태', hint: '가족상황, 거주환경, 수발부담' },
  { key: 'wish', label: '7) 주관적 욕구', hint: '수급자 또는 보호자가 희망하는 욕구' },
  { key: 'resource', label: '8) 자원이용 욕구', hint: '의료기관, 사회복지기관, 그 외 서비스 기관' },
  { key: 'summary', label: '9) 총평', hint: '종합소견(서술형)' },
]
const RISK_TEXTS = ['tool', 'result', 'basis', 'validUntil'] as const
export const ASSESSMENT_LIMIT = 200
export const SOURCE_LIMIT = 8000

export interface PatientAssessment {
  id: string; kind: AssessmentKind; date: string; assessor: string; origin: AssessmentOrigin
  choices: Record<string, string[]>; texts: Record<string, string>
  /** 붙여넣은 공단 자료 원문. 직접 작성이면 빈 글. */
  sourceText: string
}
export interface StoredPatientAssessment extends PatientAssessment { archived: boolean; writer: string }
export interface PatientAssessmentsState { patientId: string; version: number; entries: StoredPatientAssessment[] }
export type PatientAssessmentMutation = { requestId: string; patientId: string; expectedVersion: number } & ({ action: 'save'; assessment: PatientAssessment } | { action: 'archive'; id: string })
export interface PatientAssessmentResult { state: PatientAssessmentsState }

function object(v: unknown): Record<string, unknown> { if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('기초평가 형식 오류'); return v as Record<string, unknown> }
function only(v: Record<string, unknown>, allowed: readonly string[]) { if (Object.keys(v).some(k => !allowed.includes(k))) throw new Error('기초평가 입력 항목 오류') }
function version(v: unknown): number { if (!Number.isSafeInteger(v) || Number(v) < 0 || Number(v) >= 2147483647) throw new Error('기초평가 버전 오류'); return Number(v) }
function text(v: unknown, max: number, label: string): string { if (typeof v !== 'string' || v.length > max || v.includes('\0')) throw new Error(`${label} 내용을 확인하세요(최대 ${max}자).`); return v }
export function assessmentKindLabel(kind: AssessmentKind): string { return ASSESSMENT_KINDS.find(k => k.id === kind)!.label }
export function emptyAssessment(id: string, kind: AssessmentKind, date: string): PatientAssessment { return { id, kind, date, assessor: '', origin: 'center', choices: {}, texts: {}, sourceText: '' } }

export function parsePatientAssessment(value: unknown): PatientAssessment {
  const v = object(value)
  only(v, ['id', 'kind', 'date', 'assessor', 'origin', 'choices', 'texts', 'sourceText'])
  const kind = v.kind as AssessmentKind
  if (!ASSESSMENT_KINDS.some(k => k.id === kind) || (v.origin !== 'center' && v.origin !== 'nhis')) throw new Error('기초평가 종류·출처를 확인하세요.')
  if (typeof v.date !== 'string' || !isCenterDate(v.date)) throw new Error('실시일을 정확한 날짜로 입력하세요.')
  const assessor = text(v.assessor, 100, '작성자').trim()
  if (!assessor) throw new Error('작성자를 입력하세요.')
  const rawChoices = object(v.choices), rawTexts = object(v.texts), choices: Record<string, string[]> = {}, texts: Record<string, string> = {}
  const fields = kind === 'needs' ? NEEDS_CHOICES : []
  only(rawChoices, fields.map(f => f.key))
  for (const f of fields) {
    const picked = rawChoices[f.key]
    if (picked === undefined) continue
    if (!Array.isArray(picked) || picked.some(o => !f.options.includes(o)) || new Set(picked).size !== picked.length || (!f.multiple && picked.length > 1) || (f.exclusive && picked.includes(f.exclusive) && picked.length > 1)) throw new Error(`${f.label} 선택을 확인하세요.`)
    if (picked.length) choices[f.key] = f.options.filter(o => picked.includes(o))
  }
  const textKeys = kind === 'needs' ? [...NEEDS_CHOICES.filter(f => f.detailOption).map(f => f.key), ...NEEDS_NARRATIVES.map(n => n.key)] : [...RISK_TEXTS]
  only(rawTexts, textKeys)
  for (const key of textKeys) { const t = rawTexts[key]; if (t === undefined) continue; const s = text(t, 2000, '기초평가').trim(); if (s) texts[key] = s }
  if (kind !== 'needs') {
    if (!texts.tool || !texts.result) throw new Error('평가도구와 평가결과를 입력하세요.')
    if (texts.validUntil && (kind !== 'cognition' || texts.tool !== DEMENTIA_EVIDENCE || !isCenterDate(texts.validUntil) || texts.validUntil < v.date)) throw new Error('확인자료 유효기간을 확인하세요.')
  } else if (!Object.keys(choices).length && !Object.keys(texts).length) throw new Error('욕구조사 내용을 하나 이상 입력하세요.')
  return { id: assignmentId(v.id), kind, date: v.date, assessor, origin: v.origin, choices, texts, sourceText: text(v.sourceText, SOURCE_LIMIT, '공단 자료 원문') }
}
export function parsePatientAssessmentsState(value: unknown): PatientAssessmentsState {
  const v = object(value); only(v, ['patientId', 'version', 'entries'])
  if (!Array.isArray(v.entries) || v.entries.length > ASSESSMENT_LIMIT) throw new Error('기초평가 전체를 조회하지 못했습니다.')
  const entries = v.entries.map(raw => {
    const { archived, writer, ...fields } = object(raw)
    if (typeof archived !== 'boolean' || typeof writer !== 'string' || !writer) throw new Error('기초평가 저장 상태 오류')
    return { ...parsePatientAssessment(fields), archived, writer }
  }), n = version(v.version)
  if (new Set(entries.map(e => e.id)).size !== entries.length || (n === 0 && entries.length)) throw new Error('기초평가 연결 상태 오류')
  return { patientId: assignmentId(v.patientId), version: n, entries }
}
export function parsePatientAssessmentMutation(value: unknown): PatientAssessmentMutation {
  const v = object(value)
  only(v, ['requestId', 'patientId', 'expectedVersion', 'action', v.action === 'save' ? 'assessment' : 'id'])
  const base = { requestId: assignmentId(v.requestId), patientId: assignmentId(v.patientId), expectedVersion: version(v.expectedVersion) }
  if (v.action === 'save') return { ...base, action: 'save', assessment: parsePatientAssessment(v.assessment) }
  if (v.action === 'archive') return { ...base, action: 'archive', id: assignmentId(v.id) }
  throw new Error('기초평가 처리 구분 오류')
}
export function checkedPatientAssessmentResult(value: unknown, mutation: PatientAssessmentMutation): PatientAssessmentResult {
  const state = parsePatientAssessmentsState(object(value).state)
  const id = mutation.action === 'save' ? mutation.assessment.id : mutation.id, entry = state.entries.find(e => e.id === id)
  if (state.patientId !== mutation.patientId || state.version !== mutation.expectedVersion + 1 || !entry || entry.archived !== (mutation.action === 'archive')) throw new Error('기초평가 저장 응답 불일치 · 같은 요청으로 다시 시도하세요.')
  if (mutation.action === 'save') { const { archived: _a, writer: _w, ...fields } = entry; if (JSON.stringify(fields) !== JSON.stringify(mutation.assessment)) throw new Error('기초평가 저장 내용 불일치') }
  return { state }
}

/** 아직 비어 있는 항목 이름. 비어 있어도 저장은 할 수 있다. */
export function assessmentGaps(a: PatientAssessment): string[] {
  if (a.kind !== 'needs') return []
  return [
    ...NEEDS_CHOICES.filter(f => !a.choices[f.key]?.length || (f.detailOption && a.choices[f.key].includes(f.detailOption) && !a.texts[f.key])).map(f => f.label),
    ...NEEDS_NARRATIVES.filter(n => !a.texts[n.key]).map(n => `${n.label} 서술`),
  ]
}
export interface AssessmentCoverage { kind: AssessmentKind; label: string; period: string; state: 'none' | 'partial' | 'recorded'; latest: StoredPatientAssessment | null }
/** 오늘이 속한 연도/반기에 기록이 있는지. 회계연도 1~12월, 반기는 1~6월·7~12월. */
export function assessmentCoverage(entries: StoredPatientAssessment[], today: string): AssessmentCoverage[] {
  const year = today.slice(0, 4), first = today.slice(5, 7) <= '06'
  return ASSESSMENT_KINDS.map(({ id: kind, label, cycle }) => {
    const [from, to, period] = cycle === 'year' ? [`${year}-01-01`, `${year}-12-31`, `${year}년`] : first ? [`${year}-01-01`, `${year}-06-30`, `${year}년 상반기`] : [`${year}-07-01`, `${year}-12-31`, `${year}년 하반기`]
    const done = entries.filter(e => !e.archived && e.kind === kind && e.date <= today).sort((a, b) => b.date.localeCompare(a.date))
    const current = done.filter(e => e.date >= from && e.date <= to || Boolean(e.texts.validUntil) && e.texts.validUntil >= from)
    const complete = current.find(e => !assessmentGaps(e).length)
    return { kind, label, period, state: complete ? 'recorded' : current.length ? 'partial' : 'none', latest: complete ?? current[0] ?? done[0] ?? null }
  })
}

// ── 공단 화면에서 복사한 글 읽기 ──────────────────────────────────────────────
const MARK = '(?:[■☑✓✔√▣☒●]|\\[\\s*[√✓✔vVxX■●]\\s*\\])', EMPTY_MARK = '(?:[□☐○]|\\[\\s*\\])'
function escape(s: string) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }
/** 띄어쓰기·줄바꿈이 달라도 찾도록 글자 사이 공백을 허용한다. */
function loose(s: string) { return [...s.replace(/\s/g, '')].map(escape).join('\\s*') }
function bracket(s: string): string {
  const open = /^\s*[(（]/.exec(s); if (!open) return ''
  let depth = 1, out = ''
  for (const c of s.slice(open[0].length)) {
    if (c === '(' || c === '（') depth++
    if (c === ')' || c === '）') depth--
    if (!depth) return out.replace(/\s+/g, ' ').trim().slice(0, 2000)
    out += c
  }
  return ''
}
function readDate(s: string): string {
  const m = /((?:19|20|21)\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/.exec(s)
  const date = m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''
  return date && isCenterDate(date) ? date : ''
}
export interface NhisNeedsReading { date: string; choices: Record<string, string[]>; texts: Record<string, string>; found: string[]; missing: string[]; warnings: string[] }
/** 표시(■ ☑ √ [v])가 붙은 보기 또는 "항목: 값" 형태만 옮긴다. 애매하면 비워 두고 알린다. */
export function readNhisNeeds(source: string, patientName = ''): NhisNeedsReading {
  const all = source.normalize('NFC').replace(/\r\n?/g, '\n')
  const end = new RegExp(loose('심신상태 및 환경변화')).exec(all), body = end ? all.slice(0, end.index) : all
  const headings = NEEDS_CHOICES.flatMap(f => [...body.matchAll(new RegExp(loose(f.heading), 'g'))].map(m => ({ key: f.key, start: m.index, end: m.index + m[0].length }))).sort((a, b) => a.start - b.start)
  const choices: Record<string, string[]> = {}, texts: Record<string, string> = {}, warnings: string[] = []
  for (const f of NEEDS_CHOICES) {
    for (const [i, h] of headings.entries()) {
      if (h.key !== f.key) continue
      const region = body.slice(h.end, headings[i + 1]?.start ?? body.length)
      let picked: string[] = [], detail = ''
      const take = (option: string, after: string) => { picked.push(option); if (option === f.detailOption) detail = bracket(after) }
      if (new RegExp(`${MARK}|${EMPTY_MARK}`).test(region)) {
        for (const option of f.options) { const m = new RegExp(`${MARK}\\s*${loose(option)}`).exec(region); if (m) take(option, region.slice(m.index + m[0].length)) }
      } else {
        const line = region.replace(/^\s*(?:[(（][^)）\n]*[)）])?\s*(?:사용하기)?[\s:：]*/, '').split('\n')[0].trim()
        const level = f.options === ADL ? /^([0-3])\s*$/.exec(line) : null
        if (level) picked = [ADL[Number(level[1])]]
        else {
          const parts = f.multiple ? line.split(/[,/]/) : [line]
          for (const part of parts) for (const option of f.options) { const m = new RegExp(`^\\s*${loose(option)}(?=\\s*(?:[(（].*)?$)`).exec(part); if (m) take(option, part.slice(m[0].length)) }
        }
      }
      if (!picked.length) continue
      if ((!f.multiple && picked.length > 1) || (f.exclusive && picked.includes(f.exclusive) && picked.length > 1)) warnings.push(`${f.label}: 함께 고를 수 없는 표시가 있어 비워 두었습니다(${picked.join(', ')}).`)
      else { choices[f.key] = picked; if (detail) texts[f.key] = detail }
      break
    }
  }
  const label = /(?:방문\s*일시|작성\s*일자?|조사\s*일자?|실시\s*일자?)/.exec(all)
  const date = label ? readDate(all.slice(label.index, label.index + 60)) : ''
  if (!date) warnings.push('실시일을 찾지 못했습니다. 공단 화면의 날짜를 확인해 입력하세요.')
  if (patientName.trim() && !new RegExp(loose(patientName.trim())).test(all)) warnings.push(`붙여넣은 글에 ${patientName.trim()} 이름이 없습니다. 다른 수급자의 자료가 아닌지 확인하세요.`)
  return { date, choices, texts, warnings, found: NEEDS_CHOICES.filter(f => choices[f.key]).map(f => f.label), missing: NEEDS_CHOICES.filter(f => !choices[f.key]).map(f => f.label) }
}
export interface NhisRecognitionReading { grade: string; number: string; sequence: string; periodStart: string; periodEnd: string; missing: string[] }
/** 장기요양인정서·수급자 조회 화면 글에서 등급·인정번호·유효기간을 옮긴다. 값이 둘 이상이면 고르지 않는다. */
export function readNhisRecognition(source: string): NhisRecognitionReading {
  const s = source.normalize('NFC')
  const one = (values: string[]) => { const u = [...new Set(values)]; return u.length === 1 ? u[0] : '' }
  const grade = one([...s.matchAll(/(?<![\d.])([1-5])\s*등급|인지\s*지원\s*등급/g)].map(m => m[1] ? `${m[1]}등급` : '인지지원등급'))
  const id = one([...s.matchAll(/L\s*(\d{10})(?:\s*-\s*(\d{1,10}))?(?!\d)/g)].map(m => `L${m[1]}|${m[2] ?? ''}`)).split('|')
  const day = '(?:19|20|21)\\d{2}\\s*[.\\-/년]\\s*\\d{1,2}\\s*[.\\-/월]\\s*\\d{1,2}\\s*[.일]?'
  const period = one([...s.matchAll(new RegExp(`(${day})\\s*(?:~|∼|～|부터)\\s*(${day})`, 'g'))].map(m => `${readDate(m[1])}|${readDate(m[2])}`)).split('|')
  const r = { grade, number: id[0] ?? '', sequence: id[1] ?? '', periodStart: period[0] ?? '', periodEnd: period[1] ?? '' }
  const names = { grade: '등급', number: '인정번호', sequence: '확장값', periodStart: '시작일', periodEnd: '종료일' }
  return { ...r, missing: (Object.keys(names) as (keyof typeof names)[]).filter(k => !r[k]).map(k => names[k]) }
}
