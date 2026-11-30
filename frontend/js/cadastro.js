/* =====================================================================
   cadastro.js — tela de cadastro (cadastro.html), caso de uso UC01
   ---------------------------------------------------------------------
   Fluxo:
   1. O cliente preenche nome, telefone, e-mail e senha.
   2. O JS valida cada campo ao sair dele e tudo de novo no envio.
   3. Com tudo certo, desativa o botão e chama
      POST /api/auth/cadastro com { nome, telefone, email, senha }.
   4. 201: volta ao login já com o e-mail preenchido.
      409: e-mail já cadastrado (UC01, exceção 3a): avisa e oferece "Entrar".
      400: o backend recusou algum campo: mostra a mensagem dele.
   ===================================================================== */

const formCadastro = document.getElementById("form-cadastro");
const botaoCriar = document.getElementById("botao-criar");
const avisoCadastro = document.getElementById("aviso");

// A máscara formata o telefone enquanto a pessoa digita
aplicarMascaraTelefone(document.getElementById("telefone"));

/* Uma regra de validação (validacao.js) para cada id de campo */
const validarCadastro = prepararValidacao({
  nome: Validacao.nome,
  telefone: Validacao.telefone,
  email: Validacao.email,
  senha: Validacao.senha,
});

formCadastro.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  limparAviso(avisoCadastro);

  if (!validarCadastro()) return;

  // Lê os valores. O telefone vai só com os números ("62999998888"):
  // o backend não precisa se preocupar com parênteses e traço.
  const dados = {
    nome: document.getElementById("nome").value.trim(),
    telefone: document.getElementById("telefone").value.replace(/\D/g, ""),
    email: document.getElementById("email").value.trim().toLowerCase(),
    senha: document.getElementById("senha").value,
  };

  botaoCriar.disabled = true; // evita cadastro duplo (RNF04)
  botaoCriar.textContent = "Criando conta...";

  try {
    await Api.post("/api/auth/cadastro", dados, { redirecionarSe401: false });

    // encodeURIComponent protege caracteres especiais do e-mail na URL
    window.location.href = `index.html?cadastro=ok&email=${encodeURIComponent(dados.email)}`;
  } catch (erro) {
    if (erro.status === 409) {
      // E-mail já existe: oferece ir para o login (UC01, 3a; teste CT07)
      mostrarAviso(
        avisoCadastro,
        "erro",
        "Este e-mail já tem cadastro. ",
        el("a", { href: `index.html?email=${encodeURIComponent(dados.email)}` }, "Entrar")
      );
      mostrarErroCampo(document.getElementById("email"), "Use outro e-mail ou entre com este.");
    } else {
      mostrarAviso(avisoCadastro, "erro", erro.mensagem);
    }

    botaoCriar.disabled = false;
    botaoCriar.textContent = "Criar conta";
  }
});
