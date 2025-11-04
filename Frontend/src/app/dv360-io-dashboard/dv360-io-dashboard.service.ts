import { HttpClient,HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';


@Injectable({
  providedIn: 'root'
})
export class Dv360IoDashboardService {
  domain: string | undefined;

  constructor(private http:HttpClient) {
    this.domain = environment.domain
   }

  fetchIoList(advertiserId:number, selectedCampaignId:number): Observable<any> {
    return this.http.get<any>(`${this.domain}${'api/campaign/fetch_insertion_order_list/'}${advertiserId}/${selectedCampaignId}`);

  }
}
