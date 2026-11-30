/* =====================================================================
   agendar.js — Agendar (UC03) e Remarcar (UC06) — agendar.html
   ---------------------------------------------------------------------
   API usada:
     GET   /api/servicos                                    -> [{id, nome, duracaoMinutos, preco}]
     GET   /api/barbeiros                                   -> [{id, nome}]
     GET   /api/barbeiros/{id}/horarios-livres?data=&servicoId=
                                                            -> ["09:00:00", "09:15:00", ...]
     POST  /api/cliente/agendamentos        {barbeiroId, servicoId, inicio}
     PATCH /api/cliente/agendamentos/{id}/remarcar  {barbeiroId, inicio}
     GET   /api/cliente/agendamentos        (só no modo remarcar, para
                                             achar o agendamento antigo)

   Ideia central: um objeto "estado" guarda tudo que o cliente escolheu.
   Cada clique muda o estado e chama desenhar...(), que redesenha a parte
   da tela que mudou. Assim a tela é sempre um reflexo do estado.
   ===================================================================== */

/* Quantos dias à frente o cliente pode agendar (RN02) */
const LIMITE_DIAS = 30;
/* Quantos dias aparecem por vez na linha de datas */
const DIAS_POR_VEZ = 7;

const estado = {
  servicos: [],          // vindos da API
  barbeiros: [],         // vindos da API
  servicoId: null,       // escolhas do cliente
  barbeiroId: null,
  data: paraDataIso(hoje()), // começa em hoje
  hora: null,            // "09:30"
  primeiroDiaVisivel: 0, // deslocamento da linha de datas (0, 7, 14...)
  horarios: [],          // horários livres da combinação atual
  remarcando: null,      // agendamento antigo, quando é remarcação
};

/*
  Contador de buscas de horário. Se o cliente clica rápido em dois dias,
  a resposta do primeiro pode chegar depois da do segundo. Guardando o
  número da última busca, ignoramos respostas atrasadas.
*/
let numeroUltimaBusca = 0;

/* Atalhos para elementos usados várias vezes */
const tela = {
  aviso: document.getElementById("aviso"),
  servicos: document.getElementById("lista-servicos"),
  barbeiros: document.getElementById("lista-barbeiros"),
  dias: document.getElementById("lista-dias"),
  horarios: document.getElementById("lista-horarios"),
  descricaoHorarios: document.getElementById("descricao-horarios"),
  semanaAnterior: document.getElementById("semana-anterior"),
  semanaSeguinte: document.getElementById("semana-seguinte"),
  confirmar: document.getElementById("botao-confirmar"),
};

/* =====================================================================
   INÍCIO
   ===================================================================== */
async function iniciarAgendamento() {
  await exigirPerfil("CLIENTE");

  try {
    // Promise.all faz as duas buscas ao mesmo tempo e espera as duas.
    [estado.servicos, estado.barbeiros] = await Promise.all([
      Api.get("/api/servicos"),
      Api.get("/api/barbeiros"),
    ]);
  } catch (erro) {
    mostrarAviso(tela.aviso, "erro", erro.mensagem);
    return;
  }

  const idRemarcar = lerParametro("remarcar");
  if (idRemarcar) {
    const pronto = await prepararRemarcacao(idRemarcar);
    if (!pronto) return;
  }

  ligarEventos();
  desenharTudo();
}

