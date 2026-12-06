package com.backend.Barbearia.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;
import jakarta.validation.constraints.Size;

@Data 
public class CadastroForm {
    @NotBlank(message = "Informe seu nome.")
    private String nome;

    @NotBlank (message = "Informe seu telefone.")
    @Pattern (regexp = "\\(?[1-9][0-9]?\\)?\\s?9?[0-9]{4}-?[0-9]{4}",
    message = "Informe um telefone válido.")
    private String telefone;

    @NotBlank (message = "Informe seu email.")
    @Email (message = "Informe um email válido.")
    private String email;

    @NotBlank (message = "Informe sua senha.")
    @Size (min = 6, max = 100, message = "A senha deve ter entre 6 e 100 caracteres.")
    private String senha;
}
