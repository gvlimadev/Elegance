package com.backend.Barbearia.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor  
public class Cliente {
    private long id;
    private String name;
    private String email;
    private String senhaHash;
}


