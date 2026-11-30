from functools import lru_cache
from sentence_transformers import SentenceTransformer


MODEL_NAME = "BAAI/bge-small-en-v1.5"

QUERY_INSTRUCTION = (
    "Represent this sentence for searching relevant passages: "
)


@lru_cache(maxsize=1)
def get_embedding_model():
    model = SentenceTransformer(MODEL_NAME)
    model.max_seq_length = 512
    return model


def generate_embeddings(texts: list[str]) -> list[list[float]]:
    """
    Generate embeddings for document passages.
    """

    if not texts:
        return []

    model = get_embedding_model()

    embeddings = model.encode(
        texts,
        normalize_embeddings=True,
        convert_to_numpy=True,
        show_progress_bar=False
    )

    return embeddings.tolist()


def generate_query_embedding(query: str) -> list[float]:
    """
    Generate an embedding for a user's search query.
    """

    model = get_embedding_model()

    instructed_query = QUERY_INSTRUCTION + query

    embedding = model.encode(
        instructed_query,
        normalize_embeddings=True,
        convert_to_numpy=True,
        show_progress_bar=False
    )

    return embedding.tolist()