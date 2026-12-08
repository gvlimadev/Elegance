package com.backend.Barbearia.repository;

import java.util.List;
import com.backend.Barbearia.model.Cliente;
import tools.jackson.core.type.TypeReference;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository 
public class RepositorioCliente {
    private String arquivo = "clientes.json";
    public Map<String, Cliente> porEmail = new HashMap<>();
    private RepositorioJSON json;
    
    public RepositorioCliente(RepositorioJSON json) {
        this.json = json;
        List<Cliente> clientes = json.ler(arquivo,new TypeReference<List<Cliente>>() {});
        for (Cliente c : clientes) {
            porEmail.put(c.getEmail(),c);
        }
    }
    public boolean existeEmail(String email) {
        return porEmail.containsKey(email);
    }
    public Optional<Cliente>buscarPorEmail(String email) {
        return Optional.ofNullable(porEmail.get(email));
    }
    public Optional<Cliente> buscarPorId(long id) {
        for (Cliente c : porEmail.values()) {
            if (c.getId() == id) return Optional.of(c);
        }
        return Optional.empty();
    }
    public long proximoId() {
        return porEmail.size() + 1;
    }
    public synchronized void salvar(Cliente cliente) {
        porEmail.put(cliente.getEmail(), cliente);
        json.gravar(arquivo,porEmail.values());
    }
}
