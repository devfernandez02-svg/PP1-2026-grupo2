package com.aromaslight.sgp.controlador;

import com.aromaslight.sgp.dto.AuthDTOs.LoginRequest;
import com.aromaslight.sgp.dto.AuthDTOs.LoginResponse;
import com.aromaslight.sgp.dto.AuthDTOs.RecuperarRequest;
import com.aromaslight.sgp.dto.AuthDTOs.RegistroRequest;
import com.aromaslight.sgp.dto.UsuarioDTO;
import com.aromaslight.sgp.seguridad.AuthInterceptor;
import com.aromaslight.sgp.servicio.AuthService;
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
