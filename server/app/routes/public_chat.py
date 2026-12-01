from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.database.supabase import supabase
from app.services.retrieval_service import retrieve_relevant_chunks
from app.services.llm_service import generate_answer
from fastapi import APIRouter, HTTPException, UploadFile, File
from app.services.stt_service import transcribe_audio
from fastapi.responses import StreamingResponse
from app.services.tts_service import generate_speech

router = APIRouter(prefix="/public", tags=["Public Chat"])

MAX_AUDIO_SIZE = 15 * 1024 * 1024

ALLOWED_AUDIO_EXTENSIONS = {
    ".webm", ".wav", ".mp3", ".m4a", ".ogg", ".mp4"
}

class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    
class PublicSpeechRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)


def get_published_agent(public_id: str):
    result = (
        supabase.table("agents")
        .select(
            "id, public_id, name, description, system_prompt, "
            "chat_enabled, voice_enabled, status"
        )
        .eq("public_id", public_id)
        .limit(1)
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Agent not found")

    agent = result.data[0]

    if agent["status"] != "published": # type: ignore
        raise HTTPException(
            status_code=403,
            detail="This agent is not published yet"
        )

    return agent


@router.get("/agent/{public_id}")
async def get_public_agent_config(public_id: str):
    try:
        agent = get_published_agent(public_id)

        return {
            "public_id": agent["public_id"], # type: ignore
            "name": agent["name"], # type: ignore
            "description": agent["description"], # type: ignore
            "chat_enabled": agent["chat_enabled"], # type: ignore
            "voice_enabled": agent["voice_enabled"] # type: ignore
        }

    except HTTPException:
        raise

    except Exception as e:
        print(f"Public agent config error: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail="Could not load agent configuration"
        )


@router.post("/chat/{public_id}")
async def public_chat(public_id: str, request: ChatRequest):
    try:
        agent = get_published_agent(public_id)

        if not agent["chat_enabled"]: # type: ignore
            raise HTTPException(
                status_code=403,
                detail="Chat is disabled for this agent"
            )

        chunks = await retrieve_relevant_chunks(
            query=request.question,
            agent_id=agent["id"], # type: ignore
            match_threshold=0.3,
            match_count=5
        )

        response = await generate_answer(
            question=request.question,
            retrieved_chunks=chunks, # type: ignore
            system_prompt=agent.get("system_prompt") or "" # type: ignore
        )

        return {
            "agent_name": agent["name"], # type: ignore
            "answer": response["answer"],
            "ticket_available": response.get("ticket_available", False),
            "ticket_url": response.get("ticket_url")
        }

    except HTTPException:
        raise

    except Exception as e:
        print(f"Public chat error: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail="Something went wrong while processing your question"
        )
        
@router.post("/voice/{public_id}/transcribe")
async def public_transcribe(
    public_id: str,
    file: UploadFile = File(...)
):
    try:
        # 1. Validate the public agent
        agent = get_published_agent(public_id)

        if not agent["voice_enabled"]: # type: ignore
            raise HTTPException(
                status_code=403,
                detail="Voice is disabled for this agent"
            )

        # 2. Validate audio file extension
        filename = file.filename or "recording.webm"

        extension = (
            "." + filename.rsplit(".", 1)[-1].lower()
            if "." in filename else ""
        )

        if extension not in ALLOWED_AUDIO_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail="Unsupported audio format"
            )

        # 3. Read and validate audio size
        audio_bytes = await file.read(MAX_AUDIO_SIZE + 1)

        if not audio_bytes:
            raise HTTPException(
                status_code=400,
                detail="Audio file is empty"
            )

        if len(audio_bytes) > MAX_AUDIO_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Audio file exceeds the 15 MB limit"
            )

        # 4. Transcribe using ElevenLabs
        result = await transcribe_audio(
            audio_bytes=audio_bytes,
            filename=filename,
            content_type=file.content_type
        )

        return {
            "message": "Audio transcribed successfully",
            "agent_name": agent["name"], # type: ignore
            "transcription": result["text"],
            "language_code": result["language_code"],
            "language_probability": result["language_probability"]
        }

    except HTTPException:
        raise

    except Exception as e:
        print(f"Public transcription error: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail="Something went wrong while transcribing audio"
        )
        
@router.post("/voice/{public_id}/speak")
async def public_speak(
    public_id: str,
    request: PublicSpeechRequest
):
    try:
        # Validate that this is a published voice-enabled agent
        agent = get_published_agent(public_id)

        if not agent["voice_enabled"]: # type: ignore
            raise HTTPException(
                status_code=403,
                detail="Voice is disabled for this agent"
            )

        # Generate speech using the existing TTS service
        return StreamingResponse(
            generate_speech(
                text=request.text,
                voice="saanvi"
            ),
            media_type="application/octet-stream",
            headers={
                "X-Audio-Format": "pcm16",
                "X-Audio-Sample-Rate": "24000",
                "X-Audio-Channels": "1",
                "Cache-Control": "no-cache",
                "X-Accel-Buffering": "no",
            },
        )

    except HTTPException:
        raise

    except Exception as e:
        print(f"Public speech error: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail="Something went wrong while generating speech"
        )