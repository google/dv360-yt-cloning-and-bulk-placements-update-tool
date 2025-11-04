import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class Dv360CloneIoService {
  public advertiserId: string;
  public insertionOrderId: string;
  public newIoId: string;
  private domain: string | undefined;
  constructor(private http: HttpClient) {
    this.domain = environment.domain
  }

  fetchIoList(advertiserId: number, selectedCampaignId: number,emailId): Observable<any> {
    const params = new HttpParams().set("user_email", emailId)
    return this.http.get<any>(`${this.domain}${'api/campaign/fetch_insertion_order_list/'}${advertiserId}/${selectedCampaignId}`,{params:params});

  }

  getInsertionOrderDetails(advertiserId: number, insertionOrderId: number,emailId): Observable<any> {
    const params = new HttpParams().set("user_email", emailId)
    return this.http.get<any>(`${this.domain}${'api/campaign/fetch_insertion_order/'}${advertiserId}/${insertionOrderId}`,{params:params}).pipe(
      tap((resp=> this.getTokenForSdf(insertionOrderId ,advertiserId,emailId))));
  }
  createInsertionOrderDetails(advertiserId: number, campaignId: number, data: any,emailId, selectedIoId) {
    const params = new HttpParams().set("user_email", emailId)
    return this.http.post<any>(`${this.domain}${'api/campaign/create_insertion_order/'}${advertiserId}${'/'}${campaignId}`, data, {params: params})

  }
  getTokenForSdf(ioId,advertiserId,emailId:string,)
  {
    const data = {io_id:ioId,user_email:emailId}
    this.http.post<any>(`${this.domain}${'api/campaign/download_SDF/'}${advertiserId}`, data).subscribe(res=> {     
      localStorage.setItem('Token',res.token);
    })

  };
}