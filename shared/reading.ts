import {plain} from './scoring'

// Derived from the rendered article, never from client-supplied metrics.
export function reading(body=''){
 const text=plain(body).replace(/&(?:#\d+|#x[\da-f]+|[a-z]+);/gi,' ')
 const wordCount=text.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[-’'][\p{L}\p{M}\p{N}]+)*/gu)?.length||0
 return {wordCount,readingMinutes:Math.ceil(wordCount/200)}
}
