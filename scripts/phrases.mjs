import fs from 'node:fs'
export const phrase=/[А-Яа-яЁё](?:[А-Яа-яЁёA-Za-z0-9 ,.!?%()·«»—–…:№₽+\-\/]*[А-Яа-яЁёA-Za-z0-9.!?%…₽])?/g
export const files=['app/Newsroom.vue','app/demo.ts',...['app/components','shared','server/utils','server/api'].flatMap(d=>fs.readdirSync(d,{recursive:true}).filter(x=>/\.(vue|ts)$/.test(x)).sort().map(x=>d+'/'+x))]
export const keys=[...new Set(files.flatMap(f=>fs.readFileSync(f,'utf8').match(phrase)||[]))].filter(k=>k.length>1&&!k.startsWith('абвг'))
