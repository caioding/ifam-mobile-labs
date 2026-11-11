"""
Script de Seed / População Inicial para Teste Independente do Requisito RF-LAB04
(Solicitação de Alocação de Laboratório)

Permite testar e demonstrar o backend imediatamente sem depender de outras duplas.
"""

from app.database import SessionLocal, engine, Base
from app.models.usuarios import Usuario
from app.models.laboratorios import Laboratorio, GradeHorario

def rodar_seed():
    print("🔄 Criando tabelas no banco de dados...")
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()

    try:
        # 1. Usuário Solicitante de Teste
        usuario = db.query(Usuario).filter(
            Usuario.email_institucional == "nelson.thiago@ifam.edu.br"
        ).first()

        if not usuario:
            usuario = Usuario(
                id_usuario="a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
                nome_completo="Prof. Nelson Thiago",
                email_institucional="nelson.thiago@ifam.edu.br",
                matricula_siape="SIAPE123456",
                senha_hash="hash_seguro_teste",
                perfil="Solicitante",
                status_conta="Ativo"
            )
            db.add(usuario)
            print("✅ Usuário Solicitante criado: Prof. Nelson Thiago")

        # 2. Laboratórios Oficiais do IFAM (conforme protótipo)
        labs_data = [
            {
                "id_laboratorio": "lab-01-redes-infra-32maq",
                "nome_laboratorio": "Lab 01 - Redes e Infraestrutura",
                "bloco": "Bloco A",
                "sala_numero": "101",
                "capacidade_maquinas": 32,
                "sistema_operacional": "Dual Boot (Linux / Windows)",
                "qr_code_porta": "QR_PORTA_LAB01",
                "status_funcionamento": "Disponivel"
            },
            {
                "id_laboratorio": "lab-02-dev-software-36maq",
                "nome_laboratorio": "Lab 02 - Desenvolvimento de Software",
                "bloco": "Bloco A",
                "sala_numero": "102",
                "capacidade_maquinas": 36,
                "sistema_operacional": "Linux Ubuntu",
                "qr_code_porta": "QR_PORTA_LAB02",
                "status_funcionamento": "Disponivel"
            },
            {
                "id_laboratorio": "lab-03-cad-grafica-24maq",
                "nome_laboratorio": "Lab 03 - Computação Gráfica & CAD",
                "bloco": "Bloco B",
                "sala_numero": "201",
                "capacidade_maquinas": 24,
                "sistema_operacional": "Windows 11 Pro",
                "qr_code_porta": "QR_PORTA_LAB03",
                "status_funcionamento": "Disponivel"
            },
            {
                "id_laboratorio": "lab-04-inf-geral-40maq",
                "nome_laboratorio": "Lab 04 - Informática Geral",
                "bloco": "Bloco B",
                "sala_numero": "202",
                "capacidade_maquinas": 40,
                "sistema_operacional": "Dual Boot",
                "qr_code_porta": "QR_PORTA_LAB04",
                "status_funcionamento": "Disponivel"
            },
            {
                "id_laboratorio": "lab-05-hardware-maker-20maq",
                "nome_laboratorio": "Lab 05 - Hardware & Maker",
                "bloco": "Bloco C",
                "sala_numero": "301",
                "capacidade_maquinas": 20,
                "sistema_operacional": "Linux Debian",
                "qr_code_porta": "QR_PORTA_LAB05",
                "status_funcionamento": "Disponivel"
            }
        ]

        for item in labs_data:
            lab_existente = db.query(Laboratorio).filter(
                Laboratorio.id_laboratorio == item["id_laboratorio"]
            ).first()
            if not lab_existente:
                db.add(Laboratorio(**item))
                print(f"✅ Laboratório cadastrado: {item['nome_laboratorio']}")

        # 3. Grades de Horários Institucionais (todos os turnos: Matutino, Vespertino, Noturno)
        grades_data = [
            {
                "id_grade_horario": "mat-1-2",
                "turno": "Matutino",
                "descricao_tempo": "1º e 2º Tempo (07:30 - 09:10)",
                "hora_inicio": "07:30:00",
                "hora_fim": "09:10:00"
            },
            {
                "id_grade_horario": "mat-3-4",
                "turno": "Matutino",
                "descricao_tempo": "3º e 4º Tempo (09:30 - 11:10)",
                "hora_inicio": "09:30:00",
                "hora_fim": "11:10:00"
            },
            {
                "id_grade_horario": "mat-5",
                "turno": "Matutino",
                "descricao_tempo": "5º Tempo (11:10 - 12:00)",
                "hora_inicio": "11:10:00",
                "hora_fim": "12:00:00"
            },
            {
                "id_grade_horario": "vesp-1-2",
                "turno": "Vespertino",
                "descricao_tempo": "1º e 2º Tempo (13:30 - 15:10)",
                "hora_inicio": "13:30:00",
                "hora_fim": "15:10:00"
            },
            {
                "id_grade_horario": "vesp-3-4",
                "turno": "Vespertino",
                "descricao_tempo": "3º e 4º Tempo (15:30 - 17:10)",
                "hora_inicio": "15:30:00",
                "hora_fim": "17:10:00"
            },
            {
                "id_grade_horario": "vesp-5",
                "turno": "Vespertino",
                "descricao_tempo": "5º Tempo (17:10 - 18:00)",
                "hora_inicio": "17:10:00",
                "hora_fim": "18:00:00"
            },
            {
                "id_grade_horario": "not-1-2",
                "turno": "Noturno",
                "descricao_tempo": "1º e 2º Tempo (18:30 - 20:10)",
                "hora_inicio": "18:30:00",
                "hora_fim": "20:10:00"
            },
            {
                "id_grade_horario": "not-3-4",
                "turno": "Noturno",
                "descricao_tempo": "3º e 4º Tempo (20:20 - 22:00)",
                "hora_inicio": "20:20:00",
                "hora_fim": "22:00:00"
            }
        ]

        for item in grades_data:
            grade_existente = db.query(GradeHorario).filter(
                GradeHorario.id_grade_horario == item["id_grade_horario"]
            ).first()
            if not grade_existente:
                db.add(GradeHorario(**item))
                print(f"✅ Grade de Horário cadastrada: {item['descricao_tempo']}")

        db.commit()
        print("\n✨ SEED CONCLUÍDO COM SUCESSO!")
        print("📌 Agora você pode iniciar a API e testar o RF-LAB04 imediatamente:")
        print("   uvicorn app.main:app --reload --port 8000")
        print("   Documentação Swagger: http://127.0.0.1:8000/docs\n")

    except Exception as e:
        db.rollback()
        print(f"❌ Erro ao rodar seed: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    rodar_seed()
