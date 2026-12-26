<script setup>
import {release} from './registry'
const props=defineProps(['lang','repo'])
const home=computed(()=>props.repo||'https://github.com/npawcompany/litavello')
</script>
<template>
<footer class="credits">
  <div class="line">
    <div class="brand"><img src="/logo.svg" width="114" alt="Litavello"><a :href="home+'/releases/tag/v'+release" target="_blank" rel="noopener noreferrer">v{{release}}</a></div>
    <nav aria-label="Litavello">
      <a :href="'/project.html?lang='+lang" target="_blank" rel="noopener">{{lang==='ru'?'О проекте':'About'}}</a>
      <a :href="'/reference.html?lang='+lang" target="_blank" rel="noopener">API</a>
      <a :href="home+'/tree/main/sdk'" target="_blank" rel="noopener noreferrer">SDK</a>
      <a :href="home" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
    </nav>
  </div>
  <div class="line legal"><span>© 2026 Litavello contributors · <a :href="home+'/blob/main/LICENSE'" target="_blank" rel="noopener noreferrer">MIT</a></span>
    <a href="https://apinyan.pro" target="_blank" rel="noopener noreferrer">Apinyan Gor ↗</a></div>
</footer>
</template>
<style scoped>
.credits{background:#fff;border-top:var(--edge);padding:24px 4.2% 18px;color:#35312d;font-size:13px}
.line,.brand,nav{display:flex;align-items:center;flex-wrap:wrap;gap:14px}
.line{justify-content:space-between}
nav{gap:22px;font-weight:600;background:none;width:auto;position:static;padding:0;flex-direction:row}
.brand img{height:auto}.brand a{background:#fff3eb;color:#ae400c;border:1px solid #ffe2cb;border-radius:6px;padding:3px 7px;font:12px monospace}
.legal{margin-top:18px;padding-top:14px;border-top:1px solid #eeeae6;color:#706c68;font-size:12px;gap:8px}
.credits a:hover,.credits a:focus-visible{color:#bd410e;text-decoration:underline;text-underline-offset:4px}
</style>
