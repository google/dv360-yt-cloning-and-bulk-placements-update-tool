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

import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ClearCacheService {
  private clearCacheUrl: string;

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    this.clearCacheUrl = `${environment.domain}api/clear_token_cache_api`;
    console.log('ClearCacheService URL:', this.clearCacheUrl);

    if (isPlatformBrowser(this.platformId)) {
      console.log('Running in browser — setting up unload listener...');
      window.addEventListener('unload', () => this.clearCache());
    } else {
      console.log('Running on server — skipping window code.');
    }
  }

  clearCache(): void {
    const data = JSON.stringify({ clear: 'clear cache' });
    const blob = new Blob([data], { type: 'application/json' });

    const ok = navigator.sendBeacon(this.clearCacheUrl, blob);
    console.log('Beacon send result:', ok);
  }
}