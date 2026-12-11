"""TF-IDF based text similarity helpers (local, explainable, offline)."""

from __future__ import annotations

import logging

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

logger = logging.getLogger(__name__)


def _vectorize(target: str, documents: list[str]):
    corpus = [target or "", *documents]
    vectorizer = TfidfVectorizer(
        stop_words="english",
        sublinear_tf=True,
        ngram_range=(1, 2),
        max_features=20000,
        min_df=1,
    )
    return vectorizer.fit_transform(corpus)


def similarity_scores(target: str, documents: list[str]) -> list[float]:
    """Cosine similarity of `target` against each document, range 0..1."""
    if not documents:
        return []
    if not target or not any(doc.strip() for doc in documents):
        return [0.0 for _ in documents]
    try:
        matrix = _vectorize(target, documents)
        scores = cosine_similarity(matrix[0:1], matrix[1:])[0]
        return [round(float(max(0.0, min(1.0, score))), 4) for score in scores]
    except ValueError:
        return [0.0 for _ in documents]


def similarity_score(target: str, document: str) -> float:
    return similarity_scores(target, [document])[0]
