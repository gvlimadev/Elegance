/* =====================================================================
   barbeiro.js — Área do barbeiro (barbeiro.html)
   Casos de uso: UC07, UC08, UC09 e UC10.
   ---------------------------------------------------------------------
   API usada (o barbeiro nunca manda o próprio id: vem da sessão):
     GET   /api/barbeiro/agenda?data=2026-12-01
           -> { agendamentos: [AgendamentoResponse...],
                intervalosLivres: [{ inicio, fim }...],
                tamanhoFila: 3 }
     PATCH /api/barbeiro/agendamentos/{id}/iniciar
     PATCH /api/barbeiro/agendamentos/{id}/concluir
     PATCH /api/barbeiro/agendamentos/{id}/falta
     GET   /api/barbeiro/fila         -> [{ nomeCliente, servicoId, chegada }...]
     POST  /api/barbeiro/fila         { nomeCliente, servicoId }
     POST  /api/barbeiro/fila/chamar  -> o agendamento de encaixe criado
     GET   /api/servicos              -> para o select e para o nome do serviço na fila
   ===================================================================== */

/* Tolerância de atraso antes de poder marcar falta (RN05) */
const TOLERANCIA_MINUTOS = 10;
/* De quanto em quanto tempo a tela se atualiza sozinha */
const ATUALIZAR_A_CADA_MS = 30 * 1000;

const estadoBarbeiro = {
  data: paraDataIso(hoje()), // dia mostrado na agenda
  servicos: [],
  agenda: null,              // última resposta de /api/barbeiro/agenda
  fila: [],
};

const telaBarbeiro = {
  aviso: document.getElementById("aviso"),
  avisoFila: document.getElementById("aviso-fila"),
  linhaTempo: document.getElementById("linha-tempo"),
  dataPorExtenso: document.getElementById("data-por-extenso"),
  inputData: document.getElementById("data-agenda"),
  listaFila: document.getElementById("lista-fila"),
  contadorFila: document.getElementById("contador-fila"),
  botaoChamar: document.getElementById("botao-chamar"),
  formFila: document.getElementById("form-fila"),
  selectServico: document.getElementById("fila-servico"),
  botaoEntrarFila: document.getElementById("botao-entrar-fila"),
};

/* A agenda mostrada é a de hoje? Ações (iniciar, fila...) só valem hoje. */
function eHoje() {
  return estadoBarbeiro.data === paraDataIso(hoje());
}

/* =====================================================================
   INÍCIO
   ===================================================================== */
async function iniciarAreaBarbeiro() {
  await exigirPerfil("BARBEIRO");

  try {
    estadoBarbeiro.servicos = await Api.get("/api/servicos");
  } catch (erro) {
    mostrarAviso(telaBarbeiro.aviso, "erro", erro.mensagem);
  }

  preencherSelectServicos();
  ligarEventosBarbeiro();
  await atualizarTudo();

  // Atualiza sozinho: novos agendamentos aparecem e o botão
  // "Não compareceu" libera quando a tolerância passa.
  setInterval(atualizarTudo, ATUALIZAR_A_CADA_MS);
}

function preencherSelectServicos() {
  const opcoes = estadoBarbeiro.servicos.map((s) =>
    el("option", { value: s.id }, `${s.nome} (${formatarDuracao(s.duracaoMinutos)})`)
  );
  trocarConteudo(telaBarbeiro.selectServico,
    el("option", { value: "" }, "Escolha o serviço"), opcoes);
}

function ligarEventosBarbeiro() {
  document.getElementById("dia-anterior").addEventListener("click", () => mudarDia(-1));
  document.getElementById("dia-seguinte").addEventListener("click", () => mudarDia(1));
  document.getElementById("voltar-hoje").addEventListener("click", () => irParaData(paraDataIso(hoje())));

  // Quando o barbeiro escolhe uma data no calendário
  telaBarbeiro.inputData.addEventListener("change", () => {
    if (telaBarbeiro.inputData.value) irParaData(telaBarbeiro.inputData.value);
  });

  telaBarbeiro.botaoChamar.addEventListener("click", chamarProximo);
  telaBarbeiro.formFila.addEventListener("submit", adicionarNaFila);
}

