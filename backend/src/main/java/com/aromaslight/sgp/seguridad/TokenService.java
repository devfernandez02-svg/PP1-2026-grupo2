package com.aromaslight.sgp.seguridad;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Tokens de sesión guardados en memoria.
 * Se eligió esto y no JWT porque es una sola instancia del servidor: es más simple,
 * no necesita librerías y el logout invalida el token en el acto.
 * Contra: al reiniciar el servidor hay que volver a loguearse.
 */
@Service
public class TokenService {

    private record Sesion(Long usuarioId, Instant ultimoUso) { }

    private final Map<String, Sesion> sesiones = new ConcurrentHashMap<>();
    private final SecureRandom azar = new SecureRandom();
    private final Duration inactividadMaxima;

    public TokenService(@Value("${app.sesion-minutos:60}") long minutos) {
        this.inactividadMaxima = Duration.ofMinutes(minutos);
    }

    public String crear(Long usuarioId) {
        byte[] bytes = new byte[32]; // 256 bits: imposible de adivinar
        azar.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        sesiones.put(token, new Sesion(usuarioId, Instant.now()));
        return token;
    }

    /** Devuelve el usuario dueño del token y renueva su vencimiento (vence por inactividad). */
    public Optional<Long> validar(String token) {
        if (token == null) return Optional.empty();
        Sesion sesion = sesiones.get(token);
        if (sesion == null) return Optional.empty();
        if (vencida(sesion)) {
            sesiones.remove(token);
            return Optional.empty();
        }
        sesiones.put(token, new Sesion(sesion.usuarioId(), Instant.now()));
        return Optional.of(sesion.usuarioId());
    }

    public void invalidar(String token) {
        if (token != null) sesiones.remove(token);
    }

    /** Al desactivar una cuenta se cierran todas sus sesiones abiertas. */
    public void invalidarDeUsuario(Long usuarioId) {
        sesiones.values().removeIf(s -> s.usuarioId().equals(usuarioId));
    }

    // Limpieza periódica para que las sesiones abandonadas no ocupen memoria para siempre.
    @Scheduled(fixedRate = 15 * 60 * 1000)
    void limpiarVencidas() {
        sesiones.values().removeIf(this::vencida);
    }

    private boolean vencida(Sesion s) {
        return s.ultimoUso().plus(inactividadMaxima).isBefore(Instant.now());
    }
}
