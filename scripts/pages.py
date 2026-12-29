"""Build a disposable static sample for GitHub Pages. Run only in clean CI."""
import os
import re
import subprocess
import tempfile
from pathlib import Path

BASE = '/litavello/'
def change(file, old, new):
    path = Path(file)
    text = path.read_text()
    if old not in text:
        raise RuntimeError(f"Pages source changed in {file}: {old}")
    path.write_text(text.replace(old, new))

def prepare():
    change('nuxt.config.ts', 'app:{head:', f"app:{{baseURL:'{BASE}',head:")
    for app in ('app/app.vue', 'app/Newsroom.vue'):
        change(app, 'localStorage', 'sessionStorage')
    ui = 'app/Newsroom.vue'
    change(ui, "if(sessionStorage.getItem('lita:demo-session')!=='open'){store.value={local:true,providers:[]};return}",
           "sessionStorage.setItem('lita:demo-session','open')")
    change(ui, "root:true,user:'Администратор',providers:[]}", "root:true,user:'Администратор',providers:[]}\n if(!demoSnapshot){sample();return}")
    change(ui, "if(demo)sessionStorage.removeItem('lita:demo-session')",
           '''if(demo){
   for(const key of Object.keys(sessionStorage))if(key.startsWith("lita:"))sessionStorage.removeItem(key)
   sessionStorage.setItem("lita:language",ui.lang)
  }''')
    change(ui, 'i-lucide-log-out" aria-label="Выйти" @click="logout()"><span class="hidden sm:inline">Выйти',
           'i-lucide-rotate-ccw" aria-label="Сбросить демо" @click="logout()"><span class="hidden sm:inline">Сбросить демо')
    note = next(x for x in Path(ui).read_text().splitlines() if 'Закрытое демо. Изменения' in x)
    change(ui, note, '')
    change(ui, 'Закрытое демо', 'Демо')
    change(ui, '</header>', '''</header>
<div v-if="demo" style="padding:8px 4.2%;background:#fff3ea;color:#863b19;font-size:13px;display:flex;align-items:center;gap:8px"><UIcon name="i-lucide-info"/>Демо в этой вкладке. Отправка имитируется. Используйте только вымышленные данные.</div>''')
    change('i18n/en.json','  "Закрытое демо":','''  "Сбросить демо": "Reset demo",
  "Демо в этой вкладке. Отправка имитируется. Используйте только вымышленные данные.": "Tab-only demo. Delivery is simulated. Use fictional data only.",
  "Закрытое демо":''')

def finish():
    policy = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; font-src 'self' data:; frame-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'"
    for path in Path('dist').rglob('*'):
        if path.is_symlink() or path.suffix == '.map' or path.name.startswith('.env'):
            raise RuntimeError(path)
        if path.suffix not in ('.js','.html','.css'):
            continue
        text = path.read_text()
        text = re.sub(r"""(?<=["'`(])/(?=(?:logo(?:-dark)?\.svg|bird\.svg|agents/|reference\.html|project\.html|openapi(?:\.en)?\.json|file-codec\.js|contributing\.txt|document\.schema\.json|#extensions))""", BASE, text)
        if path.suffix == '.js':
            # Nuxt already resolves template image imports against app.baseURL.
            text = text.replace(BASE + 'logo.svg', '/logo.svg')
        if path.suffix == '.html':
            text = text.replace('href="/"', f'href="{BASE}"')
            if '<head>' not in text:
                text = text.replace('<meta','<head><meta',1)
            text = text.replace('<head>', f'<head><meta http-equiv="Content-Security-Policy" content="{policy}"><meta name="referrer" content="no-referrer">',1)
        path.write_text(text)
    index = Path('dist/index.html').read_text()
    assert BASE + '_nuxt/' in index and BASE + 'bird.svg' in index
    for asset in re.findall(r'(?:href|src)="(/litavello/[^"]+)"',index):
        assert (Path('dist') / asset.removeprefix(BASE)).is_file(), asset

if __name__ == '__main__':
    # Source modifications must never affect the checked-out server.
    root = Path.cwd()
    with tempfile.TemporaryDirectory() as folder:
        archive = subprocess.check_output(['git','archive','HEAD'])
        subprocess.run(['tar','-xf','-','-C',folder],input=archive,check=True)
        os.chdir(folder)
        Path('node_modules').symlink_to(root/'node_modules',target_is_directory=True)
        prepare()
        subprocess.run(['npm','run','build'],check=True)
        finish()
        import shutil
        shutil.copytree('dist',root/'pages-dist')
