
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.database.supabase import supabase
from app.services.auth import verify_supabase_token

router = APIRouter(prefix="/agents", tags=["Agents"])


class AgentCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = ""
    system_prompt: str = "You are a helpful AI assistant."
    chat_enabled: bool = True
    voice_enabled: bool = False


@router.post("/")
def create_agent(
    agent: AgentCreate,
    user: dict = Depends(verify_supabase_token)
):
    try:
        result = supabase.table("agents").insert({ # type: ignore
            "owner_id": user["id"],
            "name": agent.name,
            "description": agent.description,
            "system_prompt": agent.system_prompt,
            "chat_enabled": agent.chat_enabled,
            "voice_enabled": agent.voice_enabled
        }).execute()

        return {
            "message": "Agent created successfully",
            "agent": result.data[0]
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to create agent: {str(e)}"
        )


@router.get("/")
def get_agents(
    user: dict = Depends(verify_supabase_token)
):
    try:
        result = (
            supabase.table("agents") # type: ignore
            .select("*")
            .eq("owner_id", user["id"])
            .order("created_at", desc=True)
            .execute()
        )

        return {"agents": result.data}

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to fetch agents: {str(e)}"
        )


@router.patch("/{agent_id}/publish")
def publish_agent(
    agent_id: str,
    user: dict = Depends(verify_supabase_token)
):
    try:
        result = (
            supabase.table("agents")  # type: ignore
            .update({"status": "published"})
            .eq("id", agent_id)
            .eq("owner_id", user["id"])
            .execute()
        )

        if not result.data:
            raise HTTPException(
                status_code=404,
                detail="Agent not found or you don't have permission"
            )

        return {
            "message": "Agent published successfully",
            "agent": result.data[0]
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to publish agent: {str(e)}"
        )


@router.patch("/{agent_id}/unpublish")
def unpublish_agent(
    agent_id: str,
    user: dict = Depends(verify_supabase_token)
):
    try:
        result = (
            supabase.table("agents")  # type: ignore
            .update({"status": "draft"})
            .eq("id", agent_id)
            .eq("owner_id", user["id"])
            .execute()
        )

        if not result.data:
            raise HTTPException(
                status_code=404,
                detail="Agent not found or you don't have permission"
            )

        return {
            "message": "Agent unpublished successfully",
            "agent": result.data[0]
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to unpublish agent: {str(e)}"
        )
