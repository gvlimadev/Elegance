package com.backend.Barbearia.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;

@Data 
@NoArgsConstructor
@AllArgsConstructor
public  class Barbeiro {
    private long id;
    private String nome;
    private String email;
    private String senhaHash;
    private List<DayOfWeek> diasDisponiveis;
    private LocalTime horarioInicio;
    private LocalTime horarioFim;
}
