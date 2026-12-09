from contextlib import asynccontextmanager

from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import settings
from app.database.connection import engine
from app.routers import (
    admin,
    admin_access,
    analytics,
    alerts,
    auth,
    inventory,
    offers,
    notifications,
    orders,
    pantries,
    pantry_staff,
    payments,
    products,
    refunds,
    students,
    suppliers,
    universities,
)
from app.workers.reservation_worker import start_background_worker, stop_background_worker


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Start background jobs with the app and stop them cleanly when it shuts down."""
    scheduler = start_background_worker() if settings.RUN_RESERVATION_WORKER else None
    try:
        yield
    finally:
        if scheduler is not None:
            stop_background_worker(scheduler)


# Initialize FastAPI application
app = FastAPI(
    title="Swiggy Campus Pantry API",
    description="Backend API for Swiggy Campus Pantry",
    version="1.0.0",
    lifespan=lifespan,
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
app.include_router(notifications.router, prefix=API_PREFIX)
app.include_router(universities.router, prefix=API_PREFIX)
app.include_router(students.router, prefix=API_PREFIX)
app.include_router(payments.router, prefix=API_PREFIX)
app.include_router(admin.router, prefix=API_PREFIX)
app.include_router(analytics.router, prefix=API_PREFIX)

# Backend 2: pantries, catalogue, inventory, alerts, suppliers, offers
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
app.include_router(orders.router, prefix=API_PREFIX)
app.include_router(orders.staff_router, prefix=API_PREFIX)
app.include_router(pantry_staff.router, prefix=API_PREFIX)
app.include_router(refunds.router, prefix=API_PREFIX)
app.include_router(admin_access.router, prefix=API_PREFIX)


# Root endpoint
@app.get("/")
def home():
    return {
        "message": "Welcome to Swiggy Campus Pantry Backend!",
        "status": "Running"
    }


# Health check endpoint

@app.get("/health")
def health_check(response: Response):
    """Healthy only if the database answers. Load balancers and Docker use this to
    decide whether to send traffic here, so a dead database must show up as 503."""
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except SQLAlchemyError:
        # Don't put the error in the response: it can contain the DB host or user name.
        response.status_code = 503
        return {"status": "unhealthy", "application": "Campus Pantry", "database": "unreachable"}
    return {"status": "healthy", "application": "Campus Pantry", "database": "ok"}