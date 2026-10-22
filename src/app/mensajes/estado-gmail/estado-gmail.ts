import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { MensajesService } from '../../services/mensajes';
import { EstadoGmail, EstadoGmailApi } from '../../models/mensaje.model';
import { mensajeErrorHttp } from '../../shared/notificar-error';

const PRESENTACION: Record<EstadoGmailApi, { titulo: string; detalle: string; icono: string; clase: string }> = {
  CONECTADO: {
    titulo: 'Conectada',
    detalle: 'La API de Gmail está autorizada y el sistema envía los correos con ella.',
    icono: 'check_circle', clase: 'ok',
  },
  TOKEN_INVALIDO: {
    titulo: 'Token inválido',
    detalle: 'El token guardado no sirve para enviar. Hay que volver a autorizar la cuenta.',
    icono: 'error', clase: 'error',
  },
  NO_CONFIGURADO: {
    titulo: 'Sin configurar',
    detalle: 'Todavía no se autorizó ninguna cuenta de Gmail para enviar correos.',
    icono: 'warning', clase: 'aviso',
  },
};

const METODOS: Record<EstadoGmail['metodo_activo'], string> = {
  GMAIL_API: 'API de Gmail (OAuth2)',
  SMTP: 'SMTP con contraseña de aplicación (respaldo)',
  NINGUNO: 'Ninguno: los correos no se pueden enviar',
};

@Component({
  selector: 'app-estado-gmail',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './estado-gmail.html',
  styleUrl: './estado-gmail.css'
})
export class EstadoGmailPanel implements OnInit {

  private mensajesService = inject(MensajesService);
  private cdr = inject(ChangeDetectorRef);

  cargando = true;
  error = '';
  estado: EstadoGmail | null = null;

  probando = false;
  resultadoPrueba: { ok: boolean; mensaje: string; fecha: Date } | null = null;

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.cdr.markForCheck(); // seguro también si se llama desde el constructor
    this.mensajesService.getEstadoGmail().subscribe({
      next: (resp) => {
        this.estado = resp.data;
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargando = false;
        this.error = mensajeErrorHttp(err, 'No se pudo obtener el estado de la API de Gmail.');
        this.cdr.detectChanges();
      }
    });
  }

  probarConexion(): void {
    this.probando = true;
    this.resultadoPrueba = null;
    this.cdr.detectChanges();
    this.mensajesService.probarConexionGmail().subscribe({
      next: (resp) => {
        this.probando = false;
        this.resultadoPrueba = { ok: resp.success, mensaje: resp.message, fecha: new Date() };
        this.cargar(); // el token se renovó: se refresca su vencimiento
      },
      error: (err) => {
        this.probando = false;
        this.resultadoPrueba = {
          ok: false,
          mensaje: mensajeErrorHttp(err, 'No se pudo contactar a Google.'),
          fecha: new Date()
        };
        this.cdr.detectChanges();
      }
    });
  }

  get presentacion() {
    return this.estado ? PRESENTACION[this.estado.estado] : null;
  }

  get metodo(): string {
    return this.estado ? METODOS[this.estado.metodo_activo] : '';
  }

  /** Permisos del token sin la URL de Google (…/auth/gmail.send -> gmail.send). */
  get permisos(): string {
    return (this.estado?.configuracion.scopes ?? []).map(s => s.split('/').pop()).join(', ') || '—';
  }

  get tasaExito(): number | null {
    const d = this.estado?.ultimos_30_dias;
    if (!d || d.enviados + d.errores === 0) return null;
    return Math.round(d.enviados / (d.enviados + d.errores) * 100);
  }

  /** El envío más reciente falló (hay un error posterior al último envío exitoso). */
  get ultimoEnvioFallo(): boolean {
    const e = this.estado;
    if (!e?.ultimo_error) return false;
    return !e.ultimo_envio_exitoso || e.ultimo_error.fecha > e.ultimo_envio_exitoso.fecha;
  }
}
