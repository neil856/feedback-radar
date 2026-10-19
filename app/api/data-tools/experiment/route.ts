import { experimentAI } from '@/lib/data-tools/ai'
import { experimentInputSchema } from '@/lib/data-tools/schemas'
import { DataError } from '@/lib/data-tools/shared'
import { guard, readJSON, json, errorResponse } from '@/lib/rag/http'
import { hasGemini } from '@/lib/rag/gemini'
export const maxDuration = 120
export async function POST(request: Request) {
  try {
    guard(request, 'experiment')
    const input = await readJSON(request, experimentInputSchema)
    if (!hasGemini()) return json({ error: 'Gemini is unavailable on this preview. Your local analysis and exports still work.' }, 503)
    return json(await experimentAI(input, request.signal))
  } catch (error) { if (error instanceof DataError) return json({ error: error.message }, 400); return errorResponse(error) }
}
