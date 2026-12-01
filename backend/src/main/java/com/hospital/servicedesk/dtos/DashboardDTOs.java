package com.hospital.servicedesk.dtos;

import java.util.List;

public class DashboardDTOs {

    public record SerieDatoDTO(
            String etiqueta,
            long valor,
            double porcentaje
    ) {}

    public record CargaTurnosDTO(
            List<String> dias,
            List<Long> turnoManana,
            List<Long> turnoTarde,
            List<Long> turnoNoche,
            List<Long> totales
    ) {}

    public record InventarioEstadoDTO(
            long total,
            long enServicio,
            long enPrestamo,
            long enMantenimiento,
            long disponiblesReserva
    ) {}

    public record KpiMetaDTO(
            String codigo,
            String titulo,
            Double valorActual,
            Double metaValor,
            String unidad,
            String comparador,
            String formula,
            String numeradorFormula,
            String denominadorFormula,
            String multiplicadorFormula,
            Boolean esFraccion,
            String descripcion,
            Boolean cumple
    ) {}

    public record DashboardRespuestaDTO(
            long totalTickets,
            long ticketsAbiertos,
            long ticketsResueltos,
            double cumplimientoSlaPorcentaje,
            double tiempoPromedioRespuestaMinutos,
            double tiempoPromedioResolucionMinutos,
            List<SerieDatoDTO> incidentesPorArea,
            List<SerieDatoDTO> fallasPorActivo,
            CargaTurnosDTO cargaTurnos,
            InventarioEstadoDTO inventarioEquipos,
            List<KpiMetaDTO> kpisConfigurados
    ) {}
}
