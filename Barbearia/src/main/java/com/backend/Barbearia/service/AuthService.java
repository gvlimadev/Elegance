package com.backend.Barbearia.service;

import java.util.Optional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import com.backend.Barbearia.model.Barbeiro;
import com.backend.Barbearia.model.Cliente;
import com.backend.Barbearia.model.Perfil;
import com.backend.Barbearia.dto.UsuarioLogado;
import com.backend.Barbearia.repository.RepositorioBarbeiro;
import com.backend.Barbearia.repository.RepositorioCliente;

@Service 
public class AuthService{
    private final RepositorioBarbeiro barbeiros;
    private final RepositorioCliente clientes;
    private final PasswordEncoder encoder;

    public AuthService(RepositorioBarbeiro barbeiros, RepositorioCliente clientes, PasswordEncoder encoder){
    this.barbeiros = barbeiros;
    this.clientes = clientes;
    this.encoder = encoder;
    }
    public Optional<UsuarioLogado> autenticar(String email, String senha){
        Optional<Cliente> c = clientes.buscarPorEmail(email);
        if(c.isPresent() && encoder.matches(senha, c.get().getSenhaHash()))
            return Optional.of(new UsuarioLogado(c.get().getId(),
            c.get().getNome(),Perfil.CLIENTE));
        Optional<Barbeiro> b = barbeiros.buscarPorEmail(email);
        if(b.isPresent() && encoder.matches(senha, b.get().getSenhaHash()))
            return Optional.of(new UsuarioLogado(b.get().getId(),b.get().getNome(),Perfil.BARBEIRO));
        return Optional.empty();
    }
}