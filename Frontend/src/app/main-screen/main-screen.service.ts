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

import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../environments/environment';
import * as CryptoJS from 'crypto-js';
export interface PartnerList {
  id?: String;
  Name?: String;
  Floodlight_config_Id?: string;
  currency_code?: string;
  timezone?: string;
}

@Injectable({
  providedIn: 'root'
})
export class MainScreenService {
  appValue = '';
  secretKey = 'loggedInUser'
  app_header$ = new BehaviorSubject<any>('YouTube Video Ads Automation Tool');
  domain: string | undefined;
  public partnerAndAdvertiserList = new Map();
  constructor(private http: HttpClient) {
    this.domain = environment.domain
    this.partnerAndAdvertiserList = new Map<string, PartnerList[]>();
  }
  authorized(user_email: string, user_Name: string): Observable<any> {
    console.log('print')
    const params = new HttpParams().set("user_email", user_email).set("user_Name", user_Name)
    return this.http.get<any>(`${this.domain}${'api/login/authorized'}`, { params: params });
  }
  authorized_dv360(): Observable<any> {
    return this.http.get<any>(`${this.domain}${'api/login/authorized_dv360'}`);
  }
  fetchList(emailId: string): Observable<any> {
    const params = new HttpParams().set("user_email", emailId)
    return this.http.get<any>(`${this.domain}${'api/login/fetch_list'}`, { params: params });
  }

  getAppHeaderName$() {
    return this.app_header$.asObservable();
  }

  decryptEmail(encryptedEmail: string, key): string {
    const bytes = CryptoJS.AES.decrypt(encryptedEmail, key);
    const decryptedEmail = bytes.toString(CryptoJS.enc.Utf8);
    return decryptedEmail;
  }
  bulkUpload(docUrl:string,email:string):Observable<any>{
    const data = {spreadsheet_link:docUrl,userEmail:email}
    return this.http.post<any>(`${this.domain}${'api/get_spreadsheet_details_api'}`, data)
  }
}
