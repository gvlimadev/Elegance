/* =====================================================================
   util.js — funções pequenas usadas por várias telas
   ---------------------------------------------------------------------
   Aqui ficam:
   - criação de elementos HTML com segurança (função el)
   - datas e horários (o backend usa ISO: 2026-12-01T14:30:00)
   - avisos na tela
   - proteção das áreas logadas (exigirPerfil) e o botão Sair
   ===================================================================== */

/*
  Telefone mostrado quando o cliente tenta cancelar ou remarcar com
  menos de 2 horas (UC05, exceção 2a). Troque pelo número real.
*/
const TELEFONE_BARBEARIA = "(62) 0000-0000";

/* Nomes legíveis para cada status do enum StatusAgendamento */
const NOMES_STATUS = {
  AGENDADO: "Agendado",
  EM_ATENDIMENTO: "Em atendimento",
  CONCLUIDO: "Concluído",
  CANCELADO: "Cancelado",
  NAO_COMPARECEU: "Não compareceu",
};

const DIAS_SEMANA = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const MESES = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];

/* ---------------------------------------------------------------------
   CRIAR ELEMENTOS
   ---------------------------------------------------------------------
   Por que não usar innerHTML com texto montado?
   Porque o nome do cliente vem do usuário. Se alguém se cadastrar com
   o nome "<img src=x onerror=alert(1)>", o innerHTML executaria esse
   código (ataque XSS). Com textContent o texto aparece literal, sem
   virar HTML. A função "el" monta elementos sempre desse jeito seguro.

   Exemplo:
     el("p", { class: "aviso" }, "Olá, ", nome)
   gera <p class="aviso">Olá, João</p>
   --------------------------------------------------------------------- */
function el(tag, atributos, ...filhos) {
  const elemento = document.createElement(tag);

  for (const [nome, valor] of Object.entries(atributos || {})) {
    if (valor === false || valor === null || valor === undefined) continue;

    if (nome.startsWith("on") && typeof valor === "function") {
      // onClick -> addEventListener("click", ...)
      elemento.addEventListener(nome.slice(2).toLowerCase(), valor);
    } else if (valor === true) {
      elemento.setAttribute(nome, ""); // atributo booleano: disabled, hidden...
    } else {
      elemento.setAttribute(nome, valor);
    }
  }

  for (const filho of filhos.flat()) {
    if (filho === null || filho === undefined || filho === false) continue;
    // Texto vira nó de texto (seguro); elemento entra como está.
    elemento.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
  }

  return elemento;
}

/* Apaga tudo que há dentro de um elemento e coloca os novos filhos. */
function trocarConteudo(elemento, ...filhos) {
  elemento.replaceChildren(...filhos.flat().filter(Boolean));
}

/* ---------------------------------------------------------------------
   DATAS
   ---------------------------------------------------------------------
   Cuidado clássico: new Date("2026-12-01") é lido como meia-noite UTC,
   o que no Brasil (UTC-3) vira 30/11 às 21h. Por isso montamos as datas
   com números (ano, mês, dia) e sempre no horário local.
   --------------------------------------------------------------------- */

/* "2026-12-01T14:30:00" ou "2026-12-01" -> objeto Date local */
function lerDataHora(texto) {
  const [data, hora = "00:00:00"] = texto.split("T");
  const [ano, mes, dia] = data.split("-").map(Number);
  const [h, m, s = 0] = hora.split(":").map(Number);
  return new Date(ano, mes - 1, dia, h, m, s);
}

/* Date -> "2026-12-01" (formato do <input type="date"> e da API) */
function paraDataIso(data) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

/* Date -> "14:30" */
function paraHora(data) {
  return String(data.getHours()).padStart(2, "0") + ":" + String(data.getMinutes()).padStart(2, "0");
}

/* Date -> "01/12/2026" */
function paraDataBr(data) {
  return data.toLocaleDateString("pt-BR");
}

/* Date -> "Ter, 01/12" */
function paraDiaCurto(data) {
  const semana = DIAS_SEMANA[data.getDay()];
  const nome = semana.charAt(0) + semana.slice(1).toLowerCase();
  const dia = String(data.getDate()).padStart(2, "0");
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  return `${nome}, ${dia}/${mes}`;
}

