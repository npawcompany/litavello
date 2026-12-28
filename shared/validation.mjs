// Share the same trimmed, non-empty fields across interactive writes and archives.
// A second Zod .max() does not replace a previously applied shorter limit.
import { z } from 'zod'

export const slugLimit = 400
export const titleLimit = 400
export const articleTitle = z.string().trim().min(1).max(titleLimit)
export const roleName = z.string().trim().min(1).max(100)
export const shortLabel = z.string().trim().min(1).max(60)