function mudarDia(quantos) {
  const nova = somarDias(lerDataHora(estadoBarbeiro.data), quantos);
  irParaData(paraDataIso(nova));
}

function irParaData(iso) {
  estadoBarbeiro.data = iso;
  limparAviso(telaBarbeiro.aviso);
  atualizarTudo();
}

/* Busca agenda e fila e redesenha */
async function atualizarTudo() {
  await Promise.all([carregarAgenda(), carregarFila()]);
}

/* =====================================================================
   AGENDA DO DIA (UC07)
   ===================================================================== */
async function carregarAgenda() {
  const data = lerDataHora(estadoBarbeiro.data);
  telaBarbeiro.inputData.value = estadoBarbeiro.data;
  // Ex.: "terça-feira, 1 de dezembro de 2026"
  telaBarbeiro.dataPorExtenso.textContent =
    data.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) +
    (eHoje() ? " · hoje" : "");

  try {
    estadoBarbeiro.agenda = await Api.get(`/api/barbeiro/agenda?data=${estadoBarbeiro.data}`);
  } catch (erro) {
    trocarConteudo(telaBarbeiro.linhaTempo);
    mostrarAviso(telaBarbeiro.aviso, "erro", erro.mensagem);
    return;
  }

  desenharAgenda();
}

/*
  Junta agendamentos e intervalos livres numa lista só e ordena por
  horário de início. Os cancelados não aparecem: o horário deles já
  virou intervalo livre.
*/
function desenharAgenda() {
  const agenda = estadoBarbeiro.agenda;
  const agendamentos = (agenda.agendamentos || []).filter((a) => a.status !== "CANCELADO");

  if (agendamentos.length === 0) {
    // UC07, exceção 2a
    trocarConteudo(telaBarbeiro.linhaTempo,
      el("div", { class: "vazio" },
        el("p", {}, "Agenda livre."),
        el("p", { class: "passo__nota" }, "Nenhum agendamento para este dia.")
      )
    );
    return;
  }

  const itens = [
    ...agendamentos.map((a) => ({ tipo: "agendamento", inicio: a.inicio, dados: a })),
    ...(agenda.intervalosLivres || []).map((l) => ({ tipo: "livre", inicio: l.inicio, dados: l })),
  ];
  itens.sort((x, y) => lerDataHoraFlexivel(x.inicio) - lerDataHoraFlexivel(y.inicio));

  trocarConteudo(telaBarbeiro.linhaTempo,
    itens.map((item) => item.tipo === "livre" ? criarItemLivre(item.dados) : criarItemAgendamento(item.dados))
  );
}

/*
  Os intervalos livres podem vir só com a hora ("10:30:00") ou com data
  e hora. Esta função aceita os dois, usando o dia mostrado na agenda.
*/
function lerDataHoraFlexivel(texto) {
  return texto.includes("T") ? lerDataHora(texto) : lerDataHora(`${estadoBarbeiro.data}T${texto}`);
}

function criarItemLivre(intervalo) {
  const inicio = lerDataHoraFlexivel(intervalo.inicio);
  const fim = lerDataHoraFlexivel(intervalo.fim);
  const minutos = Math.round((fim - inicio) / 60000);

  return el("div", { class: "item-agenda item-agenda--livre" },
    el("span", { class: "item-agenda__hora" }, `${paraHora(inicio)} – ${paraHora(fim)}`),
    el("span", {}, `Intervalo livre · ${formatarDuracao(minutos)}`)
  );
}

function criarItemAgendamento(agendamento) {
  const inicio = lerDataHora(agendamento.inicio);
  const fim = lerDataHora(agendamento.fim);

  return el("article", { class: `item-agenda item-agenda--${agendamento.status}` },
    el("span", { class: "item-agenda__hora" }, `${paraHora(inicio)} – ${paraHora(fim)}`),
    el("div", { class: "item-agenda__info" },
      el("span", { class: "item-agenda__cliente" }, agendamento.nomeCliente),
      el("span", { class: "item-agenda__servico" }, agendamento.nomeServico)
    ),
    agendamento.encaixe ? el("span", { class: "etiqueta etiqueta--ENCAIXE" }, "Encaixe") : null,
    el("span", { class: `etiqueta etiqueta--${agendamento.status}` }, NOMES_STATUS[agendamento.status]),
    criarAcoes(agendamento, inicio)
  );
}

