/* =====================================================================
   api.js — toda conversa com o backend passa por aqui
   ---------------------------------------------------------------------
   Por que um arquivo só para isso?
   - As outras telas não precisam saber de fetch, cabeçalhos ou códigos
     HTTP: elas chamam Api.get("/api/...") e recebem o JSON pronto.
   - O tratamento de erro fica num lugar só. O backend sempre devolve
     os erros no formato { "mensagem": "..." } (TratadorDeErros), e aqui
     transformamos isso num ErroApi com .status e .mensagem.

   Códigos que o front trata (guia do backend):
     200/201/204 deu certo
     400 dado inválido          -> mostra a mensagem
     401 não está logado        -> volta para o login
     403 área de outro perfil   -> volta para o login
     409 regra de negócio       -> mostra a mensagem
   ===================================================================== */

/*
  Endereço do backend.
  - Servindo o front pelo próprio Spring Boot (pasta static), deixe vazio:
    as chamadas vão para o mesmo endereço da página (localhost:8080).
  - Se abrir as páginas pelo Live Server (porta 5500), troque para
    "http://localhost:8080". O WebConfig do backend já libera o CORS.
*/
const API_BASE = "";

/*
  Erro próprio da API. Estende Error para manter a pilha de chamadas
  e acrescenta o código HTTP, para a tela decidir o que fazer.
*/
class ErroApi extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
    this.mensagem = mensagem;
  }
}

const Api = {
  /**
   * Faz uma requisição e devolve o corpo já convertido de JSON.
   * @param {string} metodo  "GET", "POST" ou "PATCH"
   * @param {string} caminho por exemplo "/api/auth/login"
   * @param {object} [corpo] objeto que vira JSON no corpo
   * @param {object} [opcoes] { redirecionarSe401: false } para não sair da página
   */
  async requisitar(metodo, caminho, corpo, opcoes = {}) {
    const redirecionarSe401 = opcoes.redirecionarSe401 !== false;

    const configuracao = {
      method: metodo,
      headers: { Accept: "application/json" },
      // "include" manda o cookie JSESSIONID mesmo vindo de outra porta
      // (Live Server). Na mesma origem não faz diferença.
      credentials: "include",
    };

    if (corpo !== undefined) {
      configuracao.headers["Content-Type"] = "application/json";
      configuracao.body = JSON.stringify(corpo);
    }

    let resposta;
    try {
      resposta = await fetch(API_BASE + caminho, configuracao);
    } catch (falhaDeRede) {
      // fetch só "falha" quando nem chegou ao servidor (servidor parado,
      // sem rede). Erros 4xx e 5xx chegam normalmente em "resposta".
      throw new ErroApi(0, "Não foi possível falar com o servidor. Confira se o backend está rodando.");
    }

    // 204 No Content (ex.: logout) não tem corpo para ler
    const texto = resposta.status === 204 ? "" : await resposta.text();
    const dados = texto ? lerJson(texto) : null;

    if (resposta.ok) {
      return dados;
    }

    // Sessão expirada ou página de outro perfil: volta ao login.
    if ((resposta.status === 401 || resposta.status === 403) && redirecionarSe401) {
      window.location.href = "index.html";
      // Devolve uma promessa que nunca termina: a página vai trocar,
      // então não adianta o código da tela continuar.
      return new Promise(() => {});
    }

    const mensagem = (dados && dados.mensagem) || mensagemPadrao(resposta.status);
    throw new ErroApi(resposta.status, mensagem);
  },

  get(caminho, opcoes) {
    return this.requisitar("GET", caminho, undefined, opcoes);
  },

  post(caminho, corpo, opcoes) {
    return this.requisitar("POST", caminho, corpo, opcoes);
  },

  patch(caminho, corpo, opcoes) {
    return this.requisitar("PATCH", caminho, corpo, opcoes);
  },
};

/* Tenta converter o texto em JSON; se não for JSON, devolve null. */
function lerJson(texto) {
  try {
    return JSON.parse(texto);
  } catch (e) {
    return null;
  }
}

/* Mensagem de reserva quando o backend não mandou "mensagem". */
function mensagemPadrao(status) {
  if (status === 400) return "Confira os dados informados.";
  if (status === 404) return "Não encontrado.";
  if (status === 409) return "Não foi possível concluir: uma regra do sistema impediu.";
  return "Algo deu errado no servidor. Tente de novo em instantes.";
}
