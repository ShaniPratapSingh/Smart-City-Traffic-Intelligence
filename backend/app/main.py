import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.config import get_settings
from app.database import initialize_db

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("parkwise")

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        initialize_db()
        logger.info("Database initialization completed successfully.")
    except Exception as exc:
        logger.warning("Database initialization skipped: %s", exc)
    yield
    logger.info("Application shutdown complete.")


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


@app.get("/health")
def health():
    return {"status": "healthy", "app": settings.app_name}
