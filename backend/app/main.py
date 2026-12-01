
from fastapi import FastAPI

# Initialize FastAPI application
app = FastAPI(
    title="Swiggy Campus Pantry API",
    description="Backend API for Swiggy Campus Pantry",
    version="1.0.0"
)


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
