package com.aromaslight.sgp.dto;

import com.aromaslight.sgp.entidad.Rol;
import com.aromaslight.sgp.entidad.Usuario;

/**
 * Lo que el front ve de un usuario. Nunca incluye la contraseña: por eso
 * se responde con un DTO y no con la entidad.
 * Traduce nombres: correo → email, nombre+apellido → nombre, ADMINISTRADOR → ADMIN
 * (el front ya usa esos nombres en todas sus pantallas).
 */
public record UsuarioDTO(Long id, String nombre, String email, String telefono, String rol, boolean activo) {

    public static final String ROL_ADMIN_FRONT = "ADMIN";

    public static UsuarioDTO desde(Usuario u) {
        return new UsuarioDTO(u.getId(), u.getNombreCompleto(), u.getCorreo(), u.getTelefono(),
                rolParaFront(u.getRol()), u.isActivo());
    }

    public static String rolParaFront(Rol rol) {
        return rol == Rol.ADMINISTRADOR ? ROL_ADMIN_FRONT : rol.name();
    }

    public static Rol rolDesdeFront(String rol) {
        return ROL_ADMIN_FRONT.equals(rol) ? Rol.ADMINISTRADOR : Rol.EMPLEADO;
    }
}
