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
import { map, Observable, tap, firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { googleAudienceTye } from '../dv360-io-targetting/models/targeting.model';

@Injectable({
  providedIn: 'root',
})
export class Dv360DashboardService {
  domain: string | undefined;

  constructor(private http: HttpClient) {
    this.domain = environment.domain;
  }

  getCampaignDetails(
    advertiserId: number,
    campaignId: string,
    emailId
  ): Observable<any> {
    const params = new HttpParams().set('user_email', emailId);
    return this.http.get<any>(
      `${
        this.domain
      }${'api/campaign/fetch_campaign/'}${advertiserId}/${campaignId}`,
      { params: params }
    );
  }

  fetchCampaignList(advertiserId: number, partnerId, emailId): Observable<any> {
    const params = new HttpParams().set('user_email', emailId);
    return this.http
      .get<any>(
        `${this.domain}${'api/campaign/fetch_campaign_list/'}${advertiserId}`,
        { params: params }
      )
      .pipe(
        map((el) => el.campaign_list),
        tap((c) => this.getChannelList(advertiserId, partnerId, emailId)),
        tap((n) => this.getNegativeKywordData(advertiserId, emailId)),
        tap((ad) => this.getDynamicAudienceList(advertiserId, emailId)),
        tap((ch) => this.getCategoriesTargetingData(advertiserId, emailId)),
        tap((adc) =>
          this.getAdvertiserExcludedChannelList(advertiserId, emailId)
        )
      );
  }
  getChannelList(advertiserId, partnerId, emailId) {
    if(!this.checkListisAvaialble('channels_targeting_data'))
    {
    const params = new HttpParams().set('user_email', emailId);
    this.http.get<any>(`${this.domain}${'api/campaign/get_dynamic_channel_targeting_data/'}${partnerId}/${advertiserId}`,
        { params: params }
      )
      .subscribe((res) => {
        localStorage.setItem('channels_targeting_data',JSON.stringify(res.channels_targeting_data)
        );
      });
    }
  }

  getNegativeKywordData(advertiserId, emailId) {
    if(!this.checkListisAvaialble('get_negative_keyword_data'))
      {
    const params = new HttpParams().set('user_email', emailId);
    this.http
      .get<any>(
        `${
          this.domain
        }${'api/campaign/get_dynamic_negative_keyword_targeting_data/'}${advertiserId}`,
        { params: params }
      )
      .subscribe((res) => {
        localStorage.setItem(
          'get_negative_keyword_data',
          JSON.stringify(res.negative_keywords_data)
        );
      });
    }
  }

  getCategoriesTargetingData(advertiserId, emailId) {
    if(!this.checkListisAvaialble('categories_targeting_data'))
      {
    const params = new HttpParams().set('user_email', emailId);
    this.http
      .get<any>(
        `${this.domain}${'api/campaign/fetch_category_data'}/${advertiserId}`,
        { params: params }
      )
      .subscribe((res) => {
        localStorage.setItem('categories_targeting_data', JSON.stringify(res));
      });
    }
  }
  getDynamicAudienceList(advertiserId, emailId) {
    if(!this.checkListisAvaialble('audienceInMarket'))
      {
    const params = new HttpParams().set('user_email', emailId);
    this.http
      .get<any>(
        `${
          this.domain
        }${'api/campaign/get_dynamic_audienceList'}/${advertiserId}`,
        { params: params }
      )
      .pipe(map((e) => e.googleAudiences))
      .subscribe((res) => {
        localStorage.setItem(
          'audienceAffinity',
          JSON.stringify(
            res.filter(
              (ad) => ad.googleAudienceType === googleAudienceTye.Affinity
            )
          )
        );
        localStorage.setItem(
          'audienceInMarket',
          JSON.stringify(
            res.filter(
              (ad) => ad.googleAudienceType === googleAudienceTye.InMarket
            )
          )
        );
      });
    }
  }
  checkListisAvaialble(key:string)
  {
   return localStorage.getItem(key);
  }
  getAdvertiserExcludedChannelList(advertiserId, emailId){

    const params = new HttpParams().set('user_email', emailId);

    this.http.get<any>(`${this.domain}${'api/campaign/fetching_channel_id/'}${advertiserId}`,{ params: params }).subscribe((res) => {
      if (res['Channel Targeting - Exclude']) {
        const excludedChannelsArray = res['Channel Targeting - Exclude'].split(';').map((id) => id.trim()).filter((id) => id);
        localStorage.setItem(
          'advertiser_excluded_channel_id',
          JSON.stringify(excludedChannelsArray)
        );
      }
    });
  }


  getAdGrpList(advertiserId,insertionOrderId,emailId):Observable<any>{
    const params = new HttpParams().set("user_email",emailId).set("insertion_order_id",insertionOrderId)
    return this.http.get<any>(`${this.domain}${'api/campaign/display_adgrp_name/'}${advertiserId}`,{params:params});
  }


  onClickGenerateSDF(advertiserId,emailId,data:any){
    const params=new  HttpParams().set("user_email", emailId)
    return this.http.post<any>(`${this.domain}${'api/campaign/download_and_modify_adgrp_csv/'}${advertiserId}`, data, {responseType: 'blob' as 'json', params: params})
  }

  fetchExclusionList(advertiserId,insertionOrderId,emailId):Observable<any>{
    const params = new HttpParams().set("user_email", emailId).set("io_id",insertionOrderId)
    return this.http.post<any>(`${this.domain}${'api/campaign/download_and_modify_io_csv/'}${advertiserId}`,{},{params});
  }

  fetchJobStatus(advertiserId: number, ioId: string): Observable<any> {
    return this.http.get<any>(`${this.domain}api/upload/job_status/${advertiserId}/${ioId}`);
  }

  onClickDownloadAndUpload(advertiserId: number, emailId: string, data: any) {
    const params = new HttpParams().set("user_email", emailId);
    return this.http.post<any>(
      `${this.domain}api/upload/download_and_upload/${advertiserId}`,
      data,
      { responseType: 'blob' as 'json', observe: 'response', params: params }
    );
  }

  sendTelemetry(payload: any): Observable<any> {
    return this.http.post<any>(
      `${this.domain}api/upload/telemetry_placement`,
      payload
    );
  }
}
