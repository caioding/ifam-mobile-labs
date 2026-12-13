# IFAM Mobile Labs: Portal IFAM (RF-LAB04)

App de **solicitação de alocação de laboratórios de informática** do IFAM, feito para a disciplina de Desenvolvimento de Sistemas para Dispositivos Móveis. O professor dividiu o Portal IFAM em requisitos entre 19 equipes. Este repositório traz o **RF-LAB04 — Solicitação de Alocação de Lab**: o docente escolhe laboratório, data, turno, tempos de aula e softwares, e o pedido é gravado como **Pendente** para o administrador analisar.

| Camada | Tecnologia |
| :--- | :--- |
| App | React Native 0.88 + Expo SDK 58, Axios |
| API | FastAPI, Pydantic v2, SQLAlchemy |
| Banco | SQLite (ou PostgreSQL pela variável `DATABASE_URL`) |
| Execução | Docker Compose (nada é instalado na máquina) |

## Rodar

Pré-requisito: Docker Desktop aberto.

```bash
./subir.sh
```

O script descobre o IP da máquina na rede, sobe a API e o app e abre um QR Code.

| O quê | Endereço |
| :--- | :--- |
| App no navegador | http://localhost:8081 |
| API e documentação | http://localhost:8000/docs |
| App no celular (Expo Go) | QR Code aberto pelo script |

Parar: `docker compose down`. Remover tudo (containers, imagens e volumes): `docker compose down --rmi all -v`.

### No celular com Expo Go

1. Celular e computador **na mesma rede Wi-Fi**. Algumas redes isolam os aparelhos; nesse caso, use o roteador do celular.
2. O Expo Go exige um projeto Expo. Crie um em [expo.dev](https://expo.dev), salve o ID do projeto em `.local/eas-project-id` e faça login no container:
   ```bash
   docker compose exec -e CI=false frontend npx expo login --no-browser
   ```
3. Rode `./subir.sh` de novo e escaneie o QR Code com a câmera.

## Onde está cada coisa

| Parte | Arquivo |
| :--- | :--- |
| Tela | `frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js` |
| Chamadas à API | `frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js` |
| Cliente HTTP | `frontend-ifam/src/core/services/api.js` |
| Rotas | `backend-ifam/app/routers/laboratorios/alocacoes.py` |
| Conexão com o banco | `backend-ifam/app/database.py` e `backend-ifam/app/core/config.py` |
| Tabelas e validação | `backend-ifam/app/models/` e `backend-ifam/app/schemas/` |
| Dados iniciais | `backend-ifam/seed_teste_lab04.py` |

O [GUIA-CODIGO.md](GUIA-CODIGO.md) liga cada parte da tela à função e à linha do código que a implementa.

## Histórico

- **Base:** código do grupo nos repositórios `frontend-ifam` e `backend-ifam` da disciplina, antes do RF-LAB04. Autores e histórico completo estão no Gitea do IFAM.
- **RF-LAB04 (Equipe 15):** implementação de Nelson Pinto ([@Nelson-thiago](https://github.com/Nelson-thiago)), com os commits originais.
- **Revisão:** IDs em UUID como pede a modelagem do banco, laboratórios e horários carregados da API, um pedido por tempo de aula, dia da semana calculado pela data, e execução com Docker.
