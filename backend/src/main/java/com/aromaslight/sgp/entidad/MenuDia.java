package com.aromaslight.sgp.entidad;

import jakarta.persistence.*;

import java.time.LocalDate;

/** Un menú por fecha (fecha UNIQUE). Sus opciones están en MenuPlato. */
@Entity
@Table(name = "menu_dia")
public class MenuDia {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_menu_dia")
    private Long id;

    @Column(nullable = false, unique = true)
    private LocalDate fecha;

    @Column(length = 200)
    private String descripcion;

    @Column(nullable = false)
    private boolean publicado;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_usuario_creador", nullable = false)
    private Usuario creador;

    protected MenuDia() { }

    public MenuDia(LocalDate fecha, String descripcion, Usuario creador) {
        this.fecha = fecha;
        this.descripcion = descripcion;
        this.creador = creador;
    }

    public Long getId() { return id; }
    public LocalDate getFecha() { return fecha; }
    public String getDescripcion() { return descripcion; }
    public boolean isPublicado() { return publicado; }
    public void setPublicado(boolean publicado) { this.publicado = publicado; }
    public Usuario getCreador() { return creador; }
}
