
import os
import httpx

from fastapi import HTTPException


ELEVENLABS_URL = "https://api.elevenlabs.io/v1/speech-to-text"


async def transcribe_audio(
    audio_bytes: bytes,
    filename: str,
    content_type: str | None = None,
):
    api_key = os.getenv("ELEVENLABS_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="ElevenLabs API key is not configured.",
        )

    files = {
        "file": (
            filename,
            audio_bytes,
            content_type or "application/octet-stream",
        )
    }

    data = {
        "model_id": "scribe_v3",
    }

    headers = {
        "xi-api-key": api_key,
    }

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                ELEVENLABS_URL,
                headers=headers,
                data=data,
                files=files,
            )

        if response.status_code != 200:
            raise HTTPException(
                status_code=502,
                detail=f"ElevenLabs transcription failed. Status: {response.status_code}",
            )

        result = response.json()
        transcript = result.get("text", "").strip()

        if not transcript:
            raise HTTPException(
                status_code=422,
                detail="No speech could be detected in the audio.",
            )

        return {
            "text": transcript,
            "language_code": result.get("language_code"),
            "language_probability": result.get("language_probability"),
        }

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="ElevenLabs transcription timed out.",
        )

    except httpx.RequestError:
        raise HTTPException(
            status_code=502,
            detail="Could not connect to ElevenLabs.",
        )
