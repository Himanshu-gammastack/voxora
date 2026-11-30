
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.database.supabase import supabase
from app.services.retrieval_service import retrieve_relevant_chunks
from app.services.llm_service import generate_answer

router = APIRouter(prefix="/public", tags=["Public Chat"])


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)


@router.post("/chat/{public_id}")
async def public_chat(public_id: str, request: ChatRequest):
    try:
        # 1. Find the agent using its public ID
        result = (
            supabase.table("agents")  # type: ignore
            .select("id, public_id, name, system_prompt, chat_enabled, status")
            .eq("public_id", public_id)
            .limit(1)
            .execute()
        )

        if not result.data:
            raise HTTPException(
                status_code=404,
                detail="Chatbot not found"
            )

        agent = result.data[0]

        # 2. Check whether the agent is publicly available
        if agent["status"] != "published": # type: ignore
            raise HTTPException(
                status_code=403,
                detail="This chatbot is not published yet"
            )

        if not agent["chat_enabled"]: # type: ignore
            raise HTTPException(
                status_code=403,
                detail="Chat is disabled for this chatbot"
            )

        # 3. Retrieve relevant chunks for this agent only
        chunks = await retrieve_relevant_chunks(
            query=request.question,
            agent_id=agent["id"], # type: ignore
            match_threshold=0.3,
            match_count=5
        )

        # 4. Generate an answer using the agent's configured prompt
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
