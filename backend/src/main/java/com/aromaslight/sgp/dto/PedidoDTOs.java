package com.aromaslight.sgp.dto;

import com.aromaslight.sgp.entidad.Pedido;
import com.aromaslight.sgp.entidad.PedidoDia;
import com.aromaslight.sgp.servicio.Semana;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** Entrada y salida de /api/pedidos. */
public final class PedidoDTOs {

    private PedidoDTOs() { }

    // "fecha" y "semana" los manda el front, pero el servicio usa la fecha del
    // menú elegido: así nadie puede pedir para un día distinto al del plato.
    public record PedidoRequest(
            LocalDate semana,
            @NotEmpty(message = "El pedido no tiene platos.") List<@Valid ItemRequest> items) { }

    public record ItemRequest(
            @NotBlank(message = "Falta el día.") String dia,
            LocalDate fecha,
            @NotBlank(message = "Falta el plato.") String platoId) { }

    public record ConfirmarRequest(Map<String, String> comentarios) { }

    /**
     * El ítem incluye imagen y descripción para que "Mis pedidos" pueda mostrar
     * pedidos de semanas viejas, cuyo menú ya no está en la semana actual.
     */
    public record ItemDTO(String dia, LocalDate fecha, String platoId, String titulo, String comentario,
                          String imagen, String descripcion, String alt) {

        public static ItemDTO desde(PedidoDia linea, Long idMenuPlato) {
            var plato = linea.getPlato();
            return new ItemDTO(Semana.nombreDia(linea.getFechaEntrega()), linea.getFechaEntrega(),
                    idMenuPlato == null ? null : String.valueOf(idMenuPlato),
                    plato.getNombre(), linea.getComentario() == null ? "" : linea.getComentario(),
                    plato.getImagen(), plato.getDescripcion(), plato.getNombre());
        }
    }

    // "semana" no existe en la base: se calcula como el lunes de la primera entrega.
    public record PedidoDTO(Long id, Long usuarioId, String empleado, String estado,
                            LocalDate semana, List<ItemDTO> items) {

        public static PedidoDTO desde(Pedido p, List<ItemDTO> items) {
            LocalDate semana = items.isEmpty() ? null : Semana.lunesDe(items.get(0).fecha());
            return new PedidoDTO(p.getId(), p.getUsuario().getId(), p.getUsuario().getNombreCompleto(),
                    p.getEstado().name(), semana, items);
        }
    }
}
