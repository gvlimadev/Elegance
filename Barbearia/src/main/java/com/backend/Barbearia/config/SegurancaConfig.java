package com.backend.Barbearia.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

@Configuration 
public class SegurancaConfig {
    @Bean 
    public  PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
