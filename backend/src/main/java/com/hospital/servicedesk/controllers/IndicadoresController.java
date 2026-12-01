
package com.hospital.servicedesk.controllers;

import com.hospital.servicedesk.services.IndicadoresService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/indicadores")
@PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
@RequiredArgsConstructor
public class IndicadoresController {

    private final IndicadoresService indicadoresService;

    @GetMapping("/kpis")
    public ResponseEntity<Map<String, Object>> getKpis() {
        return ResponseEntity.ok(indicadoresService.getKpis());
    }

    @GetMapping("/dashboard")
    public ResponseEntity<com.hospital.servicedesk.dtos.DashboardDTOs.DashboardRespuestaDTO> getDashboard(
            @RequestParam(required = false, defaultValue = "hoy") String periodo
    ) {
        return ResponseEntity.ok(indicadoresService.getDashboard(periodo));
    }

    @GetMapping("/tickets-por-area")
    public ResponseEntity<Map<String, Long>> getTicketsPorArea() {
        return ResponseEntity.ok(indicadoresService.getTicketsPorArea());
    }
}

