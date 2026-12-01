package com.hospital.servicedesk.repositories;

import com.hospital.servicedesk.entities.GuiaAdjunto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface GuiaAdjuntoRepository extends JpaRepository<GuiaAdjunto, Integer> {
    List<GuiaAdjunto> findByGuia_IdErrorOrderByFechaSubidaAsc(Integer idError);
}
