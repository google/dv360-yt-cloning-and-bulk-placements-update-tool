import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
@Injectable({
  providedIn: 'root'
})
export class Dv360NewCampaignService {
  private domain: string | undefined;

  constructor(private http: HttpClient) {
    this.domain = environment.domain
  }

}
