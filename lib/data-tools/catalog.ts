import { columnsExist, DataError, normalized, readTable, type SourceFile } from './shared'
export type CatalogMapping = { id: string; name: string; brand?: string; size?: string; barcode?: string }
export type CatalogInput = { left: { file: SourceFile; mapping: CatalogMapping }; right: { file: SourceFile; mapping: CatalogMapping } }
export type Product = { key: string; id: string; name: string; brand: string; size: string; gtin: string | null; warnings: string[]; raw: Record<string, string> }
export type Candidate = { right: Product; score: number; basis: string; conflicts: string[] }
export function gtin(value: string): string | null {
  if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value)) return null
  let sum = 0
  for (let i = value.length - 2, weight = 3; i >= 0; i--, weight = weight === 3 ? 1 : 3) sum += Number(value[i]) * weight
  return (10 - sum % 10) % 10 === Number(value.at(-1)) ? value.padStart(14, '0') : null
}
export function canonicalSize(value: string): string {
  const text = value.toLowerCase().replace(/millilitres?|milliliters?/g, 'ml').replace(/litres?|liters?/g, 'l').replace(/kilograms?/g, 'kg').replace(/grams?/g, 'g')
  if (/\d,\d/.test(text) || /-\s*\d/.test(text)) return 'unparsed:' + normalized(value)
  const match = text.match(/(?<![\d.,])(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(ml|kg|l|g)\b/)
  if (!match) return normalized(value)
  const amount = Number(match[2]) * (match[3] === 'l' || match[3] === 'kg' ? 1000 : 1)
  const pack = Number(match[1] || text.match(/(?:pack\s*of\s*|\b)(\d+)\s*pack\b/)?.[1] || text.match(/pack\s*of\s*(\d+)/)?.[1] || 1)
  return `${pack}x${Math.round(amount * 1e6) / 1e6}${['l','ml'].includes(match[3]) ? 'ml' : 'g'}`
}
function products(source: CatalogInput['left'], side: string) {
  const table = readTable(source.file)
  columnsExist(table, Object.values(source.mapping))
  if (!source.mapping.id || !source.mapping.name || source.mapping.id === source.mapping.name) throw new DataError('Map separate product ID and product name columns in each catalog.')
  const frequencies = new Map<string, number>()
  for (const raw of table.rows) { const id = raw[source.mapping.id]; frequencies.set(id, (frequencies.get(id) || 0) + 1) }
  const rejected: { row: number; reason: string; raw: Record<string, string> }[] = []
  const result: Product[] = []
  for (let i = 0; i < table.rows.length; i++) {
    const raw = table.rows[i], id = raw[source.mapping.id], name = raw[source.mapping.name]
    if (!id || id.length > 120 || !name || name.length > 300 || (source.mapping.brand && raw[source.mapping.brand].length > 120) || (source.mapping.size && raw[source.mapping.size].length > 120) || frequencies.get(id)! > 1) { rejected.push({ row: i + 2, reason: 'Require a unique product ID (up to 120 characters) and product name (up to 300 characters). Duplicate IDs and brand/size values over 120 characters are excluded.', raw }); continue }
    const barcode = source.mapping.barcode ? raw[source.mapping.barcode] : '', parsed = barcode ? gtin(barcode) : null
    const sizeText = source.mapping.size ? raw[source.mapping.size] : ''
    const size = sizeText ? canonicalSize(sizeText) : /\d\s*(?:ml|kg|l|g)\b/i.test(name) ? canonicalSize(name) : ''
    result.push({ key: `${side}${i + 1}`, id, name, brand: source.mapping.brand ? raw[source.mapping.brand] : '', size, gtin: parsed, warnings: [...(barcode && !parsed ? ['Barcode is not a valid GTIN; ignored for exact matching.'] : []), ...(sizeText && /\d\s*(?:ml|kg|l|g)\b/i.test(name) && canonicalSize(name) !== size ? ['Product name and size column disagree.'] : [])], raw })
  }
  return { rows: result, rejected, inputRows: table.rows.length }
}
export function nameSimilarity(a: string, b: string) {
  const left = new Set(normalized(a).split(' ').filter(Boolean)), right = new Set(normalized(b).split(' ').filter(Boolean))
  if (!left.size || !right.size) return 0
  const intersection = [...left].filter(token => right.has(token)).length
  return intersection / (left.size + right.size - intersection)
}
export function catalog(input: CatalogInput) {
  const left = products(input.left, 'L'), right = products(input.right, 'R')
  const barcodeCounts = new Map<string, number>()
  for (const row of right.rows) if (row.gtin) barcodeCounts.set(row.gtin, (barcodeCounts.get(row.gtin) || 0) + 1)
  const features = new Map([...left.rows, ...right.rows].map(row => [row.key, { brand: normalized(row.brand), tokens: new Set(normalized(row.name).split(' ').filter(Boolean)) }]))
  const matches = left.rows.map(product => {
    const candidates: Candidate[] = []
    for (const other of right.rows) {
      const sameBarcode = Boolean(product.gtin && product.gtin === other.gtin)
      const l = features.get(product.key)!, r = features.get(other.key)!
      const overlap = [...l.tokens].filter(token => r.tokens.has(token)).length
      const names = overlap / Math.max(1, l.tokens.size + r.tokens.size - overlap)
      if (!sameBarcode && names === 0) continue
      const conflicts: string[] = []
      if (product.warnings.includes('Product name and size column disagree.') || other.warnings.includes('Product name and size column disagree.')) conflicts.push('Product name and size metadata disagree')
      if (product.gtin && other.gtin && product.gtin !== other.gtin) conflicts.push('Different valid GTINs')
      if (product.brand && other.brand && l.brand !== r.brand) conflicts.push('Different brands')
      if (product.size && other.size && product.size !== other.size) conflicts.push('Different size or pack count')
      const brandKnown = Boolean(product.brand && other.brand), sizeKnown = Boolean(product.size && other.size)
      const score = sameBarcode ? 1 : (.6 * names + (brandKnown && l.brand === r.brand ? .2 : 0) + (sizeKnown && product.size === other.size ? .2 : 0)) / (.6 + (brandKnown ? .2 : 0) + (sizeKnown ? .2 : 0))
      if (score < .15 && !sameBarcode) continue
      const ambiguousBarcode = sameBarcode && barcodeCounts.get(other.gtin!)! > 1
      candidates.push({ right: other, score, conflicts, basis: sameBarcode ? ambiguousBarcode ? 'Shared GTIN appears multiple times; review required' : 'Same valid GTIN; confirm metadata' : 'Name / brand / size similarity; review required' })
    }
    candidates.sort((a,b) => Number(Boolean(product.gtin && b.right.gtin === product.gtin)) - Number(Boolean(product.gtin && a.right.gtin === product.gtin)) || Number(a.conflicts.length > 0) - Number(b.conflicts.length > 0) || b.score - a.score || a.right.key.localeCompare(b.right.key))
    return { left: product, candidates: candidates.slice(0, 3) }
  })
  return { left, right, matches, candidateRows: matches.filter(row => row.candidates.length).length, warnings: ['Scores are heuristic similarities, not calibrated probabilities. Every match needs your explicit approval.', 'Known GTIN, brand or size conflicts cannot be approved. Correct the source data and rerun if those fields are wrong.', 'Only the top 3 candidate matches per source item are displayed. No candidate means no supported match was found.'] }
}
export type CatalogReport = ReturnType<typeof catalog>
export function approveMatch(report: CatalogReport, approved: Record<string, string>, leftKey: string, rightKey: string) {
  const candidate = report.matches.find(row => row.left.key === leftKey)?.candidates.find(row => row.right.key === rightKey)
  if (!candidate || candidate.conflicts.length) throw new DataError('Only a displayed candidate without known conflicts can be approved.')
  if (Object.entries(approved).some(([left, right]) => left !== leftKey && right === rightKey)) throw new DataError('This target is already approved for another source item. Resolve that match first.')
  return { ...approved, [leftKey]: rightKey }
}
export const catalogLeftExample = 'sku,name,brand,size,barcode\na1,Classic Cola 500ml,Example Drinks,500 ml,\na2,Arabica Coffee 250g,Example Roasters,250g,\na3,Milk 2 x 1L,Example Dairy,2x1l,\n'
export const catalogRightExample = 'product_id,title,brand,pack,gtin\nb1,Classic Cola 0.5L,Example Drinks,0.5 l,\nb2,Arabica Ground Coffee,Example Roasters,0.25kg,\nb3,Milk 1L,Example Dairy,1l,\n'
