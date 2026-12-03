package com.backend.Barbearia.repository;
import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.core.type.TypeReference;
import java.util.ArrayList;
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
        if (Files.notExists(caminho)) return  new ArrayList<>();
        try(BufferedReader leitor= Files.newBufferedReader(caminho)){
            return mapper.readValue(leitor, tipo);
        }catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
    public synchronized void gravar(String arquivo, Object dados){
        try {
            Files.createDirectories(pasta);
            Path temp = pasta.resolve(arquivo + ".tmp");
        try(BufferedWriter escritor = Files.newBufferedWriter(temp)){
            mapper.writerWithDefaultPrettyPrinter().writeValue(escritor,dados);
        }catch(IOException e ){
            throw new UncheckedIOException(e);
        }
        Files.move(temp,pasta.resolve(arquivo),StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        }catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
