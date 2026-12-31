import { useEffect, useMemo, useState } from 'react'
import type { CenterPerson } from '../../shared/centerOperations'
import { assessmentCoverage, choiceLabel, NEEDS_CHOICES, NEEDS_NARRATIVES, type PatientAssessmentsState } from '../../shared/centerPatientAssessments'
import { createDemoPatientAssessmentsRepository, serverPatientAssessmentsRepository } from './patientAssessmentsRepo'
import './assessments.css'

/** 급여계획을 세울 때 가장 최근 욕구조사·위험도 평가를 바로 보이게 한다. 계획을 자동으로 바꾸지 않는다. */
export function CenterNeedsSummary({ patient, preview, open }: { patient: CenterPerson; preview: boolean; open(): void }) {
  const repo = useMemo(() => preview ? createDemoPatientAssessmentsRepository(window.localStorage) : serverPatientAssessmentsRepository, [preview])
  const [state, setState] = useState<PatientAssessmentsState | null>(null), [error, setError] = useState('')
  useEffect(() => {
    let active = true
    repo.inspect(patient.id).then(s => { if (active) setState(s) }).catch(e => { if (active) setError(e instanceof Error ? e.message : '조회 실패') })
    return () => { active = false }
  }, [repo, patient.id])
  const rows = state ? assessmentCoverage(state.entries, new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date())) : []
  const needs = rows.find(r => r.kind === 'needs')?.latest
  return <section className="ca-summary" aria-label="계획에 반영할 기초평가">
    <h3>계획에 반영할 욕구조사·위험도</h3>
    {error ? <p className="cd-error" role="alert">기초평가를 조회하지 못했습니다. {error}</p> : !state ? <p role="status">기초평가 조회 중…</p> : <>
      {needs ? <dl className="ca-detail"><div><dt>욕구조사</dt><dd>{needs.date} · {needs.assessor}</dd></div>
        {['wish', 'resource', 'avoidFood', 'summary'].filter(k => needs.texts[k]).map(k => <div key={k}><dt>{NEEDS_NARRATIVES.find(n => n.key === k)!.label}</dt><dd>{needs.texts[k]}</dd></div>)}
        {['disease', 'walking', 'eating', 'toilet', 'cognitive'].filter(k => needs.choices[k]).map(k => <div key={k}><dt>{NEEDS_CHOICES.find(f => f.key === k)!.label}</dt><dd>{needs.choices[k].map(choiceLabel).join(', ')}{needs.texts[k] ? ` (${needs.texts[k]})` : ''}</dd></div>)}
      </dl> : <p>등록된 욕구조사가 없습니다.</p>}
      <dl className="ca-detail">{rows.filter(r => r.kind !== 'needs').map(r => <div key={r.kind}><dt>{r.label}</dt><dd>{r.latest ? `${r.latest.date} · ${r.latest.texts.tool} · ${r.latest.texts.result}` : '기록 없음'}{r.latest && r.state === 'none' ? ` · ${r.period} 기록 없음` : ''}</dd></div>)}</dl>
    </>}
    <button type="button" onClick={open}>욕구조사·기초평가 열기</button>
  </section>
}
