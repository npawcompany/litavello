import assert from 'node:assert/strict'
import {graphSchema,trace} from '../extensions/graph.js'
import {feedItems} from '../extensions/feed.js'
const entry='<entry><link href="https://example.org/a?utm_source=news"/><title>Новости</title><summary><![CDATA[<p>Текст</p>]]></summary></entry>'
assert.deepEqual(feedItems('<feed>'+entry+entry+'</feed>'),[{title:'Новости',summary:'Текст',date:'',link:'https://example.org/a'}])
assert.throws(()=>feedItems('<!DOCTYPE rss><rss/>'))
const nodes=['start','if','wait','telegram','log'].map(kind=>({kind,id:kind,x:0,y:0,...(kind==='if'?{field:'score',value:'80'}:kind==='wait'?{minutes:45}:{})}))
const edges=[['start','if'],['if','wait'],['wait','telegram'],['if','log','no']].map(([source,target,port='yes'])=>({source,target,port}))
const g=graphSchema.parse({nodes,edges})
assert.deepEqual(trace(g,{},80).outputs,{telegram:45})
assert.deepEqual(trace(g,{},79).outputs,{log:0})
assert.throws(()=>graphSchema.parse({nodes,edges:[...edges,{source:'wait',target:'if',port:'yes'}]}))
console.log('OK: Atom, deduplication, DTD, branches, delay, cycle')
import {nextTime,projectJSON} from '../extensions/graph.js'
import {track,report,suiteSchema} from '../extensions/suite.js'
assert.equal(nextTime('0 9 * * 1-5',new Date('2026-12-25T11:00:00Z')),Date.parse('2026-12-28T09:00:00Z'))
assert.throws(()=>nextTime('* * * * * *'))
assert.deepEqual(projectJSON('{"message":"{{title}}","meta":{"text":"{{ai}}"}}',{title:'"x"',ai:'News'}),{message:'"x"',meta:{text:'News'}})
assert.throws(()=>projectJSON('{"bad":"{{secret}}"}',{}))
const newsroom={suite:suiteSchema.parse({}),metrics:[],posts:[{id:7,title:'Draft',stage:'pending',time:1}]}
assert.equal(report(newsroom)[0].type,'review')
track(newsroom,{event:'view',channel:'website'},newsroom.posts[0])
assert.throws(()=>track(newsroom,{event:'click',channel:'nope'},newsroom.posts[0]))
assert.equal(newsroom.metrics[0].view,1)
console.log('OK: UTC cron, safe JSON fields, inbox and analytics')
