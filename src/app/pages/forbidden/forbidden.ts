import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-forbidden',
  imports: [RouterLink],
  template: `<div class="gate"><div class="box stack">
    <h1>No permission</h1><p>Your role cannot do this. Ask an administrator.</p><a class="btn" routerLink="/">Back</a>
  </div></div>`,
})
export class ForbiddenPage {}
