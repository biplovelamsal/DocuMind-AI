import strawberry
import time
import fitz  # PyMuPDF
import os
import shutil
from fastapi import FastAPI, UploadFile, File, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from strawberry.fastapi import GraphQLRouter
from strawberry.permission import BasePermission
from strawberry.types import Info
from typing import Any

from groq import Groq  # The new Brain!

from auth import (
    verify_password,
    create_access_token,
    get_current_user,
    require_role,
    Role,
)
from users import get_user, create_user

# Initialize the Groq client
# (Replace with your actual key from console.groq.com)
client = Groq(api_key="YOUR_ACTUAL_GROQ_API_KEY")

# --- CONFIGURATION ---
UPLOAD_DIR = "data"
os.makedirs(UPLOAD_DIR, exist_ok=True)
CURRENT_PDF = os.path.join(UPLOAD_DIR, "contract.pdf")

# --- PDF LOGIC ---
def extract_text_from_current_pdf():
    """Reads the uploaded PDF and returns its text."""
    if not os.path.exists(CURRENT_PDF):
        return "No document has been uploaded yet."
    try:
        doc = fitz.open(CURRENT_PDF)
        text = ""
        for page in doc:
            text += page.get_text()
        return text
    except Exception as e:
        return f"Error reading PDF: {str(e)}"

# --- GRAPHQL PERMISSION: REQUIRE LOGIN ---
class IsAuthenticated(BasePermission):
    message = "Authentication required. Please provide a valid JWT token."

    def has_permission(self, source: Any, info: Info, **kwargs) -> bool:
        request = info.context["request"]
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return False
        token = auth_header.split(" ")[1]
        try:
            from auth import decode_token
            decode_token(token)
            return True
        except Exception:
            return False

# --- GRAPHQL TYPES ---
@strawberry.type
class Message:
    id: str
    text: str
    sender: str

@strawberry.type
class Query:
    @strawberry.field
    def ping(self) -> str:
        return "pong"

@strawberry.type
class Mutation:
    @strawberry.mutation(permission_classes=[IsAuthenticated])
    def chat(self, text: str) -> Message:
        print(f"--- Chatting with Document ---")

        # 1. Get real text from the uploaded PDF
        context = extract_text_from_current_pdf()

        # 2. Limit context size (first 1500 words) to fit model memory
        limited_context = " ".join(context.split()[:1500])

        # 3. Build the RAG Prompt
        prompt = f"""
        Answer the question based ONLY on the following document context.
        If the answer isn't there, say you don't know.
        CONTEXT:
        {limited_context}
        QUESTION:
        {text}
        """
        try:
            # --- NEW GROQ INFERENCE LOGIC ---
            chat_completion = client.chat.completions.create(
                messages=[
                    {
                        "role": "system",
                        "content": "You are DocuMind AI, a secure document expert."
                    },
                    {
                        "role": "user",
                        "content": prompt,
                    }
                ],
                model="llama3-8b-8192", 
            )
            ai_text = chat_completion.choices[0].message.content
            # --------------------------------
            
        except Exception as e:
            ai_text = f"AI Error: {str(e)}"

        return Message(id=str(time.time()), text=ai_text, sender="ai")

# --- APP INITIALIZATION ---
schema = strawberry.Schema(query=Query, mutation=Mutation)
graphql_app = GraphQLRouter(schema)
app = FastAPI(title="DocuMind AI", description="Secure RAG Assistant with JWT + RBAC")

# --- CORS SETTINGS ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- AUTH ENDPOINTS ---
@app.post("/auth/login")
def login(form_data: OAuth2PasswordRequestForm = Depends()):
    """Authenticate user and return JWT token."""
    user = get_user(form_data.username)
    if not user or not verify_password(form_data.password, user["password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = create_access_token({"sub": user["username"], "role": user["role"]})
    return {"access_token": token, "token_type": "bearer", "role": user["role"]}

@app.post("/auth/register")
def register(
    username: str,
    password: str,
    role: str = Role.VIEWER,
    current_user: dict = Depends(require_role(Role.ADMIN)),
):
    """Register a new user. Admin only."""
    if role not in [Role.ADMIN, Role.EDITOR, Role.VIEWER]:
        raise HTTPException(status_code=400, detail="Invalid role")
    user = create_user(username, password, role)
    if not user:
        raise HTTPException(status_code=400, detail="Username already exists")
    return {"message": f"User '{username}' created with role '{role}'"}

@app.get("/auth/me")
def get_me(current_user: dict = Depends(get_current_user)):
    """Returns current authenticated user info."""
    return {"username": current_user["sub"], "role": current_user["role"]}

# --- REST ENDPOINT: PDF UPLOAD (Admin + Editor only) ---
@app.post("/upload")
async def upload_pdf(
    file: UploadFile = File(...),
    current_user: dict = Depends(require_role(Role.ADMIN, Role.EDITOR)),
):
    """Upload a PDF. Restricted to Admin and Editor roles."""
    try:
        with open(CURRENT_PDF, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        print(f"Uploaded by {current_user['sub']} ({current_user['role']}): {file.filename}")
        return {
            "status": "success",
            "filename": file.filename,
            "uploaded_by": current_user["sub"],
            "role": current_user["role"],
        }
    except Exception as e:
        return {"status": "error", "message": str(e)}

# --- MOUNT GRAPHQL ---
app.include_router(graphql_app, prefix="/graphql")

@app.get("/")
def home():
    return {"message": "DocuMind AI Server Active", "auth": "JWT + RBAC enabled"}