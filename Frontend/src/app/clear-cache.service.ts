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