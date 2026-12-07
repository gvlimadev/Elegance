package com.backend.Barbearia.dto;

import java.time.LocalDateTime;
import com.backend.Barbearia.model.StatusAgendamento;
import lombok.AllArgsConstructor;
import lombok.Data;

@Data 
@AllArgsConstructor 
public class AgendamentoResponse {
    private long id;
    private String nomeServico;
    private String nomeBarbeiro;
    private String nomeCliente;
    private LocalDateTime inicio;
    private LocalDateTime fim;
    private StatusAgendamento status;
    private boolean podeAlterar;
    private boolean encaixe;
}
