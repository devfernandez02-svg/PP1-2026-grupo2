package com.aromaslight.sgp.servicio;

import com.aromaslight.sgp.dto.AuthDTOs.LoginRequest;
import com.aromaslight.sgp.dto.AuthDTOs.LoginResponse;
import com.aromaslight.sgp.dto.AuthDTOs.RegistroRequest;
import com.aromaslight.sgp.dto.UsuarioDTO;
import com.aromaslight.sgp.entidad.Rol;
import com.aromaslight.sgp.entidad.Usuario;
import com.aromaslight.sgp.excepcion.ApiException;
import com.aromaslight.sgp.repositorio.UsuarioRepository;
import com.aromaslight.sgp.seguridad.TokenService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.regex.Pattern;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final Pattern HASH_BCRYPT = Pattern.compile("^\\$2[aby]\\$\\d{2}\\$.{53}$");

    private final UsuarioRepository usuarios;
    private final TokenService tokens;
    private final PasswordEncoder encoder;

    public AuthService(UsuarioRepository usuarios, TokenService tokens, PasswordEncoder encoder) {
        this.usuarios = usuarios;
        this.tokens = tokens;
        this.encoder = encoder;
    }

    @Transactional
    public LoginResponse login(LoginRequest req) {
        Usuario usuario = usuarios.findByCorreoIgnoreCase(req.email().trim()).orElse(null);
        // Mismo mensaje si falla el email o la clave: no se revela qué cuentas existen.
        if (usuario == null || !claveCorrecta(usuario, req.password())) {
            throw ApiException.noAutorizado("Email o contraseña incorrectos.");
        }
        if (!usuario.isActivo()) {
            throw ApiException.prohibido("Tu cuenta está desactivada. Contactá al administrador.");
        }
        return new LoginResponse(tokens.crear(usuario.getId()), UsuarioDTO.desde(usuario));
    }

    @Transactional
    public UsuarioDTO registrar(RegistroRequest req) {
        String correo = req.email().trim().toLowerCase();
        if (usuarios.existsByCorreoIgnoreCase(correo)) {
            throw ApiException.conflicto("Ya existe una cuenta con ese email.");
        }
        Usuario nuevo = new Usuario();
        UsuarioService.aplicarNombreCompleto(nuevo, req.nombre());
        nuevo.setCorreo(correo);
        nuevo.setTelefono(TelefonoArgentino.normalizar(req.telefono(), true));
        nuevo.setContrasena(encoder.encode(req.password()));
        nuevo.setRol(Rol.EMPLEADO); // el rol lo decide el admin, nunca el que se registra
        nuevo.setActivo(true);
        return UsuarioDTO.desde(usuarios.save(nuevo));
    }

    /**
     * No hay servidor de correo configurado: se deja registrado en el log.
     * Responde igual exista o no el email, para no revelar qué cuentas hay.
     */
    public void recuperar(String email) {
        usuarios.findByCorreoIgnoreCase(email.trim())
                .ifPresent(u -> log.info("Pedido de recuperación de contraseña para el usuario {}", u.getId()));
    }

    public void logout(String token) {
        tokens.invalidar(token);
    }

    /**
     * Las claves del .sql de prueba están en texto plano. La primera vez que ese
     * usuario entra se compara en plano y se reemplaza por su hash BCrypt:
     * así los datos de prueba funcionan y la base queda migrada sola.
     */
    private boolean claveCorrecta(Usuario usuario, String clave) {
        String guardada = usuario.getContrasena();
        if (HASH_BCRYPT.matcher(guardada).matches()) {
            return encoder.matches(clave, guardada);
        }
        // isEqual compara en tiempo constante (evita ataques por medición de tiempo).
        boolean coincide = MessageDigest.isEqual(
                guardada.getBytes(StandardCharsets.UTF_8), clave.getBytes(StandardCharsets.UTF_8));
        if (coincide) usuario.setContrasena(encoder.encode(clave));
        return coincide;
    }
}
