import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { environment } from '../../environments/environment';
@Injectable({
  providedIn: 'root'
})
export class LoginService {
  user_email: string = ''
  private domain: string | undefined;
  constructor(private http: HttpClient) {
    this.domain = environment.domain
  }

  authorized(user_email: string, user_Name: string): Observable<any> {
    const params = new HttpParams().set("user_email", user_email).set("user_Name", user_Name)
    return this.http.get<any>(`${this.domain}${'api/login/authorized'}`, { params: params });
  }

  private userEmailSource = new BehaviorSubject<string>('');
  currentUserEmail = this.userEmailSource.asObservable();

  updateUserEmail(email: string) {
    this.userEmailSource.next(email);
  }
  getUserEmail(email: string) {
    this.user_email = email;
  }
  sendUserEmail(): string {
    return this.user_email;
  }

  fetchPartAdvList(partnerId: string, emailId:string): Observable<any>{
    const params = new HttpParams().set("partner_id", partnerId).set("user_email", emailId)
    return this.http.get<any>(`${this.domain}${'api/login/fetch_part_adv_list'}`,  { params: params });
  }

  fetchPartnerName(advertiserId: string, emailId): Observable<any>{
    const params = new HttpParams().set("advertiser_id", advertiserId).set("user_email", emailId)
    return this.http.get<any>(`${this.domain}${'api/login/fetch_partner_name'}`,  { params: params });
  }
}