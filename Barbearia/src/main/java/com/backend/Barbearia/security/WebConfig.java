package com.backend.Barbearia.security;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration 
public class WebConfig implements WebMvcConfigurer {
    private final AutenticacaoInterceptor interceptor;
    public WebConfig(AutenticacaoInterceptor interceptor){
        this.interceptor=interceptor;
    }
    @Override 
    public void addInterceptors(InterceptorRegistry registry){
        registry.addInterceptor(interceptor).addPathPatterns("/cliente","/cliente/**","/barbeiro","/barbeiro/**");
    }

}
