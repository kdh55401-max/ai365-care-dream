import { expect, test } from '@playwright/test'
import { bundledDemo } from './bundledDemo'
const SOURCE = `수급자 성명 가상 수급자
방문일시 2026. 12. 4.
가. 보유질환 □ 없음 ■ 있음(가상 질환)
나. 영양상태 ■ 양호 □ 불량
1) 보행상태 □ 자립보행 가능 ■ 부축해주면 보행 가능
바. 동거인 ■ 독거 □ 배우자`
test('공단 욕구조사 붙여넣기 → 확인·저장 → 급여계획 표시, 위험도·인정정보', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-31T03:00:00Z'))
  await bundledDemo(page); await page.goto('/center?demo=1')
  await page.evaluate(() => localStorage.setItem('gadream365:center-operations:demo:v1', JSON.stringify({ people: [{ id: '00000000-0000-4000-8000-000000000091', kind: 'patient', name: '가상 수급자', status: '수급중', category: '3등급', start: '2026-01-02', end: '2026-12-31', examination: '', notes: { 기초평가: '기존 메모' }, version: 1, archived: false }], visits: [], requests: {} })))
  await page.reload()
  const open = async () => { await page.getByRole('navigation', { name: '센터 업무 메뉴' }).getByRole('button', { name: '수급자관리' }).click(); await page.getByRole('button', { name: '가상 수급자', exact: true }).click(); await page.getByRole('tab', { name: '욕구조사·기초평가', exact: true }).click() }
  await open()
  const section = page.getByRole('region', { name: '수급자 기초평가', exact: true }), status = section.getByRole('list', { name: '이번 기간 기초평가 현황' }).getByRole('listitem')
  await expect(status.first()).toContainText('2026년 · 기록 없음'); await expect(status.nth(1)).toContainText('2026년 하반기 · 기록 없음')
  await section.getByRole('button', { name: '욕구조사 작성' }).click()
  await section.getByLabel('공단 욕구조사 붙여넣기').fill(SOURCE); await section.getByRole('button', { name: '아래 서식으로 옮기기' }).click()
  await expect(section).toContainText('4개 항목을 옮겼습니다.'); await expect(section.getByLabel('실시일')).toHaveValue('2026-12-04')
  await expect(section.getByRole('group', { name: '보행상태' }).getByRole('button', { name: '부축해주면 보행 가능' })).toHaveAttribute('aria-pressed', 'true')
  await expect(section.getByLabel('보유질환 내용')).toHaveValue('가상 질환')
  await section.getByRole('group', { name: '영양상태' }).getByRole('button', { name: '식욕부진' }).click()
  await expect(section.getByRole('group', { name: '영양상태' }).getByRole('button', { name: '양호' })).toHaveAttribute('aria-pressed', 'false')
  await section.getByLabel('작성자').fill('가상 사회복지사'); await section.getByLabel('7) 주관적 욕구').fill('가상 산책 희망')
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-form-${page.viewportSize()!.width}.png`, fullPage: true })
  await section.getByRole('button', { name: '욕구조사 저장' }).click()
  await expect(status.first()).toContainText('빈 항목 있음'); await expect(section.getByText(/2026-12-04 · 욕구조사 · 가상 사회복지사 · 공단 자료/)).toBeVisible()
  await section.getByRole('button', { name: '낙상위험도 평가 작성' }).click()
  await section.getByLabel('작성자').fill('가상 사회복지사'); await section.getByLabel('평가도구').fill('Morse Fall Scale'); await section.getByLabel('평가결과').fill('45점')
  await section.getByRole('button', { name: '낙상위험도 평가 저장' }).click(); await expect(status.nth(1)).toContainText('기록 있음')
  await page.reload(); await open(); await expect(status.nth(1)).toContainText('기록 있음')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.getByRole('tab', { name: '급여계획', exact: true }).click()
  const summary = page.getByRole('region', { name: '계획에 반영할 기초평가' })
  await expect(summary).toContainText('가상 산책 희망'); await expect(summary).toContainText('Morse Fall Scale · 45점')
  for (const cell of await summary.locator('dd').all()) expect((await cell.boundingBox())!.width).toBeGreaterThan(140)
  if (process.env.SHOT) await summary.screenshot({ path: `${process.env.SHOT}-plan-${page.viewportSize()!.width}.png` })
  await page.getByRole('tab', { name: '등급·인정이력', exact: true }).click(); await page.getByRole('button', { name: '인정이력 추가' }).click()
  await page.getByLabel('공단 인정정보 붙여넣기').fill('3등급 L0000000001-201 2026.01.02 ~ 2027.01.01'); await page.getByRole('button', { name: '아래 칸으로 옮기기' }).click()
  await expect(page.getByLabel('장기요양 인정번호')).toHaveValue('L0000000001'); await expect(page.getByLabel('인정기간 종료일')).toHaveValue('2027-01-01')
  await page.getByRole('button', { name: '인정이력 저장' }).click(); await expect(page.getByText('인정이력을 저장했습니다.')).toBeVisible()
})
