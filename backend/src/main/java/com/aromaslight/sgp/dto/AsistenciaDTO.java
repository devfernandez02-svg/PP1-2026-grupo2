package com.aromaslight.sgp.dto;

import java.util.List;

/**
 * El front piensa la asistencia como "qué días de la semana vengo";
 * la base la guarda como una fila por fecha. El servicio traduce entre ambos.
 * dias = null significa "nunca configuró".
 */
public record AsistenciaDTO(List<String> dias) { }
