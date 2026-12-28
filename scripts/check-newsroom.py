"""Run after pnpm run build:server with Playwright and Chromium installed."""

import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import tempfile
import time
import urllib.request

from playwright.sync_api import expect, sync_playwright


def check_layout(page, widths):
    for width in widths:
        page.set_viewport_size({"width": width, "height": 900})
        page.evaluate("() => document.fonts.ready")
        page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
        actual = page.evaluate("document.documentElement.scrollWidth")
        assert actual <= width, (width, actual)


def exercise(page, url, ru):
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(url + ("/?lang=ru" if ru else "/?lang=en"))

    def button(en, russian):
        return page.get_by_role("button", name=russian if ru else en, exact=True).first

    button("Posts", "Публикации").click()
    rows = page.locator(".entry:not(.thead)")
    expect(rows).to_have_count(10)
    check_layout(page, [1440, 1024, 768, 390, 360, 320])
    pager = page.locator(".post-pager")
    picker = pager.get_by_role("combobox")
    expect(picker).to_have_text("10")
    expect(pager.locator('[aria-current="page"]')).to_have_text("1")
    expect(button("Previous page", "Предыдущая страница")).to_be_disabled()
    for value in ("100", "10"):
        picker.click()
        page.get_by_role("option", name=value, exact=True).click()
        expect(picker).to_have_text(value)
        expect(rows).to_have_count(min(int(value), 23))
        if value == "100":
            expect(button("Next page", "Следующая страница")).to_be_disabled()
        assert 62 <= picker.bounding_box()["width"] <= 100
        assert picker.locator('[data-slot="value"]').evaluate("e => e.scrollWidth <= e.clientWidth")
    check_layout(page, [1440])
    assert abs(picker.bounding_box()["y"] - pager.locator(".step").first.bounding_box()["y"]) < 3
    assert pager.bounding_box()["height"] < 68
    for link in page.locator(".credits .brand-link").all():
        expect(link.locator("svg")).to_be_visible()
        expect(link.locator(".external")).to_be_visible()
        assert "↗" not in link.inner_text()
    expect(page.locator(".credits .brand-link")).to_have_count(2)
    live = rows.filter(has_text="Post 21 ").get_by_role("link",name="На сайте" if ru else "View on site")
    expect(live).to_have_attribute('href','https://example.org/news/post-21')
    expect(live).to_have_attribute('target','_blank')
    rows.filter(has_text="Post 21 ").get_by_role("button", name="Действия" if ru else "Actions", exact=True).click()
    unpublish = page.get_by_role("menuitem", name="Снять с публикации" if ru else "Unpublish", exact=True)
    expect(unpublish.locator('[data-slot="itemLeadingIcon"]')).to_be_visible()
    page.keyboard.press("Escape")
    check_layout(page, [320])
    button("Next page", "Следующая страница").click()
    expect(rows.first).to_contain_text("Post 12 ")
    button("Last page", "Последняя страница").click()
    expect(rows).to_have_count(3)
    rows.first.locator(".article").click()
    title = page.get_by_placeholder("Заголовок статьи" if ru else "Article title",exact=True)
    expect(title).to_have_value("Post 2 Sample story")
    expect(page.locator(".tiptap").first).to_contain_text("Content")
    button("Back", "Назад").click()
    expect(rows).to_have_count(10)
    page.locator(".search input").fill("post-18")
    expect(rows).to_have_count(1)
    page.locator(".search input").fill("")
    expect(rows).to_have_count(10)
    button("Grid", "Сетка").click()
    expect(page.locator(".cards .entry")).to_have_count(10)
    check_layout(page, [360, 1440])
    button("Actions", "Действия").click()
    page.get_by_text("В архив" if ru else "Archive post", exact=True).first.click()
    button("Confirm", "Подтвердить").click()
    archive, trash = [page.locator(".post-tabs button").nth(i) for i in (4, 5)]
    expect(archive).to_contain_text("1")
    archive.click()
    button("Move to trash", "В корзину").click()
    button("Confirm", "Подтвердить").click()
    expect(trash).to_contain_text("1")
    trash.click()
    button("Restore as draft", "В черновики").click()
    expect(page.locator(".shelf-row")).to_have_count(0)
    button("Settings", "Настройки").click()
    page.locator(".retention input").fill("0" if ru else "30")
    button("Save retention", "Сохранить срок").click()
    with page.expect_response(lambda r: "/api/console" in r.url) as response:
        button("Confirm", "Подтвердить").click()
    assert response.value.ok
    assert response.value.json()["projects"][0]["trashDays"] == (0 if ru else 30)
    check_layout(page, [320, 360, 1440])
    button("System", "Система").click()
    expect(page.locator(".sys .metrics")).to_be_visible()
    expect(page.locator(".sys input")).to_have_count(0)
    button("Test connection", "Проверить подключение").click()
    expect(page.locator(".sys [role=status]")).to_contain_text("Проверка пройдена" if ru else "Test passed")
    button("Scan files", "Проверить файлы").click()
    expect(page.locator(".sys .report details")).to_have_count(2)
    check_layout(page, [320, 360, 768, 1440])
    button("Overview", "Обзор").click()
    expect(page.locator(".overview")).to_be_visible()
    check_layout(page, [1440, 360, 320])
    assert not errors, errors


