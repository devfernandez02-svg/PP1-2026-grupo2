package ar.edu.pp1.pedidos.controlador;

import ar.edu.pp1.pedidos.dto.UsuarioDTO;
import ar.edu.pp1.pedidos.dto.UsuarioRequests.CambioEstadoRequest;
import ar.edu.pp1.pedidos.dto.UsuarioRequests.CambioRolRequest;
import ar.edu.pp1.pedidos.dto.UsuarioRequests.PerfilRequest;
import ar.edu.pp1.pedidos.seguridad.AuthInterceptor;
import ar.edu.pp1.pedidos.seguridad.SesionUsuario;
import ar.edu.pp1.pedidos.seguridad.SoloAdmin;
import ar.edu.pp1.pedidos.servicio.UsuarioService;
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
