import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { forkJoin } from 'rxjs';
import Swal from 'sweetalert2';

import { ConfiguracionService } from '../../services/configuracion';
import {
  EstadoCorreo,
  MiCuenta,
  Organizacion,
  ParametrosAcademicos
} from '../../models/configuracion.model';

type Pestana = 'institucion' | 'academico' | 'correo' | 'cuenta';

@Component({
  selector: 'app-lista-configuracion',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './lista-configuracion.html',
  styleUrl: './lista-configuracion.css'
})
export class ListaConfiguracion implements OnInit {

  private configuracionService = inject(ConfiguracionService);
  private cdr = inject(ChangeDetectorRef);

  pestanaActiva: Pestana = 'institucion';
  cargando = true;

  cambiarPestana(p: Pestana): void {
    this.pestanaActiva = p;
  }

  ngOnInit(): void {
    forkJoin({
      org: this.configuracionService.obtenerOrganizacion(),
      parametros: this.configuracionService.obtenerParametros(),
      correo: this.configuracionService.obtenerEstadoCorreo(),
      cuenta: this.configuracionService.obtenerMiCuenta()
    }).subscribe({
      next: ({ org, parametros, correo, cuenta }) => {
        if (org.data) this.institucion = { ...org.data };
        if (parametros.data) this.academico = this.aNumeros(parametros.data);
        this.estadoCorreo = correo.data ?? null;
        if (cuenta.data) this.cuenta = { first_name: cuenta.data.first_name, last_name: cuenta.data.last_name, email: cuenta.data.email };
        this.datosCuenta = cuenta.data ?? null;

        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargando = false;
        Swal.fire({ icon: 'error', title: 'No se pudo cargar la configuración', text: err?.error?.message || '' });
        this.cdr.detectChanges();
      }
    });
  }

  // ===== Institución =====
  institucion: Organizacion = {
    id_organization: 0, name: '', ruc: null, address: null, phone: null, email: null, logo_url: null, status: 'ACTIVO'
  };
  guardandoInstitucion = false;

  guardarInstitucion(): void {
    if (!this.institucion.name?.trim()) {
      Swal.fire({ icon: 'warning', title: 'El nombre de la institución es obligatorio' });
      return;
    }

    this.guardandoInstitucion = true;
    this.configuracionService.guardarOrganizacion({
      name: this.institucion.name,
      ruc: this.institucion.ruc,
      address: this.institucion.address,
      phone: this.institucion.phone,
      email: this.institucion.email,
      logo_url: this.institucion.logo_url
    }).subscribe({
      next: (resp) => {
        this.guardandoInstitucion = false;
        if (resp.data) this.institucion = { ...resp.data };
        Swal.fire({ icon: 'success', title: 'Datos guardados', timer: 1800, showConfirmButton: false });
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.guardandoInstitucion = false;
        Swal.fire({ icon: 'error', title: 'No se pudo guardar', text: err?.error?.message || 'Intenta nuevamente.' });
        this.cdr.detectChanges();
      }
    });
  }

  // ===== Parámetros académicos =====
  academico = { nota_minima: 0, nota_maxima: 20, nota_aprobatoria: 11, umbral_a: 14, umbral_ad: 18 };
  personalizado = false;
  guardandoAcademico = false;

  private aNumeros(p: ParametrosAcademicos) {
    this.personalizado = p.personalizado;
    return {
      nota_minima: Number(p.nota_minima),
      nota_maxima: Number(p.nota_maxima),
      nota_aprobatoria: Number(p.nota_aprobatoria),
      umbral_a: Number(p.umbral_a),
      umbral_ad: Number(p.umbral_ad)
    };
  }

  get academicoValido(): boolean {
    const a = this.academico;
    return a.nota_minima <= a.nota_aprobatoria
      && a.nota_aprobatoria <= a.umbral_a
      && a.umbral_a <= a.umbral_ad
      && a.umbral_ad <= a.nota_maxima;
  }

  restaurarAcademicoPorDefecto(): void {
    this.academico = { nota_minima: 0, nota_maxima: 20, nota_aprobatoria: 11, umbral_a: 14, umbral_ad: 18 };
  }

