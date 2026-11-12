package ar.edu.pp1.pedidos.config;

import ar.edu.pp1.pedidos.seguridad.AuthInterceptor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.*;

import java.nio.file.Path;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final AuthInterceptor authInterceptor;
    private final String frontendDir;
    private final String uploadsDir;

    public WebConfig(AuthInterceptor authInterceptor,
                     @Value("${app.frontend-dir}") String frontendDir,
                     @Value("${app.uploads-dir}") String uploadsDir) {
        this.authInterceptor = authInterceptor;
        this.frontendDir = frontendDir;
        this.uploadsDir = uploadsDir;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        // /api/auth queda afuera: para loguearse todavía no hay token.
        registry.addInterceptor(authInterceptor)
                .addPathPatterns("/api/**")
                .excludePathPatterns("/api/auth/**");
    }

    // CORS: ver CorsConfig.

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
