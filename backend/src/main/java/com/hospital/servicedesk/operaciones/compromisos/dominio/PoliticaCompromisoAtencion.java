package com.hospital.servicedesk.operaciones.compromisos.dominio;

import com.hospital.servicedesk.entities.*;
import com.hospital.servicedesk.repositories.ConfiguracionSlaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class PoliticaCompromisoAtencion {

    static final Map<Prioridad, Integer> MINUTOS_RESPUESTA_POR_DEFECTO = Map.of(
            Prioridad.CRITICA, 15, Prioridad.ALTA, 30, Prioridad.MEDIA, 60, Prioridad.BAJA, 120);

    static final Map<Prioridad, Integer> MINUTOS_POR_DEFECTO = Map.of(
            Prioridad.CRITICA, 60, Prioridad.ALTA, 120, Prioridad.MEDIA, 480, Prioridad.BAJA, 1440);

    private final ConfiguracionSlaRepository configuracionSlaRepository;

    public Prioridad calcularPrioridad(Impacto impacto, Urgencia urgencia) {
        if (impacto == null || urgencia == null) {
            return Prioridad.MEDIA;
        }
        return configuracionSlaRepository.findByImpactoAndUrgencia(impacto.name(), urgencia.name())
                .map(ConfiguracionSLA::getPrioridadResultante)
                .map(this::mapearPrioridad)
                .orElseGet(() -> calcularPrioridadPorDefecto(impacto, urgencia));
    }

    public LocalDateTime calcularLimiteRespuesta(LocalDateTime inicio, Impacto impacto, Urgencia urgencia, Prioridad prioridad) {
        int minutos = configuracionSlaRepository.findByImpactoAndUrgencia(impacto.name(), urgencia.name())
                .map(ConfiguracionSLA::getMinutosRespuesta)
                .orElseGet(() -> MINUTOS_RESPUESTA_POR_DEFECTO.getOrDefault(prioridad, 60));
        return inicio.plusMinutes(minutos);
    }

    public LocalDateTime calcularLimite(LocalDateTime inicio, Impacto impacto, Urgencia urgencia, Prioridad prioridad) {
        int minutos = configuracionSlaRepository.findByImpactoAndUrgencia(impacto.name(), urgencia.name())
                .map(ConfiguracionSLA::getMinutosResolucion)
                .orElseGet(() -> MINUTOS_POR_DEFECTO.getOrDefault(prioridad, 480));
        return inicio.plusMinutes(minutos);
    }

    private Prioridad mapearPrioridad(String codigo) {
        if (codigo == null) return Prioridad.MEDIA;
        return switch (codigo.trim().toUpperCase()) {
            case "P1", "CRITICA", "P1_CRITICA" -> Prioridad.CRITICA;
            case "P2", "ALTA", "P2_ALTA" -> Prioridad.ALTA;
            case "P3", "MEDIA", "P3_MEDIA" -> Prioridad.MEDIA;
            case "P4", "BAJA", "P4_BAJA" -> Prioridad.BAJA;
            default -> Prioridad.MEDIA;
        };
    }

    private Prioridad calcularPrioridadPorDefecto(Impacto imp, Urgencia urg) {
        if (imp == Impacto.ALTO && urg == Urgencia.ALTA) return Prioridad.CRITICA;
        if ((imp == Impacto.ALTO && urg == Urgencia.MEDIA) || (imp == Impacto.MEDIO && urg == Urgencia.ALTA)) return Prioridad.ALTA;
        if (imp == Impacto.BAJO && urg == Urgencia.BAJA) return Prioridad.BAJA;
        return Prioridad.MEDIA;
    }

    public static String etiquetaPrioridad(Prioridad p) {
        return switch (p) {
            case CRITICA -> "P1 · Crítica";
            case ALTA -> "P2 · Alta";
            case MEDIA -> "P3 · Media";
            case BAJA -> "P4 · Baja";
        };
    }
}
