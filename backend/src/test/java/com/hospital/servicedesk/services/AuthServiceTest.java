package com.hospital.servicedesk.services;

import com.hospital.servicedesk.dtos.AuthDTOs.AuthResponse;
import com.hospital.servicedesk.dtos.AuthDTOs.LoginRequest;
import com.hospital.servicedesk.dtos.AuthDTOs.RefreshRequest;
import com.hospital.servicedesk.entities.Usuario;
import com.hospital.servicedesk.exceptions.CredencialesInvalidasException;
import com.hospital.servicedesk.repositories.UsuarioRepository;
import com.hospital.servicedesk.security.service.JwtService;
import com.hospital.servicedesk.services.impl.AuthServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private AuthenticationManager authenticationManager;
    @Mock
    private UsuarioRepository usuarioRepository;
    @Mock
    private JwtService jwtService;
    @Mock
    private UserDetailsService userDetailsService;

    private AuthServiceImpl authService;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(Instant.parse("2026-12-01T15:00:00Z"), ZoneId.of("America/Lima"));
        authService = new AuthServiceImpl(authenticationManager, usuarioRepository, jwtService, userDetailsService, clock);
    }

    @Test
    @DisplayName("Permite iniciar sesión usando nombre de usuario además de correo")
    void loginConNombreUsuarioExitoso() {
        Usuario practicante = Usuario.builder()
                .idUsuario(5)
                .nombreUsuario("practicante2")
                .correo("lalva@hsmsi.gob.pe")
                .rol("PRACTICANTE")
                .activo(true)
                .build();

        LoginRequest req = new LoginRequest();
        req.setCorreo("practicante2");
        req.setContrasena("practicante123");

        UserDetails principal = new User("lalva@hsmsi.gob.pe", "hash", List.of());
        Authentication auth = mock(Authentication.class);
        when(auth.getPrincipal()).thenReturn(principal);

        when(usuarioRepository.findByCorreoIgnoreCase("practicante2")).thenReturn(Optional.empty());
        when(usuarioRepository.findByNombreUsuario("practicante2")).thenReturn(Optional.of(practicante));
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class))).thenReturn(auth);
        when(jwtService.generateToken(principal)).thenReturn("access-jwt");
        when(jwtService.generateRefreshToken(principal)).thenReturn("refresh-jwt");

        AuthResponse res = authService.login(req);

        assertThat(res.getToken()).isEqualTo("access-jwt");
        assertThat(res.getCorreo()).isEqualTo("lalva@hsmsi.gob.pe");
        assertThat(res.getRol()).isEqualTo("PRACTICANTE");
    }

    @Test
    @DisplayName("Credenciales inválidas lanzan CredencialesInvalidasException (mapeada a 401)")
    void loginConCredencialesInvalidasLanza401() {
        Usuario usuario = Usuario.builder()
                .idUsuario(8)
                .correo("mvega@hsmsi.gob.pe")
                .rol("USUARIO_FINAL")
                .activo(true)
                .intentosFallidos(0)
                .build();

        LoginRequest req = new LoginRequest();
        req.setCorreo("mvega@hsmsi.gob.pe");
        req.setContrasena("clave-incorrecta");

        when(usuarioRepository.findByCorreoIgnoreCase("mvega@hsmsi.gob.pe")).thenReturn(Optional.of(usuario));
        when(authenticationManager.authenticate(any())).thenThrow(new BadCredentialsException("Bad credentials"));

        assertThatThrownBy(() -> authService.login(req))
                .isInstanceOf(CredencialesInvalidasException.class)
                .hasMessageContaining("incorrectos");
        assertThat(usuario.getIntentosFallidos()).isEqualTo(1);
    }

    @Test
    @DisplayName("Refresh token corrupto o expirado lanza CredencialesInvalidasException (401)")
    void refreshInvalidoLanza401() {
        RefreshRequest req = new RefreshRequest();
        req.setRefreshToken("token-corrupto-invalido");

        when(jwtService.extractUsername("token-corrupto-invalido")).thenThrow(new RuntimeException("JWT malformado"));

        assertThatThrownBy(() -> authService.refreshToken(req))
                .isInstanceOf(CredencialesInvalidasException.class)
                .hasMessageContaining("inválido");
    }
}
