import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DialogoAccesible } from './dialogo-accesible';

@Component({
  standalone: true,
  imports: [DialogoAccesible],
  template: `
    <button id="abrir" (click)="abierto.set(true)">Abrir</button>
    @if (abierto()) {
      <div appDialogoAccesible tituloId="titulo-prueba" (cerrarConEscape)="abierto.set(false)">
        <h2 id="titulo-prueba">Editar usuario</h2>
        <input id="primero">
        <button>Guardar</button>
      </div>
    }
  `,
})
class Anfitrion {
  abierto = signal(false);
}

describe('DialogoAccesible (modales propios, WCAG 2.1.2 / 2.4.3 / 4.1.2)', () => {
  it('se anuncia como diálogo con su título, se cierra con Escape y devuelve el foco', async () => {
    const fixture = TestBed.createComponent(Anfitrion);
    fixture.autoDetectChanges();
    const raiz: HTMLElement = fixture.nativeElement;
    document.body.appendChild(raiz);

    const abrir = raiz.querySelector<HTMLButtonElement>('#abrir')!;
    abrir.focus();
    abrir.click();
    await fixture.whenStable();

    const dialogo = raiz.querySelector<HTMLElement>('[appDialogoAccesible]')!;
    expect(dialogo.getAttribute('role')).toBe('dialog');
    expect(dialogo.getAttribute('aria-modal')).toBe('true');
    expect(dialogo.getAttribute('aria-labelledby')).toBe('titulo-prueba');

    dialogo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();

    expect(raiz.querySelector('[appDialogoAccesible]')).toBeNull();
    expect(document.activeElement).toBe(abrir);
    raiz.remove();
  });
});
