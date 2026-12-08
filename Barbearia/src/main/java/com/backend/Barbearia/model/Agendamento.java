package com.backend.Barbearia.model;

import java.time.LocalDateTime;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class Agendamento {
    private long id;
    private long clienteId;
    private long barbeiroId;
    private long servicoId;
    private LocalDateTime inicio;
    private LocalDateTime fim;
    private StatusAgendamento status;
    private boolean encaixe;
}
