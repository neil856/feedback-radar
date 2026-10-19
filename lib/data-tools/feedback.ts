import { columnsExist, DataError, isoDay, normalized, readTable, type SourceFile } from './shared'
export const themes = ['Delivery', 'Reliability', 'Usability', 'Support', 'Billing', 'Quality', 'Positive', 'Other'] as const
export type Theme = typeof themes[number]
const keywords: Record<Theme, string[]> = {
  Delivery: ['delivery', 'shipping', 'shipment', 'courier', 'delayed', 'late'],
  Reliability: ['crash', 'crashes', 'bug', 'bugs', 'broken', 'error', 'offline', 'outage'],
  Usability: ['confusing', 'navigation', 'interface', 'login', 'sign in', 'difficult', 'search'],
  Support: ['support', 'agent', 'customer service', 'response', 'rude', 'helpdesk'],
  Billing: ['charged', 'billing', 'refund', 'payment', 'subscription', 'invoice', 'price'],
  Quality: ['quality', 'damaged', 'defective', 'material', 'durable', 'packaging'],
  Positive: ['excellent', 'love', 'great', 'amazing', 'perfect', 'helpful'], Other: [],
}
export type FeedbackInput = { file: SourceFile; mapping: { text: string; id?: string; date?: string; rating?: string; product?: string } }
export type FeedbackRow = { key: string; row: number; id: string; text: string; day: string | null; rating: number | null; product: string; themes: Theme[]; warnings: string[] }
export type FeedbackReport = ReturnType<typeof feedback>
export function feedback(input: FeedbackInput, overrides: Record<string, Theme[]> = {}) {
  const table = readTable(input.file)
  columnsExist(table, Object.values(input.mapping))
  if (!input.mapping.text) throw new DataError('Choose a feedback text column.')
  let duplicates = 0
  const rejected: { row: number; reason: string; raw: Record<string, string> }[] = []
  const rows: FeedbackRow[] = []
  const ids = new Map<string, { signature: string; key: string; conflict: boolean; raw: Record<string, string>; row: number }>()
  for (let i = 0; i < table.rows.length; i++) {
    const raw = table.rows[i], row = i + 2, text = raw[input.mapping.text], key = `R${i + 1}`
    const id = input.mapping.id ? raw[input.mapping.id] : key
    if (!text || text.length > 4000 || !id || id.length > 120) { rejected.push({ row, reason: 'Provide text (1–4,000 characters) and a non-empty ID (at most 120 characters) if mapped.', raw }); continue }
    const signature = JSON.stringify([text, input.mapping.date ? raw[input.mapping.date] : '', input.mapping.rating ? raw[input.mapping.rating] : '', input.mapping.product ? raw[input.mapping.product] : ''])
    const previous = ids.get(id)
    if (previous) {
      if (!previous.conflict && previous.signature === signature) { duplicates++; continue }
      if (!previous.conflict) {
        rejected.push({ row: previous.row, reason: 'Conflicting review ID; all conflicting records excluded.', raw: previous.raw })
        const index = rows.findIndex(item => item.key === previous.key); if (index >= 0) rows.splice(index, 1)
        previous.conflict = true
      }
      rejected.push({ row, reason: 'Conflicting review ID; all conflicting records excluded.', raw }); continue
    }
    ids.set(id, { signature, key, conflict: false, raw, row })
    const warnings: string[] = []
    const dateValue = input.mapping.date ? raw[input.mapping.date] : ''
    const day = dateValue ? isoDay(dateValue) : null
    if (dateValue && !day) warnings.push('Date excluded from trends: use YYYY-MM-DD or an ISO timestamp.')
    const ratingValue = input.mapping.rating ? raw[input.mapping.rating] : ''
    const rating = /^\d(?:\.\d+)?$/.test(ratingValue) && Number(ratingValue) >= 1 && Number(ratingValue) <= 5 ? Number(ratingValue) : null
    if (ratingValue && rating === null) warnings.push('Rating excluded: use numbers from 1 to 5.')
    const source = ` ${normalized(text)} `
    const labels = themes.filter(theme => theme !== 'Other' && keywords[theme].some(word => source.includes(` ${word} `)))
    const assigned = overrides[key]
    rows.push({ key, row, id, text, day, rating, product: input.mapping.product ? raw[input.mapping.product].slice(0, 120) : '', themes: assigned?.length && assigned.every(theme => themes.includes(theme)) ? [...new Set(assigned)] : labels.length ? [...labels] : ['Other'], warnings })
  }
  const counts = themes.map(theme => {
    const selected = rows.filter(row => row.themes.includes(theme))
    return { theme, count: selected.length, negative: selected.filter(row => row.rating !== null && row.rating <= 2).length, examples: selected.slice(0, 3).map(row => row.key) }
  }).sort((a, b) => b.negative - a.negative || b.count - a.count)
  const months = [...new Set(rows.flatMap(row => row.day ? [row.day.slice(0, 7)] : []))].sort()
  const trend = months.map(month => ({ month, count: rows.filter(row => row.day?.startsWith(month)).length, negative: rows.filter(row => row.day?.startsWith(month) && row.rating !== null && row.rating <= 2).length }))
  const rated = rows.filter(row => row.rating !== null)
  return { rows, rejected, duplicates, inputRows: table.rows.length, counts, trend, rated: rated.length, negative: rated.filter(row => row.rating! <= 2).length, averageRating: rated.length ? rated.reduce((sum, row) => sum + row.rating!, 0) / rated.length : null, warnings: ['Themes may overlap; their counts do not add up to the review total.', 'Local themes use editable English keyword labels, not a validated sentiment model. Negative means a supplied rating of 1 or 2.', ...(input.mapping.id ? [] : ['No review ID mapped: each CSV row is retained. Repeated text is not automatically removed.']), ...(rows.some(row => row.warnings.length) ? ['Some dates or ratings were excluded. Inspect individual row warnings.'] : [])] }
}
export const feedbackExample = 'review_id,date,rating,product,comment\nr1,2026-08-01,5,App,The interface is great and support was helpful\nr2,2026-08-04,2,Store,Delivery was delayed and packaging was damaged\nr3,2026-09-02,1,App,The app crashes after login\nr4,2026-09-03,2,Store,Still waiting for a refund from support\nr5,2026-09-04,4,App,Search is useful but navigation is confusing\n'