/*
  Botões de cada agendamento, conforme o status:
    AGENDADO        -> Iniciar  +  Não compareceu
    EM_ATENDIMENTO  -> Concluir
    outros          -> nenhum
  Só aparecem na agenda de hoje.
*/
function criarAcoes(agendamento, inicio) {
  const acoes = el("div", { class: "item-agenda__acoes" });
  if (!eHoje()) return acoes;

  if (agendamento.status === "AGENDADO") {
    acoes.append(
      el("button", {
        class: "botao botao--pequeno",
        type: "button",
        onClick: (e) => executarAcao(e.currentTarget, agendamento.id, "iniciar"),
      }, "Iniciar"),
      criarBotaoFalta(agendamento, inicio)
    );
  }

  if (agendamento.status === "EM_ATENDIMENTO") {
    acoes.append(
      el("button", {
        class: "botao botao--pequeno",
        type: "button",
        onClick: (e) => executarAcao(e.currentTarget, agendamento.id, "concluir"),
      }, "Concluir")
    );
  }

  return acoes;
}

/*
  "Não compareceu" só libera 10 minutos depois do início (RN05, CT11).
  Antes disso o botão fica desativado e mostra a hora em que libera.
  O backend confere de novo e responde 409 se for cedo demais.
*/
function criarBotaoFalta(agendamento, inicio) {
  const liberaEm = new Date(inicio.getTime() + TOLERANCIA_MINUTOS * 60000);
  const liberado = new Date() >= liberaEm;

  const botao = el("button", {
    class: "botao botao--neutro botao--pequeno",
    type: "button",
    disabled: !liberado,
    title: liberado ? "" : `Disponível a partir das ${paraHora(liberaEm)}`,
    onClick: (e) => executarAcao(e.currentTarget, agendamento.id, "falta"),
  }, "Não compareceu");

  if (liberado) return botao;

  // Junta o botão e a dica numa coluna
  return el("div", { class: "campo" },
    botao,
    el("span", { class: "item-agenda__espera" }, `libera às ${paraHora(liberaEm)}`)
  );
}

/**
 * Executa iniciar, concluir ou falta.
 * Depois de concluir ou marcar falta, se houver gente na fila, sugere
 * chamar o próximo (UC09 passo 2 e UC10).
 */
async function executarAcao(botao, id, acao) {
  botao.disabled = true;
  limparAviso(telaBarbeiro.aviso);

  try {
    await Api.patch(`/api/barbeiro/agendamentos/${id}/${acao}`);
  } catch (erro) {
    // 409 iniciar: já há um atendimento em andamento (UC09 1a)
    // 409 falta: ainda dentro da tolerância (UC10 2a)
    mostrarAviso(telaBarbeiro.aviso, "erro", erro.mensagem);
    botao.disabled = false;
    return;
  }

  await atualizarTudo();

  const naFila = estadoBarbeiro.fila.length;
  if ((acao === "concluir" || acao === "falta") && naFila > 0) {
    mostrarAviso(telaBarbeiro.aviso, "info",
      `${acao === "falta" ? "Horário liberado. " : "Atendimento concluído. "}` +
      `Há ${naFila} ${naFila === 1 ? "pessoa" : "pessoas"} na fila de encaixe: clique em "Chamar próximo".`);
    telaBarbeiro.botaoChamar.focus();
  } else if (acao === "concluir") {
    mostrarAviso(telaBarbeiro.aviso, "sucesso", "Atendimento concluído.");
  } else if (acao === "falta") {
    mostrarAviso(telaBarbeiro.aviso, "sucesso", "Falta registrada. O horário foi liberado.");
  }
}

/* =====================================================================
   FILA DE ENCAIXE (UC08)
   ===================================================================== */
