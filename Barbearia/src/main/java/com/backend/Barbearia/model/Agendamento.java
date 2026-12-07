package com.backend.Barbearia.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;
@Data 
@AllArgsConstructor
@NoArgsConstructor 
public class Agendamento {
    private long id;
    private long clienteid;
    private long barbeiroid;
    private long servicoid;
    private LocalDateTime inicio;
    private LocalDateTime fim;
    private StatusAgendamento status;
    private boolean encaixe;
}
