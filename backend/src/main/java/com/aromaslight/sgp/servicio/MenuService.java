package com.aromaslight.sgp.servicio;

import com.aromaslight.sgp.dto.PlatoDTO;
import com.aromaslight.sgp.entidad.*;
import com.aromaslight.sgp.excepcion.ApiException;
import com.aromaslight.sgp.repositorio.*;
import com.aromaslight.sgp.seguridad.SesionUsuario;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class MenuService {

    private static final String CATEGORIA_POR_DEFECTO = "general"; // la columna es NOT NULL y la pantalla no la pide
    private static final DateTimeFormatter DD_MM = DateTimeFormatter.ofPattern("dd/MM");

    private final MenuPlatoRepository menuPlatos;
    private final MenuDiaRepository menuDias;
    private final PlatoRepository platos;
    private final PedidoDiaRepository pedidoDias;
    private final DiaNoLaborableRepository feriados;
    private final UsuarioRepository usuarios;
    private final ImagenService imagenes;

    public MenuService(MenuPlatoRepository menuPlatos, MenuDiaRepository menuDias, PlatoRepository platos,
                       PedidoDiaRepository pedidoDias, DiaNoLaborableRepository feriados,
                       UsuarioRepository usuarios, ImagenService imagenes) {
        this.menuPlatos = menuPlatos;
        this.menuDias = menuDias;
        this.platos = platos;
        this.pedidoDias = pedidoDias;
        this.feriados = feriados;
        this.usuarios = usuarios;
        this.imagenes = imagenes;
    }

    /** Opciones de la semana (por defecto, la semana de pedido). */
    @Transactional(readOnly = true)
    public List<PlatoDTO> listar(LocalDate semana, boolean soloPublicados) {
        LocalDate lunes = lunes(semana);
        return menuPlatos.buscarSemana(lunes, Semana.sabadoDe(lunes), soloPublicados).stream()
                .map(PlatoDTO::desde).toList();
    }

    @Transactional(readOnly = true)
    public List<String> idsConPedidos(LocalDate semana) {
        LocalDate lunes = lunes(semana);
        return menuPlatos.idsConPedidos(lunes, Semana.sabadoDe(lunes), EstadoPedido.CONFIRMADO).stream()
                .map(String::valueOf).toList();
    }

    /**
     * La pantalla 7 edita el menú de la semana en memoria y manda TODO junto al publicar.
     * Por eso esto reemplaza el menú completo de la semana: crea, actualiza y borra lo que haga falta.
     * @Transactional: o se publica todo, o no se publica nada.
     */
    @Transactional
    public List<PlatoDTO> publicar(SesionUsuario admin, LocalDate semana, List<PlatoDTO> enviados) {
        LocalDate lunes = lunes(semana);
        LocalDate sabado = Semana.sabadoDe(lunes);
        validar(enviados, lunes, sabado);

        Map<Long, MenuPlato> anteriores = menuPlatos.buscarSemana(lunes, sabado, false).stream()
                .collect(Collectors.toMap(MenuPlato::getId, Function.identity()));
        Map<LocalDate, MenuDia> menus = menuDias.findByFechaBetween(lunes, sabado).stream()
                .collect(Collectors.toMap(MenuDia::getFecha, Function.identity()));
        Usuario creador = usuarios.getReferenceById(admin.id());

        List<MenuPlato> publicados = new ArrayList<>();
        for (PlatoDTO dto : enviados) {
            LocalDate fecha = Semana.fechaDe(lunes, dto.dia());
            MenuDia menu = menus.computeIfAbsent(fecha,
                    f -> menuDias.save(new MenuDia(f, "Menú del " + dto.dia(), creador)));
            menu.setPublicado(true);

            Plato plato = resolverPlato(dto);
            // Id numérico = opción que ya existía. Id temporal ("lun-abc") = opción nueva.
            MenuPlato opcion = idNumerico(dto.id()).map(anteriores::remove).orElse(null);
            if (opcion == null) {
                opcion = menuPlatos.save(new MenuPlato(menu, plato, dto.stock()));
            } else {
                opcion.setMenuDia(menu);
                opcion.setPlato(plato);
                opcion.setStockDisponible(dto.stock());
            }
            publicados.add(opcion);
        }

        // Lo que no volvió en la lista es porque el admin lo quitó.
        // Borrar menu_plato es seguro: pedido_dia apunta a menu_dia y plato, no a menu_plato.
        menuPlatos.deleteAll(anteriores.values());

        Set<LocalDate> diasConOpciones = publicados.stream()
                .map(mp -> mp.getMenuDia().getFecha()).collect(Collectors.toSet());
        for (MenuDia menu : menus.values()) {
            if (diasConOpciones.contains(menu.getFecha())) continue;
            // Si ya hay pedidos de ese día, la FK impide borrarlo: se despublica y listo.
            if (pedidoDias.existsByMenuDia(menu)) menu.setPublicado(false);
            else menuDias.delete(menu);
        }

        return publicados.stream()
                .sorted(Comparator.comparing((MenuPlato mp) -> mp.getMenuDia().getFecha()))
                .map(PlatoDTO::desde).toList();
    }

    /**
     * Reutiliza el plato del catálogo si ya existe con ese nombre (no se duplica "Milanesa" cada semana).
     * Si el admin renombra una opción se apunta a otro plato en vez de renombrar el existente:
     * así los pedidos viejos siguen mostrando lo que realmente se pidió.
     */
    private Plato resolverPlato(PlatoDTO dto) {
        String nombre = dto.titulo().trim();
        Plato plato = platos.findFirstByNombreIgnoreCase(nombre).orElseGet(() -> {
            Plato nuevo = new Plato();
            nuevo.setNombre(nombre);
            nuevo.setCategoria(CATEGORIA_POR_DEFECTO);
            return nuevo;
        });
        plato.setDescripcion(dto.descripcion() == null ? null : dto.descripcion().trim());
        String imagen = imagenes.guardarSiEsNueva(dto.imagen());
        if (imagen != null) plato.setImagen(imagen);
        return platos.save(plato);
    }

    // Validación manual (no @Valid) porque llega una lista y además hay reglas que dependen de la base.
    private void validar(List<PlatoDTO> enviados, LocalDate lunes, LocalDate sabado) {
        if (enviados == null || enviados.isEmpty()) throw ApiException.invalido("Cargá al menos un plato antes de publicar.");

        Set<String> nombresPorDia = new HashSet<>();
        for (PlatoDTO p : enviados) {
            if (p.dia() == null || !Semana.DIAS.contains(p.dia())) throw ApiException.invalido("Día inválido: " + p.dia());
            if (p.titulo() == null || p.titulo().trim().length() < 3 || p.titulo().trim().length() > 120)
                throw ApiException.invalido("El nombre de cada plato debe tener entre 3 y 120 caracteres.");
            if (p.descripcion() != null && p.descripcion().trim().length() > 300)
                throw ApiException.invalido("La descripción de \"" + p.titulo() + "\" supera los 300 caracteres.");
            if (p.stock() == null || p.stock() < 0 || p.stock() > 999)
                throw ApiException.invalido("La cantidad disponible de \"" + p.titulo() + "\" debe estar entre 0 y 999.");
            if (!nombresPorDia.add(p.dia() + "|" + p.titulo().trim().toLowerCase()))
                throw ApiException.invalido("\"" + p.titulo() + "\" está repetido el " + p.dia() + ".");
        }

        // Regla de negocio del modelo: en un día no laborable no hay menú.
        Set<String> diasEnviados = enviados.stream().map(PlatoDTO::dia).collect(Collectors.toSet());
        for (DiaNoLaborable feriado : feriados.findByFechaBetween(lunes, sabado)) {
            String dia = Semana.nombreDia(feriado.getFecha());
            if (diasEnviados.contains(dia)) {
                throw ApiException.conflicto("El " + dia + " " + feriado.getFecha().format(DD_MM) + " es feriado ("
                        + feriado.getMotivo() + "): quitá ese día del menú antes de publicar.");
            }
        }
    }

    private static Optional<Long> idNumerico(String id) {
        try {
            return Optional.of(Long.parseLong(id));
        } catch (NumberFormatException | NullPointerException e) {
            return Optional.empty();
        }
    }

    private static LocalDate lunes(LocalDate semana) {
        return semana == null ? Semana.lunesDePedido() : Semana.lunesDe(semana);
    }
}
