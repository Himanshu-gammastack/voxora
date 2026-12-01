
import os
import httpx
from fastapi import HTTPException

VARTALOOP_URL = "https://api.vartaloop.ai/v1/tts"


async def generate_speech(text: str, voice: str = "saanvi"):
    api_key = os.getenv("VARTALOOP_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="Vartaloop API key is not configured."
        )

    if not text or not text.strip():
        raise HTTPException(
            status_code=400,
            detail="Text cannot be empty."
        )

    if len(text.strip()) > 4000:
        raise HTTPException(
            status_code=413,
            detail="Text exceeds the 4000-character limit."
        )

    headers = {
        "x-api-key": api_key,
        "Content-Type": "application/json",
    }

    payload = {
        "text": text,
        "voice": voice,
        "format": "pcm16",
        "stream": True,
    }

    async with httpx.AsyncClient(timeout=90.0) as client:
        async with client.stream(
            "POST",
            VARTALOOP_URL,
            headers=headers,
            json=payload,
        ) as response:

            if response.status_code != 200:
                error_body = await response.aread()

                raise HTTPException(
                    status_code=502,
                    detail=(
                        f"Vartaloop error ({response.status_code}): "
                        f"{error_body.decode('utf-8', errors='replace')}"
                    )
                )

            async for chunk in response.aiter_bytes(chunk_size=3840):
                if chunk:
                    yield chunk
