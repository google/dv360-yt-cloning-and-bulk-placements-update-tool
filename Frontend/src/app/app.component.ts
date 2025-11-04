import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MainScreenService } from './main-screen/main-screen.service';
import { CommonModule } from '@angular/common';
import { ClearCacheService } from './clear-cache.service';


@Component({

  selector: 'app-root',
  standalone: true,
  providers: [],
  imports: [RouterOutlet, MatToolbarModule, MatSidenavModule,CommonModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  app_header$ :any
  title = 'frontend';
  constructor(private mainservice:MainScreenService, private clearCacheService: ClearCacheService){
    this.app_header$ = this.mainservice.getAppHeaderName$();
      console.log("ClearCacheService is active!");
  }
}
