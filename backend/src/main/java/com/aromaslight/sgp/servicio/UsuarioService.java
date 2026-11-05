package com.aromaslight.sgp.servicio;

import com.aromaslight.sgp.dto.UsuarioDTO;
import com.aromaslight.sgp.dto.UsuarioRequests.PerfilRequest;
import com.aromaslight.sgp.entidad.Usuario;
import com.aromaslight.sgp.excepcion.ApiException;
import com.aromaslight.sgp.repositorio.UsuarioRepository;
import com.aromaslight.sgp.seguridad.SesionUsuario;
import com.aromaslight.sgp.seguridad.TokenService;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class UsuarioService {

    private final UsuarioRepository usuarios;
    private final TokenService tokens;

    public UsuarioService(UsuarioRepository usuarios, TokenService tokens) {
        this.usuarios = usuarios;
        this.tokens = tokens;
    }

    @Transactional(readOnly = true)
    public UsuarioDTO perfil(Long id) {
        return UsuarioDTO.desde(buscar(id));
    }

    @Transactional
    public UsuarioDTO actualizarPerfil(Long id, PerfilRequest req) {
        Usuario usuario = buscar(id);
        String correo = req.email().trim().toLowerCase();
        if (usuarios.existsByCorreoIgnoreCaseAndIdNot(correo, id)) {
            throw ApiException.conflicto("Ese email ya pertenece a otra cuenta.");
        }
        aplicarNombreCompleto(usuario, req.nombre());
        usuario.setCorreo(correo);
        usuario.setTelefono(req.telefono() == null || req.telefono().isBlank() ? null : req.telefono());
        // Sin save(): la entidad está gestionada y JPA guarda los cambios al cerrar la transacción.
        return UsuarioDTO.desde(usuario);
    }

    @Transactional(readOnly = true)
    public List<UsuarioDTO> listar() {
        return usuarios.findAll(Sort.by("apellido", "nombre")).stream().map(UsuarioDTO::desde).toList();
    }

    @Transactional
    public UsuarioDTO cambiarRol(SesionUsuario sesion, Long id, String rol) {
        // Evita que el único admin se saque el rol por error y nadie pueda administrar.
        if (id.equals(sesion.id())) throw ApiException.invalido("No podés cambiar tu propio rol.");
        Usuario usuario = buscar(id);
        usuario.setRol(UsuarioDTO.rolDesdeFront(rol));
        return UsuarioDTO.desde(usuario);
    }

    @Transactional
    public UsuarioDTO cambiarEstado(SesionUsuario sesion, Long id, boolean activo) {
        if (id.equals(sesion.id()) && !activo) throw ApiException.invalido("No podés desactivar tu propia cuenta.");
        Usuario usuario = buscar(id);
        usuario.setActivo(activo);
        if (!activo) tokens.invalidarDeUsuario(id); // lo saca del sistema en el acto
        return UsuarioDTO.desde(usuario);
    }

    /**
     * El front maneja un solo campo "nombre"; la base, nombre y apellido.
     * Primera palabra → nombre, el resto → apellido ("María José Pérez" queda "María" / "José Pérez").
     */
    static void aplicarNombreCompleto(Usuario usuario, String nombreCompleto) {
        String[] partes = nombreCompleto.trim().split("\\s+", 2);
        String nombre = partes[0];
        String apellido = partes.length > 1 ? partes[1] : "";
        if (nombre.length() > 60 || apellido.length() > 60) {
            throw ApiException.invalido("El nombre y el apellido pueden tener hasta 60 caracteres cada uno.");
        }
        usuario.setNombre(nombre);
        usuario.setApellido(apellido);
    }

    private Usuario buscar(Long id) {
        return usuarios.findById(id).orElseThrow(() -> ApiException.noEncontrado("No se encontró el usuario."));
    }
}
