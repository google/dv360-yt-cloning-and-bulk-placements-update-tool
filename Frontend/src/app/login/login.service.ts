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