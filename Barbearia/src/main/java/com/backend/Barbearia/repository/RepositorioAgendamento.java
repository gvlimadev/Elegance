package com.backend.Barbearia.repository;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Repository;
import com.backend.Barbearia.model.Agendamento;
import tools.jackson.core.type.TypeReference;

@Repository
public class RepositorioAgendamento {
    private final String arquivo = "agendamentos.json";
    private final Map<Long, Agendamento> porId = new HashMap<>();
    private final RepositorioJSON json;

    public RepositorioAgendamento(RepositorioJSON json) {
        this.json = json;
        List<Agendamento> agendamentos = json.ler(arquivo, new TypeReference<List<Agendamento>>() {});
        for (Agendamento a : agendamentos) {
            porId.put(a.getId(), a);
        }
    }

    public Optional<Agendamento> buscarPorId(long id) {
        return Optional.ofNullable(porId.get(id));
    }

    public long proximoId() {
        long maior = 0;
        for (long id : porId.keySet()) {
            if (id > maior) maior = id;
        }
        return maior + 1;
    }

    public synchronized void salvar(Agendamento a) {
        porId.put(a.getId(), a);
        json.gravar(arquivo, porId.values());
    }

    public List<Agendamento> doBarbeiroNoDia(long barbeiroId, LocalDate dia) {
        List<Agendamento> lista = new ArrayList<>();
        for (Agendamento a : porId.values()) {
            if (a.getBarbeiroId() == barbeiroId && a.getInicio().toLocalDate().equals(dia)) {
                lista.add(a);
            }
        }
        return lista;
    }

    public List<Agendamento> doCliente(long clienteId) {
        List<Agendamento> lista = new ArrayList<>();
        for (Agendamento a : porId.values()) {
            if (a.getClienteId() == clienteId) {
                lista.add(a);
            }
        }
        return lista;
    }
}
