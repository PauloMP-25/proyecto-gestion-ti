package com.hospital.servicedesk.services.impl;

import com.hospital.servicedesk.services.CorreoService;
import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

@Slf4j
@Service
public class CorreoServiceImpl implements CorreoService {

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username:mesadeayuda@hsmsi.gob.pe}")
    private String remitente;

    public CorreoServiceImpl(ObjectProvider<JavaMailSender> mailSenderProvider) {
        this.mailSender = mailSenderProvider.getIfAvailable();
    }

    @Override
    public void enviarReporteEjecutivo(String destinatario, String nombreDestinatario, byte[] pdfAdjunto, String nombreArchivo) {
        log.info("Iniciando despacho de informe ejecutivo en PDF hacia: {}", destinatario);

        if (mailSender == null) {
            log.info("JavaMailSender no está configurado en el entorno activo (ambiente de pruebas o sin SMTP). Se registra el despacho simulado de {} bytes hacia {}",
                    pdfAdjunto != null ? pdfAdjunto.length : 0, destinatario);
            return;
        }

        try {
            MimeMessage mensaje = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mensaje, true, "UTF-8");

            helper.setFrom(remitente);
            helper.setTo(destinatario);
            helper.setSubject("Informe Ejecutivo Oficial de Gestión TI — Mesa de Ayuda HSMSI");

            String contenidoHtml = String.format("""
                <!DOCTYPE html>
                <html lang="es">
                <body style="margin:0; padding:24px; background-color:#faf6f0; font-family:'Segoe UI',Arial,sans-serif; color:#0f172a;">
                  <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="max-width:620px; margin:0 auto; background-color:#ffffff; border-radius:12px; overflow:hidden; border:1px solid #e2e8f0; box-shadow:0 4px 12px rgba(15,23,42,0.06);">
                    <tr>
                      <td style="background-color:#701c1c; padding:24px 28px; text-align:center;">
                        <div style="display:inline-block; background-color:rgba(255,255,255,0.14); color:#ffffff; font-size:11px; font-weight:700; letter-spacing:1.2px; padding:4px 12px; border-radius:999px; text-transform:uppercase; margin-bottom:10px;">
                          HSMSI · Mesa de Ayuda TI
                        </div>
                        <h1 style="color:#ffffff; margin:0; font-size:20px; font-weight:700; letter-spacing:0.3px;">
                          Hospital Santa María del Socorro de Ica
                        </h1>
                        <p style="color:#f8fafc; opacity:0.9; font-size:13px; margin:6px 0 0 0;">
                          Oficina de Estadística e Informática — Informe Ejecutivo Oficial
                        </p>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:28px;">
                        <p style="font-size:15px; line-height:1.6; margin:0 0 12px 0;">
                          Estimado(a) <strong style="color:#0f172a;">%s</strong>,
                        </p>
                        <p style="font-size:14px; line-height:1.6; color:#334155; margin:0 0 18px 0;">
                          Se adjunta el <strong>Informe Ejecutivo Oficial de Gestión y Atención de Incidencias</strong> en formato PDF,
                          con los indicadores y gráficos actualizados de la Mesa de Ayuda del Hospital Santa María del Socorro.
                        </p>
                        <div style="background-color:#faf6f0; border-left:4px solid #701c1c; border-radius:6px; padding:14px 18px; margin:18px 0;">
                          <p style="margin:0 0 8px 0; font-size:13px; font-weight:700; color:#701c1c;">
                            Resumen del documento adjunto:
                          </p>
                          <ul style="margin:0; padding-left:18px; font-size:13px; color:#334155; line-height:1.6;">
                            <li>Indicadores operativos y tasa de cumplimiento de compromisos de atención.</li>
                            <li>Distribución gráfica por prioridad hospitalaria (P1 a P4).</li>
                            <li>Servicios clínicos con mayor demanda y recurrencia.</li>
                            <li>Control de préstamos de equipos de contingencia.</li>
                          </ul>
                        </div>
                        <p style="font-size:13px; color:#475569; line-height:1.5; margin:18px 0 0 0;">
                          Para consultas o coordinaciones técnicas, comuníquese con el anexo interno de la Oficina de Estadística e Informática.
                        </p>
                      </td>
                    </tr>
                    <tr>
                      <td style="background-color:#f8fafc; border-top:1px solid #e2e8f0; padding:16px 28px; text-align:center;">
                        <p style="font-size:11px; color:#64748b; margin:0; line-height:1.5;">
                          Mensaje institucional generado automáticamente por el <strong>Sistema de Mesa de Ayuda HSMSI</strong>.<br/>
                          Hospital Santa María del Socorro · Ica, Perú · Por favor, no responda a este correo.
                        </p>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """,
                nombreDestinatario != null && !nombreDestinatario.isBlank() ? nombreDestinatario : "Administrador(a)"
            );

            helper.setText(contenidoHtml, true);

            if (pdfAdjunto != null && pdfAdjunto.length > 0) {
                String nombreAdj = (nombreArchivo != null && !nombreArchivo.isBlank())
                        ? nombreArchivo
                        : "informe-ejecutivo-hsmsi.pdf";
                helper.addAttachment(nombreAdj, new ByteArrayResource(pdfAdjunto));
            }

            mailSender.send(mensaje);
            log.info("Correo con informe ejecutivo PDF despachado exitosamente hacia: {}", destinatario);

        } catch (Exception e) {
            log.warn("Aviso en el despacho SMTP hacia {} (servidor de correo no accesible o sin credenciales locales): {}",
                    destinatario, e.getMessage());
        }
    }

    @Override
    public void enviarAlerta(String destinatario, String asunto, String contenidoHtml) {
        log.info("Iniciando despacho de alerta SLA hacia: {}", destinatario);
        if (mailSender == null) {
            log.info("JavaMailSender no configurado. Alerta omitida para {}", destinatario);
            return;
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setFrom(remitente);
            helper.setTo(destinatario);
            helper.setSubject(asunto);
            helper.setText(contenidoHtml, true);
            mailSender.send(message);
            log.info("Alerta SLA enviada exitosamente a {}", destinatario);
        } catch (Exception e) {
            log.error("Error enviando alerta SLA a {}: {}", destinatario, e.getMessage(), e);
        }
    }
}
