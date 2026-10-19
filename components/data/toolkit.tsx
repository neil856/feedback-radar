'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, FileUp, LoaderCircle, Sparkles } from 'lucide-react'
import { readTable, type SourceFile } from '@/lib/data-tools/shared'
import { csvText } from '@/lib/pipeline/upload'
export type MappedSource = { file: SourceFile; mapping: Record<string, string> }
export type Field = { key: string; label: string; aliases: string[]; required?: boolean }
export function downloadText(name: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type })), anchor = document.createElement('a')
  anchor.href = url; anchor.download = name; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function exportCSV(name: string, columns: string[], rows: (string | number)[][]) { downloadText(name, csvText(columns, rows)) }
export function cleanMapping(mapping: Record<string, string>) { return Object.fromEntries(Object.entries(mapping).filter(([,value]) => value)) }
export function CsvMapper({ title, value, onChange, fields, example, maxRows = 1000 }: { title: string; value: MappedSource | null; onChange: (value: MappedSource) => void; fields: Field[]; example: MappedSource; maxRows?: number }) {
  const [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const generation = useRef(0)
  const table = useMemo(() => value ? readTable(value.file, maxRows) : null, [value?.file, maxRows])
  async function upload(file?: File) {
    const current = ++generation.current; setError(''); setBusy(false)
    if (!file) return
    setBusy(true)
    try {
      if (file.size > 1_000_000 || file.name.length > 200) throw Error('Choose a file below 1 MB with a filename under 200 characters.')
      const source = { name: file.name, text: await file.text() }, parsed = readTable(source, maxRows)
      if (current !== generation.current) return
      const mapping = Object.fromEntries(fields.map(field => [field.key, parsed.columns.find(column => field.aliases.includes(column.toLowerCase().replace(/[ -]/g, '_'))) || '']))
      onChange({ file: source, mapping })
    } catch (failure) { if (current === generation.current) setError(failure instanceof Error ? failure.message : 'The file could not be read.') }
    finally { if (current === generation.current) setBusy(false) }
  }
  return <section className="ds-panel p-5 md:p-6" aria-label={title}><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-medium">{title}</h2><div className="flex flex-wrap gap-2"><button className="ds-button" onClick={() => { generation.current++; setBusy(false); setError(''); onChange(example) }}>Load example</button><button className="ds-button" onClick={() => downloadText(example.file.name, example.file.text)}><Download className="size-3.5" aria-hidden /> Template CSV</button></div></div><label className="mt-4 flex flex-wrap items-center gap-3 rounded-md border border-dashed border-lime/35 bg-background p-4"><FileUp className="size-5 text-lime" aria-hidden /><span className="text-xs text-muted-foreground">CSV / TSV · 1 MB · {maxRows.toLocaleString('en-US')} rows</span><input type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values" aria-label={`Upload ${title}`} className="max-w-full text-xs file:mr-2 file:rounded file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-foreground" onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void upload(file) }} /></label>{busy && <p role="status" className="mt-3 text-xs text-muted-foreground">Reading file…</p>}{error && <p role="alert" className="mt-3 text-sm text-amber-300">{error}</p>}{table && value && <><p className="mt-4 text-xs text-lime">{value.file.name} · {table.rows.length.toLocaleString('en-US')} rows</p><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{fields.map(field => <label key={field.key} className="grid gap-2 text-xs text-muted-foreground">{field.label}{field.required ? ' *' : ' (optional)'}<select className="ds-input" value={value.mapping[field.key] || ''} onChange={event => onChange({ ...value, mapping: { ...value.mapping, [field.key]: event.target.value } })}><option value="">{field.required ? 'Choose column' : 'Not mapped'}</option>{table.columns.map(column => <option key={column} value={column}>{column}</option>)}</select></label>)}</div><details className="mt-4"><summary className="cursor-pointer text-xs text-muted-foreground">Preview first 3 source rows</summary><div className="mt-3 overflow-auto"><table className="ds-table"><thead><tr>{table.columns.map(column => <th key={column}>{column}</th>)}</tr></thead><tbody>{table.rows.slice(0,3).map((row,i) => <tr key={i}>{table.columns.map(column => <td key={column}>{row[column]}</td>)}</tr>)}</tbody></table></div></details></>}</section>
}
export function useGemini<T>() {
  const [available, setAvailable] = useState<boolean | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [result, setResult] = useState<T | null>(null)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => { const abort = new AbortController(); fetch('/api/data-tools/config', { signal: abort.signal }).then(response => response.json()).then(data => setAvailable(Boolean(data.configured))).catch(() => { if (!abort.signal.aborted) setAvailable(false) }); return () => { abort.abort(); controller.current?.abort() } }, [])
  function clear() { controller.current?.abort(); setResult(null); setError(''); setBusy(false) }
  async function send(kind: string, input: unknown) {
    controller.current?.abort(); const request = new AbortController(); controller.current = request
    setBusy(true); setError(''); setResult(null)
    try { const response = await fetch(`/api/data-tools/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal: request.signal }); const data = await response.json(); if (!response.ok) throw Error(data.error || 'Gemini could not complete this request.'); if (!request.signal.aborted) setResult(data) }
    catch (failure) { if (!request.signal.aborted) setError(failure instanceof Error ? failure.message : 'Gemini could not be reached.') }
    finally { if (!request.signal.aborted) setBusy(false) }
  }
  return { available, busy, error, result, clear, send }
}
export function GeminiButton({ available, busy, onClick, disabled = false, children }: { available: boolean | null; busy: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return <button className="ds-button ds-primary" disabled={disabled || available !== true || busy} onClick={onClick}>{busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}{busy ? 'Working with Gemini…' : children}</button>
}
export function Notice({ children, warning = false }: { children: React.ReactNode; warning?: boolean }) { return <div className={`rounded-md border p-4 text-sm leading-relaxed ${warning ? 'border-amber-300/25 bg-amber-300/5 text-amber-200' : 'border-lime/20 bg-lime/5 text-muted-foreground'}`}>{children}</div> }
export function Stat({ label, value }: { label: string; value: string | number }) { return <div className="ds-panel p-5"><p className="ds-label">{label}</p><p className="mt-3 break-words text-2xl font-medium tracking-tight">{value}</p></div> }
