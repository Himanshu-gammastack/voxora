
import os

import jwt # type: ignore
from jwt import PyJWKClient # type: ignore
from jwt.exceptions import PyJWTError # type: ignore

from fastapi import HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")

JWKS_URL = f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json"

jwks_client = PyJWKClient(JWKS_URL)

security = HTTPBearer()


def verify_supabase_token(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    token = credentials.credentials
    inspect_token_issuer(token)

    try:
        signing_key = jwks_client.get_signing_key_from_jwt(token)

        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["ES256"],
            audience="authenticated",
            issuer=f"{SUPABASE_URL}/auth/v1"
        )

        user_id = payload.get("sub")

        if not user_id:
            raise HTTPException(
                status_code=401,
                detail="Invalid user token"
            )

        return {
            "id": user_id,
            "email": payload.get("email")
        }

    except PyJWTError as e:
        print("JWT ERROR TYPE:", type(e).__name__)
        print("JWT ERROR DETAILS:", str(e))

        raise HTTPException(
            status_code=401,
            detail=f"JWT verification failed: {type(e).__name__}"
        )
def inspect_token_issuer(token: str):
    payload = jwt.decode(
        token,
        options={
            "verify_signature": False,
            "verify_exp": False,
            "verify_aud": False,
        }
    )

    print("TOKEN ISSUER:", payload.get("iss"))
    print("EXPECTED ISSUER:", f"{SUPABASE_URL}/auth/v1")
