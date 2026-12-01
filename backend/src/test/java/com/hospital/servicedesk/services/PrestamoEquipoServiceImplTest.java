package com.hospital.servicedesk.services;

import com.hospital.servicedesk.dtos.PrestamoDTOs.CrearPrestamoRequest;
import com.hospital.servicedesk.dtos.PrestamoDTOs.EquipoDisponiblePrestamoDTO;
import com.hospital.servicedesk.dtos.PrestamoDTOs.PrestamoResumenDTO;
import com.hospital.servicedesk.entities.*;
import com.hospital.servicedesk.exceptions.ReglaNegocioException;
import com.hospital.servicedesk.repositories.*;
import com.hospital.servicedesk.services.impl.PrestamoEquipoServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PrestamoEquipoServiceImplTest {

    @Mock private PrestamoEquipoRepository prestamoRepo;
    @Mock private ElementoConfiguracionRepository ciRepo;
    @Mock private UsuarioRepository usuarioRepo;
    @Mock private AreaRepository areaRepo;
    @Mock private TicketRepository ticketRepo;

    @InjectMocks
    private PrestamoEquipoServiceImpl service;

    @Test
    void crearPrestamoRechazaFechaPasada() {
        ElementoConfiguracion pc = ElementoConfiguracion.builder()
                .idCi(1).codigoInventario("EQ-PC-001").nombre("PC Emergencia")
                .tipoCi(TipoCI.COMPUTADORA).estado(EstadoCI.ACTIVO).build();
        Usuario tec = Usuario.builder().idUsuario(2).correo("practicante@hsmsi.gob.pe")
                .nombres("Ana").apellidos("Pérez").rol("PRACTICANTE").build();

        when(ciRepo.findById(1)).thenReturn(Optional.of(pc));
        when(prestamoRepo.existsByElementoConfiguracion_IdCiAndFechaDevolucionIsNull(1)).thenReturn(false);
        when(usuarioRepo.findByCorreoIgnoreCase("practicante@hsmsi.gob.pe")).thenReturn(Optional.of(tec));

        String fechaPasada = LocalDateTime.now().minusHours(2).format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);
        CrearPrestamoRequest req = new CrearPrestamoRequest(1, null, "Enf. María", fechaPasada, null, "Contingencia");

        assertThatThrownBy(() -> service.crearPrestamo(req, "practicante@hsmsi.gob.pe"))
                .isInstanceOf(ReglaNegocioException.class)
                .hasMessageContaining("posterior");
    }

    @Test
    void crearPrestamoExitosoSinUsuarioReceptor() {
        ElementoConfiguracion pc = ElementoConfiguracion.builder()
                .idCi(1).codigoInventario("EQ-PC-001").nombre("PC Emergencia")
                .tipoCi(TipoCI.COMPUTADORA).estado(EstadoCI.ACTIVO).build();
        Usuario tec = Usuario.builder().idUsuario(2).correo("practicante@hsmsi.gob.pe")
                .nombres("Ana").apellidos("Pérez").rol("PRACTICANTE").build();

        when(ciRepo.findById(1)).thenReturn(Optional.of(pc));
        when(prestamoRepo.existsByElementoConfiguracion_IdCiAndFechaDevolucionIsNull(1)).thenReturn(false);
        when(usuarioRepo.findByCorreoIgnoreCase("practicante@hsmsi.gob.pe")).thenReturn(Optional.of(tec));
        when(prestamoRepo.save(any(PrestamoEquipo.class))).thenAnswer(inv -> {
            PrestamoEquipo p = inv.getArgument(0);
            p.setIdPrestamo(10);
            return p;
        });

        String fechaFutura = LocalDateTime.now().plusDays(1).format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);
        CrearPrestamoRequest req = new CrearPrestamoRequest(1, null, "Enf. María", fechaFutura, null, "Contingencia");

        PrestamoResumenDTO res = service.crearPrestamo(req, "practicante@hsmsi.gob.pe");
        assertThat(res.id()).isEqualTo(10);
        assertThat(res.estado()).isEqualTo("VIGENTE");
        assertThat(res.solicitante()).isEqualTo("Enf. María");
    }

    @Test
    void listarEquiposDisponiblesExcluyePrestadosEInfraestructuraFija() {
        ElementoConfiguracion disponible = ElementoConfiguracion.builder()
                .idCi(1).codigoInventario("EQ-PC-001").nombre("PC Libre")
                .tipoCi(TipoCI.COMPUTADORA).estado(EstadoCI.ACTIVO).build();
        ElementoConfiguracion prestado = ElementoConfiguracion.builder()
                .idCi(2).codigoInventario("EQ-PRN-001").nombre("Impresora Prestada")
                .tipoCi(TipoCI.IMPRESORA).estado(EstadoCI.ACTIVO).build();
        ElementoConfiguracion servidor = ElementoConfiguracion.builder()
                .idCi(3).codigoInventario("EQ-SRV-001").nombre("Servidor BD")
                .tipoCi(TipoCI.SERVIDOR).estado(EstadoCI.ACTIVO).build();
        ElementoConfiguracion switchRed = ElementoConfiguracion.builder()
                .idCi(4).codigoInventario("EQ-RED-001").nombre("Switch Core")
                .tipoCi(TipoCI.RED).estado(EstadoCI.ACTIVO).build();

        when(prestamoRepo.findIdsCiEnPrestamoActivo()).thenReturn(Set.of(2));
        when(ciRepo.findAll()).thenReturn(List.of(disponible, prestado, servidor, switchRed));

        List<EquipoDisponiblePrestamoDTO> resultado = service.listarEquiposDisponibles();
        assertThat(resultado).hasSize(1);
        assertThat(resultado.get(0).codigoInventario()).isEqualTo("EQ-PC-001");
    }
}
