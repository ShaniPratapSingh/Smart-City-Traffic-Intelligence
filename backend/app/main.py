from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import engine, Base, initialize_db
from app.api.routes import router
from app.config import get_settings

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        initialize_db()
    except Exception as exc:
        print(f"Warning: database initialization skipped: {exc}")
    yield


app = FastAPI(
    title="ParkWise AI",
    description="Transform parking violations into congestion intelligence.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


@app.get("/")
def read_root():
    return {
        "message": f"Welcome to the {settings.app_name} API",
        "status": "healthy",
        "docs_url": "/docs",
        "redoc_url": "/redoc",
        "health_url": "/health"
    }


@app.get("/health")
def health():
    return {"status": "healthy", "app": settings.app_name}
