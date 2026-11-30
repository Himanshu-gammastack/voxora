
from app.services.embedding_service import generate_query_embedding
from app.database.supabase import supabase # type: ignore


async def retrieve_relevant_chunks(
    query: str,
    agent_id: str,
    match_threshold: float = 0.3,
    match_count: int = 5
):
    """
    Generate query embedding and retrieve relevant
    document chunks for a particular agent.
    """

    # 1. Generate embedding for the user's question
    query_embedding = generate_query_embedding(query)

    # 2. Call Supabase vector search function
    response = supabase.rpc(
        "match_document_chunks",
        {
            "query_embedding": query_embedding,
            "match_agent_id": agent_id,
            "match_threshold": match_threshold,
            "match_count": match_count
        }
    ).execute()

    return response.data
