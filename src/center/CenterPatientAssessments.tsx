import { useEffect, useMemo, useRef, useState } from 'react'
import type { CenterPerson } from '../../shared/centerOperations'
import {
  ASSESSMENT_TOOLS, assessmentCoverage, assessmentGaps, assessmentKindLabel, choiceLabel, DEMENTIA_EVIDENCE, emptyAssessment,
  NEEDS_CHOICES, NEEDS_NARRATIVES, readNhisNeeds, SOURCE_LIMIT,
  type AssessmentKind, type NeedsChoice, type NhisNeedsReading, type PatientAssessment, type PatientAssessmentMutation, type PatientAssessmentsState,
} from '../../shared/centerPatientAssessments'
import { createDemoPatientAssessmentsRepository, serverPatientAssessmentsRepository } from './patientAssessmentsRepo'
import './assessments.css'

type Fields<T> = T extends unknown ? Omit<T, 'requestId'> : never
function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date()) }
const COVERAGE_TEXT = { none: '기록 없음', partial: '빈 항목 있음', recorded: '기록 있음' }

export function CenterPatientAssessments({ patient, preview }: { patient: CenterPerson; preview: boolean }) {
  const repo = useMemo(() => preview ? createDemoPatientAssessmentsRepository(window.localStorage) : serverPatientAssessmentsRepository, [preview])
  const [state, setState] = useState<PatientAssessmentsState | null>(null), [form, setForm] = useState<PatientAssessment | null>(null)
  const [pending, setPending] = useState<{ id: string; version: number } | null>(null), [archived, setArchived] = useState(false)
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('')
  const [paste, setPaste] = useState(''), [reading, setReading] = useState<NhisNeedsReading | null>(null)
  const epoch = useRef<object>({}), lock = useRef(false), retry = useRef<{ signature: string; id: string } | null>(null)

  useEffect(() => {
    const token = {}; epoch.current = token
    repo.inspect(patient.id).then(s => { if (epoch.current === token) setState(s) }).catch(e => { if (epoch.current === token) setError(e instanceof Error ? e.message : '조회 실패') }).finally(() => { if (epoch.current === token) setLoading(false) })
    return () => { epoch.current = {} }
  }, [repo, patient.id])
  async function reload() {
    if (lock.current) return
    const token = {}; epoch.current = token; setLoading(true); setError(''); setNotice('')
    try { const s = await repo.inspect(patient.id); if (epoch.current === token) { setState(s); retry.current = null } }
    catch (e) { if (epoch.current === token) { setState(null); setError(e instanceof Error ? e.message : '조회 실패') } }
    finally { if (epoch.current === token) setLoading(false) }
  }
  function close() { setForm(null); setPending(null); setPaste(''); setReading(null); setError(''); retry.current = null }
  async function save(fields: Fields<PatientAssessmentMutation>) {
    if (lock.current || loading) return
    const signature = JSON.stringify(fields)
    if (retry.current?.signature !== signature) retry.current = { signature, id: crypto.randomUUID() }
    lock.current = true; setBusy(true); setError(''); setNotice(''); const token = epoch.current
    try {
      const result = await repo.save({ ...fields, requestId: retry.current.id })
      if (epoch.current === token) { setState(result.state); close(); setNotice(fields.action === 'save' ? `${assessmentKindLabel(fields.assessment.kind)}를 저장했습니다. 급여계획 탭에서도 볼 수 있습니다.` : '기록을 보관했습니다.') }
    } catch (e) { if (epoch.current === token) setError(e instanceof Error ? e.message : '저장 응답 미확인 · 입력은 유지됩니다.') }
    finally { lock.current = false; if (epoch.current === token) setBusy(false) }
  }
  function start(kind: AssessmentKind) { close(); setNotice(''); setForm(emptyAssessment(crypto.randomUUID(), kind, today())) }
  function toggle(field: NeedsChoice, option: string) {
    if (!form) return
    const old = form.choices[field.key] ?? []
    const next = old.includes(option) ? old.filter(o => o !== option) : !field.multiple || option === field.exclusive ? [option] : [...old.filter(o => o !== field.exclusive), option]
    const texts = { ...form.texts }
    if (field.detailOption && !next.includes(field.detailOption)) delete texts[field.key]
    setForm({ ...form, choices: { ...form.choices, [field.key]: next }, texts })
  }
  function setText(key: string, value: string) { if (form) setForm({ ...form, texts: { ...form.texts, [key]: value } }) }
  function readPaste() {
    if (!form) return
    const r = readNhisNeeds(paste, patient.name); setReading(r)
    if (!r.found.length) return
    const texts = { ...form.texts }
    for (const f of NEEDS_CHOICES) if (r.choices[f.key]) delete texts[f.key]
    setForm({ ...form, origin: 'nhis', sourceText: paste, date: r.date || form.date, choices: { ...form.choices, ...r.choices }, texts: { ...texts, ...r.texts } })
  }

  const editing = Boolean(form || pending), entries = (state?.entries ?? []).filter(e => archived || !e.archived).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
  const memo = patient.notes['기초평가']
  return <section aria-label="수급자 기초평가">
    <h3>{patient.name} 욕구조사·기초평가</h3>
    <p>공단 욕구조사 서식(고시 별지 제24호)과 같은 항목입니다. 공단에서 작성한 내용은 붙여넣어 옮길 수 있습니다. 공단과 자동으로 주고받지는 않습니다.</p>
    {memo && <details><summary>기존 기초평가 메모</summary><p className="ca-pre">{memo}</p></details>}
    {loading && <p role="status">기초평가 조회 중…</p>}{error && <p className="cd-error" role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {state && <div className="ca-status" role="list" aria-label="이번 기간 기초평가 현황">{assessmentCoverage(state.entries, today()).map(c => <div role="listitem" key={c.kind} data-state={c.state}>
      <strong>{c.label}</strong><span>{c.period} · {COVERAGE_TEXT[c.state]}</span><small>{c.latest ? `최근 ${c.latest.date}` : '이전 기록 없음'}</small>
      <button disabled={busy || editing || loading} onClick={() => start(c.kind)}>{c.label} 작성</button>
    </div>)}</div>}
    <p className="cd-muted">욕구조사는 연 1회, 위험도·인지기능은 반기별 1회 기준으로 기록 유무만 보여 줍니다(2026 방문요양 평가 매뉴얼 15·16번). 평가 충족 판정이 아니며, 신규 수급자는 급여제공 시작일까지 실시해야 합니다.</p>

    {form && state && <form className="ca-form" onSubmit={e => { e.preventDefault(); void save({ action: 'save', patientId: patient.id, expectedVersion: state.version, assessment: form }) }}><fieldset disabled={busy}>
      <legend>{assessmentKindLabel(form.kind)}</legend>
      {form.kind === 'needs' && <div className="ca-paste">
        <label>공단 욕구조사 붙여넣기<textarea aria-label="공단 욕구조사 붙여넣기" maxLength={SOURCE_LIMIT} value={paste} placeholder="공단 화면이나 파일에서 욕구조사 부분을 복사해 붙여넣으세요." onChange={e => { setPaste(e.target.value); setReading(null) }} /></label>
        <button type="button" disabled={!paste.trim()} onClick={readPaste}>아래 서식으로 옮기기</button>
        {reading && <div role="status"><p><strong>{reading.found.length}개 항목을 옮겼습니다.</strong>{reading.found.length ? ' 공단 자료와 비교한 뒤 저장하세요. 원문도 함께 저장됩니다.' : ' 표시된 항목을 찾지 못했습니다. 아래에서 직접 선택하세요.'}</p>
          {reading.missing.length > 0 && <p>찾지 못한 항목: {reading.missing.join(', ')}</p>}{reading.warnings.map(w => <p key={w} className="ca-warning">{w}</p>)}</div>}
      </div>}
      <div className="cd-visit-fields"><label>실시일<input type="date" required value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /></label>
        <label>작성자<input required maxLength={100} value={form.assessor} placeholder="직접 만나 평가한 직원" onChange={e => setForm({ ...form, assessor: e.target.value })} /></label></div>
      {form.kind === 'needs' ? <>
        {[...new Set(NEEDS_CHOICES.map(f => f.group))].map(group => <section key={group}><h4>{group}</h4>{NEEDS_CHOICES.filter(f => f.group === group).map(f => <div role="group" aria-label={f.label} className="ca-choice" key={f.key}>
          <span>{f.label}</span><div>{f.options.map(o => <button type="button" key={o} aria-pressed={form.choices[f.key]?.includes(o) ?? false} onClick={() => toggle(f, o)}>{choiceLabel(o)}</button>)}</div>
          {f.detailOption && form.choices[f.key]?.includes(f.detailOption) && <input aria-label={`${f.label} 내용`} maxLength={2000} placeholder={`${f.detailOption} 내용`} value={form.texts[f.key] ?? ''} onChange={e => setText(f.key, e.target.value)} />}
        </div>)}</section>)}
        <section><h4>판단 근거와 총평</h4><p>선택만으로는 욕구사정으로 인정되지 않을 수 있어 항목별 상태를 글로 남깁니다.</p>{NEEDS_NARRATIVES.map(n => <label key={n.key}>{n.label}<textarea aria-label={n.label} maxLength={2000} placeholder={n.hint} value={form.texts[n.key] ?? ''} onChange={e => setText(n.key, e.target.value)} /></label>)}</section>
      </> : <div className="cd-visit-fields">
        <label>평가도구<input required list="ca-tools" maxLength={2000} value={form.texts.tool ?? ''} placeholder="목록에서 고르거나 직접 입력" onChange={e => { const texts: Record<string, string> = { ...form.texts, tool: e.target.value }; if (e.target.value !== DEMENTIA_EVIDENCE) delete texts.validUntil; setForm({ ...form, texts }) }} /></label>
        <datalist id="ca-tools">{ASSESSMENT_TOOLS[form.kind].map(t => <option key={t} value={t} />)}</datalist>
        <label>평가결과<input required maxLength={2000} value={form.texts.result ?? ''} placeholder="평가지의 총점과 위험 수준" onChange={e => setText('result', e.target.value)} /></label>
        {form.kind === 'cognition' && form.texts.tool === DEMENTIA_EVIDENCE && <label>확인자료 유효기간 종료일<input type="date" min={form.date} value={form.texts.validUntil ?? ''} onChange={e => setText('validUntil', e.target.value)} /></label>}
        <label>판단 근거·주의할 점<textarea maxLength={2000} value={form.texts.basis ?? ''} onChange={e => setText('basis', e.target.value)} /></label>
        <p>점수를 자동으로 계산하지 않습니다. 평가지 원본은 따로 보관하세요.</p>
        <label className="ca-origin"><input type="checkbox" checked={form.origin === 'nhis'} onChange={e => setForm({ ...form, origin: e.target.checked ? 'nhis' : 'center' })} />공단에 작성한 내용을 옮긴 기록</label>
      </div>}
      {error && <p className="cd-error">{error}</p>}
      <div className="cd-visit-actions"><button type="submit" className="cd-primary">{busy ? '저장 중…' : `${assessmentKindLabel(form.kind)} 저장`}</button><button type="button" onClick={close}>취소</button></div>
    </fieldset></form>}

    {pending && <div role="group" aria-label="기초평가 보관 확인"><p>이 기록을 목록에서 보관할까요? 기록은 지워지지 않습니다.</p><button disabled={busy} onClick={() => void save({ action: 'archive', patientId: patient.id, expectedVersion: pending.version, id: pending.id })}>보관 확인</button><button disabled={busy} onClick={close}>취소</button></div>}
    {state && !form && <>
      <div className="cd-visit-actions"><button disabled={loading || busy || editing} onClick={() => void reload()}>다시 조회</button><label><input type="checkbox" checked={archived} onChange={e => setArchived(e.target.checked)} /> 보관된 기록 보기</label></div>
      {!entries.length && <p>등록된 기초평가가 없습니다. 위에서 작성할 평가를 고르세요.</p>}
      {entries.map(e => { const gaps = assessmentGaps(e); return <details className="ca-entry" key={e.id}><summary>{e.date} · {assessmentKindLabel(e.kind)} · {e.assessor}{e.origin === 'nhis' ? ' · 공단 자료' : ''}{gaps.length ? ` · 빈 항목 ${gaps.length}개` : ''}{e.archived ? ' · 보관' : ''}</summary>
        <AssessmentDetail entry={e} />
        {gaps.length > 0 && <p>비어 있는 항목: {gaps.join(', ')}</p>}
        {e.sourceText && <details><summary>붙여넣은 공단 자료 원문</summary><p className="ca-pre">{e.sourceText}</p></details>}
        <p className="cd-muted">최근 저장자 {e.writer}</p>
        <div className="cd-visit-actions"><button disabled={busy || editing || e.archived} onClick={() => { const { archived: _a, writer: _w, ...fields } = e; setNotice(''); setForm(structuredClone(fields)) }}>수정</button><button disabled={busy || editing || e.archived} onClick={() => { setNotice(''); setPending({ id: e.id, version: state.version }) }}>보관</button></div>
      </details> })}
    </>}
  </section>
}

function AssessmentDetail({ entry }: { entry: PatientAssessment }) {
  const rows: [string, string][] = entry.kind === 'needs'
    ? [...NEEDS_CHOICES.filter(f => entry.choices[f.key]).map(f => [f.label, entry.choices[f.key].map(choiceLabel).join(', ') + (entry.texts[f.key] ? ` (${entry.texts[f.key]})` : '')] as [string, string]), ...NEEDS_NARRATIVES.filter(n => entry.texts[n.key]).map(n => [n.label, entry.texts[n.key]] as [string, string])]
    : ([['평가도구', entry.texts.tool], ['평가결과', entry.texts.result], ['확인자료 유효기간', entry.texts.validUntil], ['판단 근거·주의할 점', entry.texts.basis]] as [string, string | undefined][]).filter((row): row is [string, string] => Boolean(row[1]))
  return <dl className="ca-detail">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
}
