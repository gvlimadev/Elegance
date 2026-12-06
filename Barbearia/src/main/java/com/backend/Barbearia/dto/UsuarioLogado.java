package com.backend.Barbearia.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import com.backend.Barbearia.model.Perfil;
@Data 
@AllArgsConstructor 
public class UsuarioLogado {
    private  long id ;
    private String nome;
    private Perfil perfil;
}
