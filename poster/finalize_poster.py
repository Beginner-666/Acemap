"""Validate the exported PDF, normalize its page box, and render its preview."""
from pathlib import Path
import fitz

ROOT = Path(__file__).resolve().parent
path = ROOT / "poster_final.pdf"
doc = fitz.open(path)
assert len(doc) == 1, "Expected a single-page poster"
page = doc[0]
assert abs(page.rect.width * 25.4 / 72 - 1189) < 0.5
assert abs(page.rect.height * 25.4 / 72 - 841) < 0.5
# Chromium rounds physical CSS sizes; normalize the canvas by <0.12 mm.
page.set_mediabox(fitz.Rect(0, 0, 1189 * 72 / 25.4, 841 * 72 / 25.4))
doc.set_metadata({
    "title": "ScholarLink: Personalized Scholarly Search and Retrieval-Augmented Question Answering via Knowledge Graph Curation and Mining",
    "author": "Ningkai Wu; Zichun Lin; Yuhe Liu",
    "subject": "A0 research poster; Shanghai Jiao Tong University",
    "keywords": "ScholarLink, Acemap, ConceptNet, scholarly search, RAG",
})
data = doc.tobytes(garbage=4, deflate=True)
doc.close()
path.write_bytes(data)
with fitz.open(path) as final:
    page = final[0]
    text = page.get_text()
    for token in ["Ningkai Wu", "Zichun Lin", "Yuhe Liu", "0.8879", "0.8626", "0.3606", "1,735", "0.0253", "human review", "extractive fallback"]:
        assert token in text, token
    for token in ["Background & objectives", "Basic implementation", "Basic retrieval results", "Five-stage extension", "Experiments & ablations", "API integration", "Personalized reading", "Further", "Interactive page", "Demo", "System architecture", "Conclusion", "Code & data"]:
        assert token in text, token
    assert "Reproducible scholarly search" not in text
    assert "Source: scholarlink_paper_en.tex" not in text
    assert "References & code" not in text
    assert "Knowledge graphs" not in text
    assert "From query to evidence" not in text
    assert "+0.0078" in text
    assert "Coverage: two expanded demo queries" not in text
    assert "Graph Rerank vs. Acemap order" not in text
    page.get_pixmap(matrix=fitz.Matrix(0.65, 0.65)).save(ROOT / "poster_preview.png")
    print("Verified one-page A0 landscape PDF:", round(page.rect.width * 25.4 / 72), "x", round(page.rect.height * 25.4 / 72), "mm")
    print("Core authors, metrics and caveats verified. PDF preview rendered.")
