package com.backend.Barbearia.repository;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;
import org.springframework.stereotype.Repository;
import com.backend.Barbearia.model.Barbeiro;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.time.DayOfWeek;
import java.util.List;
import java.util.Optional;

@Repository 
public class RepositorioBarbeiro {
    private final Map<Long, Barbeiro> porId = new HashMap<>();
    private final Map<String, Barbeiro> porEmail = new HashMap<>();
    
    public RepositorioBarbeiro(PasswordEncoder encoder) {
        List<DayOfWeek> diasDisponiveis = List.of(DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY, DayOfWeek.FRIDAY);
        adicionar(new Barbeiro(1, "João Silva", "joao.silva@email.com", encoder.encode("123456"),diasDisponiveis,
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(18, 0)));
        adicionar(new Barbeiro(2, "Maria Oliveira", "maria.oliveira@email.com", encoder.encode("123456"),diasDisponiveis,
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(18, 0)));
        adicionar(new Barbeiro(3, "Pedro Santos", "pedro.santos@email.com", encoder.encode("123456"),diasDisponiveis,
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(18, 0)));                
    }
     private void adicionar(Barbeiro b) {
        porId.put(b.getId(), b);
        porEmail.put(b.getEmail(), b);
    }
     public Optional<Barbeiro> buscarPorId(long id) {
        return Optional.ofNullable(porId.get(id));
    }
    public Optional<Barbeiro> buscarPorEmail(String email) {
        return Optional.ofNullable(porEmail.get(email));
    }
    public List<Barbeiro> listar() {
        return new ArrayList<>(porId.values());
    }

}
