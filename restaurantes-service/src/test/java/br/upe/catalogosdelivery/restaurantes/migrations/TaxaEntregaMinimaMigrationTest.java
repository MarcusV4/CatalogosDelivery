package br.upe.catalogosdelivery.restaurantes.migrations;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

/** V4: todas as taxas de entrega já gravadas passam a 500 centavos (R$ 5,00). */
@Testcontainers
class TaxaEntregaMinimaMigrationTest {

    @Container
    private static final PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16-alpine");

    @BeforeEach
    void limparSchema() throws SQLException {
        executar("drop schema public cascade", "create schema public");
    }

    @Test
    void bancoExistenteFicaComTodasAsTaxasEm500() throws SQLException {
        executar("create table restaurante (restaurante_id bigint primary key, "
                        + "owner_user_id varchar(36) not null, taxa_entrega bigint)",
                "insert into restaurante values (1, '6f1c2a9e-1b2d-4c3e-8f4a-5b6c7d8e9f01', 0), "
                        + "(2, '6f1c2a9e-1b2d-4c3e-8f4a-5b6c7d8e9f01', 300), "
                        + "(3, '6f1c2a9e-1b2d-4c3e-8f4a-5b6c7d8e9f01', 700)");

        flyway().migrate();

        assertEquals(List.of(500L, 500L, 500L), taxas());
    }

    @Test
    void bancoNovoSemATabelaNaoQuebraAMigracao() throws SQLException {
        flyway().migrate();

        assertFalse(tabelaExiste(), "a tabela é criada depois pelo Hibernate");
    }

    @Test
    void tabelaSemAColunaDeTaxaNaoQuebraAMigracao() throws SQLException {
        executar("create table restaurante (restaurante_id bigint primary key, owner_user_id varchar(36) not null)",
                "insert into restaurante values (1, '6f1c2a9e-1b2d-4c3e-8f4a-5b6c7d8e9f01')");

        flyway().migrate();

        assertEquals(List.of(), colunasDeTaxa());
    }

    private List<Long> taxas() throws SQLException {
        List<Long> valores = new ArrayList<>();
        try (Connection conexao = conectar(); Statement comando = conexao.createStatement();
             ResultSet linhas = comando.executeQuery(
                     "select taxa_entrega from restaurante order by restaurante_id")) {
            while (linhas.next()) {
                valores.add(linhas.getLong(1));
            }
        }
        return valores;
    }

    private boolean tabelaExiste() throws SQLException {
        try (Connection conexao = conectar(); Statement comando = conexao.createStatement();
             ResultSet linhas = comando.executeQuery("select to_regclass('public.restaurante') is not null")) {
            linhas.next();
            return linhas.getBoolean(1);
        }
    }

    private List<String> colunasDeTaxa() throws SQLException {
        List<String> colunas = new ArrayList<>();
        try (Connection conexao = conectar(); Statement comando = conexao.createStatement();
             ResultSet linhas = comando.executeQuery("select column_name from information_schema.columns "
                     + "where table_name = 'restaurante' and column_name = 'taxa_entrega'")) {
            while (linhas.next()) {
                colunas.add(linhas.getString(1));
            }
        }
        return colunas;
    }

    private void executar(String... comandos) throws SQLException {
        try (Connection conexao = conectar(); Statement comando = conexao.createStatement()) {
            for (String sql : comandos) {
                comando.execute(sql);
            }
        }
    }

    private Connection conectar() throws SQLException {
        return DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
    }

    private Flyway flyway() {
        return Flyway.configure().dataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword())
                .baselineOnMigrate(true).baselineVersion("0").load();
    }
}
