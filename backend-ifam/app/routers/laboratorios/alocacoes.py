from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.laboratorios import AlocacaoLaboratorio, Laboratorio, GradeHorario
from app.models.usuarios import Usuario
from app.schemas.laboratorios import (
    AlocacaoCreate,
    AlocacaoResponse,
    AlocacaoListItem,
    LaboratorioItem,
    GradeHorarioItem
)

router = APIRouter(
    prefix="/api/v1/laboratorios/alocacoes",
    tags=["Laboratórios - Alocações (RF-LAB04)"]
)

# Índice = date.weekday() (0 = segunda-feira).
DIAS_DA_SEMANA = [
    "Segunda-feira",
    "Terça-feira",
    "Quarta-feira",
    "Quinta-feira",
    "Sexta-feira",
    "Sábado",
    "Domingo",
]


@router.post(
    "/",
    response_model=AlocacaoResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Solicitar Alocação de Laboratório (RF-LAB04)"
)
def solicitar_alocacao_lab(
    payload: AlocacaoCreate,
    db: Session = Depends(get_db)
):
    """
    RF-LAB04: Solicitação de Alocação de Laboratório de Informática.
    
    Permite ao solicitante (docente/servidor) enviar uma solicitação de reserva
    para aulas pontuais ou semestrais.
    """
    # 1. Validar se o laboratório existe
    laboratorio = db.query(Laboratorio).filter(
        Laboratorio.id_laboratorio == payload.id_laboratorio
    ).first()
    if not laboratorio:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Laboratório com ID '{payload.id_laboratorio}' não encontrado."
        )

    if payload.qtd_alunos_prevista > laboratorio.capacidade_maquinas:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                f"Capacidade excedida: {payload.qtd_alunos_prevista} alunos "
                f"para {laboratorio.capacidade_maquinas} máquinas no {laboratorio.nome_laboratorio}."
            )
        )

    # 2. Validar se a grade de horário existe
    grade = db.query(GradeHorario).filter(
        GradeHorario.id_grade_horario == payload.id_grade_horario
    ).first()
    if not grade:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Grade de horário com ID '{payload.id_grade_horario}' não encontrada."
        )

    # 3. Validar ou obter id_usuario (suporta teste independente sem token JWT)
    usuario_id = payload.id_usuario
    if not usuario_id:
        usuario_padrao = db.query(Usuario).first()
        if usuario_padrao:
            usuario_id = usuario_padrao.id_usuario
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Nenhum usuário cadastrado no sistema para associar à alocação."
            )

    # 4. Criar o registro de alocação com status inicial 'Pendente'
    nova_alocacao = AlocacaoLaboratorio(
        id_usuario=usuario_id,
        id_laboratorio=payload.id_laboratorio,
        id_grade_horario=payload.id_grade_horario,
        data_reserva=payload.data_reserva,
        # O dia da semana é derivado da data, para nunca gravar um dia
        # inconsistente com data_reserva (o campo do payload é mantido pelo contrato).
        dia_semana=DIAS_DA_SEMANA[payload.data_reserva.weekday()],
        disciplina=payload.disciplina,
        curso_turma=payload.curso_turma,
        qtd_alunos_prevista=payload.qtd_alunos_prevista,
        tipo_alocacao=payload.tipo_alocacao,
        status_alocacao="Pendente",
        softwares_solicitados=payload.softwares_solicitados
    )

    db.add(nova_alocacao)
    db.commit()
    db.refresh(nova_alocacao)

    print(
        f"💾 [DB INSERT - alocacoes_laboratorios] "
        f"ID={nova_alocacao.id_alocacao} | Lab={nova_alocacao.id_laboratorio} | "
        f"Disciplina='{nova_alocacao.disciplina}' | Status={nova_alocacao.status_alocacao}"
    )

    return AlocacaoResponse(
        id_alocacao=nova_alocacao.id_alocacao,
        id_usuario=nova_alocacao.id_usuario,
        id_laboratorio=nova_alocacao.id_laboratorio,
        disciplina=nova_alocacao.disciplina,
        status_alocacao=nova_alocacao.status_alocacao,
        conflito_detectado=False,
        criado_em=nova_alocacao.criado_em
    )


@router.get(
    "/",
    response_model=List[AlocacaoListItem],
    summary="Listar Alocações de Laboratórios"
)
def listar_alocacoes(db: Session = Depends(get_db)):
    """
    Retorna a lista de todas as solicitações de alocação cadastradas.
    Útil para verificar o registro após o envio pelo formulário.
    """
    alocacoes = db.query(AlocacaoLaboratorio).order_by(
        AlocacaoLaboratorio.criado_em.desc()
    ).all()
    return alocacoes


@router.get(
    "/salas",
    response_model=List[LaboratorioItem],
    summary="Listar Laboratórios para Seleção no Formulário"
)
def listar_laboratorios_disponiveis(db: Session = Depends(get_db)):
    """
    Lista os laboratórios cadastrados para preenchimento dos seletores do front-end.
    """
    return db.query(Laboratorio).all()


@router.get(
    "/grades",
    response_model=List[GradeHorarioItem],
    summary="Listar Grades de Horários para Seleção no Formulário"
)
def listar_grades_disponiveis(db: Session = Depends(get_db)):
    """
    Lista os tempos de aula e turnos para preenchimento dos seletores do front-end.
    """
    return db.query(GradeHorario).all()
