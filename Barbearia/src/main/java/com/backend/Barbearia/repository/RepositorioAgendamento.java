package com.backend.Barbearia.repository;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Repository;
import com.backend.Barbearia.model.Agendamento;
import tools.jackson.core.type.TypeReference;
import java.util.Optional;

@Repository 
public class RepositorioAgendamento {
    private final Map<Long,Agendamento> porid = new HashMap<>();
    private  RepositorioJSON json;
    private String arquivo;
    public RepositorioAgendamento(RepositorioJSON json){
        this.json = json; 
        List<Agendamento> agendamentos = json.ler(arquivo, new TypeReference<List<Agendamento>>(){});
        for (Agendamento a : agendamentos) {
            porid.put(a.getId(),a);
        }
    }
    public Optional<Agendamento> buscarPorId(Long id){
        return Optional.ofNullable(porid.get(id));
    }
    public long proximoId(){
        return porid.size() + 1;
    }
    public synchronized void salvar(Agendamento a){
        porid.put(a.getId(), a);
        json.gravar(arquivo, porid.values());
    }
    public List<Agendamento> doBarbeiroNoDia(long barbeiroId, LocalDate dia) {
    List<Agendamento> lista = new ArrayList<>();
    for (Agendamento a : porid.values()) {
        if (a.getBarbeiroid() == barbeiroId && a.getInicio().toLocalDate().equals(dia))
            lista.add(a);
    }
    return lista;
    }
    public List<Agendamento> doClienteNoDia(long clienteId, LocalDate dia) {
    List<Agendamento> lista = new ArrayList<>();
    for (Agendamento a : porid.values()) {
        if (a.getClienteid() == clienteId && a.getInicio().toLocalDate().equals(dia))
            lista.add(a);
    }
    return lista;
    }
}
