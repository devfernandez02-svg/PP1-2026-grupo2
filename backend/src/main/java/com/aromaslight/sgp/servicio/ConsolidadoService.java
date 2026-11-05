package com.aromaslight.sgp.servicio;

import com.aromaslight.sgp.dto.ConsolidadoDTOs.ConsolidadoDTO;
import com.aromaslight.sgp.dto.ConsolidadoDTOs.EnvioDTO;
import com.aromaslight.sgp.dto.ConsolidadoDTOs.FilaDTO;
import com.aromaslight.sgp.entidad.EstadoPedido;
import com.aromaslight.sgp.entidad.Notificacion;
import com.aromaslight.sgp.excepcion.ApiException;
import com.aromaslight.sgp.repositorio.NotificacionRepository;
import com.aromaslight.sgp.repositorio.PedidoDiaRepository;
import com.aromaslight.sgp.repositorio.UsuarioRepository;
import com.aromaslight.sgp.seguridad.SesionUsuario;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class ConsolidadoService {

    private static final DateTimeFormatter DD_MM_AAAA = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final PedidoDiaRepository pedidoDias;
    private final NotificacionRepository notificaciones;
    private final UsuarioRepository usuarios;

    public ConsolidadoService(PedidoDiaRepository pedidoDias, NotificacionRepository notificaciones,
                              UsuarioRepository usuarios) {
        this.pedidoDias = pedidoDias;
        this.notificaciones = notificaciones;
        this.usuarios = usuarios;
    }

    /** Solo cuentan los pedidos CONFIRMADOS: un borrador todavía puede cambiar. */
    @Transactional(readOnly = true)
    public ConsolidadoDTO obtener(LocalDate fecha) {
        List<FilaDTO> filas = pedidoDias.buscarPorFecha(fecha, EstadoPedido.CONFIRMADO).stream()
                .map(l -> new FilaDTO(
                        l.getPedido().getUsuario().getNombreCompleto(),
                        l.getPlato().getNombre(),
                        l.getComentario() == null || l.getComentario().isBlank() ? "Sin comentarios" : l.getComentario()))
                .toList();

        // LinkedHashMap: conserva el orden de aparición (el front después ordena por cantidad).
        Map<String, Long> totales = filas.stream()
                .collect(Collectors.groupingBy(FilaDTO::menu, LinkedHashMap::new, Collectors.counting()));
        return new ConsolidadoDTO(fecha, filas, totales, filas.size());
    }

    /**
     * No hay integración real con el proveedor (mail, etc.): el envío queda
     * registrado en la tabla notificacion, que es justamente para eso en el modelo.
     */
    @Transactional
    public EnvioDTO enviar(SesionUsuario admin, LocalDate fecha) {
        ConsolidadoDTO consolidado = obtener(fecha);
        if (consolidado.filas().isEmpty()) {
            throw ApiException.conflicto("No hay pedidos confirmados para enviar el " + fecha.format(DD_MM_AAAA) + ".");
        }

        StringBuilder mensaje = new StringBuilder("Consolidado del ").append(fecha.format(DD_MM_AAAA)).append('\n');
        consolidado.totales().forEach((plato, cantidad) -> mensaje.append("- ").append(plato).append(" x ").append(cantidad).append('\n'));
        mensaje.append("Total de viandas: ").append(consolidado.totalEmpleados());

        LocalDateTime ahora = LocalDateTime.now();
        notificaciones.save(new Notificacion(usuarios.getReferenceById(admin.id()), ahora,
                "Consolidado del " + fecha.format(DD_MM_AAAA) + " enviado al proveedor", mensaje.toString()));
        return new EnvioDTO(fecha, ahora);
    }
}