/*
  Modo remarcar (UC06): busca o agendamento antigo, confere a regra das
  2 horas (o backend confere de novo) e deixa o serviço travado.
*/
async function prepararRemarcacao(id) {
  let agendamentos;
  try {
    agendamentos = await Api.get("/api/cliente/agendamentos");
  } catch (erro) {
    mostrarAviso(tela.aviso, "erro", erro.mensagem);
    return false;
  }

  const antigo = agendamentos.find((a) => String(a.id) === String(id));
  if (!antigo || antigo.status !== "AGENDADO") {
    mostrarAviso(tela.aviso, "erro", "Esse agendamento não pode mais ser remarcado. ",
      el("a", { href: "cliente.html" }, "Voltar aos meus agendamentos"));
    return false;
  }
  if (antigo.podeAlterar === false) {
    mostrarAviso(tela.aviso, "erro",
      `Faltam menos de 2 horas para esse horário. Para alterar, ligue para a barbearia: ${TELEFONE_BARBEARIA}`);
    return false;
  }

  estado.remarcando = antigo;

  // O ideal é o backend mandar servicoId e barbeiroId no AgendamentoResponse.
  // Se mandar só os nomes, procuramos pelo nome.
  const servico = estado.servicos.find((s) => s.id === antigo.servicoId || s.nome === antigo.nomeServico);
  const barbeiro = estado.barbeiros.find((b) => b.id === antigo.barbeiroId || b.nome === antigo.nomeBarbeiro);
  estado.servicoId = servico ? servico.id : null;
  estado.barbeiroId = barbeiro ? barbeiro.id : null;

  // Começa na data antiga, se ela ainda estiver dentro do limite.
  const dataAntiga = antigo.inicio.split("T")[0];
  if (Validacao.dataAgendamento(dataAntiga) === "") {
    estado.data = dataAntiga;
    const diferenca = Math.round((lerDataHora(dataAntiga) - hoje()) / 86400000); // ms em 1 dia
    estado.primeiroDiaVisivel = Math.floor(diferenca / DIAS_POR_VEZ) * DIAS_POR_VEZ;
  }

  // Textos da página
  const inicioAntigo = lerDataHora(antigo.inicio);
  document.title = "Remarcar horário · Elegance";
  document.getElementById("titulo-pagina").textContent = "Remarcar horário";
  const subtitulo = document.getElementById("subtitulo-pagina");
  subtitulo.textContent =
    `Horário atual: ${paraDiaCurto(inicioAntigo)} às ${paraHora(inicioAntigo)} com ${antigo.nomeBarbeiro}. ` +
    "Escolha o novo barbeiro, data ou horário.";
  subtitulo.hidden = false;
  tela.confirmar.textContent = "Confirmar remarcação";

  return true;
}

/* Botões fixos da página (os cartões ganham eventos ao serem criados) */
function ligarEventos() {
  tela.semanaAnterior.addEventListener("click", () => {
    estado.primeiroDiaVisivel -= DIAS_POR_VEZ;
    desenharDias();
  });
  tela.semanaSeguinte.addEventListener("click", () => {
    estado.primeiroDiaVisivel += DIAS_POR_VEZ;
    desenharDias();
  });
  tela.confirmar.addEventListener("click", confirmar);
}

function desenharTudo() {
  desenharServicos();
  desenharBarbeiros();
  desenharDias();
  desenharResumo();
  buscarHorarios();
}

/* =====================================================================
   PASSO 1 — SERVIÇOS
   ===================================================================== */
function desenharServicos() {
  const cartoes = estado.servicos.map((servico) => {
    const escolhido = servico.id === estado.servicoId;
    return el("button", {
      class: "opcao",
      type: "button",
      "aria-pressed": String(escolhido),
      // Na remarcação o serviço não muda (RemarcarRequest não tem servicoId)
      disabled: estado.remarcando !== null && !escolhido,
      onClick: () => escolherServico(servico.id),
    },
      el("span", { class: "opcao__textos" },
        el("span", { class: "opcao__nome" }, servico.nome),
        el("span", { class: "opcao__detalhe" },
          `${formatarDuracao(servico.duracaoMinutos)} · ${formatarPreco(servico.preco)}`)
      )
    );
  });
  trocarConteudo(tela.servicos, cartoes);
}

function escolherServico(id) {
  if (estado.remarcando) return;
  estado.servicoId = id;
  estado.hora = null; // trocar o serviço muda a duração, então o horário escolhido pode não caber mais
  desenharServicos();
  desenharResumo();
  buscarHorarios();
}

/* =====================================================================
   PASSO 2 — BARBEIROS
   ===================================================================== */
function desenharBarbeiros() {
  const cartoes = estado.barbeiros.map((barbeiro) =>
    el("button", {
      class: "opcao",
      type: "button",
      "aria-pressed": String(barbeiro.id === estado.barbeiroId),
      onClick: () => escolherBarbeiro(barbeiro.id),
    },
      el("span", { class: "avatar", "aria-hidden": "true" }, barbeiro.nome.charAt(0).toUpperCase()),
      el("span", { class: "opcao__nome" }, barbeiro.nome)
    )
  );
  trocarConteudo(tela.barbeiros, cartoes);
}

function escolherBarbeiro(id) {
  estado.barbeiroId = id;
  estado.hora = null;
  desenharBarbeiros();
  desenharResumo();
  buscarHorarios();
}

