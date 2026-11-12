package ar.edu.pp1.pedidos.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class CorsConfig implements WebMvcConfigurer {

    // Solo hace falta si el front se abre desde Live Server (puerto 5500).
    // Abriéndolo desde http://localhost:8080 es el mismo origen y CORS no interviene.
    // PATCH se suma a los de la guía porque lo usa la gestión de usuarios (rol y estado).
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins("http://127.0.0.1:5500", "http://localhost:5500")
                .allowedMethods("GET", "POST", "PUT", "DELETE", "PATCH");
    }
}
