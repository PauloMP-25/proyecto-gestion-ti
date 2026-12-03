package com.hospital.servicedesk.controllers;

import com.hospital.servicedesk.dtos.PrestamoDTOs.AvisoRecojoUsuarioDTO;
import com.hospital.servicedesk.dtos.PrestamoDTOs.CrearPrestamoRequest;
import com.hospital.servicedesk.dtos.PrestamoDTOs.DevolverPrestamoRequest;
import com.hospital.servicedesk.dtos.PrestamoDTOs.EquipoDisponiblePrestamoDTO;
import com.hospital.servicedesk.dtos.PrestamoDTOs.PrestamoResumenDTO;
import com.hospital.servicedesk.dtos.PrestamoDTOs.ProgramarRecojoRequest;
import com.hospital.servicedesk.services.PrestamoEquipoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/prestamos")
@RequiredArgsConstructor
public class PrestamoEquipoController {

    private final PrestamoEquipoService prestamoService;

    @GetMapping("/mis-avisos")
    @PreAuthorize("hasAnyRole('USUARIO_FINAL', 'PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<List<AvisoRecojoUsuarioDTO>> listarMisAvisosRecojo(Authentication auth) {
        String identificador = auth != null ? auth.getName() : null;
        return ResponseEntity.ok(prestamoService.listarAvisosRecojoUsuario(identificador));
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<List<PrestamoResumenDTO>> listarPrestamos(
            @RequestParam(required = false) String estado,
            @RequestParam(required = false) Integer areaId,
            @RequestParam(required = false) String buscar
    ) {
        return ResponseEntity.ok(prestamoService.listarPrestamos(estado, areaId, buscar));
    }

    @GetMapping("/vencidos")
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<List<PrestamoResumenDTO>> getPrestamosVencidos() {
        return ResponseEntity.ok(prestamoService.getPrestamosVencidos());
    }

    @GetMapping("/equipos-disponibles")
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<List<EquipoDisponiblePrestamoDTO>> listarEquiposDisponibles() {
        return ResponseEntity.ok(prestamoService.listarEquiposDisponibles());
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<PrestamoResumenDTO> getPrestamoById(@PathVariable Integer id) {
        return ResponseEntity.ok(prestamoService.getPrestamoById(id));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<PrestamoResumenDTO> crearPrestamo(
            @Valid @RequestBody CrearPrestamoRequest request,
            Authentication auth
    ) {
        String identificador = auth != null ? auth.getName() : null;
        PrestamoResumenDTO creado = prestamoService.crearPrestamo(request, identificador);
        return new ResponseEntity<>(creado, HttpStatus.CREATED);
    }

    @PostMapping("/{id}/programar-recojo")
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<PrestamoResumenDTO> programarRecojoPost(
            @PathVariable Integer id,
            @RequestBody(required = false) ProgramarRecojoRequest request,
            Authentication auth
    ) {
        String identificador = auth != null ? auth.getName() : null;
        return ResponseEntity.ok(prestamoService.programarRecojo(id, request, identificador));
    }

    @PutMapping("/{id}/programar-recojo")
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<PrestamoResumenDTO> programarRecojoPut(
            @PathVariable Integer id,
            @RequestBody(required = false) ProgramarRecojoRequest request,
            Authentication auth
    ) {
        String identificador = auth != null ? auth.getName() : null;
        return ResponseEntity.ok(prestamoService.programarRecojo(id, request, identificador));
    }

    @PostMapping("/{id}/devolver")
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<PrestamoResumenDTO> devolverPrestamoPost(
            @PathVariable Integer id,
            @RequestBody(required = false) DevolverPrestamoRequest request
    ) {
        return ResponseEntity.ok(prestamoService.devolverPrestamo(id, request));
    }

    @PutMapping("/{id}/devolver")
    @PreAuthorize("hasAnyRole('PRACTICANTE', 'ADMINISTRADOR')")
    public ResponseEntity<PrestamoResumenDTO> devolverPrestamoPut(
            @PathVariable Integer id,
            @RequestBody(required = false) DevolverPrestamoRequest request
    ) {
        return ResponseEntity.ok(prestamoService.devolverPrestamo(id, request));
    }
}
