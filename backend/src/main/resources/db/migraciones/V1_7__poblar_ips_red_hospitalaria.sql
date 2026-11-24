-- =========================================================================================
-- MIGRACIÓN V1.6: POBLAR DIRECCIONES IP Y ASIGNACIÓN DE RED HOSPITALARIA (HSMSI)
-- Hospital Santa María del Socorro - Ica
-- =========================================================================================

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;

-- -----------------------------------------------------------------------------------------
-- 1. OBTENER USUARIO ADMINISTRADOR DE TI PARA LA AUDITORÍA DE ASIGNACIÓN
-- -----------------------------------------------------------------------------------------
DECLARE @id_admin INT = (SELECT TOP 1 id_usuario FROM dbo.usuario WHERE rol = 'ADMINISTRADOR' ORDER BY id_usuario);
IF @id_admin IS NULL SET @id_admin = 1;

-- -----------------------------------------------------------------------------------------
-- 2. TABLA TEMPORAL CON EL PLAN DE ASIGNACIÓN IP POR COMPUTADORA E IMPRESORA
-- -----------------------------------------------------------------------------------------
DECLARE @asignaciones TABLE (
    codigo_inventario VARCHAR(30),
    ip VARCHAR(15),
    subred VARCHAR(50)
);

INSERT INTO @asignaciones (codigo_inventario, ip, subred) VALUES
    -- Alias de desarrollo local y estación del administrador de TI
    ('HSMSI-PC-101', '127.0.0.1',     '127.0.0.0/8'),
    ('HSMSI-PC-101', '192.168.10.3',  '192.168.10.0/24'),

    -- Piso 1: Servicios Críticos y Asistenciales (Subred 192.168.10.0/24)
    ('HSMSI-PC-101',  '192.168.10.11', '192.168.10.0/24'), -- PC Admisión Emergencia
    ('HSMSI-PRN-101', '192.168.10.12', '192.168.10.0/24'), -- Impresora Tickets Emergencia
    ('HSMSI-PC-102',  '192.168.10.21', '192.168.10.0/24'), -- PC Triaje Emergencia
    ('HSMSI-PRN-102', '192.168.10.22', '192.168.10.0/24'), -- Impresora Pulseras Triaje
    ('HSMSI-PC-103',  '192.168.10.31', '192.168.10.0/24'), -- PC Farmacia Emergencia
    ('HSMSI-PRN-103', '192.168.10.32', '192.168.10.0/24'), -- Impresora Recetas Farmacia
    ('HSMSI-PC-104',  '192.168.10.41', '192.168.10.0/24'), -- PC SIS Emergencia
    ('HSMSI-PRN-104', '192.168.10.42', '192.168.10.0/24'), -- Impresora Láser SIS
    ('HSMSI-PC-105',  '192.168.10.51', '192.168.10.0/24'), -- PC Consultorio Pediatría
    ('HSMSI-PC-106',  '192.168.10.52', '192.168.10.0/24'), -- PC Consultorio Materno
    ('HSMSI-PC-107',  '192.168.10.53', '192.168.10.0/24'), -- PC Consultorio Medicina 01
    ('HSMSI-PC-108',  '192.168.10.54', '192.168.10.0/24'), -- PC Consultorio Traumatología
    ('HSMSI-PRN-105', '192.168.10.15', '192.168.10.0/24'), -- Impresora Admisión Central
    ('HSMSI-PC-109',  '192.168.10.61', '192.168.10.0/24'), -- PC Laboratorio Clínico
    ('HSMSI-PRN-106', '192.168.10.62', '192.168.10.0/24'), -- Impresora Resultados Lab
    ('HSMSI-PC-110',  '192.168.10.71', '192.168.10.0/24'), -- PC Ventanilla Caja Central
    ('HSMSI-PRN-107', '192.168.10.72', '192.168.10.0/24'), -- Impresora Boletas Caja

    -- Piso 2: Especialidades y Consultorios (Subred 192.168.20.0/24)
    ('HSMSI-PC-201',  '192.168.20.11', '192.168.20.0/24'), -- PC Triaje Piso 2
    ('HSMSI-PRN-201', '192.168.20.12', '192.168.20.0/24'), -- Impresora Triaje Piso 2
    ('HSMSI-PC-202',  '192.168.20.21', '192.168.20.0/24'), -- PC Cardiología
    ('HSMSI-PC-203',  '192.168.20.22', '192.168.20.0/24'), -- PC Dental Adultos
    ('HSMSI-PC-204',  '192.168.20.31', '192.168.20.0/24'), -- PC Quirófano Programación
    ('HSMSI-PC-205',  '192.168.20.41', '192.168.20.0/24'), -- PC Mesa de Partes
    ('HSMSI-PRN-202', '192.168.20.42', '192.168.20.0/24'); -- Impresora Mesa de Partes

-- -----------------------------------------------------------------------------------------
-- 3. INSERTAR DIRECCIONES IP EN EL CATÁLOGO (SI NO EXISTEN)
-- -----------------------------------------------------------------------------------------
INSERT INTO dbo.direccion_ip (direccion, subred, estado)
SELECT a.ip, a.subred, 'ASIGNADA'
FROM @asignaciones a
WHERE NOT EXISTS (SELECT 1 FROM dbo.direccion_ip d WHERE d.direccion = a.ip);

-- -----------------------------------------------------------------------------------------
-- 4. REGISTRAR ASIGNACIONES ACTIVAS EN HISTORIAL_ASIGNACION_IP
-- -----------------------------------------------------------------------------------------
INSERT INTO dbo.historial_asignacion_ip (id_direccion_ip, id_ci, id_usuario_asigno, fecha_asignacion, fecha_liberacion)
SELECT 
    d.id_direccion_ip,
    c.id_ci,
    @id_admin,
    SYSDATETIME(),
    NULL
FROM @asignaciones a
JOIN dbo.direccion_ip d ON d.direccion = a.ip
JOIN dbo.elemento_configuracion c ON c.codigo_inventario = a.codigo_inventario
WHERE NOT EXISTS (
    SELECT 1 
    FROM dbo.historial_asignacion_ip h 
    WHERE h.id_direccion_ip = d.id_direccion_ip 
      AND h.id_ci = c.id_ci 
      AND h.fecha_liberacion IS NULL
);
