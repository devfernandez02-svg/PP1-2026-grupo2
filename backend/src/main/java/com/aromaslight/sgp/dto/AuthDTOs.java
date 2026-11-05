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

    public record LoginRequest(
            @NotBlank(message = "Ingresá tu email.") @Email(message = "El email no es válido.") String email,
            @NotBlank(message = "Ingresá tu contraseña.") String password) { }

    public record LoginResponse(String token, UsuarioDTO usuario) { }

    // fechaNacimiento y usuario llegan del formulario pero la tabla usuario no
    // tiene esas columnas: Jackson los ignora y no se guardan.
    public record RegistroRequest(
            @NotBlank(message = "Ingresá tu nombre completo.")
            @Size(min = 3, max = 120, message = "El nombre debe tener entre 3 y 120 caracteres.") String nombre,
            @NotBlank(message = "Ingresá tu email.") @Email(message = "El email no es válido.")
            @Size(max = 120, message = "El email es demasiado largo.") String email,
            @Pattern(regexp = "^\\d{8,15}$", message = "El teléfono debe tener entre 8 y 15 números.") String telefono,
            @NotBlank(message = "Ingresá una contraseña.")
            @Size(min = 8, max = 72, message = "La contraseña debe tener entre 8 y 72 caracteres.") String password) { }

    public record RecuperarRequest(
            @NotBlank(message = "Ingresá tu email.") @Email(message = "El email no es válido.") String email) { }
}
