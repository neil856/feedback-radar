import { DataError, parseCsv, type Table } from '../detective/engine'
export { DataError }
export type SourceFile = { name: string; text: string }
export function readTable(file: SourceFile, limit = 1000): Table {
  if (new TextEncoder().encode(file.text).length > 1_000_000) throw new DataError('Each file must be below 1 MB.')
  const table = parseCsv(file)
  if (table.rows.length > limit) throw new DataError(`Use at most ${limit.toLocaleString('en-US')} rows per file.`)
  return table
}
export function columnsExist(table: Table, columns: (string | undefined)[]) {
  if (columns.filter(Boolean).some(column => !table.columns.includes(column!))) throw new DataError('Map columns that exist in the selected CSV.')
}
export function isoDay(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value) || !Number.isFinite(Date.parse(value))) return null
  const day = value.slice(0, 10), date = new Date(day + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day ? day : null
}
export function normalized(value: string) { return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ') }
