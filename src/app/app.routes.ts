import { Routes } from '@angular/router';
import { Login } from './auth/login/login';
import { Navbar } from './layout/navbar/navbar';
import { authGuard } from './guards/auth-guard';
import { moduloGuard } from './guards/modulo-guard';
import { rutaInicio, soloAdminGuard } from './guards/inicio-guard';

// Importación de los componentes de contenido (asegúrate de que las rutas relativas sean correctas)
import { Dashboard } from './dashboard/dashboard';
import { Home } from './dashboard/home/home';
import { ListaEstudiantes } from './estudiantes/lista-estudiantes/lista-estudiantes';
import { ListaProfesores } from './profesores/lista-profesores/lista-profesores';
import { GradosSecciones } from './gradosSecciones/grados-secciones/grados-secciones';
import { ListaPeriodos } from './periodos/lista-periodos/lista-periodos';
import { ListaCursos } from './cursos/lista-cursos/lista-cursos';
import { Usuarios } from './usuarios/usuarios';
import { ListaAsistencia } from './asistencia/lista-asistencia/lista-asistencia';
import { ListaNotas } from './notas/lista-notas/lista-notas';
import { ListaPagos } from './pagos/lista-pagos/lista-pagos';
import { ListaSolicitudes } from './solicitudes/lista-solicitudes/lista-solicitudes';
import { ListaHorarios } from './horarios/lista-horarios/lista-horarios';
import { ListaMensajes } from './mensajes/lista-mensajes/lista-mensajes';
import { ListaReportes } from './reportes/lista-reportes/lista-reportes';
import { Carnets } from './carnets/carnets';
import { ListaConfiguracion } from './configuracion/lista-configuracion/lista-configuracion';

export const routes: Routes = [
  { path: 'login', component: Login, title: 'Iniciar sesión' },

  {
    path: 'app',
    component: Navbar,
    canActivate: [authGuard],
    // ACOPLE: Agregamos las rutas hijas que se inyectarán en el <router-outlet>
    children: [
      // '/app' lleva a la pantalla de inicio de cada rol: el ADMIN al dashboard, el resto a su inicio.
      { path: '', redirectTo: () => rutaInicio(), pathMatch: 'full' },
      
      // Registramos las sub-rutas oficiales para tu barra de navegación
      // `data: { modulo }` es la clave que usa moduloGuard contra los permisos del usuario
      // (ver security.modulos / PermisoService); sin esa data la ruta no se restringe.
      { path: 'dashboard', component: Dashboard, title: 'Dashboard', canActivate: [soloAdminGuard] },
      { path: 'inicio', component: Home, title: 'Inicio' },
      { path: 'estudiantes', component: ListaEstudiantes, title: 'Estudiantes', canActivate: [moduloGuard], data: { modulo: 'estudiantes' } },
      { path: 'profesores', component: ListaProfesores, title: 'Profesores', canActivate: [moduloGuard], data: { modulo: 'profesores' } },
      { path: 'periodos', component: ListaPeriodos, title: 'Períodos académicos', canActivate: [moduloGuard], data: { modulo: 'periodos' } },
      { path: 'grados-secciones', component: GradosSecciones, title: 'Grados y secciones', canActivate: [moduloGuard], data: { modulo: 'gradosSecciones' } },
      { path: 'cursos', component: ListaCursos, title: 'Cursos', canActivate: [moduloGuard], data: { modulo: 'cursos' } },
      { path: 'asistencia', component: ListaAsistencia, title: 'Asistencia', canActivate: [moduloGuard], data: { modulo: 'asistencia' } },
      { path: 'notas', component: ListaNotas, title: 'Notas', canActivate: [moduloGuard], data: { modulo: 'notas' } },
      { path: 'pagos', component: ListaPagos, title: 'Pagos', canActivate: [moduloGuard], data: { modulo: 'pagos' } },
      { path: 'solicitudes', component: ListaSolicitudes, title: 'Solicitudes', canActivate: [moduloGuard], data: { modulo: 'solicitudes' } },
      { path: 'horarios', component: ListaHorarios, title: 'Horarios', canActivate: [moduloGuard], data: { modulo: 'horarios' } },
      { path: 'mensajes', component: ListaMensajes, title: 'Mensajes', canActivate: [moduloGuard], data: { modulo: 'mensajes' } },
      { path: 'carnets', component: Carnets, title: 'Carnets', canActivate: [moduloGuard], data: { modulo: 'carnets' } },
      { path: 'reportes', component: ListaReportes, title: 'Reportes', canActivate: [moduloGuard], data: { modulo: 'reportes' } },
      { path: 'configuracion', component: ListaConfiguracion, title: 'Configuración', canActivate: [moduloGuard], data: { modulo: 'configuracion' } },
      { path: 'usuarios', component: Usuarios, title: 'Usuarios', canActivate: [moduloGuard], data: { modulo: 'usuarios' } }  // Asegúrate de importar UsuariosComponent al inicio del archivo
    ]
  },

  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'recuperar', redirectTo: 'app' },
  
  // Ruta comodín de seguridad por si escriben cualquier URL inexistente
  { path: '**', redirectTo: 'login' }
];