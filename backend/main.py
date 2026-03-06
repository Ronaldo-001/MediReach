from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base
from .routes import auth, emergency

# Create Tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="MediReach API", description="Emergency Mobility Network")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Allow all for dev
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routes
app.include_router(auth.router)
app.include_router(emergency.router)

@app.get("/")
def read_root():
    return {"message": "MediReach Backend is Running"}
