import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, Date, DateTime, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base

class Laboratorio(Base):
    __tablename__ = "laboratorios"

    id_laboratorio = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    nome_laboratorio = Column(String(100), nullable=False)
    bloco = Column(String(50), nullable=False)
    sala_numero = Column(String(20), nullable=False)
    capacidade_maquinas = Column(Integer, nullable=False)
    sistema_operacional = Column(String(50), nullable=False)
    qr_code_porta = Column(String(100), unique=True, nullable=False)
    status_funcionamento = Column(String(50), nullable=False, default="Disponivel")
    criado_em = Column(DateTime, default=datetime.utcnow)

    alocacoes = relationship("AlocacaoLaboratorio", back_populates="laboratorio")


class GradeHorario(Base):
    __tablename__ = "grades_horarios"

    id_grade_horario = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    turno = Column(String(50), nullable=False)  # Matutino, Vespertino, Noturno
    descricao_tempo = Column(String(100), nullable=False)  # Ex: 1º e 2º Tempo (07:30 - 09:10)
    hora_inicio = Column(String(10), nullable=False)
    hora_fim = Column(String(10), nullable=False)

    alocacoes = relationship("AlocacaoLaboratorio", back_populates="grade_horario")


class AlocacaoLaboratorio(Base):
    __tablename__ = "alocacoes_laboratorios"

    id_alocacao = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    id_usuario = Column(String(36), ForeignKey("usuarios.id_usuario"), nullable=False)
    id_laboratorio = Column(String(36), ForeignKey("laboratorios.id_laboratorio"), nullable=False)
    id_grade_horario = Column(String(36), ForeignKey("grades_horarios.id_grade_horario"), nullable=False)
    
    data_reserva = Column(Date, nullable=False)
    dia_semana = Column(String(20), nullable=False)
    disciplina = Column(String(150), nullable=False)
    curso_turma = Column(String(150), nullable=False)
    qtd_alunos_prevista = Column(Integer, nullable=False)
    tipo_alocacao = Column(String(50), nullable=False, default="Pontual")  # Pontual ou Semestral
    status_alocacao = Column(String(50), nullable=False, default="Pendente")  # Pendente, Aprovada, etc.
    softwares_solicitados = Column(Text, nullable=True)
    justificativa_rejeicao = Column(Text, nullable=True)
    data_hora_checkin = Column(DateTime, nullable=True)
    data_hora_fechamento = Column(DateTime, nullable=True)
    estado_conservacao_pos_aula = Column(String(50), nullable=True)
    checklist_fechamento_obs = Column(Text, nullable=True)
    criado_em = Column(DateTime, default=datetime.utcnow)
    atualizado_em = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relacionamentos
    laboratorio = relationship("Laboratorio", back_populates="alocacoes")
    grade_horario = relationship("GradeHorario", back_populates="alocacoes")
    usuario = relationship("Usuario")
