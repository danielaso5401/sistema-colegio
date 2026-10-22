import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Observable, share } from 'rxjs';

import { environment } from '../../environments/environment';
import { AuthService } from './auth';
import { EstadoConexion } from '../models/asistencia.model';
import { EventoPagoCambiado } from '../models/pago.model';

// Código con el que el backend cierra el socket cuando el JWT falta o venció
const CIERRE_NO_AUTORIZADO = 4401;
// Sesión válida pero el rol no tiene acceso a Pagos: tampoco se reintenta.
const CIERRE_SIN_ACCESO = 4403;
const INTERVALO_PING_MS = 25_000;
const REINTENTO_MAX_MS = 30_000;

@Injectable({ providedIn: 'root' })
export class PagoRealtimeService {

  private auth = inject(AuthService);

  private estadoSubject = new BehaviorSubject<EstadoConexion>('desconectado');
  readonly estado$ = this.estadoSubject.asObservable();

  // ws://host:puerto/ws/payments/ derivado de environment.apiUrl (http://host:puerto/api)
  private get urlBase(): string {
    const api = new URL(environment.apiUrl);
    const protocolo = api.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocolo}//${api.host}/sga/ws/payments/`;
  }

  // Abre el socket al primer suscriptor y lo cierra cuando ya no queda ninguno (share con refCount).
  // Reconecta con backoff exponencial ante caídas de red, pero no ante un 4401 (sesión vencida).
  readonly cambios$: Observable<EventoPagoCambiado> = new Observable<EventoPagoCambiado>(subscriber => {
    let socket: WebSocket | null = null;
    let timerReconexion: ReturnType<typeof setTimeout> | undefined;
    let timerPing: ReturnType<typeof setInterval> | undefined;
    let reintentos = 0;
    let cerrado = false;

    const detenerPing = () => {
      if (timerPing) clearInterval(timerPing);
      timerPing = undefined;
    };

    const conectar = () => {
      if (cerrado) return;

      const token = this.auth.getToken();
      if (!token || this.auth.tokenExpirado()) {
        this.estadoSubject.next('desconectado');
        return;
      }

      this.estadoSubject.next('conectando');
      const ws = new WebSocket(`${this.urlBase}?token=${encodeURIComponent(token)}`);
      socket = ws;

      ws.onmessage = (mensaje) => {
        let datos: any;
        try {
          datos = JSON.parse(mensaje.data);
        } catch {
          return;
        }

        if (datos?.type === 'connection.ready') {
          reintentos = 0;
          this.estadoSubject.next('conectado');
          detenerPing();
          timerPing = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'ping' }));
          }, INTERVALO_PING_MS);
        } else if (datos?.type === 'payment.changed') {
          subscriber.next(datos as EventoPagoCambiado);
        }
      };

      ws.onerror = () => ws.close();

      ws.onclose = (evento) => {
        detenerPing();
        socket = null;
        this.estadoSubject.next('desconectado');

        if (cerrado || evento.code === CIERRE_NO_AUTORIZADO || evento.code === CIERRE_SIN_ACCESO) return;

        const espera = Math.min(1000 * 2 ** reintentos, REINTENTO_MAX_MS);
        reintentos++;
        timerReconexion = setTimeout(conectar, espera);
      };
    };

    conectar();

    return () => {
      cerrado = true;
      detenerPing();
      if (timerReconexion) clearTimeout(timerReconexion);
      socket?.close();
      this.estadoSubject.next('desconectado');
    };
  }).pipe(share());
}
