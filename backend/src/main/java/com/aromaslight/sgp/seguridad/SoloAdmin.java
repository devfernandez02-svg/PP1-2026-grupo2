package com.aromaslight.sgp.seguridad;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marca endpoints exclusivos del administrador. Una anotación deja el permiso
 * a la vista al lado del método, en vez de una lista de URLs aparte que se desactualiza.
 */
@Target({ElementType.METHOD, ElementType.TYPE})
@Retention(RetentionPolicy.RUNTIME)
public @interface SoloAdmin { }
