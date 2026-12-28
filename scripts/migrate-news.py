"""Offline conversion of Ghost JSON or WordPress WXR into reviewable draft bundles."""
import argparse
from datetime import datetime, timezone
from hashlib import sha256
from html import escape, unescape
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree as ET


def lexical(node, depth=0):
    """Convert common Ghost Lexical nodes. Unsupported cards need editorial review."""
    if depth > 60:
        raise ValueError("Lexical nesting too deep")
    kind = node.get("type")
    if kind == "text":
        text = escape(node.get("text", ""))
        for bit, tag in [(1, "strong"), (2, "em"), (4, "s"), (8, "u"), (16, "code")]:
            if int(node.get("format") or 0) & bit:
                text = f"<{tag}>{text}</{tag}>"
        return text
    if kind == "image":
        return '<img src="' + escape(node.get("src") or "") + '" alt="' + escape(node.get("alt") or "") + '">'
    if kind in ("linebreak","horizontalrule"):
        return "<br>" if kind == "linebreak" else "<hr>"
    if kind in ("html","markdown"):
        return node.get("html") or escape(node.get("markdown") or "")
    body = "".join(lexical(x,depth+1) for x in node.get("children",[]))
    if kind == "root":
        return body
    if kind in ("link","autolink"):
        return '<a href="' + escape(node.get("url") or "") + '">' + body + "</a>"
    tag = {"paragraph":"p", "quote":"blockquote","listitem":"li","list":"ol" if node.get("tag")=="ol" else "ul",
           "heading":node.get("tag") if node.get("tag") in ["h2","h3","h4"] else "h2"}.get(kind)
    if not tag:
        raise ValueError("Unsupported Ghost card")
    return f"<{tag}>{body}</{tag}>"


def ghost(data):
    root = json.loads(data)
    db = root["db"][0]["data"] if "db" in root else root.get("data", root)
    tags = {t["id"]: t["name"] for t in db.get("tags", []) if t.get("visibility") != "internal"}
    by_post = {}
    for rel in db.get("posts_tags", []):
        if rel["tag_id"] in tags:
            by_post.setdefault(rel["post_id"], []).append(tags[rel["tag_id"]])
    for p in db["posts"]:
        if p.get("type", "post") != "post" or p.get("status") == "deleted":
            continue
        body=p.get("html")
        if not body and p.get("lexical"):
            try:
                tree=p["lexical"]
                body=lexical((json.loads(tree) if isinstance(tree,str) else tree)["root"])
            except (TypeError, ValueError, AttributeError, KeyError):
                body=None
        yield dict(slug=p.get("slug"), title=p.get("title"), body=body,
                   date=p.get("published_at") or p.get("created_at"), img=p.get("feature_image"),
                   alt=p.get("feature_image_alt"), meta=p.get("meta_title"), desc=p.get("meta_description"),
                   link=p.get("url") or "/" + (p.get("slug") or "") + "/",
                   tags=by_post.get(p.get("id"), []), status=p.get("status"),
                   private=p.get("visibility", "public") != "public")


def wordpress(data):
    if re.search(r"<!\s*(?:DOCTYPE|ENTITY)", data, re.I):
        raise ValueError("WXR must not contain a DTD or entity declarations")
    root = ET.fromstring(data)
    items = root.findall("./channel/item")
    if not items:
        raise ValueError("Expected WordPress WXR items")
    def field(x, name):
        return x.findtext("{*}" + name) or ""
    assets = {field(i, "post_id"): field(i, "attachment_url") for i in items
              if field(i, "post_type") == "attachment"}
    for p in items:
        if field(p, "post_type") != "post" or field(p, "status") in ("trash", "auto-draft"):
            continue
        meta = {field(m, "meta_key"): field(m, "meta_value") for m in p.findall("{*}postmeta")}
        cats = [c.text for c in p.findall("category") if c.text and c.get("domain") == "category"]
        yield dict(slug=field(p, "post_name"), title=p.findtext("title"),
                   body=p.findtext("{http://purl.org/rss/1.0/modules/content/}encoded"),
                   date=field(p, "post_date_gmt") or field(p, "post_date"),
                   img=assets.get(meta.get("_thumbnail_id")), link=p.findtext("link"), cats=cats,
                   tags=[c.text for c in p.findall("category") if c.text and c.get("domain") == "post_tag"],
                   meta=meta.get("_yoast_wpseo_title"), desc=meta.get("_yoast_wpseo_metadesc"),
                   status=field(p, "status"), private=bool(field(p, "post_password")) or field(p, "status")=="private")


