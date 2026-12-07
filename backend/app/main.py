from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.routers import auth, students, universities, payments, admin
from fastapi import FastAPI 

# Initialize FastAPI application
app = FastAPI(
    title="Swiggy Campus Pantry API",
    description="Backend API for Swiggy Campus Pantry",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,   # lets the React app on :5173 call the API
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

API_PREFIX = "/api/v1"   # matches VITE_API_BASE_URL in the frontend's .env.example
app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(universities.router, prefix=API_PREFIX)
app.include_router(students.router, prefix=API_PREFIX)
app.include_router(payments.router, prefix=API_PREFIX)
app.include_router(admin.router, prefix="/api/v1")
# Root endpoint
@app.get("/")
def home():
    return {
        "message": "Welcome to Swiggy Campus Pantry Backend!",
        "status": "Running"
    }


# Health check endpoint
@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "application": "Campus Pantry"
    }
