# Front-end do Elegance (Thymeleaf, sem JavaScript)

As páginas são **templates Thymeleaf**: HTML comum com atributos `th:*` que o Spring Boot preenche no servidor antes de mandar a página ao navegador. Não há nenhuma linha de JavaScript. A validação no navegador usa só atributos do HTML5 (`required`, `type="email"`, `minlength`, `pattern`, `min`/`max`), e o servidor repete tudo com Bean Validation (RNF04).

## Onde cada coisa vai

```
frontend/templates/  ->  backend/src/main/resources/templates/
frontend/static/     ->  backend/src/main/resources/static/
```

```
templates/
  login.html                 Login único (UC02)
  cadastro.html              Cadastro do cliente (UC01)
  fragments/layout.html      Pedaços reaproveitados: <head>, cabeçalho, avisos, etiqueta de status
  cliente/agendamentos.html  Meus agendamentos (UC04)
  cliente/cancelar.html      Confirmar cancelamento (UC05)
  cliente/agendar.html       Agendar (UC03) e Remarcar (UC06)
  barbeiro/agenda.html       Agenda do dia, atendimento, falta e fila (UC07 a UC10)
static/
  css/estilo.css             O CSS do site inteiro
```

Este `LEIAME.md` não precisa ir para o projeto.

## O que precisa no backend

1. No `pom.xml`, a dependência do Thymeleaf (no Spring Initializr ela se chama "Thymeleaf"):

   ```xml
   <dependency>
     <groupId>org.springframework.boot</groupId>
     <artifactId>spring-boot-starter-thymeleaf</artifactId>
   </dependency>
   ```

2. No `application.properties`, para datas saírem em português ("dez.", "sábado"):

   ```properties
   spring.web.locale=pt_BR
   spring.web.locale-resolver=fixed
   ```

   Enquanto desenvolve, `spring.thymeleaf.cache=false` faz a página mudar sem reiniciar o servidor.

3. Controllers com `@Controller` (não `@RestController`). O método devolve o **nome da view**, que é o caminho do template sem `templates/` e sem `.html`. Por exemplo, `return "cliente/agendamentos";` abre `templates/cliente/agendamentos.html`.

4. Para mensagens depois de um POST, use `RedirectAttributes`:

   ```java
   redirectAttributes.addFlashAttribute("sucesso", "Agendamento cancelado.");
   return "redirect:/cliente";
   ```

   O fragmento `avisos` mostra os atributos `sucesso`, `erro` e `info`.

5. O atributo `usuario` (nome e perfil de quem está logado) precisa estar no Model de todas as páginas logadas, porque o cabeçalho usa. O jeito mais simples é um `@ControllerAdvice` com um método `@ModelAttribute("usuario")` que lê o usuário da `HttpSession`.

6. O interceptor de login, em vez de responder 401/403, redireciona: sem sessão vai para `/login`; perfil errado vai para a área do próprio perfil.

## Rotas, views e atributos do Model

### Login e cadastro

| Rota | Faz | Devolve |
|---|---|---|
| `GET /` | | `redirect:/login`, ou a área do perfil se já estiver logado |
| `GET /login` | | `"login"` |
| `POST /login` | `@RequestParam email, senha` | certo: `redirect:/cliente` ou `redirect:/barbeiro`; errado: `"login"` com `erro` e `email` |
| `POST /logout` | `session.invalidate()` | `redirect:/login` |
| `GET /cadastro` | `model.addAttribute("cadastro", new CadastroForm())` | `"cadastro"` |
| `POST /cadastro` | `@Valid @ModelAttribute("cadastro") CadastroForm form, BindingResult erros` | com erro: `"cadastro"`; certo: `redirect:/login` com flash `sucesso` e `email` |

`CadastroForm`: `nome`, `telefone`, `email`, `senha`, com getters e setters e as anotações `@NotBlank`, `@Email`, `@Size(min = 8)` e `@Pattern` (a mesma regex do `pattern` do HTML). E-mail repetido: `erros.rejectValue("email", "duplicado", "Este e-mail já tem cadastro.")`.

### Área do cliente

| Rota | Faz | Devolve |
|---|---|---|
| `GET /cliente` | | `"cliente/agendamentos"` |
| `GET /cliente/agendamentos/{id}/cancelar` | | `"cliente/cancelar"` |
| `POST /cliente/agendamentos/{id}/cancelar` | cancela (RN04) | `redirect:/cliente` com flash `sucesso` ou `erro` |
| `GET /cliente/agendar` | `@RequestParam(required = false)` `servicoId`, `barbeiroId`, `data` | `"cliente/agendar"` |
| `POST /cliente/agendar` | `servicoId`, `barbeiroId`, `data`, `hora` | certo: `redirect:/cliente` com flash `sucesso`; 409: `"cliente/agendar"` com `erro` e os horários recalculados |
| `GET /cliente/agendamentos/{id}/remarcar` | `barbeiroId`, `data` opcionais | `"cliente/agendar"` com `remarcando` |
| `POST /cliente/agendamentos/{id}/remarcar` | `barbeiroId`, `data`, `hora` | `redirect:/cliente` com flash |

Atributos do Model:

