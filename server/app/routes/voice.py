
from fastapi import APIRouter, UploadFile, File, Depends, HTTPException

from app.services.auth import verify_supabase_token
from app.services.stt_service import transcribe_audio


router = APIRouter(
    prefix="/voice",
    tags=["Voice"],
)

MAX_AUDIO_SIZE = 15 * 1024 * 1024  # 15 MB

ALLOWED_EXTENSIONS = {
    ".webm",
    ".wav",
    ".mp3",
    ".m4a",
    ".ogg",
    ".mp4",
}


@router.post("/transcribe")
async def transcribe(
    file: UploadFile = File(...),
    user: dict = Depends(verify_supabase_token),
):
    filename = file.filename or "recording.webm"
    extension = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported audio format.",
        )

    audio_bytes = await file.read(MAX_AUDIO_SIZE + 1)

    if not audio_bytes:
        raise HTTPException(
            status_code=400,
            detail="Audio file is empty.",
        )

    if len(audio_bytes) > MAX_AUDIO_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Audio file exceeds the 15 MB limit.",
        )

    result = await transcribe_audio(
        audio_bytes=audio_bytes,
        filename=filename,
        content_type=file.content_type,
    )

    return {
        "message": "Audio transcribed successfully.",
        "transcription": result["text"],
        "language_code": result["language_code"],
        "language_probability": result["language_probability"],
    }
