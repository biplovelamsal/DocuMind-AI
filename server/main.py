import strawberry
import ollama
import time
import fitz  # PyMuPDF
import os
import shutil
from fastapi import FastAPI, UploadFile, File
from strawberry.fastapi import GraphQLRouter
from fastapi.middleware.cors import CORSMiddleware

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
    @strawberry.mutation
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
            response = ollama.chat(model='llama3:8b', messages=[
                {'role': 'system', 'content': 'You are DocuMind AI, a document expert.'},
                {'role': 'user', 'content': prompt},
            ])
            ai_text = response['message']['content']
        except Exception as e:
            ai_text = f"AI Error: {str(e)}"

        return Message(id=str(time.time()), text=ai_text, sender="ai")

# --- APP INITIALIZATION ---
schema = strawberry.Schema(query=Query, mutation=Mutation)
graphql_app = GraphQLRouter(schema)
app = FastAPI()

# --- CORS SETTINGS ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- REST ENDPOINT: PDF UPLOAD ---
@app.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):
    """Saves the uploaded file to the data folder."""
    try:
        with open(CURRENT_PDF, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        print(f"Uploaded: {file.filename}")
        return {"status": "success", "filename": file.filename}
    except Exception as e:
        return {"status": "error", "message": str(e)}

# --- MOUNT GRAPHQL ---
app.include_router(graphql_app, prefix="/graphql")

@app.get("/")
def home():
    return {"message": "DocuMind Server Active"}