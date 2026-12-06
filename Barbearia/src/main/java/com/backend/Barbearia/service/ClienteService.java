package com.backend.Barbearia.service;

import org.springframework.stereotype.Service;

import com.backend.Barbearia.dto.CadastroForm;
import com.backend.Barbearia.repository.RepositorioCliente;
import org.springframework.security.crypto.password.PasswordEncoder;
import com.backend.Barbearia.exception.RegraNegocioExeption;
import com.backend.Barbearia.model.Cliente;;

@Service 
public class ClienteService {
 private final RepositorioCliente clientes;
 private final PasswordEncoder  encoder;
    public ClienteService(RepositorioCliente clientes, PasswordEncoder encoder) {
        this.clientes = clientes;
        this.encoder = encoder;
    } 
    public void cadastrar(CadastroForm form){
        if(clientes.existeEmail(form.getEmail()))
            throw new RegraNegocioExeption("Email já tem cadastrado");
        Cliente c = new Cliente(clientes.proximoId(),form.getNome(),form.getEmail(),
        encoder.encode(form.getSenha()),form.getTelefone());
        clientes.salvar(c);
    }
}
