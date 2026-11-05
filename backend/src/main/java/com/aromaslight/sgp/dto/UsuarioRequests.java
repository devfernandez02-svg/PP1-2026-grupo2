package com.aromaslight.sgp.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Cuerpos de entrada de /api/usuarios. */
public final class UsuarioRequests {

    private UsuarioRequests() { }

    // dni, fechaNacimiento, comentarios y foto no existen en la tabla usuario: se ignoran.
    public record PerfilRequest(
            @NotBlank(message = "Ingresá tu nombre.")
            @Size(min = 3, max = 120, message = "El nombre debe tener entre 3 y 120 caracteres.") String nombre,
            @NotBlank(message = "Ingresá tu email.") @Email(message = "El email no es válido.")
            @Size(max = 120, message = "El email es demasiado largo.") String email,
            @Pattern(regexp = "^$|^\\d{8,15}$", message = "El teléfono debe tener entre 8 y 15 números.") String telefono) { }

    public record CambioRolRequest(
            @NotBlank @Pattern(regexp = "EMPLEADO|ADMIN", message = "Rol inválido.") String rol) { }

    public record CambioEstadoRequest(@NotNull(message = "Falta el estado.") Boolean activo) { }
}
