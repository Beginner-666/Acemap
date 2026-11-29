"""Refresh the local OpenAlex taxonomy used by the profile picker.

Run from the repository root with python -m scripts.update_taxonomy.
"""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from math import ceil

from src.api_clients import request_json
from src.constants import ROOT
from src.jsonio import write_json


BASE_URL = "https://api.openalex.org/"


def fetch_page(endpoint, page=1):
    return request_json(
        f"{BASE_URL}{endpoint}?per-page=200&page={page}",
        timeout=25, retries=2,
    )


def fetch_entities(endpoint):
    first = fetch_page(endpoint)
    page_count = ceil(first["meta"]["count"] / 200)
    with ThreadPoolExecutor(max_workers=3) as pool:
        remaining = list(pool.map(
            lambda page: fetch_page(endpoint, page), range(2, page_count + 1)))
    items = first["results"] + [item for page in remaining for item in page["results"]]
    if len({item["id"] for item in items}) != first["meta"]["count"]:
        raise ValueError(f"Incomplete or duplicated {endpoint} response")
    return items


def compact_entity(item, kind):
    result = {key: item[key] for key in
              ("id", "display_name", "domain", "field", "subfield") if key in item}
    result["kind"] = kind
    if item.get("keywords"):
        result["keywords"] = [
            keyword["display_name"] if isinstance(keyword, dict) else keyword
            for keyword in item["keywords"][:12]]
    if item.get("display_name_alternatives"):
        result["aliases"] = item["display_name_alternatives"]
    return result


def main():
    snapshot = {
        "source": "OpenAlex",
        "source_url": BASE_URL,
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
    }
    for endpoint, kind in (("fields", "field"), ("subfields", "subfield"), ("topics", "topic")):
        snapshot[endpoint] = [compact_entity(item, kind) for item in fetch_entities(endpoint)]
    # Publish one complete snapshot after all upstream requests succeed.
    write_json(ROOT / "config" / "research_taxonomy.json", snapshot)
    print("Saved", *(f"{len(snapshot[key])} {key}" for key in ("fields", "subfields", "topics")))


if __name__ == "__main__":
    main()
