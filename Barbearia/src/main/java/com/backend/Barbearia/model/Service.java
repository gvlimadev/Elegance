package com.backend.Barbearia.model;

import java.time.Duration;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class Service {
    private long id;
    private String name;
    private double price;
    private Duration duration;
}