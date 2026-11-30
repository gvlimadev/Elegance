/* =====================================================================
   cliente.js — Meus agendamentos (cliente.html)
   Casos de uso: UC04 (consultar), UC05 (cancelar), atalho para UC06.
   ---------------------------------------------------------------------
   API usada:
     GET   /api/cliente/agendamentos               -> lista do cliente
     PATCH /api/cliente/agendamentos/{id}/cancelar -> cancela

   Formato esperado de cada agendamento (AgendamentoResponse):
     {
       id: 7,
       nomeServico: "Corte de cabelo",
       nomeBarbeiro: "Carlos",
       inicio: "2026-12-05T10:00:00",
       fim:    "2026-12-05T10:30:00",
       status: "AGENDADO",
       podeAlterar: true      // calculado no backend pela RN04 (2 horas)
     }
   ===================================================================== */

const listaProximos = document.getElementById("lista-proximos");
const listaAnteriores = document.getElementById("lista-anteriores");
const secaoAnteriores = document.getElementById("secao-anteriores");
const avisoCliente = document.getElementById("aviso");

/* Ponto de partida da página */
async function iniciarAreaCliente() {
  await exigirPerfil("CLIENTE");
  mostrarAvisoDaUrl();
  await carregarAgendamentos();
}

/*
  Depois de agendar ou remarcar, a tela de agendar volta para cá com
  ?ok=agendado ou ?ok=remarcado na URL. Mostramos uma confirmação.
*/
function mostrarAvisoDaUrl() {
  const ok = lerParametro("ok");
  if (ok === "remarcado") mostrarAviso(avisoCliente, "sucesso", "Agendamento remarcado.");
  if (ok === "agendado") mostrarAviso(avisoCliente, "sucesso", "Horário agendado.");
}

/* Busca a lista no backend e separa em próximos e anteriores */
async function carregarAgendamentos() {
  let agendamentos;
  try {
    agendamentos = await Api.get("/api/cliente/agendamentos");
  } catch (erro) {
    trocarConteudo(listaProximos);
    mostrarAviso(avisoCliente, "erro", erro.mensagem);
    return;
  }

  const agora = new Date();

  // "Próximo" = ainda vai acontecer e não foi cancelado nem concluído.
  const proximos = agendamentos
    .filter((a) => estaAtivo(a) && lerDataHora(a.fim) > agora)
    .sort((a, b) => lerDataHora(a.inicio) - lerDataHora(b.inicio)); // mais cedo primeiro

  // O resto é histórico, do mais recente para o mais antigo.
  const anteriores = agendamentos
    .filter((a) => !proximos.includes(a))
    .sort((a, b) => lerDataHora(b.inicio) - lerDataHora(a.inicio));

  desenharProximos(proximos);
  desenharAnteriores(anteriores);
}

function estaAtivo(agendamento) {
  return agendamento.status === "AGENDADO" || agendamento.status === "EM_ATENDIMENTO";
}

/* ---------------------------------------------------------------------
   PRÓXIMOS
   --------------------------------------------------------------------- */
function desenharProximos(proximos) {
  if (proximos.length === 0) {
    // Lista vazia (UC04, exceção 2a): mostra o botão "Agendar"
    trocarConteudo(
      listaProximos,
      el("div", { class: "vazio" },
        el("p", {}, "Você não tem horários marcados."),
        el("a", { class: "botao", href: "agendar.html" }, "Agendar horário")
      )
    );
    return;
  }

  trocarConteudo(listaProximos, proximos.map(criarCartaoProximo));
}

/* Monta o cartão de um agendamento futuro */
function criarCartaoProximo(agendamento) {
  const inicio = lerDataHora(agendamento.inicio);
  const fim = lerDataHora(agendamento.fim);
  const acoes = el("div", { class: "cartao-agendamento__acoes" });

  const cartao = el("article", { class: "cartao-agendamento" },
    // Quadrado com dia e mês
    el("div", { class: "data-bloco" },
      el("span", { class: "data-bloco__dia" }, String(inicio.getDate()).padStart(2, "0")),
      el("span", { class: "data-bloco__mes" }, MESES[inicio.getMonth()])
    ),
    // Textos
    el("div", { class: "cartao-agendamento__info" },
      el("span", { class: "cartao-agendamento__servico" }, agendamento.nomeServico),
      el("span", { class: "cartao-agendamento__detalhe" },
        `${paraDiaCurto(inicio)}, ${paraHora(inicio)} às ${paraHora(fim)} · com ${agendamento.nomeBarbeiro}`
      )
    ),
    el("span", { class: `etiqueta etiqueta--${agendamento.status}` }, NOMES_STATUS[agendamento.status]),
    acoes
  );

  desenharAcoesNormais(acoes, agendamento);
  return cartao;
}

