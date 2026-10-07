import { Routes } from '@angular/router';
import { Login } from './auth/login/login';
import { Navbar } from './layout/navbar/navbar';
import { authGuard } from './guards/auth-guard';

// Importación de los componentes de contenido (asegúrate de que las rutas relativas sean correctas)
import { Dashboard } from './dashboard/dashboard';
import { ListaEstudiantes } from './estudiantes/lista-estudiantes/lista-estudiantes';
import { ListaProfesores } from './profesores/lista-profesores/lista-profesores';
import { GradosSecciones } from './gradosSecciones/grados-secciones/grados-secciones';
import { ListaCursos } from './cursos/lista-cursos/lista-cursos';
import { Usuarios } from './usuarios/usuarios';
import { ListaAsistencia } from './asistencia/lista-asistencia/lista-asistencia';
import { ListaNotas } from './notas/lista-notas/lista-notas';
import { ListaPagos } from './pagos/lista-pagos/lista-pagos';
import { ListaHorarios } from './horarios/lista-horarios/lista-horarios';
import { ListaMensajes } from './mensajes/lista-mensajes/lista-mensajes';

export const routes: Routes = [
  { path: 'login', component: Login },

  {
    path: 'app',
    component: Navbar,
    canActivate: [authGuard],
    // ACOPLE: Agregamos las rutas hijas que se inyectarán en el <router-outlet>
    children: [
      // Cuando entren a '/app', redirige automáticamente a la pantalla de inicio (dashboard)
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      
      // Registramos las sub-rutas oficiales para tu barra de navegación
      { path: 'dashboard', component: Dashboard },
      { path: 'estudiantes', component: ListaEstudiantes },
      { path: 'profesores', component: ListaProfesores},
      { path: 'grados-secciones', component: GradosSecciones},
      { path: 'cursos', component: ListaCursos },
      { path: 'asistencia', component: ListaAsistencia },
      { path: 'notas', component: ListaNotas },
      { path: 'pagos', component: ListaPagos },
      { path: 'horarios', component: ListaHorarios },
      { path: 'mensajes', component: ListaMensajes },
      { path: 'usuarios', component: Usuarios }  // Asegúrate de importar UsuariosComponent al inicio del archivo
    ]
  },

  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'recuperar', redirectTo: 'app' },
  
  // Ruta comodín de seguridad por si escriben cualquier URL inexistente
  { path: '**', redirectTo: 'login' }
];