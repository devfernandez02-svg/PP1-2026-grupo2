package com.aromaslight.sgp.seguridad;

import com.aromaslight.sgp.excepcion.ApiException;
import com.aromaslight.sgp.repositorio.UsuarioRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * Se ejecuta antes de cada endpoint de /api (menos /api/auth).
 * Centraliza "¿quién sos?" y "¿podés hacer esto?" para que ningún controlador se lo olvide.
 * Las excepciones que lanza las responde el ManejadorErrores, igual que las de los servicios.
 */
@Component
public class AuthInterceptor implements HandlerInterceptor {

    /** Nombre del atributo con la SesionUsuario: los controladores lo leen con @RequestAttribute. */
    public static final String SESION = "sesionUsuario";

    private final TokenService tokens;
    private final UsuarioRepository usuarios;

    public AuthInterceptor(TokenService tokens, UsuarioRepository usuarios) {
        this.tokens = tokens;
        this.usuarios = usuarios;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        // Las preflight de CORS (OPTIONS) no traen token y no son un HandlerMethod: se dejan pasar.
        if (!(handler instanceof HandlerMethod metodo)) return true;

        Long usuarioId = tokens.validar(extraerToken(request))
                .orElseThrow(() -> ApiException.noAutorizado("Tu sesión expiró. Volvé a iniciar sesión."));

        // Se relee el usuario en cada petición: si el admin lo desactiva o le cambia
        // el rol, el cambio rige al instante, sin esperar a que venza el token.
        var usuario = usuarios.findById(usuarioId)
                .filter(u -> u.isActivo())
                .orElseThrow(() -> ApiException.noAutorizado("Tu cuenta no está activa."));

        var sesion = new SesionUsuario(usuario.getId(), usuario.getRol());
        boolean requiereAdmin = metodo.hasMethodAnnotation(SoloAdmin.class)
                || metodo.getBeanType().isAnnotationPresent(SoloAdmin.class);
        if (requiereAdmin && !sesion.esAdmin()) {
            throw ApiException.prohibido("Esta acción es solo para administradores.");
        }

        request.setAttribute(SESION, sesion);
        return true;
    }

    public static String extraerToken(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        return header != null && header.startsWith("Bearer ") ? header.substring(7) : null;
    }
}
