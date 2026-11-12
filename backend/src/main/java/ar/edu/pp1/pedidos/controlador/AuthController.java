package ar.edu.pp1.pedidos.controlador;

import ar.edu.pp1.pedidos.dto.AuthDTOs.LoginRequest;
import ar.edu.pp1.pedidos.dto.AuthDTOs.LoginResponse;
import ar.edu.pp1.pedidos.dto.AuthDTOs.RecuperarRequest;
import ar.edu.pp1.pedidos.dto.AuthDTOs.RegistroRequest;
import ar.edu.pp1.pedidos.dto.UsuarioDTO;
import ar.edu.pp1.pedidos.seguridad.AuthInterceptor;
import ar.edu.pp1.pedidos.servicio.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/**
 * Endpoints públicos (el interceptor no pide token en /api/auth).
 * Los controladores solo reciben, delegan al servicio y eligen el código HTTP:
 * la lógica vive en los servicios para poder reutilizarla y probarla.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest req) {
        return auth.login(req);
    }

    @PostMapping("/registro")
    @ResponseStatus(HttpStatus.CREATED)
    public UsuarioDTO registrar(@Valid @RequestBody RegistroRequest req) {
        return auth.registrar(req);
    }

    @PostMapping("/recuperar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void recuperar(@Valid @RequestBody RecuperarRequest req) {
        auth.recuperar(req.email());
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest request) {
        auth.logout(AuthInterceptor.extraerToken(request));
    }
}
