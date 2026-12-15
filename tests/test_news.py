import importlib.util
import sys
from pathlib import Path
from unittest.mock import MagicMock
sys.modules["homeassistant"] = MagicMock()
sys.modules["homeassistant.helpers"] = MagicMock()
sys.modules["homeassistant.helpers.aiohttp_client"] = MagicMock()
spec = importlib.util.spec_from_file_location("news", Path(__file__).parents[1] / "custom_components/tiny_liveboard/news.py")
news = importlib.util.module_from_spec(spec)
spec.loader.exec_module(news)

def test_explicit_breaking():
    assert news.parse_feed(b"<rss><channel><item><title>Test</title><category>Breaking News</category></item></channel></rss>")[0]["breaking"]

def test_no_false_breaking():
    items = news.parse_feed(b"<rss><channel><item><title>Breaking records</title></item><item/></channel></rss>")
    assert len(items) == 1 and not items[0]["breaking"]

def test_atom():
    items = news.parse_feed(b'<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Test</title><category term="breaking"/><published>2026-01-01T00:00:00Z</published></entry></feed>')
    assert items[0]["breaking"] and items[0]["published"]

def test_expiry_and_deduplication():
    engine = news.NewsEngine(None)
    engine.items = {"DR": [{"title": "Test!", "breaking": True, "published": 1000, "received": 1000}], "TV 2": [{"title": "Test", "breaking": False, "published": 1000, "received": 1000}]}
    assert len(engine.combined(["DR", "TV 2"], 1100)) == 1
    assert engine.combined(["DR"], 1100)[0]["breaking"]
    assert not engine.combined(["DR"], 4700)[0]["breaking"]
    assert not engine.combined(["DR"], 200000)

def test_undated_never_breaking():
    engine = news.NewsEngine(None)
    engine.items = {"DR": [{"title": "Test", "breaking": True, "published": None, "received": 1000}]}
    assert not engine.combined(["DR"], 1100)[0]["breaking"]


def test_failed_source_never_breaking():
    engine = news.NewsEngine(None)
    engine.items = {"DR": [{"source": "DR", "title": "Test", "breaking": True, "published": 1000, "received": 1000}]}
    engine.status = {"DR": {"ok": False}}
    assert not engine.combined(["DR"], 1100)[0]["breaking"]

def test_distinct_unicode_headlines():
    engine = news.NewsEngine(None)
    engine.items = {"DR": [{"title": title, "breaking": False, "published": 1000, "received": 1000} for title in ["Ændring i Kalundborg", "Nyhed i Roskilde"]]}
    assert len(engine.combined(["DR"], 1100)) == 2


def test_invalid_feed_rejected():
    import pytest
    for payload in (b"<html/>", b"<rss/>"):
        with pytest.raises(ValueError):
            news.parse_feed(payload)
    assert news.parse_feed(b"<rss><channel/></rss>") == []


def test_epoch_timestamp_not_replaced_by_receipt():
    engine = news.NewsEngine(None)
    engine.items = {"DR": [{"title": "Old", "breaking": True, "published": 0, "received": 200000}]}
    assert engine.combined(["DR"], 200000) == []


def test_failed_source_without_embedded_name():
    engine = news.NewsEngine(None)
    engine.items = {"DR": [{"title": "Test", "breaking": True, "published": 1000, "received": 1000}]}
    engine.status = {"DR": {"ok": False}}
    assert not engine.combined(["DR"], 1100)[0]["breaking"]


def test_rss_with_html_content_type():
    data = b'\xef\xbb\xbf<?xml version="1.0"?><rss version="2.0"><channel><item><title>Headline</title><link>https://example.org/a</link></item></channel></rss>'
    assert news.parse_source(data, "https://example.org", "text/html")[0]["title"] == "Headline"


def test_duplicate_news_prefers_confirmed_breaking_then_newest():
    engine = news.NewsEngine(None)
    old = {"title": "Samme artikel", "published": 1000, "received": 1000, "breaking": False,
           "url": "https://example.org/a?utm_source=old", "body": "old"}
    new = {**old, "published": 1100, "received": 1100, "body": "new", "url": "https://example.org/a"}
    engine.items = {"DR": [old], "TV 2": [new]}
    assert [item["body"] for item in engine.combined(["DR", "TV 2"], 1200)] == ["new"]
    engine.items["DR"] = [{**old, "breaking": True}]
    assert engine.combined(["DR", "TV 2"], 1200)[0]["breaking"] is True
    engine.status["DR"] = {"ok": False}
    assert engine.combined(["DR", "TV 2"], 1200)[0]["body"] == "new"
