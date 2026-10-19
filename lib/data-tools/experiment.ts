import { columnsExist, DataError, readTable, type SourceFile } from './shared'
export type ExperimentInput = { file: SourceFile; mapping: { user: string; variant: string; converted: string }; control: string; treatment: string; allocation: number; randomized: boolean; complete: boolean }
export function wilson(successes: number, n: number): [number, number] | null {
  if (!n) return null
  const z = 1.959963984540054, p = successes / n, denominator = 1 + z * z / n
  const center = (p + z * z / (2 * n)) / denominator
  const half = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / denominator
  return [Math.max(0, center - half), Math.min(1, center + half)]
}
/** Upper tail of chi-square with one degree of freedom, via regularized gamma Q(1/2,x/2). */
export function chiSquareTail(statistic: number) {
  const x = statistic / 2, a = .5, logGamma = .5723649429247001
  if (x <= 0) return 1
  if (x < 1.5) {
    let term = 1 / a, sum = term
    for (let n = 1; n < 500; n++) { term *= x / (a + n); sum += term; if (Math.abs(term) < Math.abs(sum) * 1e-15) break }
    return Math.max(0, Math.min(1, 1 - sum * Math.exp(-x + a * Math.log(x) - logGamma)))
  }
  let b = x + 1 - a, c = 1e300, d = 1 / b, h = d
  for (let i = 1; i < 500; i++) { const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const delta = d * c; h *= delta; if (Math.abs(delta - 1) < 1e-15) break }
  return Math.max(0, Math.min(1, Math.exp(-x + a * Math.log(x) - logGamma) * h))
}
export function fisher(aSuccess: number, aN: number, bSuccess: number, bN: number) {
  const n = aN + bN, total = aSuccess + bSuccess
  const logFact = [0]; for (let i = 1; i <= n; i++) logFact.push(logFact[i - 1] + Math.log(i))
  const choose = (N: number, k: number) => logFact[N] - logFact[k] - logFact[N - k]
  const logP = (k: number) => choose(aN, k) + choose(bN, total - k) - choose(n, total)
  const observed = logP(aSuccess)
  let p = 0
  for (let k = Math.max(0, total - bN); k <= Math.min(total, aN); k++) { const value = logP(k); if (value <= observed + 1e-10) p += Math.exp(value) }
  return Math.min(1, p)
}
export function binomialP(k: number, n: number, probability: number) {
  const logFact = [0]; for (let i = 1; i <= n; i++) logFact.push(logFact[i - 1] + Math.log(i))
  const mass = (j: number) => logFact[n] - logFact[j] - logFact[n-j] + j * Math.log(probability) + (n-j) * Math.log1p(-probability)
  const observed = mass(k); let p = 0
  for (let j = 0; j <= n; j++) { const value = mass(j); if (value <= observed + 1e-10) p += Math.exp(value) }
  return Math.min(1, p)
}
export function experiment(input: ExperimentInput) {
  const table = readTable(input.file, 10000)
  columnsExist(table, Object.values(input.mapping))
  if (new Set(Object.values(input.mapping)).size !== 3 || Object.values(input.mapping).some(value => !value)) throw new DataError('Map separate user ID, variant and conversion columns.')
  if (!input.control || !input.treatment || input.control === input.treatment) throw new DataError('Choose two different variant labels exactly as they appear in your CSV.')
  if (!Number.isFinite(input.allocation) || input.allocation < .05 || input.allocation > .95) throw new DataError('Expected control allocation must be between 5% and 95%.')
  const users = new Map<string, { variant: string; value: number; row: number; conflict: boolean }>()
  const rejected: { row: number; reason: string }[] = []; let duplicates = 0
  for (let i = 0; i < table.rows.length; i++) {
    const raw = table.rows[i], user = raw[input.mapping.user], variant = raw[input.mapping.variant], converted = raw[input.mapping.converted]
    if (!user || user.length > 120 || ![input.control, input.treatment].includes(variant) || !['0', '1'].includes(converted)) { rejected.push({ row: i + 2, reason: 'Require user ID, one of the two selected variants and conversion 0 or 1.' }); continue }
    const old = users.get(user)
    if (old) {
      if (!old.conflict && old.variant === variant && old.value === Number(converted)) { duplicates++; continue }
      if (!old.conflict) rejected.push({ row: old.row, reason: 'Conflicting repeated user: variant or outcome differs. All conflicting observations excluded.' })
      old.conflict = true; rejected.push({ row: i + 2, reason: 'Conflicting repeated user: variant or outcome differs. All conflicting observations excluded.' }); continue
    }
    users.set(user, { variant, value: Number(converted), row: i + 2, conflict: false })
  }
  const rows = [...users.values()].filter(row => !row.conflict)
  const groups = [input.control, input.treatment].map(label => { const group = rows.filter(row => row.variant === label), successes = group.reduce((sum, row) => sum + row.value, 0); return { label, n: group.length, successes, rate: group.length ? successes / group.length : null, interval: wilson(successes, group.length) } })
  const [a, b] = groups, n = a.n + b.n
  const chi2 = n ? (a.n - n * input.allocation) ** 2 / (n * input.allocation) + (b.n - n * (1 - input.allocation)) ** 2 / (n * (1 - input.allocation)) : 0
  const smallExpected = n * Math.min(input.allocation, 1-input.allocation) < 5
  const srmMethod = smallExpected ? 'Two-sided exact binomial' : 'Chi-square (1 df)'
  const srmP = n ? smallExpected ? binomialP(a.n,n,input.allocation) : chiSquareTail(chi2) : null, srm = srmP !== null && srmP < .001
  const difference = a.rate !== null && b.rate !== null ? b.rate - a.rate : null
  const interval: [number, number] | null = difference === null || !a.interval || !b.interval ? null : [Math.max(-1, difference - Math.hypot(b.rate! - b.interval[0], a.interval[1] - a.rate!)), Math.min(1, difference + Math.hypot(b.interval[1] - b.rate!, a.rate! - a.interval[0]))]
  const p = a.n && b.n ? fisher(a.successes, a.n, b.successes, b.n) : null
  const blockers: string[] = []
  if (rejected.length) blockers.push('Invalid or conflicting observations were excluded. Correct the data before drawing a decision.')
  if (!a.n || !b.n) blockers.push('Both variants need observed users.')
  if (srm) blockers.push('Sample-ratio mismatch: investigate assignment or missing observations before trusting the result.')
  if (!input.randomized) blockers.push('Random assignment has not been confirmed. Treat differences as descriptive, not causal.')
  if (!input.complete) blockers.push('The preplanned analysis point has not been confirmed. Do not declare a winner from repeated peeking.')
  const conclusion = blockers.length ? 'Review required before a decision' : p !== null && p < .05 && interval && interval[0] > 0 ? 'Evidence of higher conversion in the treatment' : p !== null && p < .05 && interval && interval[1] < 0 ? 'Evidence of lower conversion in the treatment' : 'No conclusive conversion difference'
  return { inputRows: table.rows.length, users: rows.length, duplicates, rejected, groups, difference, relativeLift: a.rate && difference !== null ? difference / a.rate : null, interval, p, srmP, srm, srmMethod, allocation: input.allocation, blockers, conclusion, assumptions: ['One binary outcome per independent randomized user; identical repeated observations are deduplicated.', 'Two-sided Fisher exact test and 95% Newcombe difference interval using Wilson score limits; they may differ slightly at the threshold.', 'Sample-ratio mismatch threshold is p < 0.001 against the supplied planned allocation. Uses an exact binomial test if either expected count is below 5, otherwise chi-square with 1 degree of freedom.', 'Fixed-horizon, single primary metric analysis. No sequential-testing or multiple-comparison correction.'], evidence: [
    { id: 'X1', fact: `Control: ${a.successes}/${a.n} conversions; treatment: ${b.successes}/${b.n}.` },
    { id: 'X2', fact: `Absolute treatment-minus-control difference: ${difference}; 95% interval: ${JSON.stringify(interval)}; two-sided Fisher p: ${p}.` },
    { id: 'X3', fact: `Expected control allocation ${input.allocation}; SRM method ${srmMethod}; SRM p ${srmP}; SRM flagged ${srm}.` },
    { id: 'X4', fact: `${rejected.length} invalid/conflicting rows; ${duplicates} identical observations removed.` },
    { id: 'X5', fact: `Randomization confirmed by user: ${input.randomized}; preplanned endpoint confirmed: ${input.complete}. ${blockers.join(' ')} Conclusion: ${conclusion}.` },
  ] }
}
export function experimentExample() {
  return 'user_id,variant,converted\n' + ['A','B'].flatMap((group, g) => Array.from({ length: 200 }, (_, i) => `${group}-${i + 1},${group},${i < (g ? 70 : 40) ? 1 : 0}`)).join('\n') + '\n'
}