async function carregarFila() {
  try {
    estadoBarbeiro.fila = await Api.get("/api/barbeiro/fila");
  } catch (erro) {
    mostrarAviso(telaBarbeiro.avisoFila, "erro", erro.mensagem);
    return;
  }
  desenharFila();
}

function nomeDoServico(item) {
  if (item.nomeServico) return item.nomeServico;
  const servico = estadoBarbeiro.servicos.find((s) => s.id === item.servicoId);
  return servico ? `${servico.nome} · ${formatarDuracao(servico.duracaoMinutos)}` : "Serviço";
}

function desenharFila() {
  const fila = estadoBarbeiro.fila;
  telaBarbeiro.contadorFila.textContent = `${fila.length} na fila`;

  // A fila é sempre a de hoje (RN09 esvazia à meia-noite).
  // Olhando outro dia, as ações da fila ficam desligadas.
  telaBarbeiro.botaoChamar.disabled = !eHoje() || fila.length === 0;
  telaBarbeiro.botaoEntrarFila.disabled = !eHoje();

  if (fila.length === 0) {
    // UC08, exceção 3a
    trocarConteudo(telaBarbeiro.listaFila,
      el("li", { class: "fila__vazia" }, "Ninguém aguardando."));
    return;
  }

  const itens = fila.map((item, indice) =>
    el("li", { class: "fila__item" },
      el("span", { class: "fila__posicao", "aria-label": `Posição ${indice + 1}` }, String(indice + 1)),
      el("div", { class: "fila__textos" },
        el("span", { class: "fila__nome" }, item.nomeCliente),
        el("span", { class: "fila__detalhe" }, nomeDoServico(item))
      ),
      item.chegada
        ? el("span", { class: "fila__chegada", title: "Hora de chegada" }, paraHora(lerDataHoraFlexivel(item.chegada)))
        : null
    )
  );
  trocarConteudo(telaBarbeiro.listaFila, itens);
}

/* UC08 passos 3 a 6: chama o primeiro da fila */
async function chamarProximo() {
  telaBarbeiro.botaoChamar.disabled = true;
  limparAviso(telaBarbeiro.avisoFila);

  try {
    const encaixe = await Api.post("/api/barbeiro/fila/chamar");
    const nome = encaixe && encaixe.nomeCliente ? encaixe.nomeCliente : "O próximo cliente";
    mostrarAviso(telaBarbeiro.avisoFila, "sucesso", `${nome} foi chamado e entrou na agenda como encaixe.`);
  } catch (erro) {
    // 409: fila vazia (3a) ou o serviço não cabe no intervalo livre (4a).
    // Nesse caso ninguém é chamado e a fila não muda (CT10).
    mostrarAviso(telaBarbeiro.avisoFila, "erro", erro.mensagem);
  }

  await atualizarTudo(); // reativa o botão conforme a fila
}

/* UC08 passos 1 e 2: inclui um cliente no fim da fila */
const validarFormFila = prepararValidacao({
  "fila-nome": Validacao.nome,
  "fila-servico": (valor) => (valor ? "" : "Escolha o serviço."),
});

async function adicionarNaFila(evento) {
  evento.preventDefault();
  limparAviso(telaBarbeiro.avisoFila);
  if (!validarFormFila()) return;

  const campoNome = document.getElementById("fila-nome");
  const dados = {
    nomeCliente: campoNome.value.trim(),
    servicoId: Number(telaBarbeiro.selectServico.value), // o select devolve texto; a API espera número
  };

  telaBarbeiro.botaoEntrarFila.disabled = true;

  try {
    await Api.post("/api/barbeiro/fila", dados);
    await carregarFila();
    const posicao = estadoBarbeiro.fila.length;
    mostrarAviso(telaBarbeiro.avisoFila, "sucesso", `${dados.nomeCliente} entrou na fila na posição ${posicao}.`);
    telaBarbeiro.formFila.reset();
    campoNome.focus();
  } catch (erro) {
    mostrarAviso(telaBarbeiro.avisoFila, "erro", erro.mensagem);
  }

  telaBarbeiro.botaoEntrarFila.disabled = !eHoje();
}

iniciarAreaBarbeiro();
