/*
Copyright 2025 Google LLC
Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    https://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
*/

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
