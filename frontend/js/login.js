/* =====================================================================
   login.js — tela de login (index.html), caso de uso UC02
   ---------------------------------------------------------------------
   Fluxo:
   1. Ao abrir, pergunta ao backend se já existe sessão. Se existir,
      pula direto para a área do perfil.
   2. No envio, valida os campos, desativa o botão e chama
      POST /api/auth/login com { email, senha }.
   3. Deu certo: o backend devolve { id, nome, perfil } e abre a sessão
      (cookie JSESSIONID). Vamos para cliente.html ou barbeiro.html.
   4. Deu errado (401): mostramos "E-mail ou senha inválidos", sem dizer
      qual dos dois está errado (UC02, exceção 2a; teste CT08).
   ===================================================================== */

const formLogin = document.getElementById("form-login");
const campoEmail = document.getElementById("email");
const campoSenha = document.getElementById("senha");
const botaoEntrar = document.getElementById("botao-entrar");
const avisoLogin = document.getElementById("aviso");

/*
  No login só conferimos se os campos foram preenchidos e se o e-mail
  tem formato válido. O tamanho da senha não é checado aqui: quem
  decide se a senha está certa é o backend.
*/
const validarLogin = prepararValidacao({
  email: Validacao.email,
  senha: (valor) => Validacao.obrigatorio(valor, "sua senha"),
});

/* Passo 1: já está logado? */
async function verificarSessaoAberta() {
  try {
    // redirecionarSe401: false porque aqui 401 é o normal (ninguém logado).
    const usuario = await Api.get("/api/auth/eu", { redirecionarSe401: false });
    window.location.href = paginaInicialDoPerfil(usuario.perfil);
  } catch (erro) {
    // Ninguém logado ou servidor fora do ar: fica na tela de login.
  }
}

/*
  Vindo do cadastro, a URL traz index.html?cadastro=ok&email=...
  Mostramos o aviso de sucesso e já deixamos o e-mail preenchido.
*/
function mostrarMensagemDoCadastro() {
  if (lerParametro("cadastro") === "ok") {
    mostrarAviso(avisoLogin, "sucesso", "Conta criada! Agora é só entrar com seu e-mail e senha.");
  }
  const email = lerParametro("email");
  if (email) {
    campoEmail.value = email;
    campoSenha.focus();
  }
}

/* Passos 2 a 4: envio do formulário */
formLogin.addEventListener("submit", async (evento) => {
  // Impede o envio padrão do formulário (que recarregaria a página).
  evento.preventDefault();
  limparAviso(avisoLogin);

  if (!validarLogin()) return;

  // Desativa o botão para não mandar duas vezes (RNF04)
  botaoEntrar.disabled = true;
  botaoEntrar.textContent = "Entrando...";

  try {
    const usuario = await Api.post(
      "/api/auth/login",
      { email: campoEmail.value.trim(), senha: campoSenha.value },
      { redirecionarSe401: false }
    );
    window.location.href = paginaInicialDoPerfil(usuario.perfil);
  } catch (erro) {
    const mensagem = erro.status === 401 ? "E-mail ou senha inválidos." : erro.mensagem;
    mostrarAviso(avisoLogin, "erro", mensagem);
    campoSenha.value = "";
    campoSenha.focus();
    botaoEntrar.disabled = false;
    botaoEntrar.textContent = "Entrar";
  }
});

verificarSessaoAberta();
mostrarMensagemDoCadastro();
