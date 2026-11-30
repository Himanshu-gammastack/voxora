
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from app.database.supabase import supabase
from app.services.auth import verify_supabase_token
from app.services.document_processor import extract_document_text
from app.rag.chunker import chunk_pages
from datetime import datetime, timezone
from app.services.embedding_service import generate_embeddings
from starlette.concurrency import run_in_threadpool

router = APIRouter(prefix="/documents", tags=["Documents"])

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB

ALLOWED_EXTENSIONS = {".pdf", ".txt", ".docx"}


@router.post("/upload")
async def upload_document(
    agent_id: str = Form(...),
    file: UploadFile = File(...),
    user: dict = Depends(verify_supabase_token)
):
    # 1. Validate file extension
    original_name = Path(file.filename or "").name
    extension = Path(original_name).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, TXT and DOCX files are supported."
        )

    # 2. Check that the agent belongs to the logged-in user
    agent_result = (
        supabase.table("agents") # type: ignore
        .select("id")
        .eq("id", agent_id)
        .eq("owner_id", user["id"])
        .execute()
    )

    if not agent_result.data:
        raise HTTPException(
            status_code=404,
            detail="Agent not found."
        )

    # 3. Read and validate file size
    content = await file.read()

    if not content:
        raise HTTPException(status_code=400, detail="File is empty.")

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail="File size cannot exceed 20 MB."
        )

    # 4. Generate a unique storage path
    document_id = str(uuid.uuid4())
    storage_path = f"{agent_id}/{document_id}/{original_name}"

    try:
        # 5. Upload the actual file to Supabase Storage
        supabase.storage.from_("agent-documents").upload( # type: ignore
            storage_path,
            content,
            file_options={
                "content-type": file.content_type or "application/octet-stream",
                "upsert": "false"
            }
        )

        # 6. Save document metadata in PostgreSQL
        result = (
            supabase.table("documents") # type: ignore
            .insert({
                "id": document_id,
                "agent_id": agent_id,
                "file_name": original_name,
                "file_type": extension.lstrip("."),
                "file_size": len(content),
                "storage_path": storage_path,
                "processing_status": "pending"
            })
            .execute()
        )

        return {
            "message": "Document uploaded successfully.",
            "document": result.data[0]
        }

    except Exception as e:
        # Remove uploaded file if metadata insertion fails
        try:
            supabase.storage.from_("agent-documents").remove( # type: ignore
                [storage_path]
            )
        except Exception:
            pass

        raise HTTPException(
            status_code=500,
            detail=f"Document upload failed: {str(e)}"
        )


@router.post("/{document_id}/extract")
def extract_document(
    document_id: str,
    user: dict = Depends(verify_supabase_token)
):
    # 1. Find document
    result = (
        supabase.table("documents") # type: ignore
        .select("*")
        .eq("id", document_id)
        .execute()
    )

    if result.data == None:
        raise HTTPException(
            status_code=404,
            detail="Document not found."
        )

    document = result.data[0]

    # 2. Verify agent ownership
    agent_result = (
        supabase.table("agents") # type: ignore
        .select("id")
        .eq("id", document["agent_id"]) # type: ignore
        .eq("owner_id", user["id"])
        .execute()
    )

    if not agent_result.data:
        raise HTTPException(
            status_code=404,
            detail="Document not found."
        )

    if document["file_type"] != "pdf": # type: ignore
        raise HTTPException(
            status_code=400,
            detail="Currently only PDF extraction is supported."
        )

    try:
        # 3. Download PDF from Supabase Storage
        file_content = supabase.storage.from_(
            "agent-documents"
        ).download(document["storage_path"]) # type: ignore

        # 4. Extract text
        extracted = extract_document_text(file_content, document["file_type"]) # type: ignore

        if not extracted["text"]:
            raise HTTPException(
                status_code=422,
                detail="No readable text found. This may be a scanned PDF."
            )

        # 5. Return extraction result for testing
        return {
            "message": "Text extracted successfully.",
            "document_id": document_id,
            "file_name": document["file_name"], # type: ignore
            "page_count": extracted["page_count"],
            "character_count": extracted["character_count"],
            "text_preview": extracted["text"][:2000],
            "pages": extracted["pages"]
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Text extraction failed: {str(e)}"
        )


