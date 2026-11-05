package com.aromaslight.sgp.config;

import com.aromaslight.sgp.seguridad.AuthInterceptor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.*;

import java.nio.file.Path;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final AuthInterceptor authInterceptor;
    private final String frontendDir;
    private final String uploadsDir;
    private final String[] corsOrigins;

    public WebConfig(AuthInterceptor authInterceptor,
                     @Value("${app.frontend-dir}") String frontendDir,
                     @Value("${app.uploads-dir}") String uploadsDir,
                     @Value("${app.cors-origins:}") String[] corsOrigins) {
        this.authInterceptor = authInterceptor;
        this.frontendDir = frontendDir;
        this.uploadsDir = uploadsDir;
        this.corsOrigins = corsOrigins;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        // /api/auth queda afuera: para loguearse todavía no hay token.
        registry.addInterceptor(authInterceptor)
                .addPathPatterns("/api/**")
                .excludePathPatterns("/api/auth/**");
    }

    // Solo hace falta si el front se abre desde otro origen (ej. Live Server).
    // Abriéndolo desde http://localhost:8080 es el mismo origen y CORS no interviene.
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        if (corsOrigins.length == 0) return;
        registry.addMapping("/api/**")
                .allowedOrigins(corsOrigins)
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("Authorization", "Content-Type", "Accept");
    }

    // Sirve el frontend del repo y las imágenes subidas. Se usa la ruta absoluta
    // para que funcione igual corriendo desde el IDE o con mvn spring-boot:run.
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/uploads/**")
                .addResourceLocations(carpeta(uploadsDir));
        registry.addResourceHandler("/**")
                .addResourceLocations(carpeta(frontendDir));
    }

    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        registry.addRedirectViewController("/", "/Pantalla_1-login.html");
    }

    private static String carpeta(String ruta) {
        String uri = Path.of(ruta).toAbsolutePath().normalize().toUri().toString();
        return uri.endsWith("/") ? uri : uri + "/"; // sin la "/" final Spring no la trata como carpeta
    }
}
