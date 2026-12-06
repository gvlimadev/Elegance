package com.backend.Barbearia.repository;

import java.util.ArrayList;
import java.util.Optional;
import org.springframework.stereotype.Repository;
import com.backend.Barbearia.model.Servico;
@Repository 
public class RepositorioServico {
    private ArrayList<Servico> servicos = new ArrayList<>();
    public RepositorioServico() {
        servicos.add(new Servico(1, "Corte de Cabelo", 30.0, java.time.Duration.ofMinutes(30)));
        servicos.add(new Servico(2, "Barba", 20.0, java.time.Duration.ofMinutes(20)));
        servicos.add(new Servico(3, "Corte e Barba", 45.0, java.time.Duration.ofMinutes(45)));
    }
    public ArrayList<Servico> listar() {
        return servicos;
    }
    public Optional<Servico> buscarPorId(long id) {
        for (Servico s : servicos) {
            if (s.getId() == id) return Optional.of(s);
        }
        return Optional.empty();
    }
}