- **`cliente/agendamentos`**: `proximos` e `anteriores` (listas de `AgendamentoResponse`).
- **`cliente/cancelar`**: `agendamento` (um `AgendamentoResponse`).
- **`cliente/agendar`**:
  - `servicos` e `barbeiros` (listas).
  - `servicoId`, `barbeiroId` (`Long`) e `data` (`LocalDate`): o que o cliente escolheu.
  - `hoje` e `limite` (`LocalDate`): hoje e hoje + 30 dias.
  - `servicoEscolhido` e `barbeiroEscolhido` (o objeto ou `null`), para o resumo.
  - `horarios` (`List<LocalTime>`, ou `null` enquanto falta escolher algo).
  - `remarcando` (`AgendamentoResponse` ou `null`).
  - `erro`, e `ofertaRemarcar` (`true` quando o erro é a RN06, "já tem agendamento neste dia").

`AgendamentoResponse` lido pelos templates: `id`, `nomeServico`, `nomeBarbeiro`, `nomeCliente`, `inicio` e `fim` (`LocalDateTime`), `status` (enum `StatusAgendamento`), `podeAlterar` (boolean, RN04) e `encaixe` (boolean).

### Área do barbeiro

| Rota | Faz | Devolve |
|---|---|---|
| `GET /barbeiro` | `@RequestParam(required = false) LocalDate data` (sem data = hoje) | `"barbeiro/agenda"` |
| `POST /barbeiro/agendamentos/{id}/iniciar` | | `redirect:/barbeiro` com flash |
| `POST /barbeiro/agendamentos/{id}/concluir` | | `redirect:/barbeiro` com flash (`info` sugerindo chamar o próximo se houver fila) |
| `POST /barbeiro/agendamentos/{id}/falta` | | `redirect:/barbeiro` com flash |
| `POST /barbeiro/fila` | `@Valid @ModelAttribute("encaixe") EncaixeForm` | `redirect:/barbeiro` |
| `POST /barbeiro/fila/chamar` | | `redirect:/barbeiro` com flash |

Atributos do Model de **`barbeiro/agenda`**:

- `data` (`LocalDate`), `ehHoje` (boolean) e `agora` (`LocalDateTime`, para a regra dos 10 minutos).
- `itens`: lista já em ordem de horário, misturando agendamentos e intervalos livres. Cada item tem `livre` (boolean), `inicio`, `fim`, `minutosLivres` e `agendamento` (`null` quando é livre). Pode ser um `record ItemAgenda(boolean livre, LocalDateTime inicio, LocalDateTime fim, long minutosLivres, AgendamentoResponse agendamento)`.
- `fila`: itens com `nomeCliente`, `nomeServico` e `chegada` (`LocalDateTime`).
- `servicos`: para o select do encaixe.
- `encaixe`: `new EncaixeForm()` (`nomeCliente`, `servicoId`). Use `if (!model.containsAttribute("encaixe"))` para não apagar o que voltou com erro.

## O que torna estes arquivos Thymeleaf

| Sintaxe | O que faz | Exemplo em |
|---|---|---|
| `xmlns:th="http://www.thymeleaf.org"` | Declara o prefixo `th:` | todos |
| `${...}` | Lê um atributo do Model (`${usuario.nome}` chama `getNome()`) | todos |
| `*{...}` | Lê um campo do objeto do `th:object` | `cadastro.html` |
| `@{...}` | Monta uma URL: `@{/cliente/agendamentos/{id}/cancelar(id=${ag.id})}` | todos |
| `~{arquivo :: fragmento}` | Aponta para um fragmento | todos |
| `\|texto ${var}\|` | Junta texto e variáveis | `layout.html` |
| `th:text` | Troca o texto da tag | todos |
| `th:each` | Repete a tag para cada item da lista | `agendamentos.html`, `agenda.html` |
| `th:if` / `th:unless` | Mostra ou some com a tag | todos |
| `th:switch` / `th:case` | Escolhe um entre vários | `layout.html` (status) |
| `th:action`, `th:href` | URL do formulário e do link | todos |
| `th:object` + `th:field` | Liga um formulário a um objeto Java | `cadastro.html`, `agenda.html` |
| `th:errors`, `#fields.hasErrors` | Mostra os erros do `BindingResult` | `cadastro.html` |
| `th:fragment`, `th:replace` | Cria e usa pedaços reaproveitáveis | `layout.html` |
| `th:with` | Cria uma variável local | `agenda.html` |
| `th:classappend` | Acrescenta uma classe CSS | `layout.html`, `agenda.html` |
| `th:checked`, `th:disabled`, `th:value`, `th:attr` | Atributos calculados | `agendar.html`, `agenda.html` |
| `#temporals.format`, `#lists.isEmpty`, `#strings`, `#numbers` | Funções prontas (datas, listas, textos, números) | vários |
| comentário de bloco do Thymeleaf | Comentário que some da página final | todos (explicado no topo de `layout.html`) |

## O que mudou por não ter JavaScript

- **Agendar em duas idas ao servidor.** Primeiro um formulário GET (serviço, barbeiro e data, botão "Ver horários livres"); depois um POST com o horário. Os cartões são radio buttons dentro de `<label>`, pintados pelo CSS com `:has(:checked)`.
- **Cancelar tem uma página de confirmação** (`cliente/cancelar.html`) no lugar da caixinha "Tem certeza?".
- **A agenda do barbeiro se atualiza** com `<meta http-equiv="refresh" content="60">`.
- **Clique duplo em "Confirmar" (CT14)** não é travado no navegador. Quem garante é o servidor: o `agendar` é `synchronized` e a RN06 recusa o segundo pedido do mesmo dia. Depois de todo POST, redirecione (`redirect:`), para que um F5 não reenvie o formulário.

O telefone da barbearia que aparece quando faltam menos de 2 horas está escrito em `cliente/agendamentos.html`, como (62) 0000-0000. Troque pelo número real.