class Markup(HTMLParser):
    tags = set("p br strong em b i h1 h2 h3 h4 h5 h6 blockquote ul ol li code pre a s u hr img table thead tbody tr th td mark".split())
    def __init__(self, absolute, redirects, warnings, media):
        super().__init__()
        self.absolute, self.redirects, self.warnings, self.media = absolute, redirects, warnings, media
        self.result, self.skip = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script","style","iframe"):
            self.skip += 1
        if self.skip or tag not in self.tags:
            return
        attrs = dict(attrs)
        rendered = ""
        if tag in ("a", "img"):
            key = "href" if tag == "a" else "src"
            raw = attrs.get(key) or ""
            link = urlsplit(self.absolute(raw))
            if not raw or link.scheme != "https" or not link.hostname or link.username is not None:
                self.warnings.append("Removed unsafe or empty " + key)
                if tag == "img":
                    return
            else:
                value = link.geturl()
                if tag == "img":
                    self.media.add(value)
                    rendered += ' alt="' + escape(attrs.get("alt") or "") + '"'
                elif link.netloc == urlsplit(self.absolute("/")).netloc:
                    if link.path in self.redirects:
                        value = self.redirects[link.path] + ("?" + link.query if link.query else "") + ("#" + link.fragment if link.fragment else "")
                    else:
                        self.warnings.append("Check internal link " + link.path)
                rendered += f' {key}="{escape(value)}"'
        self.result.append("<" + {"b":"strong","i":"em"}.get(tag,tag) + rendered + ">")

    def handle_endtag(self, tag):
        if tag in ("script","style","iframe"):
            self.skip = max(0,self.skip-1)
        if not self.skip and tag in self.tags and tag not in ("br","hr","img"):
            self.result.append("</" + {"b":"strong","i":"em"}.get(tag,tag) + ">")

    def handle_data(self, text):
        if not self.skip:
            self.result.append(escape(text,quote=False))


def convert(args):
    if args.file.stat().st_size > 64_000_000:
        raise ValueError("Split exports larger than 64 MB")
    origin = urlsplit(args.origin)
    if origin.scheme!="https" or not origin.hostname or origin.username or origin.query or origin.fragment or origin.path not in ("","/"):
        raise ValueError("Expected an HTTPS origin")
    if not re.fullmatch(r"/(?:[a-z0-9-]+/)*", args.path):
        raise ValueError("Expected a site path ending in slash")
    data = args.file.read_text(encoding="utf-8-sig")
    source = list((ghost if args.source=="ghost" else wordpress)(data))
    if len(source)>1000:
        raise ValueError("Split into batches of at most 1000 articles")
    rows, problems, redirects, used, media = [], [], {}, set(), set()
    for i,p in enumerate(source):
        title, body = (p.get("title") or "").strip(), p.get("body") or ""
        if p.get("private") or not title or len(title)>400 or not body.strip():
            problems.append([i,"Skipped protected, untitled, oversized or missing HTML article"])
            continue
        slug = re.sub("[^a-z0-9]+","-",(p.get("slug") or "").lower()).strip("-")
        if not slug or len(slug)>400 or slug in used:
            slug = "import-"+sha256((str(i)+title).encode()).hexdigest()[:16]
            problems.append([i,"Assigned unique slug "+slug])
        if slug in used:
            raise ValueError("Duplicate generated slug")
        used.add(slug)
        raw_date = p.get("date")
        try:
            dt = datetime.fromisoformat(raw_date.replace("Z","+00:00"))
            dt = dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except (TypeError,ValueError,AttributeError):
            problems.append([i,"Missing publication date, using conversion date"])
            dt = datetime.now(timezone.utc)
        current = urlsplit(urljoin(args.origin,p.get("link") or "/"+slug+"/"))
        path = current.path
        if current.netloc==origin.netloc and path.startswith("/") and path!="/" and not current.query and path not in redirects:
            redirects[path] = args.path+slug
        else:
            problems.append([i,"Review original URL for "+slug])
        rows.append((i,p,title,body,slug,dt.astimezone(timezone.utc).isoformat(),current.geturl()))
    posts=[]
    for i,p,title,body,slug,when,link in rows:
        def absolute(s):
            return urljoin(link,s.replace("__GHOST_URL__",args.origin))
        warnings=[]
        parser=Markup(absolute,redirects,warnings,media)
        parser.feed(body)
        parser.close()
        cover=absolute(p["img"]) if p.get("img") else ""
        if cover and (not cover.startswith("https://") or urlsplit(cover).username is not None or not urlsplit(cover).hostname):
            warnings.append("Removed unsafe cover")
            cover=""
        if cover:
            media.add(cover)
        cat=(p.get("cats") or p.get("tags") or ["News"])[0]
        posts.append(dict(slug=slug,title=unescape(title),state=2,when=when,img=cover,
                          alt=(p.get("alt") or "")[:400],cat=cat.strip()[:60] or "News",
                          tags=[v.strip()[:60] for v in p.get("tags",[]) if v.strip()][:32],
                          meta=(p.get("meta") or "")[:400],desc=(p.get("desc") or "")[:400],
                          body="".join(parser.result)))
        problems.extend([i,w] for w in warnings)
    result=dict(format="litavello.content/1",posts=posts,media=sorted(media),
                categories=sorted({p["cat"] for p in posts}) or ["News"])
    report=dict(source=len(source),drafts=len(posts),skipped=len(source)-len(posts),remoteImages=len(media),
                review=problems,redirects=[{"from":k,"to":v,"status":301} for k,v in redirects.items() if k!=v])
    print(json.dumps(report,ensure_ascii=False))
    if args.output:
        if not posts or len(media)>500 or any(len(p["body"])>400000 for p in posts):
            raise ValueError("Review or split input before exporting")
        encoded=json.dumps(result,ensure_ascii=False).encode()
        if len(encoded)>23_000_000:
            raise ValueError("Split this batch before importing")
        with args.output.open("xb") as f:
            f.write(encoded)


if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("source",choices=["ghost","wordpress"])
    cli.add_argument("file",type=Path)
    cli.add_argument("--origin",required=True)
    cli.add_argument("--path",default="/news/")
    cli.add_argument("--output",type=Path,help="Create a new draft bundle. Omit for dry run.")
    convert(cli.parse_args())
