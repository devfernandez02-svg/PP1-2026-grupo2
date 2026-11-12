package ar.edu.pp1.pedidos.repositorio;

import ar.edu.pp1.pedidos.entidad.Rol;
import ar.edu.pp1.pedidos.entidad.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

    // IgnoreCase: "Laura@..." y "laura@..." son la misma cuenta.
    Optional<Usuario> findByCorreoIgnoreCase(String correo);

    boolean existsByCorreoIgnoreCase(String correo);

    boolean existsByCorreoIgnoreCaseAndIdNot(String correo, Long id);

    // Destinatarios de las notificaciones: los usuarios activos de un rol.
    List<Usuario> findByRolAndActivoTrue(Rol rol);
}
