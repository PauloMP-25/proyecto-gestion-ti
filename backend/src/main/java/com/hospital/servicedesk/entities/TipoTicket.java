package com.hospital.servicedesk.entities;

import com.fasterxml.jackson.annotation.JsonAlias;

public enum TipoTicket {
    INCIDENTE,
    @JsonAlias("SOLICITUD")
    PETICION
}