/* =====================================================================
   PASSO 3 — DATAS
   Mostramos 7 dias por vez. Dias depois do limite de 30 dias aparecem
   riscados e desativados (RN02, RNF04).
   ===================================================================== */
function desenharDias() {
  const primeiroDia = hoje();
  const botoes = [];

  for (let i = 0; i < DIAS_POR_VEZ; i++) {
    const deslocamento = estado.primeiroDiaVisivel + i;
    const dia = somarDias(primeiroDia, deslocamento);
    const iso = paraDataIso(dia);
    const foraDoLimite = deslocamento > LIMITE_DIAS;
    const nomeSemana = deslocamento === 0 ? "HOJE" : DIAS_SEMANA[dia.getDay()];

    botoes.push(el("button", {
      class: "dia",
      type: "button",
      "aria-pressed": String(iso === estado.data),
      "aria-label": `${paraDiaCurto(dia)}${foraDoLimite ? ", fora do prazo de 30 dias" : ""}`,
      disabled: foraDoLimite,
      onClick: () => escolherData(iso),
    },
      el("span", { class: "dia__semana" }, nomeSemana),
      el("span", { class: "dia__numero" }, String(dia.getDate()).padStart(2, "0"))
    ));
  }

  trocarConteudo(tela.dias, botoes);

  // As setas param no começo (hoje) e no limite de 30 dias
  tela.semanaAnterior.disabled = estado.primeiroDiaVisivel <= 0;
  tela.semanaSeguinte.disabled = estado.primeiroDiaVisivel + DIAS_POR_VEZ > LIMITE_DIAS;
}

function escolherData(iso) {
  // Segunda barreira: mesmo que alguém reative o botão pelo F12, a regra é conferida.
  const erro = Validacao.dataAgendamento(iso);
  if (erro) {
    mostrarAviso(tela.aviso, "erro", erro);
    return;
  }
  estado.data = iso;
  estado.hora = null;
  desenharDias();
  desenharResumo();
  buscarHorarios();
}

/* =====================================================================
   PASSO 4 — HORÁRIOS LIVRES (RF03)
   ===================================================================== */
async function buscarHorarios() {
  estado.horarios = [];

  if (!estado.servicoId || !estado.barbeiroId) {
    tela.descricaoHorarios.textContent = "";
    trocarConteudo(tela.horarios,
      el("p", { class: "passo__nota" }, "Escolha o serviço e o barbeiro para ver os horários livres."));
    return;
  }

  const barbeiro = estado.barbeiros.find((b) => b.id === estado.barbeiroId);
  tela.descricaoHorarios.textContent =
    `Horários livres de ${barbeiro.nome} em ${paraDiaCurto(lerDataHora(estado.data))}`;
  trocarConteudo(tela.horarios, el("p", { class: "passo__nota" }, "Carregando horários..."));

  const minhaBusca = ++numeroUltimaBusca;
  const url = `/api/barbeiros/${estado.barbeiroId}/horarios-livres` +
    `?data=${estado.data}&servicoId=${estado.servicoId}`;

  try {
    const resposta = await Api.get(url);
    if (minhaBusca !== numeroUltimaBusca) return; // chegou atrasada: ignora
    estado.horarios = resposta.map(extrairHora);
  } catch (erro) {
    if (minhaBusca !== numeroUltimaBusca) return;
    trocarConteudo(tela.horarios, el("p", { class: "campo__erro" }, erro.mensagem));
    return;
  }

  desenharHorarios();
}

function desenharHorarios() {
  if (estado.horarios.length === 0) {
    // UC03, exceção 2a: nenhum horário livre, o cliente troca a data
    trocarConteudo(tela.horarios,
      el("p", { class: "passo__nota" }, "Nenhum horário livre nesse dia. Escolha outra data ou outro barbeiro."));
    return;
  }

  const botoes = estado.horarios.map((hora) =>
    el("button", {
      class: "horario",
      type: "button",
      "aria-pressed": String(hora === estado.hora),
      onClick: () => escolherHora(hora),
    }, hora)
  );
  trocarConteudo(tela.horarios, botoes);
}

function escolherHora(hora) {
  estado.hora = hora;
  limparAviso(tela.aviso);
  desenharHorarios();
  desenharResumo();
}

/* =====================================================================
   RESUMO
   ===================================================================== */