def check_member(browser, origin, setup, rev):
    from urllib.parse import urlencode
    email = "staff@example.org"
    invite = setup.evaluate("""async data => {
      const response = await fetch('/api/console',{method:'POST',
        headers:{'x-litavello':'console','content-type':'application/json'},body:JSON.stringify(data)})
      if(!response.ok)throw Error(response.status)
      return (await response.json()).temporaryPassword
    }""", dict(project="alpha",rev=rev,op="account",value=dict(
        name="Гор Апинян",role="author",provider="email",email=email,denied=["media"])))
    link = origin + '/?lang=en#' + urlencode(dict(invite=invite,project="alpha",email=email))
    context = browser.new_context(viewport={"width": 1440, "height": 940})
    page = context.new_page()
    page.set_default_timeout(6500)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    def button(name):
        return page.get_by_role("button", name=name, exact=True).first
    page.goto(link)
    expect(button('Generate password')).to_be_visible()
    assert '#' not in page.url
    check_layout(page,[360,390,1440])
    page.locator('input[name=newPassword]').fill('temporary')
    expect(button('Save and sign in')).to_be_disabled()
    button('Generate password').click()
    button('Show passwords').click()
    expect(page.locator('input[name=newPassword]')).to_have_attribute('type','text')
    button('Save and sign in').click()
    expect(page.locator('.person span')).to_have_text('ГА')
    page.locator('.person').click()
    expect(page.get_by_text('Personal API tokens', exact=True)).to_be_visible()
    page.locator('input[type=file][accept*="jpeg"]').last.set_input_files('public/1.jpg')
    expect(button('Remove photo')).to_be_visible()
    button('Save profile').click()
    expect(page.locator('.person img')).to_be_visible()
    page.reload()
    expect(page.locator('.person img')).to_be_visible()
    page.locator('.person').click()
    button('Remove photo').click()
    button('Save profile').click()
    expect(page.locator('.person span')).to_have_text('ГА')
    button('Posts').click()
    button('Create post').click()
    state=page.get_by_test_id('save-state')
    expect(state).to_have_text('New post')
    title=page.get_by_placeholder('Article title',exact=True)
    title.fill('News in our school')
    expect(state).to_have_text('Unsaved changes')
    title.fill('')
    expect(state).to_have_text('New post')
    title.fill('News in our school')
    social=page.locator('.previewcard').locator('..')
    field=social.locator('input').first
    expect(field).to_have_value('News in our school')
    field.fill('Manual override')
    title.fill('News in our school today')
    expect(field).to_have_value('Manual override')
    button('Restore automatic values').click()
    expect(field).to_have_value('News in our school today')
    language=page.get_by_role('combobox',name='Story language')
    language.click()
    page.get_by_role('option',name='Russian · ru').click()
    expect(language).to_contain_text('Russian')
    button('Text editor').click()
    page.locator('.tiptap').first.fill('Reading test. '*101)
    expect(page.get_by_text('2 min read',exact=True).first).to_be_visible()
    page.locator('summary').filter(has_text='AEO').first.click()
    page.locator('details').filter(has_text='AEO').first.locator('textarea').first.fill('When?')
    # Keep the submitted article stable while waiting for the server ID.
    def check_pending(route):
        if route.request.post_data_json.get("op") == "save":
            expect(state).to_have_text('Saving…')
            expect(page.locator('.editor')).to_have_attribute('inert', '')
            expect(button('Save draft')).to_be_disabled()
        route.continue_()
    page.route("**/api/console", check_pending)
    button('Save draft').click()
    row=page.locator('.entry').filter(has_text='News in our school')
    expect(row).to_have_count(1)
    page.unroute("**/api/console", check_pending)
    expect(row).to_contain_text('2 min read')
    expect(row.locator('a[target="_blank"]')).to_have_count(0)
    row.locator('.article').click()
    expect(state).to_have_text('All changes saved')
    expect(language).to_contain_text("Russian")
    page.locator('summary').filter(has_text='AEO').first.click()
    question=page.locator('details').filter(has_text='AEO').first.locator('textarea').first
    expect(question).to_have_value('When?')
    question.fill('Who?')
    expect(state).to_have_text('Unsaved changes')
    question.fill('When?')
    expect(state).to_have_text('All changes saved')
    expect(language).to_contain_text("Russian")
    assert not errors, errors
    context.close()
    replay=browser.new_page()
    replay.goto(link)
    expect(replay.get_by_text("Could not verify the invitation.",exact=True)).to_be_visible()
    expect(replay.locator('input[name=newPassword]')).to_have_count(0)
    replay.close()
    print("OK: invitation, avatar, editor, reading time and replay",flush=True)


