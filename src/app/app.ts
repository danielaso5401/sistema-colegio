import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BloqueoOverlay } from './shared/bloqueo/bloqueo';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, BloqueoOverlay],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('sistema-colegio');
}
