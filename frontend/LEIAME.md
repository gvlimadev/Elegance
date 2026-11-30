# Front-end do Elegance

HTML, CSS e JavaScript puros, sem frameworks (ERS v0.9, RNF03). Tudo aqui vai para a pasta `src/main/resources/static` do projeto Spring Boot.

## Como usar

1. Copie **o conteúdo** desta pasta (`frontend/`) para `backend/src/main/resources/static/`. O `index.html` precisa ficar direto dentro de `static`.
2. Rode o backend e abra `http://localhost:8080`. O Spring abre o `index.html` sozinho.
3. Este `LEIAME.md` não precisa ir para o `static`.

Para testar o front pelo **Live Server** (porta 5500) com o backend rodando, troque `API_BASE` no começo de `js/api.js` para `"http://localhost:8080"`. O `WebConfig` do backend já precisa liberar o CORS para a porta 5500 com `allowCredentials(true)`.

## Arquivos

```
index.html        Login único (UC02). Primeira página do site.
cadastro.html     Cadastro do cliente (UC01).
cliente.html      Meus agendamentos: próximos e anteriores (UC04, UC05).
agendar.html      Agendar (UC03). Com ?remarcar=ID vira Remarcar (UC06).
barbeiro.html     Agenda do dia, atendimento, falta e fila de encaixe (UC07 a UC10).

css/estilo.css    Um CSS só para o site inteiro. Cores ficam em variáveis no topo.

js/api.js         Todas as chamadas fetch. Trata 401/403 (volta ao login) e os erros.
js/util.js        Criação segura de elementos, datas, avisos, proteção das páginas.
js/validacao.js   Regras de validação (RNF04) e máscara de telefone.
js/login.js       Lógica de cada página (um arquivo por página).
js/cadastro.js
js/cliente.js
js/agendar.js
js/barbeiro.js
```

A ordem dos `<script>` em cada HTML importa: `api.js` e `util.js` vêm antes do script da página, porque ele usa as funções deles.

## O que o front espera do backend

Os endpoints são os 18 do guia do backend. Abaixo, os campos que o JS lê. Se você der outro nome a algum campo no Java, troque também no JS.

| Endpoint | Envia | Espera receber |
|---|---|---|
| `POST /api/auth/login` | `{email, senha}` | `{id, nome, perfil}` com perfil `CLIENTE` ou `BARBEIRO` |
| `POST /api/auth/cadastro` | `{nome, telefone, email, senha}` (telefone só com números) | 201; 409 se o e-mail existe |
| `GET /api/auth/eu` | — | `{id, nome, perfil}` ou 401 |
| `POST /api/auth/logout` | — | 204 |
| `GET /api/servicos` | — | `[{id, nome, duracaoMinutos, preco}]` |
| `GET /api/barbeiros` | — | `[{id, nome}]` |
| `GET /api/barbeiros/{id}/horarios-livres?data=&servicoId=` | — | `["09:00:00", "09:15:00", ...]` (também aceita `"09:00"` ou data e hora completas) |
| `GET /api/cliente/agendamentos` | — | lista de AgendamentoResponse |
| `POST /api/cliente/agendamentos` | `{barbeiroId, servicoId, inicio}` | 201 + AgendamentoResponse |
| `PATCH /api/cliente/agendamentos/{id}/cancelar` | — | 200 ou 409 |
| `PATCH /api/cliente/agendamentos/{id}/remarcar` | `{barbeiroId, inicio}` | 200 ou 409 |
| `GET /api/barbeiro/agenda?data=` | — | `{agendamentos: [...], intervalosLivres: [{inicio, fim}], tamanhoFila}` |
| `PATCH /api/barbeiro/agendamentos/{id}/iniciar`, `/concluir`, `/falta` | — | 200 ou 409 |
| `GET /api/barbeiro/fila` | — | `[{nomeCliente, servicoId, chegada}]` |
| `POST /api/barbeiro/fila` | `{nomeCliente, servicoId}` | 201 |
| `POST /api/barbeiro/fila/chamar` | — | AgendamentoResponse do encaixe, ou 409 |

**AgendamentoResponse** que o front lê:

```json
{
  "id": 7,
  "nomeServico": "Corte de cabelo",
  "nomeBarbeiro": "Carlos",
  "nomeCliente": "João da Silva",
  "inicio": "2026-12-05T10:00:00",
  "fim": "2026-12-05T10:30:00",
  "status": "AGENDADO",
  "podeAlterar": true,
  "encaixe": false,
  "servicoId": 1,
  "barbeiroId": 1
}
```

- `servicoId` e `barbeiroId` são recomendados: a tela de remarcar usa os dois para já deixar o serviço e o barbeiro marcados. Sem eles, o JS procura pelo nome.
- `podeAlterar` vem da RN04 (2 horas). Se faltar, o JS calcula sozinho.
- `encaixe` mostra a etiqueta "Encaixe" na agenda do barbeiro.
- Datas sempre no formato ISO, sem fuso: `2026-12-05T10:00:00`. É o padrão do `LocalDateTime` com o `ObjectMapper` do Spring.

**Erros:** todo erro deve vir como `{ "mensagem": "..." }`, e o front mostra esse texto. Na tela de agendar, um 409 cuja mensagem fala em "dia" (e não em "ocupado") é tratado como RN06 ("Você já tem um agendamento neste dia") e ganha um link para remarcar. Mantenha essas palavras nas mensagens do backend.

## Onde estão as regras da ERS no front

| Regra | Onde |
|---|---|
| RNF04 validação (e-mail, telefone com DDD, senha 8+, campos obrigatórios) | `validacao.js`, usado em `cadastro.js`, `login.js`, `barbeiro.js` |
| RNF04 botão desativado após o 1º clique (CT14) | todos os `submit` e o `confirmar()` de `agendar.js` |
| RN02 só até 30 dias | `LIMITE_DIAS` em `agendar.js` e `Validacao.dataAgendamento` |
| RN04 2 horas para cancelar/remarcar | `podeAlterar()` em `cliente.js` |
| RN05 tolerância de 10 minutos | `TOLERANCIA_MINUTOS` e `criarBotaoFalta()` em `barbeiro.js` |
| RF02 bloquear a área do outro perfil | `exigirPerfil()` em `util.js` (o backend também bloqueia) |

O telefone da barbearia mostrado quando faltam menos de 2 horas fica em `TELEFONE_BARBEARIA`, no começo de `js/util.js`. Troque pelo número real.
