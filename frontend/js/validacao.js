/* =====================================================================
   validacao.js — regras de validação dos formulários (ERS v0.9, RNF04)
   ---------------------------------------------------------------------
   RNF04 pede, antes do envio: campos obrigatórios, e-mail válido,
   telefone com DDD, senha com no mínimo 8 caracteres, datas passadas
   ou além de 30 dias bloqueadas e botão desativado após o 1º clique.

   Cada regra é uma função que recebe o valor e devolve:
     ""          -> está tudo certo
     "mensagem"  -> o texto do erro, que aparece embaixo do campo

   Lembrete: o backend repete tudo isso (@NotBlank, @Email, @Size...),
   porque o usuário pode desligar o JavaScript (teste CT13).
   ===================================================================== */

const Validacao = {
  obrigatorio(valor, nomeDoCampo) {
    return valor.trim() === "" ? `Informe ${nomeDoCampo}.` : "";
  },

  nome(valor) {
    const texto = valor.trim();
    if (texto === "") return "Informe seu nome.";
    if (texto.length < 3) return "O nome precisa ter pelo menos 3 letras.";
    return "";
  },

  /*
    Expressão regular (regex) simples para e-mail:
      [^\s@]+   um ou mais caracteres que não são espaço nem @
      @         a arroba
      [^\s@]+   o domínio (ex.: gmail)
      \.        um ponto
      [^\s@]{2,} a terminação com 2 letras ou mais (ex.: com, br)
    Não pega todos os casos do mundo, mas pega os erros comuns
    ("joao@email", "joao.com", "joao @email.com").
  */
  email(valor) {
    const texto = valor.trim();
    if (texto === "") return "Informe seu e-mail.";
    const formato = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    return formato.test(texto) ? "" : "Digite um e-mail válido, por exemplo nome@email.com.";
  },

  /*
    Telefone com DDD: tiramos tudo que não é número e contamos.
    10 dígitos = fixo (62 3333-4444); 11 dígitos = celular (62 99999-8888).
    O DDD não começa com 0.
  */
  telefone(valor) {
    const numeros = valor.replace(/\D/g, ""); // \D = qualquer coisa que não é dígito
    if (numeros === "") return "Informe seu telefone.";
    if (numeros.length < 10 || numeros.length > 11 || numeros[0] === "0") {
      return "Digite o telefone com DDD, por exemplo (62) 99999-9999.";
    }
    return "";
  },

  senha(valor) {
    if (valor === "") return "Crie uma senha.";
    if (valor.length < 8) return "A senha precisa ter no mínimo 8 caracteres.";
    return "";
  },

  /*
    Data de agendamento (RN02): de hoje até 30 dias à frente.
    "valor" vem no formato do input date: "2026-12-01".
  */
  dataAgendamento(valor) {
    if (!valor) return "Escolha uma data.";
    const data = lerDataHora(valor);
    const primeiroDia = hoje();
    const ultimoDia = somarDias(primeiroDia, 30);
    if (data < primeiroDia) return "Essa data já passou.";
    if (data > ultimoDia) return "Só é possível agendar com até 30 dias de antecedência.";
    return "";
  },
};

/* ---------------------------------------------------------------------
   Ligação entre as regras e o HTML
   ---------------------------------------------------------------------
   Para cada campo, o HTML tem:
     <input id="email" aria-describedby="email-erro">
     <span id="email-erro" class="campo__erro"></span>

   mostrarErroCampo escreve a mensagem no <span> e marca o input com
   aria-invalid. O CSS usa aria-invalid para pintar a borda de vermelho,
   e o leitor de tela lê a mensagem por causa do aria-describedby.
   --------------------------------------------------------------------- */
function mostrarErroCampo(input, mensagem) {
  const caixaErro = document.getElementById(`${input.id}-erro`);
  if (caixaErro) caixaErro.textContent = mensagem;

  if (mensagem) {
    input.setAttribute("aria-invalid", "true");
  } else {
    input.removeAttribute("aria-invalid");
  }
}

/**
 * Liga a validação a um formulário.
 * - Valida cada campo quando o usuário sai dele (evento "blur"),
 *   para não mostrar erro enquanto a pessoa ainda está digitando.
 * - Se o campo já está com erro, revalida a cada tecla ("input"),
 *   para a mensagem sumir assim que o valor ficar certo.
 *
 * @param {Object<string, function>} regras  { idDoCampo: funçãoDeValidação }
 * @returns {function(): boolean}  função que valida tudo e diz se está ok
 */
function prepararValidacao(regras) {
  for (const [id, regra] of Object.entries(regras)) {
    const input = document.getElementById(id);

    input.addEventListener("blur", () => {
      // Campo vazio que ainda não foi tocado de verdade: não acusa no blur.
      if (input.value === "" && !input.hasAttribute("aria-invalid")) return;
      mostrarErroCampo(input, regra(input.value));
    });

    input.addEventListener("input", () => {
      if (input.hasAttribute("aria-invalid")) {
        mostrarErroCampo(input, regra(input.value));
      }
    });
  }

  // Validação completa, usada no envio do formulário.
  return function validarTudo() {
    let primeiroComErro = null;

    for (const [id, regra] of Object.entries(regras)) {
      const input = document.getElementById(id);
      const mensagem = regra(input.value);
      mostrarErroCampo(input, mensagem);
      if (mensagem && !primeiroComErro) primeiroComErro = input;
    }

    // Leva o cursor ao primeiro campo errado
    if (primeiroComErro) primeiroComErro.focus();
    return primeiroComErro === null;
  };
}

/*
  Máscara do telefone: enquanto a pessoa digita "62999998888",
  o campo vai mostrando "(62) 99999-8888".
*/
function aplicarMascaraTelefone(input) {
  input.addEventListener("input", () => {
    const n = input.value.replace(/\D/g, "").slice(0, 11);
    let formatado = n;
    if (n.length > 2) formatado = `(${n.slice(0, 2)}) ${n.slice(2)}`;
    if (n.length > 6) {
      // Celular (11 dígitos): 5 + 4. Fixo (10 dígitos): 4 + 4.
      const meio = n.length === 11 ? 7 : 6;
      formatado = `(${n.slice(0, 2)}) ${n.slice(2, meio)}-${n.slice(meio)}`;
    }
    input.value = formatado;
  });
}
