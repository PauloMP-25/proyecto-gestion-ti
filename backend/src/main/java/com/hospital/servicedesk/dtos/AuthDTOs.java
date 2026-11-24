package com.hospital.servicedesk.dtos;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

public class AuthDTOs {

    @Data
    public static class LoginRequest {
        @NotBlank(message = "El correo es obligatorio")
        @Email(message = "Formato de correo inválido")
        private String correo;

        @NotBlank(message = "La contraseña es obligatoria")
        private String contrasena;
    }

    @Data
    public static class RefreshRequest {
        @NotBlank(message = "El refresh token es obligatorio")
        private String refreshToken;
    }

    @Data
    public static class AuthResponse {
        private String token;
        private String refreshToken;
        private String tipo = "Bearer";
        private String correo;
        private String rol;
        private String nivelSoporte;

        public AuthResponse(String token, String correo, String rol, String nivelSoporte) {
            this(token, null, correo, rol, nivelSoporte);
        }

        public AuthResponse(String token, String refreshToken, String correo, String rol, String nivelSoporte) {
            this.token = token;
            this.refreshToken = refreshToken;
            this.correo = correo;
            this.rol = rol;
            this.nivelSoporte = nivelSoporte;
        }
    }
}
