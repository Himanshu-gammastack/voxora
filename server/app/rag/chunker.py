
import tiktoken # type: ignore

# Initial tokenizer for chunking
encoding = tiktoken.get_encoding("cl100k_base")


def chunk_pages(
    pages: list[dict],
    chunk_size: int = 500,
    overlap: int = 100
) -> list[dict]:

    if chunk_size <= 0 or overlap < 0 or overlap >= chunk_size:
        raise ValueError("Invalid chunk size or overlap.")

    chunks = []
    chunk_index = 0

    step = chunk_size - overlap

    for page in pages:
        page_number = page["page"]
        text = page["text"].strip()

        if not text:
            continue

        # Convert page text into token IDs
        tokens = encoding.encode(text)

        # Split tokens into overlapping chunks
        for start in range(0, len(tokens), step):
            chunk_tokens = tokens[start:start + chunk_size]

            if not chunk_tokens:
                continue

            chunk_text = encoding.decode(chunk_tokens).strip()

            if chunk_text:
                chunks.append({
                    "chunk_index": chunk_index,
                    "page_number": page_number,
                    "text": chunk_text,
                    "token_count": len(chunk_tokens)
                })

                chunk_index += 1

            # Stop when we've reached the end
            if start + chunk_size >= len(tokens):
                break

    return chunks
