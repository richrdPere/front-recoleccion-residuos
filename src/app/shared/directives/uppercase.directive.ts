import { Directive, HostListener } from '@angular/core';
import { NgControl } from '@angular/forms';

@Directive({
  selector: '[appUppercase]',
})
export class UppercaseDirective {
  private enComposicion = false;

  constructor(private readonly ngControl: NgControl) {}

  @HostListener('compositionstart')
  onCompositionStart(): void {
    this.enComposicion = true;
  }

  @HostListener('compositionend', ['$event'])
  onCompositionEnd(event: CompositionEvent): void {
    this.enComposicion = false;
    this.convertirAMayusculas(event.target);
  }

  @HostListener('input', ['$event'])
  onInput(event: Event): void {
    if (
      this.enComposicion ||
      (event as InputEvent).isComposing
    ) {
      return;
    }

    this.convertirAMayusculas(event.target);
  }

  private convertirAMayusculas(
    target: EventTarget | null,
  ): void {
    if (
      !(target instanceof HTMLInputElement) &&
      !(target instanceof HTMLTextAreaElement)
    ) {
      return;
    }

    const control = this.ngControl.control;

    if (!control) {
      return;
    }

    const original = target.value;
    const mayusculas = original.toUpperCase();

    if (original === mayusculas) {
      return;
    }

    // Guardar el cursor y la selección antes de reescribir.
    const inicio = target.selectionStart;
    const fin = target.selectionEnd;
    const direccion = target.selectionDirection;
    const scrollSuperior = target.scrollTop;
    const scrollIzquierdo = target.scrollLeft;

    // Algunos caracteres aumentan su longitud al convertirlos.
    const nuevoInicio = inicio === null
      ? null
      : original.slice(0, inicio).toUpperCase().length;

    const nuevoFin = fin === null
      ? null
      : original.slice(0, fin).toUpperCase().length;

    control.setValue(mayusculas, {
      emitEvent: false,
      emitModelToViewChange: true,
    });

    // Restaurar la selección en los campos que la admiten.
    if (nuevoInicio !== null && nuevoFin !== null) {
      target.setSelectionRange(
        nuevoInicio,
        nuevoFin,
        direccion ?? 'none',
      );
    }

    target.scrollTop = scrollSuperior;
    target.scrollLeft = scrollIzquierdo;
  }
}