  guardarAcademico(): void {
    if (!this.academicoValido) {
      Swal.fire({
        icon: 'warning',
        title: 'Revisa los valores',
        text: 'El orden debe ser: mínima ≤ aprobatoria ≤ umbral A ≤ umbral AD ≤ máxima.'
      });
      return;
    }

    this.guardandoAcademico = true;
    this.configuracionService.guardarParametros(this.academico).subscribe({
      next: (resp) => {
        this.guardandoAcademico = false;
        if (resp.data) this.academico = this.aNumeros(resp.data);
        Swal.fire({ icon: 'success', title: 'Parámetros guardados', timer: 1800, showConfirmButton: false });
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.guardandoAcademico = false;
        const errores = err?.error?.errors;
        Swal.fire({
          icon: 'error',
          title: 'No se pudo guardar',
          text: (errores && Object.values(errores)[0] as string) || err?.error?.message || 'Intenta nuevamente.'
        });
        this.cdr.detectChanges();
      }
    });
  }

  // ===== Correo =====
  estadoCorreo: EstadoCorreo | null = null;
  cargandoCorreo = false;

  refrescarEstadoCorreo(): void {
    this.cargandoCorreo = true;
    this.configuracionService.obtenerEstadoCorreo().subscribe({
      next: (resp) => {
        this.estadoCorreo = resp.data ?? null;
        this.cargandoCorreo = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cargandoCorreo = false;
        Swal.fire({ icon: 'error', title: 'No se pudo consultar el estado', text: err?.error?.message || '' });
        this.cdr.detectChanges();
      }
    });
  }

  // ===== Mi cuenta =====
  datosCuenta: MiCuenta | null = null;
  cuenta = { first_name: '', last_name: '', email: '' };
  guardandoCuenta = false;

  guardarCuenta(): void {
    if (!this.cuenta.first_name?.trim() || !this.cuenta.last_name?.trim() || !this.cuenta.email?.trim()) {
      Swal.fire({ icon: 'warning', title: 'Completa nombre, apellido y correo' });
      return;
    }

    this.guardandoCuenta = true;
    this.configuracionService.guardarMiCuenta(this.cuenta).subscribe({
      next: (resp) => {
        this.guardandoCuenta = false;
        this.datosCuenta = resp.data ?? this.datosCuenta;
        Swal.fire({ icon: 'success', title: 'Perfil actualizado', timer: 1800, showConfirmButton: false });
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.guardandoCuenta = false;
        Swal.fire({ icon: 'error', title: 'No se pudo guardar', text: err?.error?.message || 'Intenta nuevamente.' });
        this.cdr.detectChanges();
      }
    });
  }

  passwordForm = { actual: '', nueva: '', confirmar: '' };
  cambiandoPassword = false;

  cambiarPassword(): void {
    const { actual, nueva, confirmar } = this.passwordForm;

    if (!actual || !nueva || !confirmar) {
      Swal.fire({ icon: 'warning', title: 'Completa los tres campos' });
      return;
    }
    if (nueva.length < 8) {
      Swal.fire({ icon: 'warning', title: 'La nueva contraseña debe tener al menos 8 caracteres' });
      return;
    }
    if (nueva !== confirmar) {
      Swal.fire({ icon: 'warning', title: 'La confirmación no coincide con la nueva contraseña' });
      return;
    }

    this.cambiandoPassword = true;
    this.configuracionService.cambiarPassword({ password_actual: actual, password_nueva: nueva }).subscribe({
      next: () => {
        this.cambiandoPassword = false;
        this.passwordForm = { actual: '', nueva: '', confirmar: '' };
        Swal.fire({ icon: 'success', title: 'Contraseña actualizada', timer: 1800, showConfirmButton: false });
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.cambiandoPassword = false;
        Swal.fire({ icon: 'error', title: 'No se pudo cambiar la contraseña', text: err?.error?.message || 'Intenta nuevamente.' });
        this.cdr.detectChanges();
      }
    });
  }

  formatearFecha(iso: string | undefined | null): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
  }
}
