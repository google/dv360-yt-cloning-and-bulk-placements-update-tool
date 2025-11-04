import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class Dv360CloneExistingService {
  domain: string | undefined;

  constructor(private http: HttpClient) {
    this.domain = environment.domain
   }

  createCampaign(advertiserId:number, data:any, emailId){
    const params = new HttpParams().set("user_email", emailId)
    return this.http.post<any>(`${this.domain}${'api/campaign/create_campaign/'}${advertiserId}`, data ,{params:params});
  }
}
