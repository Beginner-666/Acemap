import json
import os
import unittest
from unittest.mock import patch

from src import server
from src.llm_rerank import (
    MAX_ABSTRACT_CHARS,
    MAX_TITLE_CHARS,
    build_rerank_messages,
    normalize_candidates,
    parse_rerank_content,
    rerank_candidates,
)


def candidates(count=4):
    return [
        {"id": index, "title": f"Paper {index}", "abstract": "abstract",
         "topics": ["nlp"], "year": 2020 + index}
        for index in range(count)
    ]


class FakeClient:
    def __init__(self, content):
        self.content = content
        self.calls = []

    def complete(self, messages, **kwargs):
        self.calls.append((messages, kwargs))
        return {"choices": [{"message": {"content": self.content}}]}


class FakeDeepSeek:
    provider = {"model": "fake-model"}

    def __init__(self, config):
        self.config = config

    def complete(self, messages, **kwargs):
        return {"choices": [{"message": {
            "content": json.dumps({"order": [2, 0, 1, 3],
                                   "reasons": {"2": "newest"}})}}]}


class RerankMessageTests(unittest.TestCase):
    def test_priority_order_is_query_then_recency_then_profile(self):
        messages = build_rerank_messages(
            "large language models",
            [{"term": "nlp", "preference": True}],
            candidates(),
        )
        system = messages[0]["content"]
        self.assertLess(system.index("Direct fit"), system.index("Publication recency"))
        self.assertLess(system.index("Publication recency"),
                        system.index("research profile"))
        payload = json.loads(messages[1]["content"])
        self.assertEqual(payload["query"], "large language models")
        self.assertEqual(payload["profile"][0]["term"], "nlp")
        self.assertEqual(len(payload["candidates"]), 4)

    def test_candidate_text_is_bounded(self):
        raw = [{
            "id": 0, "title": "t" * 900, "abstract": "a" * 1200,
            "topics": [f"topic-{index}" for index in range(12)], "year": 2024,
        }, {
            "id": 1, "title": "second", "abstract": "", "topics": [], "year": True,
        }]
        normalized = normalize_candidates(raw)
        self.assertEqual(len(normalized[0]["title"]), MAX_TITLE_CHARS)
        self.assertEqual(len(normalized[0]["abstract"]), MAX_ABSTRACT_CHARS)
        self.assertEqual(len(normalized[0]["topics"]), 8)
        self.assertIsNone(normalized[1]["year"])

    def test_profile_is_deduplicated(self):
        messages = build_rerank_messages(
            "query",
            [{"term": "NLP", "preference": True},
             {"term": "nlp", "role": True}],
            candidates(2),
        )
        payload = json.loads(messages[1]["content"])
        self.assertEqual(len(payload["profile"]), 1)
        self.assertTrue(payload["profile"][0]["preference"])


class RerankParseTests(unittest.TestCase):
    def test_complete_order_and_fenced_json(self):
        order, reasons = parse_rerank_content(
            '```json\n{"order":[3,0,2,1],"reasons":{"3":"best"}}\n```', 4)
        self.assertEqual(order, [3, 0, 2, 1])
        self.assertEqual(reasons, {"3": "best"})

    def test_missing_ids_are_filled_in_rule_order(self):
        order, _ = parse_rerank_content('{"order":[2,0]}', 4)
        self.assertEqual(order, [2, 0, 1, 3])

    def test_unknown_and_duplicate_ids_are_ignored(self):
        order, _ = parse_rerank_content('{"order":[0,0,9,1]}', 3)
        self.assertEqual(order, [0, 1, 2])

    def test_ranking_objects_are_accepted(self):
        order, _ = parse_rerank_content(
            '{"ranking":[{"id":2},{"id":0},{"id":1}]}', 3)
        self.assertEqual(order, [2, 0, 1])

    def test_too_few_valid_ids_fail(self):
        with self.assertRaises(ValueError):
            parse_rerank_content('{"order":[0]}', 16)


class RerankClientTests(unittest.TestCase):
    def test_rerank_candidates_uses_short_interactive_call(self):
        client = FakeClient('{"order":[1,0],"reasons":{}}')
        result = rerank_candidates("query", [], candidates(2), client)
        self.assertEqual(result["mode"], "llm")
        self.assertEqual(result["order"], [1, 0])
        _, kwargs = client.calls[0]
        self.assertEqual(kwargs["timeout"], 12)
        self.assertEqual(kwargs["retries"], 0)
        self.assertEqual(kwargs["max_tokens"], 1200)


class RerankEndpointTests(unittest.TestCase):
    def config(self, enabled=True):
        return {
            "schema_version": "api-config-v1",
            "providers": {
                "deepseek": {
                    "enabled": enabled,
                    "base_url": "https://example.test",
                    "api_key_env": "DEEPSEEK_API_KEY",
                    "model": "fake-model",
                    "timeout_seconds": 30,
                    "retries": 1,
                },
            },
        }

    def test_disabled_provider_degrades_without_network(self):
        with patch("src.server._api_config", return_value=self.config(False)):
            result = server._rerank_response({
                "query": "robotics", "candidates": candidates(2)})
        self.assertEqual(result["mode"], "disabled")

    def test_enabled_provider_returns_validated_order(self):
        with patch("src.server._api_config", return_value=self.config()), \
                patch.dict(os.environ, {"DEEPSEEK_API_KEY": "placeholder"}), \
                patch("src.server.DeepSeekClient", FakeDeepSeek):
            result = server._rerank_response({
                "query": "robotics", "candidates": candidates()})
        self.assertEqual(result["mode"], "llm")
        self.assertEqual(result["order"], [2, 0, 1, 3])
        self.assertEqual(result["model"], "fake-model")


if __name__ == "__main__":
    unittest.main()
