-- ===================================================================
-- Migración V1_11: Índices de Optimización de Rendimiento y Concurrencia
-- Mesa de Ayuda HSMSI - Hospital Santa María del Socorro
-- Ejecutar después de V1_10 sobre el esquema inicializado por Hibernate.
-- ===================================================================

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
BEGIN TRAN;

-- 1. Índice cubriente principal para bandejas y monitoreo de tickets
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_ticket_estado_fecha_sla' AND object_id = OBJECT_ID('dbo.ticket'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_ticket_estado_fecha_sla
    ON dbo.ticket (estado, fecha_creacion DESC)
    INCLUDE (id_ticket, asunto, prioridad, id_area, id_usuario_reporta, id_tecnico_asignado, fecha_limite_resolucion, estado_sla);
END;

-- 2. Índice para consultas filtradas por Área
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_ticket_id_area' AND object_id = OBJECT_ID('dbo.ticket'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_ticket_id_area
    ON dbo.ticket (id_area)
    INCLUDE (id_ticket, estado, prioridad, fecha_creacion);
END;

-- 3. Índice para consultas de tickets asignados a Técnicos (Mi Turno / Gestión de Incidentes)
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_ticket_id_tecnico' AND object_id = OBJECT_ID('dbo.ticket'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_ticket_id_tecnico
    ON dbo.ticket (id_tecnico_asignado)
    INCLUDE (id_ticket, estado, prioridad, fecha_creacion);
END;

-- 4. Índice para consultas de Mis Tickets (Usuario Solicitante Asistencial)
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_ticket_id_usuario_reporta' AND object_id = OBJECT_ID('dbo.ticket'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_ticket_id_usuario_reporta
    ON dbo.ticket (id_usuario_reporta)
    INCLUDE (id_ticket, estado, prioridad, fecha_creacion);
END;

-- 5. Índice para Línea de Tiempo e Historial de Auditoría (columna real: fecha_accion)
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_historial_ticket_id_fecha' AND object_id = OBJECT_ID('dbo.historial_ticket'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_historial_ticket_id_fecha
    ON dbo.historial_ticket (id_ticket, fecha_accion DESC);
END;

-- 6. Índice para Inventario de Equipos por Área (columna real: estado)
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_elemento_configuracion_area' AND object_id = OBJECT_ID('dbo.elemento_configuracion'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_elemento_configuracion_area
    ON dbo.elemento_configuracion (id_area, estado);
END;

-- 7. Índice para Direccionamiento IP por Estado y Subred
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_direccion_ip_estado_subred' AND object_id = OBJECT_ID('dbo.direccion_ip'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_direccion_ip_estado_subred
    ON dbo.direccion_ip (estado, subred)
    INCLUDE (direccion);
END;

-- 8. Índice único filtrado para impedir dos préstamos vigentes del mismo equipo en concurrencia
IF OBJECT_ID('dbo.prestamo_equipo') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_prestamo_equipo_activo' AND object_id = OBJECT_ID('dbo.prestamo_equipo'))
BEGIN
    CREATE UNIQUE NONCLUSTERED INDEX UX_prestamo_equipo_activo
    ON dbo.prestamo_equipo (id_ci)
    WHERE fecha_devolucion IS NULL;
END;

COMMIT TRAN;
