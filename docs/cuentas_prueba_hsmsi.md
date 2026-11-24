# Cuentas y Credenciales de Prueba — Mesa de Ayuda HSMSI
**Hospital Santa María del Socorro - Ica (HSMSI)**

Este documento contiene la lista oficial de cuentas activas en la base de datos SQL Server (`db_servicedesk`) para realizar pruebas cruzadas entre el personal asistencial y el equipo de soporte técnico.

---

## 🔑 Resumen de Contraseñas por Perfil

| Perfil / Rol | Contraseña Única | Ámbito de Acción |
| :--- | :---: | :--- |
| **Administrador / Ingeniero TI** | `admin123` | Control total, asignación, escalamiento, SLA y métricas de gestión |
| **Practicante de Soporte TI** | `practicante123` | Atención operativa de tickets, préstamos y diagnóstico técnico |
| **Personal Asistencial / Administrativo** | `hospital123` | Portal asistencial, reporte rápido de tickets y seguimiento de solicitudes |

---

## 🧪 Guía Rápida de Prueba Cruzada (2 Navegadores)

1. **Navegador A (Ventana Normal - Personal Asistencial):**
   * Ingresa a: `http://localhost:4200/auth/login`
   * Inicia sesión con el correo o usuario asistencial:
     * Correo: `mquispe@hsmsi.gob.pe` (o usuario `dr.emergencia`)
     * Contraseña: `hospital123`
   * Dirígete a **Nueva Solicitud** (`/solicitudes/nuevo`) y reporta una falla con el stepper guiado de 3 pasos.

2. **Navegador B (Ventana de Incógnito - Administrador TI):**
   * Ingresa a: `http://localhost:4200/auth/login`
   * Inicia sesión como administrador TI:
     * Correo: `pmendoza@hsmsi.gob.pe` (o usuario `admin`)
     * Contraseña: `admin123`
   * Abre el **Panel de Control** (`/panel-control`) y el módulo de **Gestión de Solicitudes** (`/incidentes`).
   * Verifica cómo el ticket recién registrado se renderiza de inmediato en la lista, con el área asignada, el compromiso de atención (SLA) y en las métricas del dashboard.

---

## 📋 Tabla Maestra de Cuentas

### 1. Equipo de Informática y Soporte Técnico (Piso 2)

| Usuario | Correo Electrónico | Contraseña | Rol en Sistema | Nombre Completo | Cargo / Función | Área Asignada |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| `admin` | `pmendoza@hsmsi.gob.pe` | `admin123` | `ADMINISTRADOR` | Paulo Mendoza Pérez | Coordinador de TI | Tecnología de la Información |
| `ing.fabrizio` | `framos@hsmsi.gob.pe` | `admin123` | `ADMINISTRADOR` | Fabrizio Ramos Silva | Ingeniero de Sistemas | Tecnología de la Información |
| `practicante` | `chuaman@hsmsi.gob.pe` | `practicante123` | `PRACTICANTE` | Carlos Huamán Soto | Practicante Soporte (Mañana) | Tecnología de la Información |
| `practicante2` | `lalva@hsmsi.gob.pe` | `practicante123` | `PRACTICANTE` | Luis Alva Vega | Practicante Soporte (Tarde) | Tecnología de la Información |

---

### 2. Personal Asistencial — Piso 1 (Emergencia, Admisión y Servicios Críticos)

| Usuario | Correo Electrónico | Contraseña | Rol | Nombre Completo | Área Hospitalaria | Piso | Criticidad |
| :--- | :--- | :---: | :---: | :--- | :--- | :---: | :---: |
| `dr.emergencia` | `mquispe@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Dr. Marcos Quispe Gutiérrez | Emergencia Admisión | Piso 1 | **P1 (Crítica)** |
| `medico` | `rmendoza@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Dra. Rosa Mendoza Quispe | Emergencia Admisión | Piso 1 | **P1 (Crítica)** |
| `lic.triaje.emg` | `ctorres@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Lic. Carmen Torres Morales | Triaje Emergencia | Piso 1 | **P1 (Crítica)** |
| `farm.emergencia` | `jdiaz@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Q.F. José Díaz Peña | Farmacia Emergencia | Piso 1 | **P1 (Crítica)** |
| `sis.emergencia` | `eramos@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Srta. Elena Ramos Benavides | SIS Emergencia | Piso 1 | **P1 (Crítica)** |
| `dra.pediatria` | `aflores@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Dra. Ana Flores Córdova | Pediatría | Piso 1 | P2 (Alta) |
| `obst.materno` | `jperez@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Obst. Juana Pérez Rojas | Materno 1 | Piso 1 | **P1 (Crítica)** |
| `dr.medicina1` | `rsanchez@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Dr. Roberto Sánchez Luján | Medicina 1 | Piso 1 | P2 (Alta) |
| `dr.traumato` | `wcueva@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Dr. Walter Cueva Meza | Traumatología | Piso 1 | P2 (Alta) |
| `lic.admision` | `pgomez@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Sra. Patricia Gómez Castro | Admisión Central y Triaje | Piso 1 | P2 (Alta) |
| `qf.farmacia.cen` | `mcastro@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Q.F. Manuel Castro Vilca | Farmacia Central | Piso 1 | P2 (Alta) |
| `lic.laboratorio` | `jortiz@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Lic. Javier Ortiz Palomino | Laboratorio Clínico y Banco de Sangre | Piso 1 | P2 (Alta) |
| `cajera.central` | `mvega@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Srta. Mónica Vega Ríos | Caja | Piso 1 | P3 (Media) |

---

### 3. Personal Asistencial — Piso 2 (Consultorios Externos y Especialidades)

| Usuario | Correo Electrónico | Contraseña | Rol | Nombre Completo | Área Hospitalaria | Piso | Criticidad |
| :--- | :--- | :---: | :---: | :--- | :--- | :---: | :---: |
| `lic.triaje.p2` | `gsolis@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Lic. Gloria Solís Napa | Triaje Principal | Piso 2 | **P1 (Crítica)** |
| `dr.cardiologia` | `azevallos@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Dr. Alberto Zevallos Ramos | Cardiología | Piso 2 | **P1 (Crítica)** |
| `cd.dental` | `rpalacios@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | C.D. Raúl Palacios Barrientos | Dental Adultos | Piso 2 | P3 (Media) |
| `dr.quirofano` | `gmorales@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Dr. Gabriel Morales Chauca | Centro Quirúrgico | Piso 2 | **P1 (Crítica)** |
| `mesa.partes` | `rhuaccachi@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Sra. Rocío Huaccachi Gómez | Mesa de Partes | Piso 2 | P3 (Media) |

---

### 4. Personal Administrativo y Jefaturas — Piso 4

| Usuario | Correo Electrónico | Contraseña | Rol | Nombre Completo | Área Hospitalaria | Piso | Criticidad |
| :--- | :--- | :---: | :---: | :--- | :--- | :---: | :---: |
| `dir.ejecutiva` | `jhuaman@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Dr. Jorge Huamán Guillén | Dirección Ejecutiva | Piso 4 | P4 (Baja) |
| `adm.hospital` | `cvillanueva@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Lic. Claudia Villanueva Paz | Oficina de Administración | Piso 4 | P4 (Baja) |
| `jefe.logistica` | `dcastillo@hsmsi.gob.pe` | `hospital123` | `USUARIO_FINAL` | Lic. Daniel Castillo Prado | Logística y Abastecimiento | Piso 4 | P4 (Baja) |

---

*Base de datos: SQL Server (`db_servicedesk`). Todas las contraseñas están almacenadas como hash BCrypt válido.*