@router.post("/{document_id}/chunk")
def chunk_document(
    document_id: str,
    user: dict = Depends(verify_supabase_token)
):
    # Find document
    result = (
        supabase.table("documents") # type: ignore
        .select("*")
        .eq("id", document_id)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Document not found."
        )

    document = result.data[0]

    # Verify ownership
    agent_result = (
        supabase.table("agents") # type: ignore
        .select("id")
        .eq("id", document["agent_id"]) # type: ignore
        .eq("owner_id", user["id"])
        .execute()
    )

    if not agent_result.data:
        raise HTTPException(
            status_code=404,
            detail="Document not found."
        )

    if document["file_type"] != "pdf": # type: ignore
        raise HTTPException(
            status_code=400,
            detail="Currently only PDF chunking is supported."
        )

    try:
        # Download PDF
        file_content = supabase.storage.from_( # type: ignore
            "agent-documents"
        ).download(document["storage_path"]) # type: ignore

        # Extract text
        extracted = extract_document_text(file_content, document["file_type"]) # type: ignore


        # Generate chunks
        chunks = chunk_pages(
            extracted["pages"],
            chunk_size=500,
            overlap=100
        )
        
        if not chunks:
            raise HTTPException(
                status_code=422,
                detail="No text chunks were generated."
            )
        
        # Prepare records for PostgreSQL
        chunk_records = []
        
        for chunk in chunks:
            chunk_records.append({
                "document_id": document_id,
                "agent_id": document["agent_id"], # type: ignore
                "chunk_index": chunk["chunk_index"],
                "page_number": chunk["page_number"],
                "content": chunk["text"],
                "token_count": chunk["token_count"]
            })
        
        try:
            # Remove previous chunks if this document is processed again
            (
                supabase.table("document_chunks")  # type: ignore
                .delete()
                .eq("document_id", document_id)
                .execute()
            )
        
            # Save newly generated chunks
            saved_chunks = (
                supabase.table("document_chunks") # type: ignore
                .insert(chunk_records)
                .execute()
            )
        
            return {
                "message": "Chunks generated and saved successfully.",
                "document_id": document_id,
                "total_chunks": len(saved_chunks.data),
                "chunks": saved_chunks.data
            }
        
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Failed to save chunks: {str(e)}"
            )
        

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Chunking failed: {str(e)}"
        )


@router.post("/{document_id}/process")
async def process_document(
    document_id: str,
    user: dict = Depends(verify_supabase_token)
):
    # 1. Find the document
    result = (
        supabase.table("documents")
        .select("*")
        .eq("id", document_id)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=404,
            detail="Document not found."
        )

    document = result.data[0]

    # 2. Verify ownership through the agent
    agent_result = (
        supabase.table("agents")
        .select("id")
        .eq("id", document["agent_id"]) # type: ignore
        .eq("owner_id", user["id"])
        .execute()
    )

    if not agent_result.data:
        raise HTTPException(
            status_code=404,
            detail="Document not found."
        )

    # 3. Mark document as processing
    supabase.table("documents").update({
        "processing_status": "processing",
        "error_message": None
    }).eq("id", document_id).execute()

    try:
        # 4. Download original file
        file_content = supabase.storage.from_(
            "agent-documents"
        ).download(document["storage_path"]) # type: ignore

        # 5. Extract according to file type
        extracted = extract_document_text(
            file_content,
            document["file_type"] # type: ignore
        )
        # Generate chunks and embedd it
        # Step 1: Generate chunks
        chunks = chunk_pages(extracted["pages"])

        # Step 2: Extract chunk text
        chunk_texts = [chunk["text"] for chunk in chunks]

        # Step 3: Generate embeddings
        embeddings = await run_in_threadpool(
            generate_embeddings,
            chunk_texts
        )

        # Step 4: Combine chunk data and embeddings
        chunk_records = []

        for chunk, embedding in zip(chunks, embeddings):
            chunk_records.append({
                "document_id": document_id,
                "agent_id": document["agent_id"], # type: ignore
                "chunk_index": chunk["chunk_index"],
                "page_number": chunk["page_number"],
                "content": chunk["text"],
                "token_count": chunk["token_count"],
                "embedding": embedding
            })
        # 6. Remove previous chunks for this document
        supabase.table("document_chunks") \
            .delete() \
            .eq("document_id", document_id) \
            .execute()

        # Insert newly generated chunks
        if chunk_records:
            supabase.table("document_chunks") \
                .insert(chunk_records) \
                .execute()

        # 7. Save extracted content
        updated = (
            supabase.table("documents")
            .update({
                "extracted_text": extracted["text"],
                "extracted_pages": extracted["pages"],
                "extraction_method": extracted["extraction_method"],
                "page_count": extracted["page_count"],
                "processed_at": datetime.now(
                    timezone.utc
                ).isoformat(),
                "processing_status": "completed",
                "error_message": None
            })
            .eq("id", document_id)
            .execute()
        )

        return {
            "message": "Document processed and chunks generated successfully",
            "document": updated.data[0],
            "character_count": extracted["character_count"],
            "page_count": extracted["page_count"],
            "extraction_method": extracted["extraction_method"],
            "text_preview": extracted["text"][:2000],
            "chunk_count": len(chunks),
        }

    except Exception as e:
        # 8. Record processing failure
        supabase.table("documents").update({
            "processing_status": "failed",
            "error_message": str(e)
        }).eq("id", document_id).execute()

        if isinstance(e, ValueError):
            raise HTTPException(
                status_code=422,
                detail=str(e)
            )

        raise HTTPException(
            status_code=500,
            detail=f"Document processing failed: {str(e)}"
        )

@router.get("/agent/{agent_id}")
def get_agent_documents(
    agent_id: str,
    user: dict = Depends(verify_supabase_token)
):
    # Verify that the agent belongs to the logged-in user
    agent_result = (
        supabase.table("agents")
        .select("id")
        .eq("id", agent_id)
        .eq("owner_id", user["id"])
        .execute()
    )

    if not agent_result.data:
        raise HTTPException(
            status_code=404,
            detail="Agent not found."
        )

    try:
        result = (
            supabase.table("documents")
            .select(
                "id, agent_id, file_name, file_type, file_size, "
                "processing_status, error_message, created_at, processed_at"
            )
            .eq("agent_id", agent_id)
            .order("created_at", desc=True)
            .execute()
        )

        return {"documents": result.data}

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch documents: {str(e)}"
        )