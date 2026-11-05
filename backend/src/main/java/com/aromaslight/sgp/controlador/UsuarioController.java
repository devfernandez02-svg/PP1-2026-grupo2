package com.aromaslight.sgp.controlador;

import com.aromaslight.sgp.dto.UsuarioDTO;
import com.aromaslight.sgp.dto.UsuarioRequests.CambioEstadoRequest;
import com.aromaslight.sgp.dto.UsuarioRequests.CambioRolRequest;
import com.aromaslight.sgp.dto.UsuarioRequests.PerfilRequest;
import com.aromaslight.sgp.seguridad.AuthInterceptor;
import com.aromaslight.sgp.seguridad.SesionUsuario;
import com.aromaslight.sgp.seguridad.SoloAdmin;
import com.aromaslight.sgp.servicio.UsuarioService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

    private final UsuarioService usuarios;

    public UsuarioController(UsuarioService usuarios) {
        this.usuarios = usuarios;
    }

    // "/me" usa el id del token, no uno de la URL: nadie puede leer o editar el perfil de otro.
    @GetMapping("/me")
    public UsuarioDTO perfil(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion) {
        return usuarios.perfil(sesion.id());
    }

    @PutMapping("/me")
    public UsuarioDTO actualizarPerfil(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion,
                                       @Valid @RequestBody PerfilRequest req) {
        return usuarios.actualizarPerfil(sesion.id(), req);
    }

    @SoloAdmin
    @GetMapping
    public List<UsuarioDTO> listar() {
        return usuarios.listar();
    }

    // PATCH: se modifica un solo atributo, no el recurso entero.
    @SoloAdmin
    @PatchMapping("/{id}/rol")
    public UsuarioDTO cambiarRol(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion,
                                 @PathVariable Long id, @Valid @RequestBody CambioRolRequest req) {
        return usuarios.cambiarRol(sesion, id, req.rol());
    }

    @SoloAdmin
    @PatchMapping("/{id}/estado")
    public UsuarioDTO cambiarEstado(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion,
                                    @PathVariable Long id, @Valid @RequestBody CambioEstadoRequest req) {
        return usuarios.cambiarEstado(sesion, id, req.activo());
    }
}
