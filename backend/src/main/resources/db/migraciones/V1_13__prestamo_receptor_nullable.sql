-- =============================================================================
-- V1_13: Permitir id_usuario_receptor NULL en dbo.prestamo_equipo
-- Motivo: CRIT-03 — Los préstamos a personal asistencial registran el nombre
-- del solicitante en nombre_solicitante sin requerir cuenta de usuario receptor.
-- =============================================================================
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF EXISTS (
    SELECT 1
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = 'dbo'
      AND TABLE_NAME = 'prestamo_equipo'
      AND COLUMN_NAME = 'id_usuario_receptor'
      AND IS_NULLABLE = 'NO'
)
BEGIN
    ALTER TABLE dbo.prestamo_equipo ALTER COLUMN id_usuario_receptor INT NULL;
END
GO
