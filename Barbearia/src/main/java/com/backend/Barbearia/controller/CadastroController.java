package com.backend.Barbearia.controller;

import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import com.backend.Barbearia.dto.CadastroForm;
import com.backend.Barbearia.service.ClienteService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;
import com.backend.Barbearia.exception.RegraNegocioExeption;

@Controller 
public class CadastroController {
    private final ClienteService clienteService;

    public CadastroController(ClienteService clienteService){
        this.clienteService=clienteService;
    }

    @GetMapping("/cadastro")
    public String pagina(Model model) {
        model.addAttribute("cadastro",new CadastroForm());
    return "cadastro";
    }

    @PostMapping("/cadastro")
    public String postMethodName(@Valid @ModelAttribute("cadastro") CadastroForm form, BindingResult erros, RedirectAttributes redirect) {
        if(erros.hasErrors()) return "cadastro";
        try {
            clienteService.cadastrar(form); 
        } catch (RegraNegocioExeption e) {
            erros.rejectValue("email","duplicado",e.getMessage());
            return "cadastro";
        }
        redirect.addFlashAttribute("Parabens","Conta crida com sucesso!!");
        redirect.addFlashAttribute("email",form.getEmail());
        
        return "redirect:/login";
        
    }
    
}
   
    

