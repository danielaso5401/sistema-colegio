import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule, registerLocaleData } from '@angular/common';
import localeEsPe from '@angular/common/locales/es-PE';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { forkJoin, of } from 'rxjs';

import { AuthService } from '../../services/auth';
import { AccesoService } from '../../services/acceso';
import { AcademicoService } from '../../services/academico';
import { AlcanceDocenteService } from '../../services/alcance-docente';
import { ItemMenu, MENU_ITEMS } from '../../layout/menu-items';
import { nombreRol } from '../../models/usuario.model';

// Solo para la fecha del saludo en español ("domingo 18 de octubre"); no cambia el idioma por
// defecto del resto de la app (números, fechas de otras pantallas).
registerLocaleData(localeEsPe);

/**
 * Página de inicio de quienes no son ADMIN (el dashboard con métricas es solo del administrador):
 * saludo, lo que le toca al docente (su tutoría y sus cursos) y accesos rápidos a sus módulos.
 */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home implements OnInit {
  private authService = inject(AuthService);
  private accesoService = inject(AccesoService);
  private academicoService = inject(AcademicoService);
  private alcanceDocente = inject(AlcanceDocenteService);
  private cdr = inject(ChangeDetectorRef);

  nombre = '';
  rol = '';
  readonly hoy = new Date();

  accesos: ItemMenu[] = [];
  cargandoAccesos = true;
  readonly placeholders = Array.from({ length: 6 });

  // Solo DOCENTE
  esDocente = false;
  tutorias: string[] = [];
  cursos: { curso: string; grupo: string }[] = [];

  get saludo(): string {
    const hora = this.hoy.getHours();
    return hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  }

  ngOnInit(): void {
    let user: any = {};
    try { user = this.authService.getUser() ?? {}; } catch { user = {}; }
    this.nombre = (user.first_name || user.username || '').trim();
    this.rol = nombreRol(user.role);

    this.accesoService.cargar().subscribe({
      next: () => this.armarAccesos(),
      // Sin permisos cargados no se ocultan módulos: el menú y el backend igual los protegen.
      error: () => this.armarAccesos(),
    });

    this.alcanceDocente.cargar().subscribe(alcance => {
      if (!alcance.restringido) return;
      this.esDocente = true;
      forkJoin({
        grados: this.academicoService.getGrados(),
        secciones: this.academicoService.getSecciones(),
        cursos: alcance.gruposAsignados.length ? this.academicoService.getCursos() : of([]),
      }).subscribe({
        next: ({ grados, secciones, cursos }) => {
          const grado = new Map((grados ?? []).map(g => [g.id, g.nombre]));
          const seccion = new Map((secciones ?? []).map(s => [s.id, s.nombre]));
          const curso = new Map((cursos ?? []).map(c => [c.id, c.nombre]));
          const grupo = (g: { id_grado: number; id_seccion: number }) =>
            `${grado.get(g.id_grado) ?? 'Grado'} "${seccion.get(g.id_seccion) ?? ''}"`;

          this.tutorias = alcance.gruposTutoria.map(grupo);
          this.cursos = alcance.gruposAsignados.map(a => ({ curso: curso.get(a.id_curso!) ?? 'Curso', grupo: grupo(a) }));
          this.cdr.detectChanges();
        },
        error: (err) => console.error('No se pudieron cargar los datos del docente para el inicio', err),
      });
    });
  }

  private armarAccesos(): void {
    this.accesos = MENU_ITEMS.filter(item => item.id !== 'inicio' && this.accesoService.puedeVer(item.id));
    this.cargandoAccesos = false;
    this.cdr.detectChanges();
  }
}
