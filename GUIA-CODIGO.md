# Guia: da tela ao código (RF-LAB04)

Para responder "mostre no código onde está isso". Os links abrem o arquivo na linha certa. Os números de linha valem para o código de 10/12; se o código mudar, procure pelo **nome da função** (Cmd+F), que não muda.

**Como abrir os links:** o link com o nome abre no **VS Code** (abra a pasta `~/ifam` e use a pré-visualização, **Cmd+Shift+V**; no modo de edição, **Cmd+clique**). O **↗** ao lado abre o mesmo ponto no painel de arquivos do **Claude**.

Abreviações usadas abaixo:
- **Tela** = [frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js)
- **Serviço** = [frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js)
- **Rotas da API** = [backend-ifam/app/routers/laboratorios/alocacoes.py](backend-ifam/app/routers/laboratorios/alocacoes.py)

---

## O caminho em uma frase

A **tela** guarda o que o usuário preenche em variáveis de estado (`useState`) → ao tocar em Enviar, a função `handleSubmeter` valida e chama o **serviço** → o serviço usa o **Axios** para mandar um `POST` à **API** → a API valida de novo (Pydantic + regras) e grava no **banco** com SQLAlchemy → responde com o protocolo, que a tela mostra no quadro de sucesso.

```
Tela (React Native)        Serviço              API (FastAPI)              Banco (SQLite)
handleSubmeter()  ──▶  solicitarAlocacaoLab() ──POST──▶ solicitar_alocacao_lab() ──INSERT──▶ alocacoes_laboratorios
quadro de sucesso ◀──────────── resposta 201 com id_alocacao (protocolo) ◀─────┘
```

---

## As 4 perguntas que o professor já fez (roteiro)

Foram as perguntas feitas ao Nelson, nesta ordem. A sequência segue o caminho do pedido: tela → serviço → rota → banco.

### 1. "Onde você chama, no front, a função que chama a API?"

**Na tela**, dentro de `handleSubmeter`: [Tela, linha 333](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L333) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:333).

```js
const resposta = await solicitarAlocacaoLab({ ... });
```

A função vem do serviço, importada no topo da tela ([linha 35](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L35) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:35)). Outras chamadas da mesma tela: `listarAlocacoesLab` em `carregarAlocacoes` ([linha 196](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L196) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:196)) e `listarSalasLab`/`listarGradesLab` em `carregarCatalogo` ([linha 215](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L215) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:215)).

> Fala: "A tela não chama a API direto. Ela chama uma função do serviço, e só o serviço sabe o endereço."

### 2. "Onde você declara a função que faz a chamada para a rota?"