def check(browser, origin, password):
    context = browser.new_context(viewport={"width": 1440, "height": 940})
    setup = context.new_page()
    setup.goto(origin)

    def api(op, **values):
        result = setup.evaluate("""async data => {
          const response = await fetch('/api/console', {
            method:'POST', headers:{'x-litavello':'console','content-type':'application/json'},
            body:JSON.stringify(data)
          })
          if(!response.ok) throw Error(response.status)
          return response.json()
        }""", dict(op=op, project="alpha", **values))
        return result.get("projects", [{}])[0]

    api("login", login="admin", password=password)
    db = api("reviewMode", rev=api("load")["rev"], value=False)
    for index in range(23):
        title = f"Post {index} " + ("Я" * 370 if index == 22 else "Sample story")
        db = api("save", rev=db["rev"], post=dict(
            title=title, slug=f"post-{index}", cat=db["cats"][0],
            when="2026-01-01T00:00:00.000Z", state=1 if index == 21 else 2, body="<p>Content</p>"))
    # Media near the 20 MB cap would exceed the gateway budget if sent as base64 JSON.
    uploaded = setup.evaluate("""async rev => {
      const form = new FormData()
      const sample = await (await fetch('/1.jpg')).blob()
      form.append('meta',JSON.stringify({project:'alpha',rev}))
      form.append('file',new File([sample,new Uint8Array(19000000)],'cover.jpg',{type:'image/jpeg'}))
      const response = await fetch('/api/console',{method:'POST',headers:{'x-litavello':'console'},body:form})
      if(!response.ok)throw Error(response.status)
      return (await response.json()).projects[0].files[0]
    }""", db["rev"])
    assert uploaded["mime"] == "image/webp" and uploaded["size"] < 1000000
    for ru in (False, True):
        page = context.new_page()
        exercise(page, origin, ru)
        page.close()
    check_member(browser,origin,setup,api('load')['rev'])
    setup.close()
    context.close()


def main():
    with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        origin = f"http://127.0.0.1:{port}"
        password = secrets.token_hex(32)
        projects = Path(temp) / "projects.json"
        projects.write_text(json.dumps([dict(id="alpha", name="Sample", revision=1,
                                             domain="example.org", path="/news/")]))
        root = Path.cwd()
        env = dict(PATH=os.environ["PATH"], LITA_MEDIA_MAX_SIZE_MB="20", LITA_MEDIA_AUTO_OPTIMIZE="true", LITA_WORKER="off", LITA_VALIDATE="1",
                   LITA_PROJECTS_FILE=str(projects), LITA_ADMIN=password,
                   NUXT_APP_SECRET=secrets.token_hex(32), HOST="127.0.0.1", PORT=str(port))
        server = subprocess.Popen(["node", "--import", str(root / "deploy/load.mjs"),
                                   str(root / ".output/server/index.mjs")], cwd=temp, env=env)
        try:
            for _ in range(100):
                if server.poll() is not None:
                    raise RuntimeError("Test server exited")
                try:
                    with urllib.request.urlopen(origin + "/api/ready", timeout=1):
                        break
                except OSError:
                    time.sleep(0.1)
            else:
                raise TimeoutError("Test server unavailable")
            with pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH")) as browser:
                check(browser, origin, password)
            print("OK: English and Russian, pagination, archive, restore, retention, 19 MB upload, WebP, System, storage probe, scan and layout")
        finally:
            server.terminate()
            server.wait(timeout=10)


if __name__ == "__main__":
    main()
