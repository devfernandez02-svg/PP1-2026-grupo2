package com.aromaslight.sgp.entidad;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** Cabecera del pedido. Nace en BORRADOR y se confirma en un paso aparte. */
@Entity
@Table(name = "pedido")
public class Pedido {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_pedido")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_usuario", nullable = false)
    private Usuario usuario;

    @Column(name = "fecha_pedido", nullable = false)
    private LocalDate fechaPedido;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 20)
    private EstadoPedido estado;

    // Las líneas son parte del pedido: se guardan y borran con él (cascade + orphanRemoval).
    @OneToMany(mappedBy = "pedido", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("fechaEntrega ASC")
    private List<PedidoDia> lineas = new ArrayList<>();

    protected Pedido() { }

    public Pedido(Usuario usuario, LocalDate fechaPedido) {
        this.usuario = usuario;
        this.fechaPedido = fechaPedido;
        this.estado = EstadoPedido.BORRADOR;
    }

    public void agregarLinea(PedidoDia linea) {
        linea.setPedido(this);
        lineas.add(linea);
    }

    public Long getId() { return id; }
    public Usuario getUsuario() { return usuario; }
    public LocalDate getFechaPedido() { return fechaPedido; }
    public EstadoPedido getEstado() { return estado; }
    public void setEstado(EstadoPedido estado) { this.estado = estado; }
    public List<PedidoDia> getLineas() { return lineas; }
}
