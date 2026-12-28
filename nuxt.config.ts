const demo = process.env.LITA_DEMO==='1'
export default defineNuxtConfig({
  serverDir:demo?'demo-server':'server', compatibilityDate:'2026-01-01', ssr:false, devtools:{enabled:false},
  modules:['@nuxt/ui', ...demo?[]:['nuxt-auth-utils']],
  ui:{fonts:false,colorMode:false}, icon:{provider:'none',clientBundle:{scan:true,icons:['lucide:external-link','lucide:box','lucide:server','lucide:files','lucide:lock-keyhole','lucide:monitor','lucide:database','lucide:scan-search','lucide:globe','lucide:timer','lucide:hard-drive','lucide:activity','lucide:chart-no-axes-combined','lucide:bell','lucide:languages','lucide:workflow','lucide:rss','lucide:sparkles','lucide:calendar-days','lucide:blocks','lucide:puzzle','lucide:play','lucide:timer','lucide:git-branch','lucide:send','lucide:zap','lucide:scroll-text','lucide:chevrons-up-down','lucide:chevron-down','lucide:check','lucide:chevron-right','lucide:x','lucide:arrow-up-right','lucide:loader-circle','lucide:circle-alert','lucide:circle-check','lucide:search','lucide:chevron-left','lucide:minus','lucide:calendar','lucide:image','lucide:newspaper','lucide:tags','lucide:settings-2','lucide:braces','lucide:webhook','lucide:shield-check','lucide:history','lucide:book-open','lucide:layers','lucide:panel-left','lucide:plus','lucide:list-filter','lucide:arrow-down-wide-narrow','lucide:ellipsis','lucide:check-check']}},
  css:['~/style.css','@fontsource-variable/manrope'],
  app:{head:{title:'Litavello · Редакция',htmlAttrs:{lang:'en'},link:[{rel:'icon',href:'/bird.svg'}],meta:[{name:'robots',content:'noindex,nofollow'}]}},
  runtimeConfig:{public:{demo,defaultLanguage:'en',languages:'*',repository:'https://github.com/npawcompany/litavello'}},
  nitro:{...(demo?{prerender:{routes:['/']}}:{preset:'node-server'})},
  telemetry:false
})
