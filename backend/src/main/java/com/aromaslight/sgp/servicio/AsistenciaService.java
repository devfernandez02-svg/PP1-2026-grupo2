package com.aromaslight.sgp.servicio;

import com.aromaslight.sgp.dto.AsistenciaDTO;
import com.aromaslight.sgp.entidad.Asistencia;
import com.aromaslight.sgp.excepcion.ApiException;
import com.aromaslight.sgp.repositorio.AsistenciaRepository;
import com.aromaslight.sgp.repositorio.UsuarioRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class AsistenciaService {

    private final AsistenciaRepository asistencias;
    private final UsuarioRepository usuarios;

    public AsistenciaService(AsistenciaRepository asistencias, UsuarioRepository usuarios) {
        this.asistencias = asistencias;
        this.usuarios = usuarios;
    }

    /** Días que viene la semana de pedido. Si todavía no la cargó, se le propone la última que configuró. */
    @Transactional(readOnly = true)
    public AsistenciaDTO obtener(Long usuarioId) {
        LocalDate lunes = Semana.lunesDePedido();
        List<Asistencia> registros = deLaSemana(usuarioId, lunes);
        if (registros.isEmpty()) {
            var ultima = asistencias.findFirstByUsuarioIdOrderByFechaDesc(usuarioId);
            if (ultima.isEmpty()) return new AsistenciaDTO(null);
            registros = deLaSemana(usuarioId, Semana.lunesDe(ultima.get().getFecha()));
        }
        List<String> dias = registros.stream()
                .filter(Asistencia::isAsiste)
                .sorted(Comparator.comparing(Asistencia::getFecha))
                .map(a -> Semana.nombreDia(a.getFecha()))
                .toList();
        return new AsistenciaDTO(dias);
    }

    /** Guarda una fila por día (lunes a sábado): asiste = true/false. Si ya existía, se actualiza. */
    @Transactional
    public AsistenciaDTO guardar(Long usuarioId, List<String> dias) {
        if (dias == null || dias.isEmpty()) {
            throw ApiException.invalido("Seleccioná al menos un día. Sin días de asistencia no se generarán pedidos.");
        }
        dias.stream().filter(d -> !Semana.DIAS.contains(d)).findFirst()
                .ifPresent(d -> { throw ApiException.invalido("Día inválido: " + d); });

        LocalDate lunes = Semana.lunesDePedido();
        Map<LocalDate, Asistencia> existentes = deLaSemana(usuarioId, lunes).stream()
                .collect(Collectors.toMap(Asistencia::getFecha, Function.identity()));
        var usuario = usuarios.getReferenceById(usuarioId); // referencia: no hace falta leer el usuario entero

        for (String dia : Semana.DIAS) {
            LocalDate fecha = Semana.fechaDe(lunes, dia);
            boolean asiste = dias.contains(dia);
            Asistencia registro = existentes.get(fecha);
            if (registro != null) registro.setAsiste(asiste);
            else asistencias.save(new Asistencia(usuario, fecha, asiste));
        }
        return new AsistenciaDTO(Semana.DIAS.stream().filter(dias::contains).toList());
    }

    private List<Asistencia> deLaSemana(Long usuarioId, LocalDate lunes) {
        return asistencias.findByUsuarioIdAndFechaBetween(usuarioId, lunes, Semana.sabadoDe(lunes));
    }
}
