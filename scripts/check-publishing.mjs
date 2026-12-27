// Verify release boundaries offline. Exercise the actual source gate with a fake gh client.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {parse} from 'yaml'
const text=readFileSync('.github/workflows/ci.yml','utf8')
const ci=parse(text),jobs=ci.jobs
assert.deepEqual(ci.permissions,{contents:'read'})
assert.deepEqual(Object.keys(ci.on).sort(),['pull_request','push','workflow_dispatch'])
assert(!/NPM_TOKEN|pull_request_target|secrets: inherit/.test(text))
for(const [key,job] of Object.entries(jobs)){
 for(const step of job.steps){
  if(step.uses)assert.match(step.uses,/^actions\/[a-z-]+@[0-9a-f]{40}$/)
  if(step.uses?.startsWith('actions/checkout@'))assert.equal(step.with['persist-credentials'],false)
  if(step.run){
   assert(!step.run.includes('$'+'{{'), 'Pass expressions through env')
   const result=spawnSync('bash',['-n'],{input:step.run,encoding:'utf8'})
   assert.equal(result.status,0,result.stderr)
  }
  if(/secrets\./.test(JSON.stringify(step)))assert.equal(key,'dockerhub')
 }
 if(job.permissions?.['id-token']==='write')assert.equal(job.environment,'production')
 if(job.permissions?.contents==='write')assert.equal(key,'release')
}
for(const key of ['test','compose','source'])assert(!jobs[key].permissions&&!jobs[key].environment)
for(const key of ['release','github-sdk','dockerhub','npm'])assert.equal(jobs[key].environment,'production')
for(const key of ['github-sdk','dockerhub','npm']){
 assert.deepEqual(jobs[key].needs,['source','release'])
 assert.match(jobs[key].if,/needs\.source\.result == 'success'/)
 assert(jobHas(key,'cosign verify-blob'))
}
function jobHas(k,s){return jobs[k].steps.some(step=>step.run?.includes(s))}
assert(jobHas('compose','scan-release.sh'))
assert(jobHas('release','cosign sign --yes')&&jobHas('release','cosign verify --certificate-identity'))
assert(jobHas('release','cosign sign-blob'))
assert.match(jobs.source.if,/github\.repository == 'npawcompany\/litavello'/)
assert.match(jobs.source.if,/github\.ref == 'refs\/heads\/main'/)
assert.match(jobs.source.steps.find(s=>s.id==='check').env.VERSION,/inputs.version/)
assert(jobHas('github-sdk','cmp "$bundle"'))
assert(jobHas('release','--draft=false')&&jobHas('release','--dir "$checkdir"'))
const run=jobs.source.steps.find(s=>s.id==='check').run
const prelude=`gh() {
 case "$1 $2" in
  'api '*/commits/main) echo main-commit ;;
  'release view') if [[ $EXISTS == yes ]]; then echo false; else return 1; fi ;;
  'api '*/releases*) if [[ $API_ERROR == releases ]]; then return 1; fi; if [[ $EXISTS == yes ]]; then echo v1.2.3; fi ;;
  'api '*/git/matching-refs/tags/*) if [[ $API_ERROR == tags ]]; then return 1; fi; if [[ $TAG_EXISTS == yes ]]; then echo refs/tags/v1.2.3; fi ;;
  *) return 2 ;;
 esac
}
`
for(const [extra,allowed] of [
 [{},true],[{GITHUB_SHA:'outside-main'},false],[{VERSION:'bad'},false],
 [{GITHUB_REF_TYPE:'tag',GITHUB_REF_NAME:'v1.2.3'},true],
 [{GITHUB_REF_TYPE:'tag',GITHUB_REF_NAME:'v1.0.0'},false],
 [{API_ERROR:'tags'},false],[{API_ERROR:'releases'},false],
 [{EXISTS:'yes'},false],[{TAG_EXISTS:'yes'},false],
 [{GITHUB_EVENT_NAME:'workflow_dispatch',EXISTS:'yes'},true],
 [{GITHUB_EVENT_NAME:'workflow_dispatch'},false]
]){
 const env={PATH:process.env.PATH,VERSION:'1.2.3',GH_REPO:'npawcompany/litavello',GITHUB_SHA:'main-commit',GITHUB_REF_TYPE:'branch',GITHUB_EVENT_NAME:'push',GITHUB_OUTPUT:'/dev/null',EXISTS:'no',API_ERROR:'none',TAG_EXISTS:'no',...extra}
 const p=spawnSync('bash',['-c',prelude+run],{env,encoding:'utf8'})
 assert.equal(p.status===0,allowed,JSON.stringify(extra)+p.stderr)
}
console.log('OK: release source, tag and replay cases, permissions, signature verification, pins and shell syntax')
