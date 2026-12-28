<script setup>
import {release} from './registry'
const props=defineProps(['lang','repo'])
const home=computed(()=>props.repo||'https://github.com/npawcompany/litavello')
</script>
<template>
<footer class="credits">
 <div class="footer-row">
  <div class="wordmark">
   <img src="/logo.svg" width="114" alt="Litavello">
   <a :href="home+'/releases/tag/v'+release" target="_blank" rel="noopener noreferrer">v{{release}}</a>
  </div>
  <nav aria-label="Litavello">
   <a :href="'/project.html?lang='+lang" target="_blank" rel="noopener">
    <UIcon name="i-lucide-book-open" aria-hidden="true"/>{{lang==='ru'?'О проекте':'About'}}
   </a>
   <a :href="'/reference.html?lang='+lang" target="_blank" rel="noopener">
    <UIcon name="i-lucide-braces" aria-hidden="true"/>API
   </a>
   <a :href="home+'/tree/main/sdk'" target="_blank" rel="noopener noreferrer">
    <UIcon name="i-lucide-layers" aria-hidden="true"/>SDK
   </a>
   <a :href="home" class="brand-link" target="_blank" rel="noopener noreferrer">
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor"><path d="M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656"></path></svg>
    GitHub <UIcon name="i-lucide-arrow-up-right" class="external" aria-hidden="true"/>
   </a>
  </nav>
 </div>
 <div class="footer-row legal">
  <div class="license">
   <span>© 2026 Litavello contributors</span>
   <a :href="home+'/blob/main/LICENSE'" target="_blank" rel="noopener noreferrer">
    <UIcon name="i-lucide-scale" aria-hidden="true"/>MIT
   </a>
  </div>
  <a class="brand-link portfolio" href="https://apinyan.pro" target="_blank" rel="noopener noreferrer">
   <svg aria-hidden="true" viewBox="0 0 100 100" fill="currentColor"><path class="ribbon-a" d="M8 80 37 20H58L29 80Z"/><path class="ribbon-s" d="M65 20H94L86 37H70L64 49H81L66 80H36L44 63H57L63 51H50Z"/></svg>
   Apinyan Gor <UIcon name="i-lucide-arrow-up-right" class="external" aria-hidden="true"/>
  </a>
 </div>
</footer>
</template>
<style scoped>
.credits{background:white;border-top:var(--edge);padding:22px 4.2% 18px;color:#42434c;font-size:13px;container:footer / inline-size}
.footer-row,.wordmark,nav,.license,.credits a{display:flex;align-items:center}
.footer-row,nav,.license{flex-wrap:wrap}
.footer-row{justify-content:space-between;gap:14px}
.wordmark{gap:12px}
.wordmark img{height:auto}
.wordmark a{background:#fff3eb;color:#ae400c;border:1px solid #ffe2cb;border-radius:6px;padding:3px 7px;font:12px monospace}
nav{gap:24px;font-weight:650}
.credits a{gap:6px;white-space:nowrap;border-radius:5px}
.credits a span{font-size:16px;color:var(--sub)}
.brand-link{font-size:13px;font-weight:700;color:var(--ink)}
.brand-link svg{width:17px;height:17px}
.portfolio svg{width:25px;height:25px;color:#17233b}
.credits .external{font-size:14px;margin-left:-3px}
.legal{margin-top:17px;padding-top:14px;border-top:1px solid #efeeeb;color:#656670;font-size:12px}
.license{gap:12px}
.license a{border-left:var(--edge);padding-left:12px;border-radius:0;font-weight:650}
.credits a:hover,.credits a:hover span,.credits a:focus-visible{color:#b4380b}
.credits a:focus-visible{outline:2px solid var(--accent);outline-offset:4px}
@container footer (max-width:610px){
 .footer-row{flex-direction:column;gap:10px}
 nav{justify-content:center;gap:4px 18px}
 .credits a:not(.wordmark a){min-height:36px}
 .legal{margin-top:10px;padding-top:10px;gap:2px}
 .license{justify-content:center}
}
@container footer (max-width:345px){
 nav{display:grid;grid-template-columns:repeat(2,max-content);gap:0 26px}
}
</style>
