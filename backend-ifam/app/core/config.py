import os
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

class Settings(BaseModel):
    PROJECT_NAME: str = "Portal IFAM - API Multi-Módulos"
    API_V1_STR: str = "/api/v1"
    
    # Fallback para SQLite local caso DATABASE_URL não esteja definida
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", 
        "sqlite:///./ifam_local.db"
    )

settings = Settings()