/*
  Pode alterar? O backend manda "podeAlterar" (RN04). Se por algum
  motivo o campo não vier, calculamos aqui: faltam 2 horas ou mais?
*/
function podeAlterar(agendamento) {
  if (typeof agendamento.podeAlterar === "boolean") return agendamento.podeAlterar;
  const duasHoras = 2 * 60 * 60 * 1000; // em milissegundos
  return agendamento.status === "AGENDADO" && lerDataHora(agendamento.inicio) - new Date() >= duasHoras;
}

/* Botões Remarcar e Cancelar (ou o aviso de que não dá mais) */
function desenharAcoesNormais(acoes, agendamento) {
  if (!podeAlterar(agendamento)) {
    // Menos de 2 horas (UC05/UC06, exceção 2a): mostra o telefone
    trocarConteudo(acoes,
      el("p", { class: "cartao-agendamento__bloqueado" },
        `Faltam menos de 2 horas. Para alterar, ligue para a barbearia: ${TELEFONE_BARBEARIA}`
      )
    );
    return;
  }

  trocarConteudo(acoes,
    // Remarcar abre a tela de agendar em modo de remarcação
    el("a", { class: "botao botao--contorno botao--pequeno", href: `agendar.html?remarcar=${agendamento.id}` },
      "Remarcar"
    ),
    el("button", {
      class: "botao botao--neutro botao--pequeno",
      type: "button",
      onClick: () => pedirConfirmacao(acoes, agendamento),
    }, "Cancelar")
  );
}

/*
  UC05 passo 1: o cliente clica em "Cancelar" e CONFIRMA.
  Em vez de usar window.confirm (a caixinha feia do navegador), os
  botões do próprio cartão viram "Sim, cancelar" e "Voltar".
*/
function pedirConfirmacao(acoes, agendamento) {
  const botaoSim = el("button", {
    class: "botao botao--pequeno",
    type: "button",
    onClick: () => cancelar(agendamento, botaoSim),
  }, "Sim, cancelar");

  trocarConteudo(acoes,
    el("span", { class: "texto-apagado" }, "Cancelar este horário?"),
    botaoSim,
    el("button", {
      class: "botao botao--neutro botao--pequeno",
      type: "button",
      onClick: () => desenharAcoesNormais(acoes, agendamento),
    }, "Voltar")
  );

  botaoSim.focus();
}

/* UC05 passo 2: manda o cancelamento para o backend */
async function cancelar(agendamento, botao) {
  botao.disabled = true;
  limparAviso(avisoCliente);

  try {
    await Api.patch(`/api/cliente/agendamentos/${agendamento.id}/cancelar`);
    mostrarAviso(avisoCliente, "sucesso", "Agendamento cancelado. O horário foi liberado.");
  } catch (erro) {
    // 409: faltam menos de 2 horas (o backend confere de novo)
    const texto = erro.status === 409
      ? `${erro.mensagem} Ligue para a barbearia: ${TELEFONE_BARBEARIA}`
      : erro.mensagem;
    mostrarAviso(avisoCliente, "erro", texto);
  }

  // Recarrega a lista para refletir o que está gravado no servidor.
  await carregarAgendamentos();
}

/* ---------------------------------------------------------------------
   ANTERIORES
   --------------------------------------------------------------------- */
function desenharAnteriores(anteriores) {
  secaoAnteriores.hidden = anteriores.length === 0;

  const linhas = anteriores.map((a) => {
    const inicio = lerDataHora(a.inicio);
    return el("tr", {},
      el("td", {}, `${paraDataBr(inicio)}, ${paraHora(inicio)}`),
      el("td", {}, a.nomeServico),
      el("td", {}, a.nomeBarbeiro),
      el("td", {}, el("span", { class: `etiqueta etiqueta--${a.status}` }, NOMES_STATUS[a.status]))
    );
  });

  trocarConteudo(listaAnteriores, linhas);
}

iniciarAreaCliente();
