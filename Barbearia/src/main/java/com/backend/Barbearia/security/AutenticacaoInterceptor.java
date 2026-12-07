package com.backend.Barbearia.security;

import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import com.backend.Barbearia.dto.UsuarioLogado;
import com.backend.Barbearia.model.Perfil;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

@Component 
public class AutenticacaoInterceptor implements HandlerInterceptor {
    @Override 
    public boolean preHandle(HttpServletRequest request,
                             HttpServletResponse response,
                             Object handler) throws Exception{
        HttpSession session = request.getSession(false);
        UsuarioLogado usuario = (session == null) ? null 
        :(UsuarioLogado) session.getAttribute("usuario");
        if (usuario == null) {
            response.sendRedirect("/login");
            return false;
        }
        
        String uri = request.getRequestURI();
        if (uri.startsWith("/cliente") && usuario.getPerfil() != Perfil.CLIENTE) {
            response.sendRedirect("/barbeiro");
            return false;
        }
        if (uri.startsWith("/barbeiro") && usuario.getPerfil() != Perfil.BARBEIRO) {
            response.sendRedirect("/cliente");
            return false;
        }
        return true;
    }
}
 