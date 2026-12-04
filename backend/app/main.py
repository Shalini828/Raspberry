from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.routers import alerts, auth, inventory, offers, pantries, products, suppliers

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

# --- Backend 2: pantries, catalogue, inventory, alerts, suppliers, offers & bundles ---
app.include_router(pantries.router, prefix=API_PREFIX)
app.include_router(pantries.admin_router, prefix=API_PREFIX)
app.include_router(products.router, prefix=API_PREFIX)
app.include_router(products.admin_router, prefix=API_PREFIX)
app.include_router(inventory.router, prefix=API_PREFIX)
app.include_router(alerts.router, prefix=API_PREFIX)
app.include_router(suppliers.supplier_router, prefix=API_PREFIX)
app.include_router(suppliers.replenishment_router, prefix=API_PREFIX)
app.include_router(offers.router, prefix=API_PREFIX)
app.include_router(offers.admin_router, prefix=API_PREFIX)
app.include_router(offers.bundles_admin_router, prefix=API_PREFIX)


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
