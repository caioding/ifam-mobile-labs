from datetime import date, datetime
from typing import Optional
from pydantic import BaseModel, Field

class AlocacaoCreate(BaseModel):
    id_laboratorio: str = Field(..., description="UUID do laboratório solicitado")
    id_grade_horario: str = Field(..., description="UUID da grade de horário/slot de aula")
    data_reserva: date = Field(..., description="Data da aula no formato AAAA-MM-DD")
    dia_semana: str = Field(..., description="Dia da semana por extenso (ex: Segunda-feira)")
    disciplina: str = Field(..., description="Nome da disciplina acadêmica")
    curso_turma: str = Field(..., description="Curso e período (ex: TADS 4º Período)")
    qtd_alunos_prevista: int = Field(..., gt=0, description="Quantidade prevista de alunos")
    tipo_alocacao: str = Field("Pontual", description="Tipo de alocação: 'Pontual' ou 'Semestral'")
    softwares_solicitados: Optional[str] = Field(None, description="Softwares necessários informados pelo solicitante")
    
    # id_usuario opcional no payload para testes independentes sem obrigatoriedade de JWT mock
    id_usuario: Optional[str] = Field(None, description="UUID do solicitante (opcional se injetado via autenticação)")


class AlocacaoResponse(BaseModel):
    id_alocacao: str
    id_usuario: str
    id_laboratorio: str
    disciplina: str
    status_alocacao: str
    conflito_detectado: bool = False
    criado_em: datetime

    class Config:
        from_attributes = True


class AlocacaoListItem(BaseModel):
    id_alocacao: str
    id_usuario: str
    id_laboratorio: str
    id_grade_horario: str
    data_reserva: date
    dia_semana: str
    disciplina: str
    curso_turma: str
    qtd_alunos_prevista: int
    tipo_alocacao: str
    status_alocacao: str
    softwares_solicitados: Optional[str] = None
    criado_em: datetime

    class Config:
        from_attributes = True


class LaboratorioItem(BaseModel):
    id_laboratorio: str
    nome_laboratorio: str
    bloco: str
    sala_numero: str
    capacidade_maquinas: int
    sistema_operacional: str
    status_funcionamento: str

    class Config:
        from_attributes = True


class GradeHorarioItem(BaseModel):
    id_grade_horario: str
    turno: str
    descricao_tempo: str
    hora_inicio: str
    hora_fim: str

    class Config:
        from_attributes = True
