package com.aromaslight.sgp.entidad;

import jakarta.persistence.*;

import java.time.LocalDate;

/** Línea del pedido: un plato para un día. */
@Entity
@Table(name = "pedido_dia")
public class PedidoDia {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_pedido_dia")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_pedido", nullable = false)
    private Pedido pedido;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_menu_dia", nullable = false)
    private MenuDia menuDia;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_plato", nullable = false)
    private Plato plato;

    @Column(name = "fecha_entrega", nullable = false)
    private LocalDate fechaEntrega;

    @Column(length = 200)
    private String comentario;

    protected PedidoDia() { }

    public PedidoDia(MenuDia menuDia, Plato plato, String comentario) {
        this.menuDia = menuDia;
        this.plato = plato;
        // La fecha de entrega SIEMPRE es la del menú: no se confía en la que manda el cliente.
        this.fechaEntrega = menuDia.getFecha();
        this.comentario = comentario;
    }

    public Long getId() { return id; }
    public Pedido getPedido() { return pedido; }
    void setPedido(Pedido pedido) { this.pedido = pedido; }
    public MenuDia getMenuDia() { return menuDia; }
    public Plato getPlato() { return plato; }
    public LocalDate getFechaEntrega() { return fechaEntrega; }
    public String getComentario() { return comentario; }
    public void setComentario(String comentario) { this.comentario = comentario; }
}
