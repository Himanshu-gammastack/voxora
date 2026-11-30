
import fitz
from docx import Document as DocxDocument
from io import BytesIO
import pytesseract
from PIL import Image



def extract_pdf(file_content: bytes) -> dict:
    pdf = fitz.open(
        stream=file_content,
        filetype="pdf"
    )

    pages = []

    for page_number, page in enumerate(pdf, start=1): # type: ignore

        # First attempt: native PDF text extraction
        text = page.get_text("text").strip()

        extraction_method = "native"

        # Fallback: OCR if very little text was extracted
        if len(text) < 20:

            # Render PDF page as an image at 200 DPI
            pixmap = page.get_pixmap(
                matrix=fitz.Matrix(200 / 72, 200 / 72),
                alpha=False
            )

            image_bytes = pixmap.tobytes("png")

            # Convert image bytes into a PIL image
            image = Image.open(
                BytesIO(image_bytes)
            ).convert("RGB")

            # Run Tesseract OCR
            ocr_text = pytesseract.image_to_string(
                image,
                lang="eng"
            ).strip()

            if ocr_text:
                text = ocr_text
                extraction_method = "ocr"

        pages.append({
            "page": page_number,
            "text": text,
            "extraction_method": extraction_method
        })

    page_count = len(pdf)
    pdf.close()

    methods = {
        page["extraction_method"]
        for page in pages
        if page["text"]
    }

    if methods == {"native", "ocr"}:
        overall_method = "mixed"
    elif "ocr" in methods:
        overall_method = "ocr"
    else:
        overall_method = "native"

    return {
        "pages": pages,
        "page_count": page_count,
        "extraction_method": overall_method
    }



def extract_docx(file_content: bytes) -> dict:
    document = DocxDocument(BytesIO(file_content))

    content = []

    # Extract paragraphs
    for paragraph in document.paragraphs:
        text = paragraph.text.strip()

        if text:
            content.append(text)

    # Extract table contents
    for table in document.tables:
        for row in table.rows:
            cells = [
                cell.text.strip()
                for cell in row.cells
            ]

            content.append(" | ".join(cells))

    full_text = "\n\n".join(content)

    return {
        "pages": [{
            "page": 1,
            "text": full_text
        }],
        "page_count": 1
    }


def extract_txt(file_content: bytes) -> dict:
    try:
        text = file_content.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = file_content.decode("cp1252")

    text = text.strip()

    return {
        "pages": [{
            "page": 1,
            "text": text
        }],
        "page_count": 1
    }


def extract_document_text(
    file_content: bytes,
    file_type: str
) -> dict:

    file_type = file_type.lower().lstrip(".")

    if file_type == "pdf":
        result = extract_pdf(file_content)

    elif file_type == "docx":
        result = extract_docx(file_content)

    elif file_type == "txt":
        result = extract_txt(file_content)

    else:
        raise ValueError(
            f"Unsupported document type: {file_type}"
        )

    full_text = "\n\n".join(
        page["text"]
        for page in result["pages"]
        if page["text"]
    )

    if not full_text.strip():
        raise ValueError(
            "No readable text found. "
            "The document may require OCR."
        )

    return {
        "text": full_text,
        "pages": result["pages"],
        "page_count": result["page_count"],
        "character_count": len(full_text),
        "extraction_method": result.get(
        "extraction_method",
        "native"
)
    }
