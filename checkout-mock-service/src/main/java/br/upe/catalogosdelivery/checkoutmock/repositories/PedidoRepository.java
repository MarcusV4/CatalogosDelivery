package br.upe.catalogosdelivery.checkoutmock.repositories;

import br.upe.catalogosdelivery.checkoutmock.entities.Pedido;
import org.springframework.stereotype.Repository;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/** Pedidos em memória. Somem quando o serviço reinicia. */
@Repository
public class PedidoRepository {

    private final Map<UUID, Pedido> porId = new ConcurrentHashMap<>();

    public Optional<Pedido> buscar(UUID id) {
        return Optional.ofNullable(porId.get(id));
    }

    public Pedido salvar(Pedido pedido) {
        porId.put(pedido.id(), pedido);
        return pedido;
    }
}
