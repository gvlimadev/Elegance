package com.backend.Barbearia.model;

import java.time.Duration;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class Servico {
    private long id;
    private String nome;
    private double preco;
    private Duration duracaoMinutos;
}