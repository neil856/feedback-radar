import { feedbackAI } from '@/lib/data-tools/ai'
import { feedbackInputSchema } from '@/lib/data-tools/schemas'
import { DataError } from '@/lib/data-tools/shared'
import { guard, readJSON, json, errorResponse } from '@/lib/rag/http'
import { hasGemini } from '@/lib/rag/gemini'
export const maxDuration = 120
export async function POST(request: Request) {
  try {
    guard(request, 'feedback')
    const input = await readJSON(request, feedbackInputSchema)
    if (!hasGemini()) return json({ error: 'Gemini is unavailable on this preview. Your local analysis and exports still work.' }, 503)
    return json(await feedbackAI(input, input.offset, request.signal))
  } catch (error) { if (error instanceof DataError) return json({ error: error.message }, 400); return errorResponse(error) }
}
