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