**No serviço**: [`solicitarAlocacaoLab`, Serviço linha 144](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js#L144) [↗](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js:144). A chamada HTTP está na [linha 147](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js#L147) [↗](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js:147):

```js
const { data } = await api.post(`${ROTA_ALOCACOES}/`, dados);
```

- O caminho da rota está na constante `ROTA_ALOCACOES` ([linha 26](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js#L26) [↗](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js:26)): `/api/v1/laboratorios/alocacoes`.
- O `api` é o cliente Axios criado em [api.js:21](frontend-ifam/src/core/services/api.js#L21) [↗](frontend-ifam/src/core/services/api.js:21), com o endereço do servidor (`baseURL`) lido do `app.json` em [api.js:16](frontend-ifam/src/core/services/api.js#L16) [↗](frontend-ifam/src/core/services/api.js:16). Endereço final: `http://IP:8000` + `/api/v1/laboratorios/alocacoes/`.

### 3. "Onde você define as rotas?"

**No backend**, em [alocacoes.py](backend-ifam/app/routers/laboratorios/alocacoes.py), em três partes:

- O **router** com o prefixo comum a todas as rotas do arquivo: [linha 15](backend-ifam/app/routers/laboratorios/alocacoes.py#L15) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:15), `prefix="/api/v1/laboratorios/alocacoes"`.
- Cada **rota**, com um decorador sobre a função:
  - `@router.post("/")` → `solicitar_alocacao_lab`, linhas [32](backend-ifam/app/routers/laboratorios/alocacoes.py#L32) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:32)/[38](backend-ifam/app/routers/laboratorios/alocacoes.py#L38) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:38): cria um pedido.
  - `GET /` → `listar_alocacoes`, linha [132](backend-ifam/app/routers/laboratorios/alocacoes.py#L132) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:132).
  - `GET /salas`, linha [148](backend-ifam/app/routers/laboratorios/alocacoes.py#L148) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:148).
  - `GET /grades`, linha [160](backend-ifam/app/routers/laboratorios/alocacoes.py#L160) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:160).
- O **registro** do router na aplicação: [main.py:29](backend-ifam/app/main.py#L29) [↗](backend-ifam/app/main.py:29), `app.include_router(router_alocacoes)`. Sem essa linha, as rotas não existem.

> Fala: "Prefixo do router + caminho do decorador = URL que o front chama. A lista completa aparece em `http://localhost:8000/docs`."

### 4. "Onde você faz a conexão com o banco e a configuração da conexão?"

**Configuração** (qual banco): [config.py:12](backend-ifam/app/core/config.py#L12) [↗](backend-ifam/app/core/config.py:12). Lê a variável de ambiente `DATABASE_URL`; se ela não existir, usa SQLite no arquivo `ifam_local.db` ([linha 14](backend-ifam/app/core/config.py#L14) [↗](backend-ifam/app/core/config.py:14)). No Docker, o `docker-compose.yml` define `DATABASE_URL=sqlite:////data/ifam.db`. Para usar PostgreSQL, basta trocar essa variável.

**Conexão**, em [database.py](backend-ifam/app/database.py):

- [Linha 9](backend-ifam/app/database.py#L9) [↗](backend-ifam/app/database.py:9): `engine = create_engine(settings.DATABASE_URL, ...)` cria a conexão com o banco.
- [Linha 6](backend-ifam/app/database.py#L6) [↗](backend-ifam/app/database.py:6): ajuste necessário só para SQLite (`check_same_thread=False`).
- [Linha 15](backend-ifam/app/database.py#L15) [↗](backend-ifam/app/database.py:15): `SessionLocal` é a fábrica de sessões (cada sessão é uma conversa com o banco).
- [Linha 17](backend-ifam/app/database.py#L17) [↗](backend-ifam/app/database.py:17): `Base` é a classe-mãe dos modelos (tabelas).
- [Linha 19](backend-ifam/app/database.py#L19) [↗](backend-ifam/app/database.py:19): `get_db()` abre uma sessão por requisição e a fecha no fim (`finally: db.close()`).

**Uso nas rotas**: `db: Session = Depends(get_db)` ([alocacoes.py:40](backend-ifam/app/routers/laboratorios/alocacoes.py#L40) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:40)). O FastAPI chama `get_db` e entrega a sessão pronta para a função. Com ela, a rota consulta (`db.query`) e grava (`db.add`/`db.commit`, [linha 106](backend-ifam/app/routers/laboratorios/alocacoes.py#L106) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:106)).

**Criação das tabelas**: [main.py:10](backend-ifam/app/main.py#L10) [↗](backend-ifam/app/main.py:10), `Base.metadata.create_all(bind=engine)`, quando a API sobe.

---

## Indo além: as perguntas que provavelmente vêm depois

Depois de "tela → serviço → rota → banco", o próximo passo natural é o **caminho de volta** e os detalhes de cada camada. Mesmo estilo: onde está e o que faz.

### 5. "E como a resposta volta para a tela?"

1. A rota devolve um `AlocacaoResponse` ([alocacoes.py#L116](backend-ifam/app/routers/laboratorios/alocacoes.py#L116) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:116)). O `response_model` no decorador ([#L34](backend-ifam/app/routers/laboratorios/alocacoes.py#L34) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:34)) define o formato, e o `status_code` define o **201**.
2. O serviço recebe o JSON e devolve só o corpo: `return data` ([Serviço#L148](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js#L148) [↗](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js:148)).
3. A tela guarda o protocolo: `protocolos.push(resposta.id_alocacao)` ([Tela#L339](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L339) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:339)).
4. Depois do laço, `setModalSucesso({...})` ([Tela#L344](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L344) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:344)) muda o estado, e o React desenha o quadro de sucesso ([Tela#L692](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L692) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:692)).

> Fala: "Eu não mando a tela abrir o quadro. Eu mudo um estado, e o React redesenha a tela."

### 6. "Onde está a tabela? Como o Python sabe as colunas?"

No **modelo** SQLAlchemy: [models/laboratorios.py#L35](backend-ifam/app/models/laboratorios.py#L35) [↗](backend-ifam/app/models/laboratorios.py:35), classe `AlocacaoLaboratorio`.

- [#L36](backend-ifam/app/models/laboratorios.py#L36) [↗](backend-ifam/app/models/laboratorios.py:36): `__tablename__ = "alocacoes_laboratorios"`, o nome da tabela no banco.
- [#L38](backend-ifam/app/models/laboratorios.py#L38) [↗](backend-ifam/app/models/laboratorios.py:38): chave primária UUID, gerada automaticamente com `uuid.uuid4()`.
- [#L39–41](backend-ifam/app/models/laboratorios.py#L39) [↗](backend-ifam/app/models/laboratorios.py:39): chaves estrangeiras para usuário, laboratório e horário (`ForeignKey`).
- [#L49](backend-ifam/app/models/laboratorios.py#L49) [↗](backend-ifam/app/models/laboratorios.py:49): `status_alocacao` começa como "Pendente".

As tabelas são criadas a partir dessas classes em [main.py#L10](backend-ifam/app/main.py#L10) [↗](backend-ifam/app/main.py:10).

### 7. "Qual a diferença entre o schema e o model?"

| | Schema (Pydantic) | Model (SQLAlchemy) |
| :--- | :--- | :--- |
| Arquivo | [schemas/laboratorios.py](backend-ifam/app/schemas/laboratorios.py#L5) [↗](backend-ifam/app/schemas/laboratorios.py:5) | [models/laboratorios.py](backend-ifam/app/models/laboratorios.py#L35) [↗](backend-ifam/app/models/laboratorios.py:35) |
| Representa | O **JSON** que entra e sai da API | A **tabela** no banco |
| Exemplo | `AlocacaoCreate` ([#L5](backend-ifam/app/schemas/laboratorios.py#L5) [↗](backend-ifam/app/schemas/laboratorios.py:5)) = o que o app envia; `AlocacaoResponse` ([#L20](backend-ifam/app/schemas/laboratorios.py#L20) [↗](backend-ifam/app/schemas/laboratorios.py:20)) = o que a API devolve | `AlocacaoLaboratorio` = colunas da tabela |

O schema valida antes de chegar ao banco. Por exemplo, `qtd_alunos_prevista: int = Field(..., gt=0)` ([#L12](backend-ifam/app/schemas/laboratorios.py#L12) [↗](backend-ifam/app/schemas/laboratorios.py:12)) recusa zero ou texto com **422**, sem a função da rota nem rodar.

### 8. "Onde você trata os erros?"

Em três camadas:

1. **Backend:** `raise HTTPException(...)` ([alocacoes.py#L53](backend-ifam/app/routers/laboratorios/alocacoes.py#L53) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:53), [#L58](backend-ifam/app/routers/laboratorios/alocacoes.py#L58) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:58), [#L72](backend-ifam/app/routers/laboratorios/alocacoes.py#L72) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:72)). O FastAPI transforma isso em uma resposta 404/422 com o motivo no campo `detail`.
2. **Interceptor do Axios:** [interceptors.js#L67](frontend-ifam/src/core/services/interceptors.js#L67) [↗](frontend-ifam/src/core/services/interceptors.js:67) intercepta toda resposta com erro e chama `extrairMensagemDeErro` ([#L34](frontend-ifam/src/core/services/interceptors.js#L34) [↗](frontend-ifam/src/core/services/interceptors.js:34)), que lê o `detail` do FastAPI e transforma em texto legível em `erro.mensagem`. Se não houve resposta nenhuma, marca como erro de rede ([#L72](frontend-ifam/src/core/services/interceptors.js#L72) [↗](frontend-ifam/src/core/services/interceptors.js:72)).
3. **Tela:** o `catch` do `handleSubmeter` ([Tela#L359](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L359) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:359)) mostra `erro.mensagem` na faixa vermelha. Se alguns tempos foram gravados e outros não, diz quantos ([#L363](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L363) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:363)).

O `comFallback` ([Serviço#L41](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js#L41) [↗](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js:41)) só troca para dados de demonstração em **erro de rede**. Um erro de regra (404, 422) é repassado para a tela ([#L53](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js#L53) [↗](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js:53)).

### 9. "E a listagem? Onde busca e onde ordena?"

- Tela: `carregarAlocacoes` ([Tela#L196](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L196) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:196)), chamada quando a tela abre (`useEffect`, [#L209](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L209) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:209)), depois de cada envio (`finally`, [#L367](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L367) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:367)) e no botão Atualizar.
- Serviço: `listarAlocacoesLab` → `api.get` ([Serviço#L157](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js#L157) [↗](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js:157)).
- Rota: `listar_alocacoes` ([alocacoes.py#L132](backend-ifam/app/routers/laboratorios/alocacoes.py#L132) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:132)). A ordenação, do mais novo para o mais antigo, é `order_by(criado_em.desc())` ([#L137](backend-ifam/app/routers/laboratorios/alocacoes.py#L137) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:137)).

### 10. "Onde está o SQL?"

Não há SQL escrito à mão: o SQLAlchemy (ORM) gera o SQL a partir do código Python.

| Código | SQL gerado | Onde |
| :--- | :--- | :--- |
| `db.query(Laboratorio).filter(...).first()` | `SELECT ... FROM laboratorios WHERE id_laboratorio = ? LIMIT 1` | [alocacoes.py#L50](backend-ifam/app/routers/laboratorios/alocacoes.py#L50) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:50) |
| `db.add(nova)` + `db.commit()` | `INSERT INTO alocacoes_laboratorios (...) VALUES (...)` | [#L106](backend-ifam/app/routers/laboratorios/alocacoes.py#L106) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:106) |
| `db.query(...).order_by(criado_em.desc()).all()` | `SELECT ... ORDER BY criado_em DESC` | [#L137](backend-ifam/app/routers/laboratorios/alocacoes.py#L137) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:137) |

> Fala: "Por usar ORM, para trocar SQLite por PostgreSQL basta mudar a `DATABASE_URL`; nenhuma consulta muda."

### 11. "Quando a tela busca os laboratórios? E por que `Promise.all`?"

`useEffect` ([Tela#L237](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L237) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:237)) chama `carregarCatalogo` uma vez, quando a tela abre. O `Promise.all` ([#L218](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L218) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:218)) dispara as duas buscas, salas e horários, **ao mesmo tempo** e espera as duas terminarem.

### 12. "E o login? Quem está pedindo?"

Ainda não existe: o login (RF-CORE01) é da Equipe 1. O código já está preparado:

- **Front:** o interceptor de requisição ([interceptors.js#L59](frontend-ifam/src/core/services/interceptors.js#L59) [↗](frontend-ifam/src/core/services/interceptors.js:59)) coloca `Authorization: Bearer <token>` em toda chamada. Hoje `obterTokenArmazenado` ([#L23](frontend-ifam/src/core/services/interceptors.js#L23) [↗](frontend-ifam/src/core/services/interceptors.js:23)) devolve `null`. Quando o login existir, só essa função muda.
- **Back:** sem usuário logado, a rota usa o usuário de teste do seed ([alocacoes.py#L84](backend-ifam/app/routers/laboratorios/alocacoes.py#L84) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:84)).

### 13. "Como o servidor sobe?"

[docker-compose.yml#L27](docker-compose.yml#L27) [↗](docker-compose.yml:27): instala as dependências de [requirements.txt](backend-ifam/requirements.txt) e roda `uvicorn app.main:app --port 8000`. Isso quer dizer: "no arquivo `app/main.py`, sirva o objeto `app`". O `--reload` reinicia o servidor quando o código muda.

### Detalhes que podem ser notados (melhor saber antes)

- **Alunos em branco vira 25:** se o campo ficar vazio, o app envia 25 ([Tela#L322](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L322) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:322)). É um valor padrão da equipe, não está no documento.
- **Campos extras no envio:** o app manda `laboratorio_nome`, `turno`, `horario` e `descricao_tempo` ([Tela#L325](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L325) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:325), [#L336](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L336) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:336)), que não estão no contrato. O Pydantic ignora campos que não conhece, então não quebram nada. Eles servem ao modo de demonstração.
- **`dia_semana`:** o app envia (o contrato exige, [schemas#L9](backend-ifam/app/schemas/laboratorios.py#L9) [↗](backend-ifam/app/schemas/laboratorios.py:9)), mas o backend recalcula pela data ([alocacoes.py#L97](backend-ifam/app/routers/laboratorios/alocacoes.py#L97) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:97)) para não gravar dia errado.
- **Observações:** não são enviadas, aguardando o professor.

---

## Demonstração ao vivo (prova de que front e back conversam)

Testado em 10/12. Deixe um terminal aberto lado a lado com o app.

**1. Ver o pedido chegar ao backend.** Rode antes de tocar em Enviar:

```bash
cd ~/ifam && docker compose logs -f backend | grep -E "POST|DB INSERT"
```

Ao enviar, aparecem `"POST /api/v1/laboratorios/alocacoes/ HTTP/1.1" 201 Created` e a linha `💾 [DB INSERT ...]`, que vem do `print` em [alocacoes.py#L110](backend-ifam/app/routers/laboratorios/alocacoes.py#L110) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:110). Saia com Ctrl+C.

**2. Ver o registro dentro do banco:**

```bash
cd ~/ifam && docker compose exec -T backend python -c "import sqlite3; c=sqlite3.connect('/data/ifam.db'); [print(r) for r in c.execute('select substr(id_alocacao,1,8), disciplina, data_reserva, dia_semana, status_alocacao from alocacoes_laboratorios order by criado_em desc limit 5')]"
```

Os 8 primeiros caracteres batem com o protocolo mostrado no app.

**3. Ver as rotas:** abra `http://localhost:8000/docs`. São as mesmas 4 rotas da pergunta 3, e dá para testar o `POST` ali mesmo. Um bom teste é mandar 999 alunos para ver o **422** da regra de capacidade vindo do servidor.

---

## Parte por parte da tela (de cima para baixo)

| O que aparece na tela | Onde está no código | Como explicar |
| :--- | :--- | :--- |
| A tela abrir direto nesse formulário | [App.js:27](frontend-ifam/App.js#L27) [↗](frontend-ifam/App.js:27) (mapa `TELAS`) e [App.js:38](frontend-ifam/App.js#L38) [↗](frontend-ifam/App.js:38) | O app ainda não tem menu; ele lê `telaInicial` no `app.json` e mostra a tela registrada com esse nome. |
| Título "Solicitar Alocação de Lab" e "◀ Menu de Laboratórios" | Tela, [linha 388](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L388) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:388) (`{/* HEADER */}`) | Cabeçalho fixo. O botão de voltar chama `onBackToMenu`, que o `App.js` passa vazio porque ainda não há navegação. |
| Faixa amarela "Demonstração Ativa" | Tela, [linha 409](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L409) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:409) (`modoMock &&`) | Só aparece quando a API não respondeu e o app passou a usar dados de demonstração. |
| Faixa vermelha de erro ("⚠️ Atenção") | Tela, [linha 417](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L417) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:417) | Mostra o texto guardado em `mensagemErro`. Toda validação que falha chama `setMensagemErro(...)`. |
| Botões "Aula Pontual" / "Semestral Recorrente" | Tela, [linha 429](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L429) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:429) | Cada botão chama `setTipoAlocacao('Pontual' ou 'Semestral')`; o botão ativo fica azul. Vai para a API no campo `tipo_alocacao`. |
| **1.** Os 5 cards de laboratório | Tela, [linha 450](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L450) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:450) (desenho) e [`carregarCatalogo`, linha 215](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L215) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:215) (de onde vêm) | Ao abrir a tela, `carregarCatalogo` busca os laboratórios na API (`GET /alocacoes/salas`) e `mapearLaboratorios` ([linha 145](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L145) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:145)) converte para o formato dos cards. Tocar num card chama `setLabSelecionado(lab.id)`. |
| Indicador girando antes dos cards | Tela, `carregandoCatalogo` ([linha 173](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L173) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:173)) | Aparece enquanto a lista ainda não chegou da API. |
| **2.** Campo de data e o dia da semana embaixo | Tela, [linha 483](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L483) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:483); [`obterDiaDaSemana`, linha 131](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L131) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:131) | A data começa com o dia de hoje (`obterDataHojeIso`, [linha 111](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L111) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:111)). O dia da semana é calculado a partir da data; se a data for inválida, aparece "Data inválida". |
| Botões Mat / Ves / Not | Tela, [linha 500](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L500) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:500); [`handleTrocarTurno`, linha 242](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L242) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:242) | Trocar o turno troca a lista de tempos e marca automaticamente o primeiro tempo do novo turno. |
| **3.** Tempos de aula (caixinhas ☐/☑) | Tela, [linha 518](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L518) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:518); [`toggleTempo`, linha 252](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L252) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:252); [`agruparGradesPorTurno`, linha 156](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L156) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:156) | Os horários vêm da API (`GET /alocacoes/grades`) e são agrupados por turno. `toggleTempo` marca ou desmarca, mas não deixa desmarcar o último. |
| **4.** Disciplina, Curso/Turma, Qtd. alunos (Máx: N) | Tela, [linha 542](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L542) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:542) | Campos de texto (`TextInput`) ligados a `disciplina`, `cursoTurma` e `qtdAlunos`. O "Máx" mostra a capacidade do laboratório escolhido. |
| **5.** Softwares (chips "+ VS Code" etc.) | Tela, [linha 580](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L580) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:580); lista em [`SOFTWARES_DISPONIVEIS`, linha 98](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L98) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:98); [`toggleSoftware`, linha 262](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L262) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:262) | Lista fixa no código. Os escolhidos são juntados com vírgula e enviados em `softwares_solicitados`. |
| **6.** Justificativa / Observações | Tela, [linha 601](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L601) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:601) | Guardado em `justificativa`, mas **ainda não é enviado**: o banco não tem coluna para ele (aguardando o professor). |
| Botão "Enviar Solicitação de Alocação" | Tela, [linha 624](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L624) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:624) → [`handleSubmeter`, linha 270](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L270) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:270) | Enquanto envia, `enviando` fica verdadeiro: o botão vira um indicador girando e fica desativado (evita envio duplo). |
| Quadro "Solicitação Enviada!" | Tela, [linha 692](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L692) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:692) (`<Modal>`) | Aparece quando `modalSucesso` deixa de ser `null`. Os protocolos são os `id_alocacao` devolvidos pela API, um por tempo. |
| Botão "Fazer Nova Solicitação" | [`handleLimparParaNovo`, linha 372](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L372) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:372) | Fecha o quadro e limpa disciplina, turma, alunos e observações. |
| Lista "📋 Solicitações Registradas" | Tela, [linha 638](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L638) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:638); [`carregarAlocacoes`, linha 196](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L196) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:196); limite em [linha 663](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L663) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:663) | Busca os pedidos gravados (`GET /alocacoes/`) ao abrir a tela, depois de cada envio e no botão "🔄 Atualizar". Mostra os 5 mais recentes. É a prova de que o pedido foi gravado. |

---

## O que acontece ao tocar em "Enviar" (passo a passo)

**No app**, dentro de [`handleSubmeter`](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L270) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:270):

1. Disciplina vazia → erro ([linha 274](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L274) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:274)).
2. Curso/turma vazio → erro ([linha 279](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L279) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:279)).
3. Laboratórios ainda não carregados → erro ([linha 285](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L285) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:285)).
4. Nenhum tempo marcado → erro ([linha 294](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L294) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:294)).
5. Data inválida → erro ([linha 300](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L300) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:300)).
6. **Regra de capacidade:** alunos > máquinas do laboratório → "Capacidade Excedida" ([linha 308](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L308) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:308)).
7. Monta os dados do pedido e, **para cada tempo marcado**, chama `solicitarAlocacaoLab` ([linha 332](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L332) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:332)). Cada resposta traz um protocolo.
8. Abre o quadro de sucesso e recarrega a lista.

**No serviço**, [`solicitarAlocacaoLab`](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js#L144) [↗](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js:144):

9. Faz `api.post('/api/v1/laboratorios/alocacoes/', dados)`. O endereço do servidor vem de [api.js:16](frontend-ifam/src/core/services/api.js#L16) [↗](frontend-ifam/src/core/services/api.js:16), que lê `apiBaseUrl` do `app.json`.
10. Tudo passa por [`comFallback`](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js#L41) [↗](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js:41): se o servidor não responder (erro de rede), passa a usar dados de demonstração.

**Na API**, [`solicitar_alocacao_lab`](backend-ifam/app/routers/laboratorios/alocacoes.py#L38) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:38):

11. Antes da função rodar, o FastAPI valida o JSON com o esquema Pydantic [`AlocacaoCreate`](backend-ifam/app/schemas/laboratorios.py#L5) [↗](backend-ifam/app/schemas/laboratorios.py:5): campos obrigatórios, data válida, alunos maior que zero ([linha 12](backend-ifam/app/schemas/laboratorios.py#L12) [↗](backend-ifam/app/schemas/laboratorios.py:12)). Falhou → erro **422**.
12. Laboratório não existe → **404** ([linha 53](backend-ifam/app/routers/laboratorios/alocacoes.py#L53) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:53)).
13. **Regra de capacidade de novo, no servidor** → **422** ([linha 58](backend-ifam/app/routers/laboratorios/alocacoes.py#L58) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:58)). Assim a regra vale mesmo para quem chamar a API sem o app (por exemplo, pelo `/docs`).
14. Horário não existe → **404** ([linha 72](backend-ifam/app/routers/laboratorios/alocacoes.py#L72) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:72)).
15. Sem login ainda: usa o usuário de teste ([linha 84](backend-ifam/app/routers/laboratorios/alocacoes.py#L84) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:84)).
16. Calcula o dia da semana pela data ([linha 97](backend-ifam/app/routers/laboratorios/alocacoes.py#L97) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:97)) e cria o registro com status **"Pendente"** ([linha 102](backend-ifam/app/routers/laboratorios/alocacoes.py#L102) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:102)).
17. `db.add` + `db.commit` gravam no banco ([linha 106](backend-ifam/app/routers/laboratorios/alocacoes.py#L106) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:106)). Responde **201 Created** com o `id_alocacao`.

---

## Perguntas prováveis

**"Onde está a regra de capacidade?"**
Em dois lugares: no app ([Tela, linha 308](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L308) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:308)), para avisar na hora, e na API ([alocacoes.py:58](backend-ifam/app/routers/laboratorios/alocacoes.py#L58) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:58)), para garantir. Nunca se confia só no app, porque a API pode ser chamada por fora dele.

**"Onde os dados são gravados no banco?"**
[alocacoes.py:106](backend-ifam/app/routers/laboratorios/alocacoes.py#L106) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:106) (`db.add` e `db.commit`). A tabela é a classe [`AlocacaoLaboratorio`](backend-ifam/app/models/laboratorios.py#L35) [↗](backend-ifam/app/models/laboratorios.py:35), mapeada pelo SQLAlchemy para `alocacoes_laboratorios`.

**"Como a tela sabe quais laboratórios existem?"**
[`carregarCatalogo`](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L215) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:215) chama `listarSalasLab` e `listarGradesLab` ([Serviço, linhas 173 e 189](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js#L173) [↗](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js:173)), que buscam as rotas [`/salas`](backend-ifam/app/routers/laboratorios/alocacoes.py#L148) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:148) e [`/grades`](backend-ifam/app/routers/laboratorios/alocacoes.py#L160) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:160) da API. São rotas **provisórias** da nossa equipe: o documento prevê `GET /laboratorios/salas/` (RF-LAB01) e `GET /laboratorios/grades/disponibilidade` (RF-LAB03), que são de outras equipes. Quando o projeto for juntado, basta trocar o endereço no serviço.

**"De onde vêm os laboratórios no banco?"**
Do script [seed_teste_lab04.py](backend-ifam/seed_teste_lab04.py#L12) [↗](backend-ifam/seed_teste_lab04.py:12), chamado no início da API ([main.py:11](backend-ifam/app/main.py#L11) [↗](backend-ifam/app/main.py:11)). Ele cria as tabelas, o usuário de teste, os 5 laboratórios e os 8 horários, sem duplicar se já existirem.

**"Por que vários protocolos quando marco vários tempos?"**
É uma **decisão da equipe**: o documento não diz como enviar vários tempos. O protótipo deixa marcar "um ou mais" tempos, mas o contrato da API (seq_06 §3.5) e a tabela do banco (seq_05) têm um único `id_grade_horario` por pedido. Para seguir os dois sem alterar documentos compartilhados, o app envia um pedido por tempo ([Tela, linha 332](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L332) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:332)). Assim o administrador pode aprovar um tempo e recusar outro.

**"E se o servidor cair?"**
[`comFallback`](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js#L41) [↗](frontend-ifam/src/modules/laboratorios/services/laboratoriosService.js:41): em erro de rede, o serviço passa a usar dados de demonstração na memória e a tela mostra a faixa "Demonstração Ativa". Nada é gravado nesse modo.

**"Onde está o endereço do servidor?"**
[api.js:16](frontend-ifam/src/core/services/api.js#L16) [↗](frontend-ifam/src/core/services/api.js:16), lido do `app.json` (`expo.extra.apiBaseUrl`).

**"Como a API sabe que o app pode chamá-la?"**
O CORS é liberado em [main.py:21](backend-ifam/app/main.py#L21) [↗](backend-ifam/app/main.py:21). Ele é necessário para a versão web do app.

**"Qual banco é usado?"**
SQLite quando não há `DATABASE_URL` configurada ([config.py:14](backend-ifam/app/core/config.py#L14) [↗](backend-ifam/app/core/config.py:14)). Os documentos preveem PostgreSQL; basta trocar essa variável.

---

## Conceitos que podem aparecer

| Termo | O que é, nesta tela |
| :--- | :--- |
| `useState` | Guarda um valor da tela (ex.: `disciplina`) e redesenha a tela quando ele muda. Todos estão nas [linhas 171–194](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L171) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:171). |
| `useEffect` | Roda algo quando a tela abre. Aqui: carregar a lista de pedidos ([linha 209](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L209) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:209)) e os laboratórios/horários ([linha 237](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L237) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:237)). |
| `useCallback` | Guarda a mesma função entre redesenhos, para o `useEffect` não rodar de novo à toa. |
| `async` / `await` | Esperar a resposta do servidor sem travar a tela. |
| Axios | Biblioteca que faz as chamadas HTTP ([api.js:21](frontend-ifam/src/core/services/api.js#L21) [↗](frontend-ifam/src/core/services/api.js:21)). |
| `StyleSheet` | Os estilos visuais da tela, a partir da [linha 768](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js#L768) [↗](frontend-ifam/src/modules/laboratorios/screens/solicitacao_alocacao_lab_screen.js:768). |
| Pydantic (`schemas`) | Define e valida o formato do JSON que entra e sai da API. |
| SQLAlchemy (`models`) | Representa as tabelas do banco como classes Python. |
| Router (`@router.post`) | Liga um endereço da API a uma função Python ([alocacoes.py:32](backend-ifam/app/routers/laboratorios/alocacoes.py#L32) [↗](backend-ifam/app/routers/laboratorios/alocacoes.py:32)). |
| 201 / 404 / 422 | Criado com sucesso / não encontrado / dados inválidos. |
| UUID | Identificador único gerado automaticamente, exigido pelo documento do banco. |
