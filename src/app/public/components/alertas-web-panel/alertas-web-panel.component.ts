import { AsyncPipe } from '@angular/common';
import { Component, EventEmitter, Output, inject } from '@angular/core';

// Services
import { AlertasWebService } from '../../services/alertas-web.service';

@Component({
  selector: 'app-alertas-web-panel',
  imports: [AsyncPipe],
  templateUrl: './alertas-web-panel.component.html',
  styles: ``,

})
export class AlertasWebPanelComponent {
  readonly web = inject(AlertasWebService);

  @Output() nuevoRegistro = new EventEmitter<void>();

  async cambiarRegistro(): Promise<void> {
    if (await this.web.cambiarRegistro()) {
      this.nuevoRegistro.emit();
    }
  }
}
