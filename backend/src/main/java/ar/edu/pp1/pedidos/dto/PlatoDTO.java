package ar.edu.pp1.pedidos.dto;

import ar.edu.pp1.pedidos.entidad.MenuPlato;
import ar.edu.pp1.pedidos.servicio.Semana;

import java.time.LocalDate;

/**
 * Una opción del menú tal como la usa el front: aplana MenuPlato + Plato + MenuDia.
 * id es String porque el front compara ids que lee del HTML (data-id siempre es texto)
 * y porque los platos nuevos traen un id temporal tipo "lun-abc" hasta que se guardan.
 */
public record PlatoDTO(String id, String dia, LocalDate fecha, String nombre, String descripcion,
                       String imagen, String alt, Integer stock, Boolean publicado) {

    public static PlatoDTO desde(MenuPlato mp) {
        var plato = mp.getPlato();
        var menu = mp.getMenuDia();
        return new PlatoDTO(String.valueOf(mp.getId()), Semana.nombreDia(menu.getFecha()), menu.getFecha(),
                plato.getNombre(), plato.getDescripcion(), plato.getImagen(), plato.getNombre(),
                mp.getStockDisponible(), menu.isPublicado());
    }
}
