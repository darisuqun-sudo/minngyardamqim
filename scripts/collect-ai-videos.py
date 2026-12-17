#!/usr/bin/env python3
"""List unreviewed video candidates from fixed public YouTube channel feeds."""
import argparse
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import re
import urllib.request
import xml.etree.ElementTree as ET

CHANNELS = {
    "UCcabW7890RKJzL968QWEykA": "CS50",
    "UC_x5XG1OV2P6uZZ5FSM9Ttw": "Google for Developers",
    "UCYO_jab_esuFRV4b17AJtAw": "3Blue1Brown",
}
ATOM = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015"}
VIDEO_ID = re.compile(r"[A-Za-z0-9_-]{11}\Z")
RELEVANT = re.compile(r"\b(artificial intelligence|ai|llms?|gemini|machine learning|deep learning|neural networks?|transformers?|python|retrieval|rag|model evaluation)\b", re.I)
NOISE = re.compile(r"\b(jailbreak|exploit|malware|intrusion|attack|weapon|livestream|highlights|livestreams|giveaway|shorts)\b", re.I)
BASE_IDS = {"LPZh9BOjkQs", "JP7ITIXGpHk", "aircAruvnKk"}
LIMIT = 800_000


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def fetch(channel):
    url = f"https://www.youtube.com/feeds/videos.xml?channel_id={channel}"
    with urllib.request.build_opener(NoRedirect).open(
        urllib.request.Request(url, headers={"Accept": "application/atom+xml", "User-Agent": "AI-Ustaz-video-catalog/1.0"}),
        timeout=7,
    ) as response:
        if response.geturl() != url:
            raise ValueError("unexpected source URL")
        return response.read(LIMIT + 1)


def candidates(blob, channel, now, seen):
    if len(blob) > LIMIT or b"<!DOCTYPE" in blob.upper() or b"<!ENTITY" in blob.upper():
        raise ValueError("invalid feed size or declaration")
    feed = ET.fromstring(blob)
    if feed.tag != "{http://www.w3.org/2005/Atom}feed":
        raise ValueError("not an Atom feed")
    if feed.findtext("yt:channelId", "", ATOM) not in (channel, channel[2:]):
        raise ValueError("feed channel mismatch")
    for entry in feed.findall("a:entry", ATOM):
        vid = (entry.findtext("yt:videoId", "", ATOM) or "").strip()
        author = entry.findtext("yt:channelId", "", ATOM)
        title = " ".join(entry.findtext("a:title", "", ATOM).split())
        if author != channel or not VIDEO_ID.fullmatch(vid) or vid in seen or not (
            title and len(title) <= 160 and RELEVANT.search(title) and not NOISE.search(title)
        ):
            continue
        try:
            raw = entry.findtext("a:published", "", ATOM)
            date = datetime.fromisoformat(raw.replace("Z", "+00:00"))
            if date.tzinfo is None or not now-timedelta(days=30) <= date <= now:
                continue
        except ValueError:
            continue
        seen.add(vid)
        yield {
            "videoId": vid, "title": title, "channel": CHANNELS[channel],
            "channelId": channel, "sourceDate": date.date().isoformat(),
            "href": f"https://www.youtube.com/watch?v={vid}",
            "status": "unreviewed",
        }


def self_test():
    ch = next(iter(CHANNELS))
    now = datetime(2026, 12, 17, tzinfo=timezone.utc)
    def item(vid, title, date='2026-12-16T06:00:00Z', owner=ch):
        return f"<entry><yt:videoId>{vid}</yt:videoId><yt:channelId>{owner}</yt:channelId><title>{title}</title><published>{date}</published></entry>"
    feed = (f'<feed xmlns="{ATOM["a"]}" xmlns:yt="{ATOM["yt"]}"><yt:channelId>{ch}</yt:channelId>'
            + item("AaaBbb12345", "Machine learning model evaluation")
            + item("AaaBbb12345", "Machine learning repeated")
            + item("OooLll12345", "Neural networks", "2026-10-16T00:00:00Z")
            + item("FffUuu12345", "Gemini guide", "2027-01-01T00:00:00Z")
            + item("WwwRrr12345", "Python tutorial", owner="wrong")
            + item("NnnOoo12345", "Python livestream giveaway")
            + item("UuuNnn12345", "Campus tour") + "</feed>").encode()
    p = list(candidates(feed, ch, now, set()))
    assert [x["videoId"] for x in p] == ["AaaBbb12345"]
    assert p[0]["status"] == "unreviewed"
    assert not list(candidates(feed, ch, now, {"AaaBbb12345"}))
    for bad in (b"<html>not a feed</html>", b"<!DOCTYPE foo>" + feed, bytes(LIMIT+1)):
        try:
            list(candidates(bad, ch, now, set()))
        except ValueError:
            pass
        else:
            raise AssertionError("Invalid feed accepted")
    print("PASS: source binding, date window, deduplication, topic filters, private candidate results.")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        self_test()
        return
    now = datetime.now(timezone.utc)
    manifest = Path(__file__).resolve().parents[1] / "public/assets/ai-resources/published.json"
    seen = BASE_IDS | {v["id"] for v in json.loads(manifest.read_text())["videos"]}
    videos, errors = [], []
    for channel in CHANNELS:
        try:
            videos.extend(candidates(fetch(channel), channel, now, seen))
        except (OSError, ValueError, ET.ParseError) as exc:
            errors.append({"channel": CHANNELS[channel], "error": type(exc).__name__})
    print(json.dumps({"candidates": sorted(videos, key=lambda x:x["sourceDate"], reverse=True)[:12],
                      "sourceErrors": errors}, ensure_ascii=False))


if __name__ == '__main__':
    main()
