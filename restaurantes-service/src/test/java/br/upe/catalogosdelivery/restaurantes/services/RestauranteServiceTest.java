package br.upe.catalogosdelivery.restaurantes.services;

import br.upe.catalogosdelivery.common.excecoes.AcessoNegadoException;
import br.upe.catalogosdelivery.common.seguranca.UsuarioAtual;
import br.upe.catalogosdelivery.common.seguranca.UsuarioAutenticado;
import br.upe.catalogosdelivery.restaurantes.entities.DTOs.AtualizarRestauranteDTO;
import br.upe.catalogosdelivery.restaurantes.entities.DTOs.AtualizarStatusRestauranteDTO;
import br.upe.catalogosdelivery.restaurantes.entities.DTOs.FuncionamentoRestauranteDTO;
import br.upe.catalogosdelivery.restaurantes.entities.DTOs.HorarioFuncionamentoDTO;
import br.upe.catalogosdelivery.restaurantes.entities.DTOs.RestauranteDTO;
import br.upe.catalogosdelivery.restaurantes.entities.DTOs.RestauranteResponseDTO;
import br.upe.catalogosdelivery.restaurantes.entities.DTOs.SubstituirHorariosDTO;
import br.upe.catalogosdelivery.restaurantes.entities.Enums.CategoriaRestaurante;
import br.upe.catalogosdelivery.restaurantes.entities.Enums.DiaSemana;
import br.upe.catalogosdelivery.restaurantes.entities.Enums.StatusRestaurante;
import br.upe.catalogosdelivery.restaurantes.entities.HorarioFuncionamento;
import br.upe.catalogosdelivery.restaurantes.entities.Restaurante;
import br.upe.catalogosdelivery.restaurantes.exceptions.RestauranteNaoEncontradoException;
import br.upe.catalogosdelivery.restaurantes.mappers.RestauranteMapper;
import br.upe.catalogosdelivery.restaurantes.repositories.HorarioFuncRepo;
import br.upe.catalogosdelivery.restaurantes.repositories.RestauranteRepo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.function.BiConsumer;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RestauranteServiceTest {

    private static final int HORA_ABERTURA_DOMINGO = 8;
    private static final int DURACAO_TURNO_HORAS = 4;

    @Mock RestauranteRepo restauranteRepo;
    @Mock HorarioFuncRepo horarioFuncRepo;
    @Spy RestauranteMapper restauranteMapper = new RestauranteMapper();
    @Mock Clock clock;
    @Mock UsuarioAtual usuarioAtual;
    @InjectMocks RestauranteService restauranteService;
    @Captor ArgumentCaptor<List<HorarioFuncionamento>> salvos;

    /** Contas da Identidade: o sub do token é o UUID da conta. */
    private static final String DONO = "6f1c2a9e-1b2d-4c3e-8f4a-5b6c7d8e9f01";
    private static final String OUTRA_CONTA = "0a9b8c7d-6e5f-4a3b-9c2d-1e0f9a8b7c6d";

    private void logadoComo(String conta) {
        when(usuarioAtual.obterLoja()).thenReturn(new UsuarioAutenticado(conta, "LOJA"));
    }

    @Test
    void cadastraRestauranteValidoComOsDadosDoDono() {
        RestauranteDTO dto = new RestauranteDTO("Pizzaria", "Pizza artesanal", "Rua A", "10", null,
                "Centro", "Recife", "PE", "50000-000", "81999999999", 550L, 2000L, 30, 45, null,
                CategoriaRestaurante.PIZZARIA);
        logadoComo(DONO);
        when(restauranteRepo.save(any(Restaurante.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Restaurante resultado = restauranteService.cadastrarRestaurante(dto);

        assertEquals("Pizzaria", resultado.getRestauranteNome());
        assertEquals(DONO, resultado.getOwnerUserId(), "o dono é a conta do token");
        assertEquals(550L, resultado.getTaxaEntrega());
        assertEquals(2000L, resultado.getPedidoMinimo());
        verify(restauranteRepo).save(any(Restaurante.class));
    }

    @Test
    void cadastroComTaxaAbaixoDoMinimoRetorna400SemSalvar() {
        RestauranteDTO dto = new RestauranteDTO("Pizzaria", null, null, null, null, null, "Recife", "PE",
                null, null, 499L, null, null, null, null, CategoriaRestaurante.PIZZARIA);
        logadoComo(DONO);

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> restauranteService.cadastrarRestaurante(dto));

        assertEquals(HttpStatus.BAD_REQUEST, e.getStatusCode());
        assertEquals("A taxa de entrega deve ser de no mínimo R$ 5,00.", e.getReason());
        verify(restauranteRepo, never()).save(any());
    }

    @Test
    void cadastroComPedidoMinimoNegativoRetorna400SemSalvar() {
        RestauranteDTO dto = new RestauranteDTO("Pizzaria", null, null, null, null, null, "Recife", "PE",
                null, null, 500L, -1L, null, null, null, CategoriaRestaurante.PIZZARIA);
        logadoComo(DONO);

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> restauranteService.cadastrarRestaurante(dto));

        assertEquals(HttpStatus.BAD_REQUEST, e.getStatusCode());
        assertEquals("O pedido mínimo não pode ser negativo.", e.getReason());
        verify(restauranteRepo, never()).save(any());
    }

    @Test
    void listaRestaurantesConvertidosParaResponseDTO() {
        Restaurante restaurante = restaurante(10L, DONO, StatusRestaurante.ABERTO);
        restaurante.setRestauranteNome("Pizzaria");
        restaurante.setRestauranteDesc("Pizza artesanal");
        restaurante.setCidade("Recife");
        restaurante.setEstado("PE");
        restaurante.setCategoriaRestaurante(CategoriaRestaurante.PIZZARIA);
        restaurante.setTaxaEntrega(550L);
        when(restauranteRepo.findAllByStatusRestauranteIsNullOrStatusRestauranteNot(StatusRestaurante.INDISPONIVEL))
                .thenReturn(List.of(restaurante));
        when(horarioFuncRepo.findAllByIdRestauranteRestauranteIdIn(List.of(10L))).thenReturn(List.of());
        when(clock.withZone(any())).thenReturn(Clock.fixed(Instant.parse("2026-11-16T15:00:00Z"), ZoneOffset.UTC));

        List<RestauranteResponseDTO> resultado = restauranteService.listarRestaurante();

        assertEquals(1, resultado.size());
        assertEquals(10L, resultado.get(0).restauranteId());
        assertEquals("Pizzaria", resultado.get(0).restauranteNome());
        assertEquals(DONO, resultado.get(0).ownerUserId());
        assertEquals(550L, resultado.get(0).taxaEntrega());
    }

    @Test
    void buscaRestauranteExistenteConvertidoParaResponseDTO() {
        Restaurante restaurante = restaurante(10L, DONO, StatusRestaurante.ABERTO);
        restaurante.setRestauranteNome("Pizzaria");
        restaurante.setRestauranteDesc("Pizza artesanal");
        restaurante.setCategoriaRestaurante(CategoriaRestaurante.PIZZARIA);
        restaurante.setTaxaEntrega(550L);
        when(restauranteRepo.findById(10L)).thenReturn(Optional.of(restaurante));
        when(horarioFuncRepo.findAllByIdRestauranteRestauranteId(10L)).thenReturn(List.of());
        when(clock.withZone(any())).thenReturn(Clock.fixed(Instant.parse("2026-11-16T15:00:00Z"), ZoneOffset.UTC));

        RestauranteResponseDTO resultado = restauranteService.buscarRestaurante(10L);

        assertEquals(10L, resultado.restauranteId());
        assertEquals("Pizzaria", resultado.restauranteNome());
        assertEquals(550L, resultado.taxaEntrega());
    }

    @Test
    void cadastroDeContaQueNaoEhDeLojaRetorna403SemSalvar() {
        RestauranteDTO dto = new RestauranteDTO("Pizzaria", null, null, null, null, null, "Recife", "PE",
                null, null, 500L, null, null, null, null, CategoriaRestaurante.PIZZARIA);
        when(usuarioAtual.obterLoja()).thenThrow(
                new AcessoNegadoException("Somente contas de loja podem gerenciar restaurantes e cardápios."));
        assertThrows(AcessoNegadoException.class, () -> restauranteService.cadastrarRestaurante(dto));
        verify(restauranteRepo, never()).save(any());
    }

    @Test
    void atualizarRestauranteRejeitaOutroProprietario() {
        Restaurante restaurante = restaurante(1L, DONO, StatusRestaurante.ABERTO);
        when(restauranteRepo.findById(1L)).thenReturn(Optional.of(restaurante));
        logadoComo(OUTRA_CONTA);
        AtualizarRestauranteDTO dto = atualizar();
        AcessoNegadoException e = assertThrows(AcessoNegadoException.class,
                () -> restauranteService.atualizarRestaurante(1L, dto));
        assertEquals("Usuário não é proprietário do restaurante.", e.getMessage());
        verify(restauranteRepo, never()).save(any());
    }

    @Test
    void atualizarRestauranteSalvaDadosEPreservaProprietarioCadastrado() {
        Restaurante restaurante = restaurante(1L, DONO, StatusRestaurante.ABERTO);
        when(restauranteRepo.findById(1L)).thenReturn(Optional.of(restaurante));
        when(restauranteRepo.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(horarioFuncRepo.findAllByIdRestauranteRestauranteId(1L)).thenReturn(List.of());
        when(clock.withZone(any())).thenReturn(Clock.systemUTC());
        logadoComo(DONO);
        restauranteService.atualizarRestaurante(1L, atualizar());
        assertEquals("Nome", restaurante.getRestauranteNome());
        assertEquals(DONO, restaurante.getOwnerUserId());
        verify(restauranteRepo).save(restaurante);
    }

    @Test
    void atualizarRestauranteGravaERemoveOPedidoMinimo() {
        Restaurante restaurante = restaurante(1L, DONO, StatusRestaurante.ABERTO);
        when(restauranteRepo.findById(1L)).thenReturn(Optional.of(restaurante));
        when(restauranteRepo.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(horarioFuncRepo.findAllByIdRestauranteRestauranteId(1L)).thenReturn(List.of());
        when(clock.withZone(any())).thenReturn(Clock.systemUTC());
        logadoComo(DONO);

        RestauranteResponseDTO comMinimo = restauranteService.atualizarRestaurante(1L, atualizarComPedidoMinimo(2500L));
        assertEquals(2500L, restaurante.getPedidoMinimo());
        assertEquals(2500L, comMinimo.pedidoMinimo());

        RestauranteResponseDTO semMinimo = restauranteService.atualizarRestaurante(1L, atualizarComPedidoMinimo(null));
        assertNull(restaurante.getPedidoMinimo(), "nulo remove o pedido mínimo");
        assertNull(semMinimo.pedidoMinimo());
    }

    @Test
    void atualizarStatusAlteraEGravaStatus() {
        Restaurante restaurante = restaurante(1L, DONO, StatusRestaurante.ABERTO);
        when(restauranteRepo.findById(1L)).thenReturn(Optional.of(restaurante));
        when(restauranteRepo.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(horarioFuncRepo.findAllByIdRestauranteRestauranteId(1L)).thenReturn(List.of());
        when(clock.withZone(any())).thenReturn(Clock.systemUTC());
        logadoComo(DONO);
        restauranteService.atualizarStatus(1L, new AtualizarStatusRestauranteDTO(StatusRestaurante.FECHADO));
        assertEquals(StatusRestaurante.FECHADO, restaurante.getStatusRestaurante());
    }

    @Test
    void substituirHorariosRejeitaDiaDuplicadoSemApagarHorariosAtuais() {
        Restaurante restaurante = restaurante(1L, DONO, StatusRestaurante.ABERTO);
        when(restauranteRepo.findById(1L)).thenReturn(Optional.of(restaurante));
        HorarioFuncionamentoDTO horario = new HorarioFuncionamentoDTO(DiaSemana.SEGUNDA,
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(17, 0));
        SubstituirHorariosDTO dto = new SubstituirHorariosDTO(List.of(horario, horario));
        logadoComo(DONO);
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> restauranteService.substituirHorarios(1L, dto)).getStatusCode());
        verify(horarioFuncRepo, never()).deleteAllByIdRestauranteRestauranteId(any());
    }

    @Test
    void substituirHorariosApagaESalvaSemanaInformada() {
        Restaurante restaurante = restaurante(1L, DONO, StatusRestaurante.ABERTO);
        when(restauranteRepo.findById(1L)).thenReturn(Optional.of(restaurante));
        HorarioFuncionamentoDTO segunda = new HorarioFuncionamentoDTO(DiaSemana.SEGUNDA,
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(17, 0));
        when(horarioFuncRepo.saveAll(any())).thenAnswer(invocation -> invocation.getArgument(0));
        logadoComo(DONO);
        List<HorarioFuncionamentoDTO> resultado = restauranteService.substituirHorarios(1L,
                new SubstituirHorariosDTO(List.of(segunda)));
        verify(horarioFuncRepo).deleteAllByIdRestauranteRestauranteId(1L);
        assertEquals(List.of(segunda), resultado);
    }

    /** Dias como o banco os devolvia (ordem do texto) ou como o cliente os enviou, e a ordem esperada. */
    private static Stream<Arguments> diasForaDeOrdem() {
        return Stream.of(
                Arguments.of("semana completa em ordem alfabética",
                        List.of(DiaSemana.DOMINGO, DiaSemana.QUARTA, DiaSemana.QUINTA, DiaSemana.SABADO,
                                DiaSemana.SEGUNDA, DiaSemana.SEXTA, DiaSemana.TERCA),
                        List.of(DiaSemana.DOMINGO, DiaSemana.SEGUNDA, DiaSemana.TERCA, DiaSemana.QUARTA,
                                DiaSemana.QUINTA, DiaSemana.SEXTA, DiaSemana.SABADO)),
                Arguments.of("alguns dias fora de ordem",
                        List.of(DiaSemana.SEXTA, DiaSemana.SEGUNDA, DiaSemana.QUARTA, DiaSemana.SABADO),
                        List.of(DiaSemana.SEGUNDA, DiaSemana.QUARTA, DiaSemana.SEXTA, DiaSemana.SABADO)),
                Arguments.of("sem horários", List.of(), List.of()));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("diasForaDeOrdem")
    void listarHorariosDevolveOsDiasNaOrdemDaSemana(String caso, List<DiaSemana> gravados,
                                                    List<DiaSemana> esperados) {
        Restaurante restaurante = restaurante(1L, DONO, StatusRestaurante.ABERTO);
        when(restauranteRepo.findById(1L)).thenReturn(Optional.of(restaurante));
        when(horarioFuncRepo.findAllByIdRestauranteRestauranteId(1L)).thenReturn(
                gravados.stream().map(dia -> horarioDoDia(dia, restaurante)).toList());

        assertEquals(horariosDosDias(esperados), restauranteService.listarHorarios(1L));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("diasForaDeOrdem")
    void substituirHorariosDevolveOsDiasNaOrdemDaSemanaSemReordenarOQueGrava(String caso, List<DiaSemana> enviados,
                                                                           List<DiaSemana> esperados) {
        when(restauranteRepo.findById(1L)).thenReturn(Optional.of(restaurante(1L, DONO, StatusRestaurante.ABERTO)));
        logadoComo(DONO);
        when(horarioFuncRepo.saveAll(any())).thenAnswer(invocation -> invocation.getArgument(0));

        List<HorarioFuncionamentoDTO> resultado = restauranteService.substituirHorarios(1L,
                new SubstituirHorariosDTO(horariosDosDias(enviados)));

        assertEquals(horariosDosDias(esperados), resultado);
        verify(horarioFuncRepo).saveAll(salvos.capture());
        assertEquals(enviados, salvos.getValue().stream().map(HorarioFuncionamento::getDiaSemana).toList());
    }

    @Test
    void fechadoNaoEhAbertoAgoraMesmoDentroDoHorario() {
        Restaurante restaurante = restaurante(1L, DONO, StatusRestaurante.FECHADO);
        when(restauranteRepo.findById(1L)).thenReturn(Optional.of(restaurante));
        Clock fixed = Clock.fixed(Instant.parse("2026-11-16T15:00:00Z"), ZoneOffset.UTC);
        when(clock.withZone(any())).thenReturn(fixed);
        when(horarioFuncRepo.findAllByIdRestauranteRestauranteId(1L)).thenReturn(List.of(
                horario(DiaSemana.SEGUNDA, "09:00", "18:00", restaurante)));
        assertFalse(restauranteService.buscarRestaurante(1L).abertoAgora());
    }

    @Test
    void abertoAgoraEhTrueDentroDoHorarioLocal() {
        Restaurante restaurante = restaurante(1L, DONO, StatusRestaurante.ABERTO);
        when(restauranteRepo.findById(1L)).thenReturn(Optional.of(restaurante));
        Clock fixed = Clock.fixed(Instant.parse("2026-11-16T15:00:00Z"), ZoneOffset.UTC);
        when(clock.withZone(any())).thenReturn(fixed);
        when(horarioFuncRepo.findAllByIdRestauranteRestauranteId(1L)).thenReturn(List.of(
                horario(DiaSemana.SEGUNDA, "09:00", "18:00", restaurante)));
        assertTrue(restauranteService.buscarRestaurante(1L).abertoAgora());
    }

    @Test
    void abertoAgoraConsideraFusoRecifeEIntervaloFechadoNoHorarioDeFechamento() {
        Restaurante restaurante = restaurante(1L, DONO, StatusRestaurante.ABERTO);
        when(restauranteRepo.findById(1L)).thenReturn(Optional.of(restaurante));
        Clock fixed = Clock.fixed(Instant.parse("2026-11-16T21:00:00Z"), ZoneOffset.UTC);
        when(clock.withZone(any())).thenReturn(fixed);
        when(horarioFuncRepo.findAllByIdRestauranteRestauranteId(1L)).thenReturn(List.of(
                horario(DiaSemana.SEGUNDA, "16:00", "18:00", restaurante)));
        assertFalse(restauranteService.buscarRestaurante(1L).abertoAgora());
    }

    @Test
    void deletarFazExclusaoLogicaERejeitaUsuarioDiferente() {
        Restaurante restaurante = restaurante(1L, DONO, StatusRestaurante.ABERTO);
        when(restauranteRepo.findById(1L)).thenReturn(Optional.of(restaurante));
        when(usuarioAtual.obterLoja()).thenReturn(
                new UsuarioAutenticado(OUTRA_CONTA, "LOJA"), new UsuarioAutenticado(DONO, "LOJA"));
        assertThrows(AcessoNegadoException.class, () -> restauranteService.deletarRestaurante(1L));
        verify(restauranteRepo, never()).save(any());
        restauranteService.deletarRestaurante(1L);
        assertEquals(StatusRestaurante.INDISPONIVEL, restaurante.getStatusRestaurante());
        verify(restauranteRepo).save(restaurante);
    }

    @Test
    void cadastroSemNomeRetorna400SemSalvar() {
        logadoComo(DONO);
        for (String nome : new String[]{null, "  "}) {
            RestauranteDTO dto = new RestauranteDTO(nome, null, null, null, null, null, "Recife", "PE",
                    null, null, 500L, null, null, null, null, CategoriaRestaurante.PIZZARIA);
            assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                    () -> restauranteService.cadastrarRestaurante(dto)).getStatusCode());
        }
        verify(restauranteRepo, never()).save(any());
    }

    @Test
    void cadastroComecaComStatusAbertoENormalizaEstado() {
        RestauranteDTO dto = new RestauranteDTO("Pizzaria", "Desc", "Rua A", "10", null, "Centro", "Recife", "pe",
                "50000-000", "81999990000", 500L, null, 20, 40, null, CategoriaRestaurante.PIZZARIA);
        logadoComo(DONO);
        when(restauranteRepo.save(any(Restaurante.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Restaurante salvo = restauranteService.cadastrarRestaurante(dto);

        assertEquals(StatusRestaurante.ABERTO, salvo.getStatusRestaurante());
        assertEquals("PE", salvo.getEstado());
    }

    @Test
    void atualizarSemNomeRetorna400SemSalvar() {
        logadoComo(DONO);
        when(restauranteRepo.findById(1L)).thenReturn(Optional.of(restaurante(1L, DONO, StatusRestaurante.ABERTO)));
        AtualizarRestauranteDTO dto = new AtualizarRestauranteDTO(" ", null, null, null, null, null, "Recife", "PE",
                null, null, 500L, null, null, null, null, CategoriaRestaurante.PIZZARIA);
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> restauranteService.atualizarRestaurante(1L, dto)).getStatusCode());
        verify(restauranteRepo, never()).save(any());
    }

    @Test
    void listarIgnoraDesativadosEBuscaHorariosNumaUnicaConsulta() {
        Restaurante aberto = restaurante(1L, DONO, StatusRestaurante.ABERTO);
        Restaurante fechado = restaurante(2L, DONO, StatusRestaurante.FECHADO);
        when(restauranteRepo.findAllByStatusRestauranteIsNullOrStatusRestauranteNot(StatusRestaurante.INDISPONIVEL))
                .thenReturn(List.of(aberto, fechado));
        Clock fixed = Clock.fixed(Instant.parse("2026-11-16T15:00:00Z"), ZoneOffset.UTC);
        when(clock.withZone(any())).thenReturn(fixed);
        when(horarioFuncRepo.findAllByIdRestauranteRestauranteIdIn(List.of(1L, 2L))).thenReturn(List.of(
                horario(DiaSemana.SEGUNDA, "09:00", "18:00", aberto),
                horario(DiaSemana.SEGUNDA, "09:00", "18:00", fechado)));

        List<RestauranteResponseDTO> resultado = restauranteService.listarRestaurante();

        assertEquals(List.of(1L, 2L), resultado.stream().map(RestauranteResponseDTO::restauranteId).toList());
        assertTrue(resultado.get(0).abertoAgora());
        assertFalse(resultado.get(1).abertoAgora());
        verify(restauranteRepo, never()).findAll();
        verify(horarioFuncRepo, never()).findAllByIdRestauranteRestauranteId(any());
    }

    @Test
    void listarSemRestaurantesNaoConsultaHorarios() {
        when(restauranteRepo.findAllByStatusRestauranteIsNullOrStatusRestauranteNot(StatusRestaurante.INDISPONIVEL))
                .thenReturn(List.of());
        assertEquals(List.of(), restauranteService.listarRestaurante());
        verifyNoInteractions(horarioFuncRepo);
    }

    @Test
    void restauranteInexistenteRetorna404ComOId() {
        when(restauranteRepo.findById(99L)).thenReturn(Optional.empty());
        RestauranteNaoEncontradoException e = assertThrows(RestauranteNaoEncontradoException.class,
                () -> restauranteService.buscarRestaurante(99L));
        assertEquals("Restaurante 99 não encontrado.", e.getMessage());
    }

    @Test
    void verificarExistenciaLanca404ComOIdQuandoNaoExiste() {
        when(restauranteRepo.existsById(99L)).thenReturn(false);
        RestauranteNaoEncontradoException e = assertThrows(RestauranteNaoEncontradoException.class,
                () -> restauranteService.verificarExistencia(99L));
        assertEquals("Restaurante 99 não encontrado.", e.getMessage());
    }

    @Test
    void verificarExistenciaAceitaRestauranteExistente() {
        when(restauranteRepo.existsById(1L)).thenReturn(true);
        assertDoesNotThrow(() -> restauranteService.verificarExistencia(1L));
    }

    /** Toda operação por id responde 404 antes de checar o proprietário (nunca 403) e não grava nada. */
    @ParameterizedTest(name = "{0}")
    @MethodSource("operacoesPorId")
    void operacaoComRestauranteInexistenteRetorna404AntesDoProprietario(
            String operacao, BiConsumer<RestauranteService, Long> chamar) {
        when(restauranteRepo.findById(99L)).thenReturn(Optional.empty());
        RestauranteNaoEncontradoException e = assertThrows(RestauranteNaoEncontradoException.class,
                () -> chamar.accept(restauranteService, 99L));
        assertEquals("Restaurante 99 não encontrado.", e.getMessage());
        verify(restauranteRepo, never()).save(any());
        verify(horarioFuncRepo, never()).deleteAllByIdRestauranteRestauranteId(any());
    }

    private static Stream<Arguments> operacoesPorId() {
        AtualizarRestauranteDTO dadosValidos = new AtualizarRestauranteDTO("Nome", "Descrição", "Rua A", "10",
                null, "Centro", "Recife", "PE", "50000-000", "81999990000", 500L, null, 20, 30, null,
                CategoriaRestaurante.PIZZARIA);
        return Stream.of(
                Arguments.of("buscarRestaurante",
                        (BiConsumer<RestauranteService, Long>) RestauranteService::buscarRestaurante),
                Arguments.of("atualizarRestaurante", (BiConsumer<RestauranteService, Long>)
                        (service, id) -> service.atualizarRestaurante(id, dadosValidos)),
                Arguments.of("atualizarStatus", (BiConsumer<RestauranteService, Long>)
                        (service, id) -> service.atualizarStatus(id,
                                new AtualizarStatusRestauranteDTO(StatusRestaurante.FECHADO))),
                Arguments.of("listarHorarios",
                        (BiConsumer<RestauranteService, Long>) RestauranteService::listarHorarios),
                Arguments.of("buscarFuncionamento",
                        (BiConsumer<RestauranteService, Long>) RestauranteService::buscarFuncionamento),
                Arguments.of("substituirHorarios", (BiConsumer<RestauranteService, Long>)
                        (service, id) -> service.substituirHorarios(id, new SubstituirHorariosDTO(List.of()))),
                Arguments.of("deletarRestaurante", (BiConsumer<RestauranteService, Long>)
                        (service, id) -> service.deletarRestaurante(id)));
    }

    /** Segunda-feira, 16/11/2026, 15:00 no relógio dos testes. */
    private static final Instant SEGUNDA_15H = Instant.parse("2026-11-16T15:00:00Z");

    private FuncionamentoRestauranteDTO funcionamento(StatusRestaurante status, Instant instante,
                                                      HorarioFuncionamento... horarios) {
        Restaurante restaurante = restaurante(1L, DONO, status);
        when(restauranteRepo.findById(1L)).thenReturn(Optional.of(restaurante));
        when(clock.withZone(any())).thenReturn(Clock.fixed(instante, ZoneOffset.UTC));
        List<HorarioFuncionamento> lista = List.of(horarios);
        lista.forEach(h -> h.setIdRestaurante(restaurante));
        when(horarioFuncRepo.findAllByIdRestauranteRestauranteId(1L)).thenReturn(lista);
        return restauranteService.buscarFuncionamento(1L);
    }

    @Test
    void funcionamentoDentroDoHorarioEstaAbertoETrazSoOsHorariosDeHoje() {
        FuncionamentoRestauranteDTO resultado = funcionamento(StatusRestaurante.ABERTO, SEGUNDA_15H,
                horario(DiaSemana.SEGUNDA, "09:00", "18:00", null),
                horario(DiaSemana.TERCA, "10:00", "22:00", null));

        assertEquals(StatusRestaurante.ABERTO, resultado.status());
        assertTrue(resultado.abertoAgora());
        assertEquals(DiaSemana.SEGUNDA, resultado.diaSemana());
        assertEquals(List.of(new HorarioFuncionamentoDTO(DiaSemana.SEGUNDA,
                java.time.LocalTime.of(9, 0), java.time.LocalTime.of(18, 0))), resultado.horarios());
        assertNull(resultado.pedidoMinimo(), "sem pedido mínimo cadastrado");
    }

    @Test
    void funcionamentoTrazOPedidoMinimoParaOCheckout() {
        Restaurante restaurante = restaurante(1L, DONO, StatusRestaurante.ABERTO);
        restaurante.setPedidoMinimo(2000L);
        when(restauranteRepo.findById(1L)).thenReturn(Optional.of(restaurante));
        when(clock.withZone(any())).thenReturn(Clock.fixed(SEGUNDA_15H, ZoneOffset.UTC));
        when(horarioFuncRepo.findAllByIdRestauranteRestauranteId(1L)).thenReturn(List.of());

        assertEquals(2000L, restauranteService.buscarFuncionamento(1L).pedidoMinimo());
    }

    @Test
    void funcionamentoDeRestauranteFechadoNaoEstaAbertoMesmoDentroDoHorario() {
        FuncionamentoRestauranteDTO resultado = funcionamento(StatusRestaurante.FECHADO, SEGUNDA_15H,
                horario(DiaSemana.SEGUNDA, "09:00", "18:00", null));

        assertEquals(StatusRestaurante.FECHADO, resultado.status());
        assertFalse(resultado.abertoAgora());
        assertEquals(1, resultado.horarios().size());
    }

    @Test
    void funcionamentoForaDoHorarioDeHojeNaoEstaAberto() {
        FuncionamentoRestauranteDTO resultado = funcionamento(StatusRestaurante.ABERTO,
                Instant.parse("2026-11-16T18:00:00Z"), horario(DiaSemana.SEGUNDA, "09:00", "18:00", null));

        assertFalse(resultado.abertoAgora());
        assertEquals(DiaSemana.SEGUNDA, resultado.diaSemana());
    }

    @Test
    void funcionamentoSemHorarioHojeNaoEstaAbertoEVemSemHorarios() {
        FuncionamentoRestauranteDTO resultado = funcionamento(StatusRestaurante.ABERTO, SEGUNDA_15H,
                horario(DiaSemana.TERCA, "09:00", "18:00", null));

        assertFalse(resultado.abertoAgora());
        assertEquals(DiaSemana.SEGUNDA, resultado.diaSemana());
        assertTrue(resultado.horarios().isEmpty());
    }

    private Restaurante restaurante(Long id, String owner, StatusRestaurante status) {
        Restaurante restaurante = new Restaurante();
        restaurante.setRestauranteId(id);
        restaurante.setOwnerUserId(owner);
        restaurante.setStatusRestaurante(status);
        restaurante.setTaxaEntrega(0L);
        return restaurante;
    }

    private AtualizarRestauranteDTO atualizar() {
        return atualizarComPedidoMinimo(null);
    }

    private AtualizarRestauranteDTO atualizarComPedidoMinimo(Long pedidoMinimo) {
        return new AtualizarRestauranteDTO("Nome", null, null, null, null, null, "Recife", "PE", null, null,
                500L, pedidoMinimo, null, null, null, CategoriaRestaurante.PIZZARIA);
    }

    private HorarioFuncionamento horario(DiaSemana dia, String inicio, String fim, Restaurante restaurante) {
        HorarioFuncionamento horario = new HorarioFuncionamento();
        horario.setDiaSemana(dia);
        horario.setHoraAbertura(java.time.LocalTime.parse(inicio));
        horario.setHoraFechamento(java.time.LocalTime.parse(fim));
        horario.setIdRestaurante(restaurante);
        return horario;
    }

    /** Horário próprio de cada dia, para a ordenação não poder trocar o horário de um dia pelo de outro. */
    private static HorarioFuncionamentoDTO horarioDtoDoDia(DiaSemana dia) {
        LocalTime abertura = LocalTime.of(HORA_ABERTURA_DOMINGO + dia.ordinal(), 0);
        return new HorarioFuncionamentoDTO(dia, abertura, abertura.plusHours(DURACAO_TURNO_HORAS));
    }

    private static List<HorarioFuncionamentoDTO> horariosDosDias(List<DiaSemana> dias) {
        return dias.stream().map(RestauranteServiceTest::horarioDtoDoDia).toList();
    }

    private HorarioFuncionamento horarioDoDia(DiaSemana dia, Restaurante restaurante) {
        HorarioFuncionamentoDTO dto = horarioDtoDoDia(dia);
        return horario(dia, dto.horaAbertura().toString(), dto.horaFechamento().toString(), restaurante);
    }
}
