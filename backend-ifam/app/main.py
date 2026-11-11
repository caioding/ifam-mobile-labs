from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app.models.usuarios import Usuario
from app.models.laboratorios import Laboratorio, GradeHorario, AlocacaoLaboratorio
from app.routers.laboratorios.alocacoes import router as router_alocacoes
from seed_teste_lab04 import rodar_seed

# Criação automática das tabelas e dados iniciais (labs, grades e usuário de teste)
Base.metadata.create_all(bind=engine)
rodar_seed()

app = FastAPI(
    title="Portal IFAM - API Multi-Módulos",
    description="API RESTful para gestão de recursos e laboratórios do IFAM. Requisito RF-LAB04 implementado.",
    version="1.0.0"
)

# Configuração de CORS para comunicação com React Native / Expo
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Inclusão dos roteadores da aplicação
app.include_router(router_alocacoes)


@app.get("/", tags=["Root"])
def root():
    return {
        "status": "online",
        "mensagem": "Portal IFAM API ativa!",
        "documentacao": "/docs",
        "requisito_ativo": "RF-LAB04 (Solicitação de Alocação de Lab)"
    }
