package com.aromaslight.sgp.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * DTO de autenticación agrupados: son chicos y solo los usa AuthController.
 * Las validaciones se repiten acá aunque el front ya valide: el backend no puede
 * confiar en lo que llega desde el navegador.
 */
public final class AuthDTOs {

    private AuthDTOs() { }

    /**
     * Email con @ y dominio .com (también .com.ar, .com.uy...). Misma regla que
     * Utils.esEmailValido() en api.js. Se exige donde se crea o cambia un email
     * (registro y perfil); en login y recuperar alcanza con @Email para no dejar
     * afuera a una cuenta vieja con otro dominio.
     */
    public static final String EMAIL_REGEX = "^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\\.[A-Za-z0-9-]+)*\\.[Cc][Oo][Mm](\\.[A-Za-z]{2})?$";
    public static final String EMAIL_MENSAJE = "El email debe tener @ y terminar en .com (ej.: nombre@gmail.com o nombre@empresa.com.ar).";

    public record LoginRequest(
            @NotBlank(message = "Ingresá tu email.") @Email(message = "El email no es válido.") String email,
            @NotBlank(message = "Ingresá tu contraseña.") String password) { }

    public record LoginResponse(String token, UsuarioDTO usuario) { }

    // fechaNacimiento y usuario llegan del formulario pero la tabla usuario no
    // tiene esas columnas: Jackson los ignora y no se guardan.
    public record RegistroRequest(
            @NotBlank(message = "Ingresá tu nombre completo.")
            @Size(min = 3, max = 120, message = "El nombre debe tener entre 3 y 120 caracteres.") String nombre,
            @NotBlank(message = "Ingresá tu email.") @Pattern(regexp = EMAIL_REGEX, message = EMAIL_MENSAJE)
            @Size(max = 120, message = "El email es demasiado largo.") String email,
            // Formato y código de área los valida y normaliza TelefonoArgentino (AuthService)
            @Size(max = 30, message = "El teléfono es demasiado largo.") String telefono,
            @NotBlank(message = "Ingresá una contraseña.")
            @Size(min = 8, max = 72, message = "La contraseña debe tener entre 8 y 72 caracteres.") String password) { }

    public record RecuperarRequest(
            @NotBlank(message = "Ingresá tu email.") @Email(message = "El email no es válido.") String email) { }
}
