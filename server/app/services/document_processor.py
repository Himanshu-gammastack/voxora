
import fitz # type: ignore


def extract_pdf_text(file_content: bytes) -> dict:
    """
    Extract text from a PDF stored as bytes.
    """

    try:
        pdf = fitz.open(
            stream=file_content,
            filetype="pdf"
        )

        pages = []

        for page_number, page in enumerate(pdf, start=1):
            text = page.get_text("text")

            pages.append({
                "page": page_number,
                "text": text.strip()
            })

        pdf.close()

        full_text = "\n\n".join(
            page["text"]
            for page in pages
            if page["text"]
        )

        return {
            "page_count": len(pages),
            "character_count": len(full_text),
            "text": full_text,
            "pages": pages
        }

    except Exception as e:
        raise ValueError(f"PDF extraction failed: {str(e)}")
