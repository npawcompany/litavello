// Share the same trimmed, non-empty fields across interactive writes and archives.
// A second Zod .max() does not replace a previously applied shorter limit.
import { z } from 'zod'

export const slugLimit = 400
export const titleLimit = 400
// JSON Schema maxLength counts Unicode code points. Do not split surrogate pairs.
export const titleLength = value => Array.from(value).length
export const withinTitleLimit = value => value.length <= titleLimit * 2 && titleLength(value) <= titleLimit
export const articleTitle = z.string().refine(withinTitleLimit).pipe(z.string().trim().min(1))
export const roleName = z.string().trim().min(1).max(100)
export const shortLabel = z.string().trim().min(1).max(60)