function desenharResumo() {
  const servico = estado.servicos.find((s) => s.id === estado.servicoId);
  const barbeiro = estado.barbeiros.find((b) => b.id === estado.barbeiroId);
  const data = lerDataHora(estado.data);

  document.getElementById("resumo-servico").textContent = servico ? servico.nome : "—";
  document.getElementById("resumo-barbeiro").textContent = barbeiro ? barbeiro.nome : "—";
  document.getElementById("resumo-data").textContent = `${paraDiaCurto(data)}/${data.getFullYear()}`;
  document.getElementById("resumo-duracao").textContent = servico ? formatarDuracao(servico.duracaoMinutos) : "—";
  document.getElementById("resumo-preco").textContent = servico ? formatarPreco(servico.preco) : "—";

  // Horário: "10:00 às 10:30" (o fim é o início + duração do serviço)
  let textoHorario = "—";
  if (estado.hora && servico) {
    const inicio = lerDataHora(`${estado.data}T${estado.hora}`);
    const fim = new Date(inicio.getTime() + servico.duracaoMinutos * 60000);
    textoHorario = `${estado.hora} às ${paraHora(fim)}`;
  }
  document.getElementById("resumo-horario").textContent = textoHorario;

  // O botão só fica ativo quando tudo foi escolhido (RNF04)
  tela.confirmar.disabled = !(estado.servicoId && estado.barbeiroId && estado.hora);
}

/* =====================================================================
   CONFIRMAR
   ===================================================================== */
async function confirmar() {
  // Desativa na hora: dois cliques seguidos geram uma requisição só (CT14)
  tela.confirmar.disabled = true;
  limparAviso(tela.aviso);

  // Formato ISO que o LocalDateTime do Java entende: 2026-12-01T14:30:00
  const inicio = `${estado.data}T${estado.hora}:00`;

  try {
    if (estado.remarcando) {
      await Api.patch(`/api/cliente/agendamentos/${estado.remarcando.id}/remarcar`, {
        barbeiroId: estado.barbeiroId,
        inicio,
      });
      window.location.href = "cliente.html?ok=remarcado";
      return;
    }

    const criado = await Api.post("/api/cliente/agendamentos", {
      barbeiroId: estado.barbeiroId,
      servicoId: estado.servicoId,
      inicio,
    });
    mostrarConfirmacao(criado);
  } catch (erro) {
    tratarErroAoConfirmar(erro);
  }
}

/*
  Erros possíveis (409):
  - "horário acabou de ser ocupado" (UC03 4a): recarrega os horários.
  - "já tem agendamento no dia" (UC03 4b, RN06): oferece remarcar.
  O texto vem do backend. Para saber qual dos dois foi, olhamos se a
  mensagem fala em "dia". Combine as mensagens com o backend!
*/
function tratarErroAoConfirmar(erro) {
  if (erro.status === 409 && /dia/i.test(erro.mensagem) && !/ocupado/i.test(erro.mensagem)) {
    // Garante um ponto final antes do link, mesmo se a mensagem vier sem ele
    const mensagem = /[.!?]$/.test(erro.mensagem) ? erro.mensagem : `${erro.mensagem}.`;
    mostrarAviso(tela.aviso, "erro", `${mensagem} `,
      el("a", { href: "cliente.html" }, "Remarcar o agendamento que você já tem"));
  } else {
    mostrarAviso(tela.aviso, "erro", erro.mensagem);
  }

  // Volta ao passo 4 com a lista atualizada (UC03 4a)
  estado.hora = null;
  desenharResumo();
  buscarHorarios();
  tela.aviso.scrollIntoView({ behavior: "smooth", block: "center" });
}

/* Esconde o formulário e mostra a confirmação (UC03 passo 5) */
function mostrarConfirmacao(agendamento) {
  const servico = estado.servicos.find((s) => s.id === estado.servicoId);
  const barbeiro = estado.barbeiros.find((b) => b.id === estado.barbeiroId);
  const inicio = lerDataHora(agendamento && agendamento.inicio ? agendamento.inicio : `${estado.data}T${estado.hora}`);

  document.getElementById("texto-confirmacao").textContent =
    `${servico.nome} com ${barbeiro.nome}, ${paraDiaCurto(inicio)} às ${paraHora(inicio)}. ` +
    "Você pode cancelar ou remarcar até 2 horas antes.";

  document.getElementById("tela-escolha").hidden = true;
  document.getElementById("tela-confirmacao").hidden = false;
}

iniciarAgendamento();
