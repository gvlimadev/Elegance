package com.backend.Barbearia.controller;

import java.util.Optional;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import com.backend.Barbearia.dto.UsuarioLogado;
import com.backend.Barbearia.model.Perfil;
import com.backend.Barbearia.service.AuthService;
import jakarta.servlet.http.HttpSession;
import org.springframework.ui.Model;


@Controller
public class LoginController {
    private final  AuthService authService;
    public LoginController(AuthService authService){
        this.authService=authService;
    }
    @GetMapping("/login")
    public String login() {
        return "login";
    }
    @GetMapping("/")
    public String inicio() {
        return "redirect:/login";
    }
    @PostMapping("/login")
    public String entrar(@RequestParam String email,@RequestParam String senha, HttpSession session, Model model ){
        Optional<UsuarioLogado> u = authService.autenticar(email,senha);
        if(u.isEmpty()){
            model.addAttribute("erro","E-mail ou senha invalidos.");
            model.addAttribute("email", email);
            return "login";
        }     
        session.setAttribute("usuario", u.get());
        return u.get().getPerfil() == Perfil.BARBEIRO ? 
        "redirect:/barbeiro" : "redirect:/cliente";
    }
    @PostMapping("/logout")
    public String sair(HttpSession session) {
        session.invalidate();
        return "redirect:/login";
    }
    
    
}