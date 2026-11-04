import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime
from app.database import Base

class Usuario(Base):
    __tablename__ = "usuarios"

    id_usuario = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    nome_completo = Column(String(150), nullable=False)
    email_institucional = Column(String(150), unique=True, nullable=False, index=True)
    matricula_siape = Column(String(50), unique=True, nullable=False, index=True)
    senha_hash = Column(String(255), nullable=False)
    perfil = Column(String(50), nullable=False, default="Solicitante")
    status_conta = Column(String(50), nullable=False, default="Ativo")
    criado_em = Column(DateTime, default=datetime.utcnow)
    atualizado_em = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
