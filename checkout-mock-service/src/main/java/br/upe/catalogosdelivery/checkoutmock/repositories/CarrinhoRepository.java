package br.upe.catalogosdelivery.checkoutmock.repositories;

import br.upe.catalogosdelivery.checkoutmock.entities.Carrinho;
import org.springframework.stereotype.Repository;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/** Carrinhos em memória, um por cliente. Somem quando o serviço reinicia. */
@Repository
public class CarrinhoRepository {

    private final Map<UUID, Carrinho> porUsuario = new ConcurrentHashMap<>();

    public Optional<Carrinho> buscarDoUsuario(UUID idUsuario) {
        return Optional.ofNullable(porUsuario.get(idUsuario));
    }

    public Carrinho salvar(Carrinho carrinho) {
        porUsuario.put(carrinho.getIdUsuario(), carrinho);
        return carrinho;
    }

    /** Remove o carrinho só se ele ainda for o atual do cliente. */
    public void remover(Carrinho carrinho) {
        porUsuario.remove(carrinho.getIdUsuario(), carrinho);
    }
}
