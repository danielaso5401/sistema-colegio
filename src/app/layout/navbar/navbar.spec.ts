import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { Navbar } from './navbar';

describe('Navbar', () => {
  let component: Navbar;
  let fixture: ComponentFixture<Navbar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Navbar],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Navbar);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('muestra al usuario arriba del menú y la marca EduSistem en la barra superior', () => {
    component.nombreUsuario = 'Rosa Prueba';
    component.username = 'rprueba';
    component.rolUsuario = 'Contabilidad';
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    const dom: HTMLElement = fixture.nativeElement;

    const menu = dom.querySelector('.sidenav')!;
    const perfil = menu.querySelector('.perfil')!;
    expect(perfil.textContent).toContain('Rosa Prueba');
    expect(perfil.textContent).toContain('@rprueba');
    expect(perfil.textContent).toContain('Contabilidad');
    expect(dom.querySelector('.perfil-avatar')?.textContent?.trim()).toBe('RP');
    // La tarjeta va antes que las opciones del menú.
    expect(perfil.compareDocumentPosition(menu.querySelector('.menu-nav')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(perfil.querySelector('[aria-label="Cambiar contraseña"]')).not.toBeNull();
    expect(perfil.querySelector('[aria-label="Cerrar sesión"]')).not.toBeNull();

    // El escudo no está en el menú ni en la barra (va en la cabecera del inicio / dashboard).
    expect(menu.querySelector('img')).toBeNull();
    expect(dom.querySelector('mat-toolbar img')).toBeNull();
    expect(dom.querySelector('mat-toolbar .marca .title')?.textContent?.trim()).toBe('EduSistem');
  });
});
