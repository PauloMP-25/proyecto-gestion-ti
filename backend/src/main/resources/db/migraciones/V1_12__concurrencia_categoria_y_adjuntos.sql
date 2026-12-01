-- ===================================================================
-- Migración V1_12: Concurrencia Optimista, Categoría Real, Tiempos de
-- Respuesta/Resolución y Adjuntos/Videos en Centro de Soluciones
-- Mesa de Ayuda HSMSI - Hospital Santa María del Socorro
-- ===================================================================

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
BEGIN TRAN;

-- 1. Bloqueo optimista (@Version) y trazabilidad temporal en ticket
IF COL_LENGTH('dbo.ticket', 'version') IS NULL
    ALTER TABLE dbo.ticket ADD version INT NOT NULL CONSTRAINT DF_ticket_version DEFAULT 0;

IF COL_LENGTH('dbo.ticket', 'nivel_soporte') IS NULL
    ALTER TABLE dbo.ticket ADD nivel_soporte VARCHAR(20) NOT NULL CONSTRAINT DF_ticket_nivel_soporte DEFAULT 'N1';

IF COL_LENGTH('dbo.ticket', 'id_categoria') IS NULL
    ALTER TABLE dbo.ticket ADD id_categoria INT NULL CONSTRAINT FK_ticket_categoria REFERENCES dbo.categoria(id_categoria);

IF COL_LENGTH('dbo.ticket', 'fecha_limite_respuesta') IS NULL
    ALTER TABLE dbo.ticket ADD fecha_limite_respuesta DATETIME2(0) NULL;

IF COL_LENGTH('dbo.ticket', 'fecha_respuesta_real') IS NULL
    ALTER TABLE dbo.ticket ADD fecha_respuesta_real DATETIME2(0) NULL;

IF COL_LENGTH('dbo.ticket', 'fecha_resolucion_real') IS NULL
    ALTER TABLE dbo.ticket ADD fecha_resolucion_real DATETIME2(0) NULL;

IF COL_LENGTH('dbo.ticket', 'fecha_cierre') IS NULL
    ALTER TABLE dbo.ticket ADD fecha_cierre DATETIME2(0) NULL;

-- Ampliar ip_origen para soportar IPv6 (45 caracteres)
IF COL_LENGTH('dbo.ticket', 'ip_origen') IS NOT NULL
    ALTER TABLE dbo.ticket ALTER COLUMN ip_origen VARCHAR(45) NULL;

-- 2. Causa raíz en solucion_ticket
IF OBJECT_ID('dbo.solucion_ticket') IS NOT NULL AND COL_LENGTH('dbo.solucion_ticket', 'causa_raiz') IS NULL
    ALTER TABLE dbo.solucion_ticket ADD causa_raiz NVARCHAR(1000) NULL;

-- 3. Soporte de enlace de video y adjuntos (PDF/Word) en guías del Centro de Soluciones
IF OBJECT_ID('dbo.error_conocido') IS NOT NULL AND COL_LENGTH('dbo.error_conocido', 'url_video') IS NULL
    ALTER TABLE dbo.error_conocido ADD url_video NVARCHAR(500) NULL;

IF OBJECT_ID('dbo.guia_adjunto') IS NULL
BEGIN
    CREATE TABLE dbo.guia_adjunto (
        id_adjunto      INT IDENTITY(1,1) PRIMARY KEY,
        id_error        INT NOT NULL CONSTRAINT FK_guia_adjunto_error REFERENCES dbo.error_conocido(id_error_conocido),
        nombre_original NVARCHAR(255) NOT NULL,
        nombre_archivo  NVARCHAR(120) NOT NULL,
        tipo_mime       NVARCHAR(120) NOT NULL,
        tamano_bytes    BIGINT NOT NULL,
        fecha_subida    DATETIME2(0) NOT NULL CONSTRAINT DF_guia_adjunto_fecha DEFAULT SYSUTCDATETIME()
    );
    CREATE INDEX IX_guia_adjunto_error ON dbo.guia_adjunto (id_error);
END;

COMMIT TRAN;
