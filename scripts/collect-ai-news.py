"""Read the three approved public sources. Emits candidates only; never publishes."""
import argparse
import concurrent.futures
import datetime as dt
import email.utils
import hashlib
import json
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

SOURCES = {
    "google": ("https://blog.google/innovation-and-ai/rss/", "blog.google"),
    "openai": ("https://openai.com/news/rss.xml", "openai.com"),
    "huggingface": ("https://huggingface.co/blog/feed.xml", "huggingface.co"),
}
LIMIT = 3_000_000

class SameFeedRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if newurl != req.full_url:
            raise ValueError("Unexpected feed redirect")
        return super().redirect_request(req, fp, code, msg, headers, newurl)

def candidates(key, data, now):
    if len(data) > LIMIT or b"<!DOCTYPE" in data.upper() or b"<!ENTITY" in data.upper():
        raise ValueError("Unsupported feed")
    root = ET.fromstring(data)
    seen = set()
    records = []
    for item in root.findall("./channel/item"):
        title = " ".join((item.findtext("title") or "").split())
        try:
            link = urllib.parse.urlsplit((item.findtext("link") or "").strip())
            when = email.utils.parsedate_to_datetime(item.findtext("pubDate") or "")
            if when.tzinfo is None:
                continue
            when = when.astimezone(dt.timezone.utc)
        except (ValueError, TypeError, OverflowError):
            continue
        if not title or len(title)>250 or not (now-dt.timedelta(hours=48)<=when<=now):
            continue
        if link.scheme!="https" or link.netloc!=SOURCES[key][1] or not link.path.strip("/"):
            continue
        if key=="huggingface" and not link.path.startswith("/blog/"):
            continue
        href=urllib.parse.urlunsplit(("https",link.netloc,link.path.rstrip("/"),"",""))
        if href in seen:
            continue
        seen.add(href)
        suffix=hashlib.sha256(href.encode()).hexdigest()[:12]
        records.append({"id":"news-"+suffix,"source":key,"title":title,"href":href,"feedDate":when.isoformat(timespec="seconds")})
    return sorted(records,key=lambda x:x["feedDate"],reverse=True)[:8]

def fetch(known):
    key,now=known
    try:
        request=urllib.request.Request(SOURCES[key][0],headers={"Accept":"application/rss+xml, application/xml, text/xml", "User-Agent":"MyAssistant-AINews/1.0"})
        with urllib.request.build_opener(SameFeedRedirect()).open(request,timeout=12) as response:
            data=response.read(LIMIT+1)
        return key,candidates(key,data,now),None
    except (OSError, ValueError, ET.ParseError) as error:
        return key,[],type(error).__name__

def self_test():
    now=dt.datetime(2026,12,17,5,tzinfo=dt.timezone.utc)
    data=b"""<rss><channel>
      <item><title>Fresh candidate</title><link>https://blog.google/innovation-and-ai/test/?x=y</link><pubDate>Wed, 16 Dec 2026 07:00:00 +0000</pubDate></item>
      <item><title>Duplicate</title><link>https://blog.google/innovation-and-ai/test</link><pubDate>Wed, 16 Dec 2026 07:00:00 +0000</pubDate></item>
      <item><title>Old</title><link>https://blog.google/old/</link><pubDate>Sun, 13 Dec 2026 07:00:00 +0000</pubDate></item>
      <item><title>Unapproved host</title><link>https://example.com/news/</link><pubDate>Wed, 16 Dec 2026 07:00:00 +0000</pubDate></item>
    </channel></rss>"""
    result=candidates("google",data,now)
    assert len(result)==1 and result[0]["href"]=="https://blog.google/innovation-and-ai/test"
    print("PASS: freshness, source verification, duplicate rejection and normalized links.")

if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("--self-test",action="store_true")
    args=cli.parse_args()
    if args.self_test:
        self_test()
    else:
        now=dt.datetime.now(dt.timezone.utc)
        with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
            output=list(pool.map(fetch,[(k,now) for k in SOURCES]))
        print(json.dumps({"candidates":[c for _,rows,_ in output for c in rows],
                          "sourceErrors":{k:e for k,_,e in output if e}},ensure_ascii=False,indent=2))
