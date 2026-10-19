import { z } from 'zod'
const column = z.string().min(1).max(100)
const file = z.object({ name: z.string().min(1).max(200), text: z.string().min(1).max(1_000_000) }).strict()
export const feedbackInputSchema = z.object({ file, mapping: z.object({ text: column, id: column.optional(), date: column.optional(), rating: column.optional(), product: column.optional() }).strict(), offset: z.number().int().min(0).max(1000).default(0) }).strict()
export const experimentInputSchema = z.object({ file, mapping: z.object({ user: column, variant: column, converted: column }).strict(), control: z.string().min(1).max(120), treatment: z.string().min(1).max(120), allocation: z.number().min(.05).max(.95), randomized: z.boolean(), complete: z.boolean() }).strict()
const catalogSource = z.object({ file, mapping: z.object({ id: column, name: column, brand: column.optional(), size: column.optional(), barcode: column.optional() }).strict() }).strict()
export const catalogInputSchema = z.object({ left: catalogSource, right: catalogSource, offset: z.number().int().min(0).max(1000).default(0) }).strict()
