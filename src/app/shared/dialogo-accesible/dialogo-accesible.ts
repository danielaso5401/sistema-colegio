import { AfterViewInit, Directive, ElementRef, EventEmitter, HostListener, Input, OnDestroy, Output, inject } from '@angular/core';
import { FocusTrap, FocusTrapFactory } from '@angular/cdk/a11y';

/**
 * Convierte un modal hecho a mano (div sobre la página, sin MatDialog) en un diálogo accesible
 * (WCAG 2.1: 2.1.2 sin trampa de teclado, 2.4.3 orden del foco, 4.1.2 nombre y función):
 * - role="dialog" + aria-modal + nombre (aria-labelledby al título);
 * - el foco queda dentro del modal y arranca en el primer control;
 * - Escape lo cierra (emite `cerrarConEscape`);
 * - al cerrarse, el foco vuelve al botón que lo abrió.
 *
 * Uso: <div class="modal-contenido" appDialogoAccesible tituloId="titulo-x" (cerrarConEscape)="cerrarModal()">
 */
@Directive({
  selector: '[appDialogoAccesible]',
  standalone: true,
  host: {
    role: 'dialog',
    'aria-modal': 'true',
    '[attr.aria-labelledby]': 'tituloId || null',
  },
})
export class DialogoAccesible implements AfterViewInit, OnDestroy {
  @Input() tituloId = '';
  @Output() cerrarConEscape = new EventEmitter<void>();

  private elemento = inject(ElementRef<HTMLElement>);
  private trampas = inject(FocusTrapFactory);
  private trampa?: FocusTrap;
  private focoAnterior = document.activeElement as HTMLElement | null;

  ngAfterViewInit(): void {
    this.trampa = this.trampas.create(this.elemento.nativeElement);
    this.trampa.focusInitialElementWhenReady();
  }

  @HostListener('keydown.escape', ['$event'])
  alPresionarEscape(evento: Event): void {
    evento.stopPropagation();
    this.cerrarConEscape.emit();
  }

  ngOnDestroy(): void {
    this.trampa?.destroy();
    // Devuelve el foco a donde estaba (el botón que abrió el modal), si sigue en la página.
    if (this.focoAnterior?.isConnected) this.focoAnterior.focus();
  }
}