/* Data de hoje sem horário (meia-noite local) */
function hoje() {
  const agora = new Date();
  return new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
}

/* Soma (ou subtrai, com número negativo) dias a uma data */
function somarDias(data, dias) {
  const nova = new Date(data);
  nova.setDate(nova.getDate() + dias);
  return nova;
}

/*
  O backend pode mandar um horário livre como "09:00", "09:00:00" ou
  "2026-12-01T09:00:00", dependendo de como o DTO foi escrito.
  Esta função aceita os três e devolve sempre "09:00".
*/
function extrairHora(texto) {
  const parteHora = texto.includes("T") ? texto.split("T")[1] : texto;
  return parteHora.slice(0, 5);
}

/* 90 -> "1h 30min"; 45 -> "45 min" */
function formatarDuracao(minutos) {
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return resto ? `${horas}h ${resto}min` : `${horas}h`;
}

/* 35 -> "R$ 35,00" */
function formatarPreco(valor) {
  if (valor === null || valor === undefined) return "—";
  return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/* ---------------------------------------------------------------------
   AVISOS
   ---------------------------------------------------------------------
   Cada tela tem uma <div class="aviso" role="status">. role="status"
   faz o leitor de tela anunciar a mensagem quando ela muda.
   tipo: "erro", "sucesso" ou "info".
   "conteudo" pode ser um texto ou elementos criados com el().
   --------------------------------------------------------------------- */
function mostrarAviso(caixa, tipo, ...conteudo) {
  caixa.className = `aviso aviso--${tipo}`;
  trocarConteudo(caixa, ...conteudo);
}

function limparAviso(caixa) {
  caixa.className = "aviso";
  caixa.replaceChildren();
}

/* ---------------------------------------------------------------------
   SESSÃO E CABEÇALHO
   --------------------------------------------------------------------- */

/**
 * Garante que quem abriu a página tem o perfil certo.
 * Pergunta ao backend quem está logado (GET /api/auth/eu).
 * - Ninguém logado (401): Api já manda para o login.
 * - Perfil diferente: manda para a área certa.
 * Também escreve o nome no cabeçalho e liga o botão Sair.
 *
 * Importante: isso só melhora a experiência. Quem protege de verdade é
 * o AutenticacaoInterceptor do backend, porque o JS pode ser desligado.
 *
 * @param {"CLIENTE"|"BARBEIRO"} perfilEsperado
 * @returns {Promise<{id:number, nome:string, perfil:string}>}
 */
async function exigirPerfil(perfilEsperado) {
  const usuario = await Api.get("/api/auth/eu");

  if (usuario.perfil !== perfilEsperado) {
    window.location.href = paginaInicialDoPerfil(usuario.perfil);
    return new Promise(() => {}); // a página vai trocar
  }

  const nomeNoCabecalho = document.getElementById("nome-usuario");
  if (nomeNoCabecalho) {
    const primeiroNome = usuario.nome.split(" ")[0];
    nomeNoCabecalho.textContent =
      perfilEsperado === "BARBEIRO" ? `${primeiroNome} · Barbeiro` : `Olá, ${primeiroNome}`;
  }

  ligarBotaoSair();
  return usuario;
}

/* Para onde cada perfil vai depois do login */
function paginaInicialDoPerfil(perfil) {
  if (perfil === "BARBEIRO") return "barbeiro.html";
  return "cliente.html";
}

/* O botão Sair chama o logout e volta ao login */
function ligarBotaoSair() {
  const botao = document.getElementById("botao-sair");
  if (!botao) return;

  botao.addEventListener("click", async () => {
    botao.disabled = true;
    try {
      await Api.post("/api/auth/logout", undefined, { redirecionarSe401: false });
    } catch (erro) {
      // Mesmo se der erro (sessão já expirada), voltamos ao login.
    }
    window.location.href = "index.html";
  });
}

/*
  Lê um parâmetro da URL. Ex.: em agendar.html?remarcar=7,
  lerParametro("remarcar") devolve "7".
*/
function lerParametro(nome) {
  return new URLSearchParams(window.location.search).get(nome);
}
