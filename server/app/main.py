from fastapi import Depends
from app.services.auth import verify_supabase_token
from fastapi import FastAPI, HTTPException
from app.database.supabase import supabase
from fastapi.middleware.cors import CORSMiddleware
from app.routes.agents import router as agents_router
from app.routes.documents import router as documents_router
from app.routes.public_chat import router as public_chat_router
from app.routes.voice import router as voice_router
app = FastAPI(title="Voxora API")

app.include_router(documents_router)
app.include_router(agents_router)
app.include_router(public_chat_router)
app.include_router(voice_router)


origins = [
    "http://localhost:5173",
    "https://zpp9n1jr-5173.inc1.devtunnels.ms",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    return {
        "message": "AI Chatbot Builder API is running"
    }


@app.get("/health")
async def health():
    return {
        "status": "healthy"
    }

@app.get("/health/supabase")
def check_supabase():
    try:
        buckets = supabase.storage.list_buckets() # type: ignore

        return {
            "status": "connected",
            "storage": "accessible",
            "bucket_count": len(buckets)
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Supabase connection failed: {str(e)}"
        )


@app.get("/auth/test")
def test_auth(user: dict = Depends(verify_supabase_token)):
    return {
        "message": "Authentication successful!",
        "user_id": user["id"],
        "email": user["email"]
    }
