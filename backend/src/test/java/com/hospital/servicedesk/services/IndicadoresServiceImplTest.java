package com.hospital.servicedesk.services;

import com.hospital.servicedesk.dtos.DashboardDTOs.DashboardRespuestaDTO;
import com.hospital.servicedesk.entities.*;
import com.hospital.servicedesk.repositories.*;
import com.hospital.servicedesk.services.impl.IndicadoresServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class IndicadoresServiceImplTest {

    @Mock private TicketRepository ticketRepo;
    @Mock private AreaRepository areaRepo;
    @Mock private ElementoConfiguracionRepository ciRepo;
    @Mock private PrestamoEquipoRepository prestamoRepo;
    @Mock private ConfiguracionKpiRepository kpiRepo;

    @InjectMocks
    private IndicadoresServiceImpl service;

    @Test
    void calculaMttrRealYClasificaTurnoMadrugadaEnGuardiaNoche() {
        // Lunes 2026-11-30 a las 02:00 (madrugada -> Guardia Noche), resuelto en 120 minutos
        LocalDateTime creacion = LocalDateTime.of(2026, 11, 30, 2, 0);
        Ticket resueltoMadrugada = Ticket.builder()
                .idTicket(1)
                .estado(EstadoTicket.RESUELTO)
                .estadoSla(EstadoSLA.DENTRO_TIEMPO)
                .prioridad(Prioridad.ALTA)
                .fechaCreacion(creacion)
                .fechaRespuestaReal(creacion.plusMinutes(10))
                .fechaResolucionReal(creacion.plusMinutes(120))
                .build();

        ConfiguracionKPI kpiMttr = ConfiguracionKPI.builder()
                .codigo("KPI-03")
                .titulo("MTTR")
                .metaValor(180.0)
                .unidad("min")
                .comparador("≤")
                .activo(true)
                .orden(3)
                .build();

        when(ticketRepo.findAll()).thenReturn(List.of(resueltoMadrugada));
        when(areaRepo.findAll()).thenReturn(List.of());
        when(ciRepo.findAll()).thenReturn(List.of());
        when(prestamoRepo.findByFechaDevolucionIsNull()).thenReturn(List.of());
        when(kpiRepo.findByActivoTrueOrderByOrdenAsc()).thenReturn(List.of(kpiMttr));

        DashboardRespuestaDTO dto = service.getDashboard("historico");

        assertThat(dto.tiempoPromedioRespuestaMinutos()).isEqualTo(10.0);
        assertThat(dto.tiempoPromedioResolucionMinutos()).isEqualTo(120.0);
        assertThat(dto.kpisConfigurados().get(0).valorActual()).isEqualTo(120.0);
        // Lunes es índice 0: 0 en mañana, 0 en tarde, 1 en noche
        assertThat(dto.cargaTurnos().turnoManana().get(0)).isEqualTo(0L);
        assertThat(dto.cargaTurnos().turnoTarde().get(0)).isEqualTo(0L);
        assertThat(dto.cargaTurnos().turnoNoche().get(0)).isEqualTo(1L);
    }
}
