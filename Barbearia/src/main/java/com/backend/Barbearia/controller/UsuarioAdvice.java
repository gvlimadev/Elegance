package com.backend.Barbearia.controller;

import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ModelAttribute;
import com.backend.Barbearia.dto.UsuarioLogado;
import jakarta.servlet.http.HttpSession;

@ControllerAdvice 
public class UsuarioAdvice {
    
    @ModelAttribute("usuario")
    public UsuarioLogado usuario(HttpSession session){
        return (UsuarioLogado) session.getAttribute("usuario");
    }
}
