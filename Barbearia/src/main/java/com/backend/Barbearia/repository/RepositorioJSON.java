package com.backend.Barbearia.repository;

import java.nio.file.Path;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.core.type.TypeReference;
import java.util.List;
@Component 
public class RepositorioJSON {
    private final ObjectMapper mapper;
    private final Path pasta;
    public RepositorioJSON(ObjectMapper mapper,@Value("${elegance.dados.pasta}") String pasta) {
        this.mapper = mapper;
        this.pasta = Path.of(pasta);
    }
    public <T> List<T> ler(String arquivo,TypeReference<List<T>> tipo){
        Path caminho = pasta.resolve(arquivo);
        if(Files)
    }
}
