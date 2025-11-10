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
import { debounceTime, distinctUntilChanged, map, Observable, of, switchMap } from 'rxjs';
import { environment } from '../../environments/environment';
import { LiAdGroupAdsTreeService } from '../li-ad-group-ads-tree/li-ad-group-ads-tree.service';

@Injectable({
  providedIn: 'root'
})
export class Dv360IoTargetService {
  domain: string | undefined;
  environment = null;
  deviceInclusion = null;
  deviceExclusion = null;
  emailId: string = ''
  demoGenders = null;
  demoAge = null;
  demoParentalStatus = null;
  ioTargetLevelData = null;
  demoHouseholdIncome = null;
  sensitiveContentExc = null;
  digitalContentExc = null;
  demoData: any = null;
  unknownAge: boolean = false;
  unknownHouseholdIncome: boolean = false;
  language_Target_IO = {
    name: '', id: '', 'Language Targeting - Include': '',
    'Language Targeting - Exclude': '', calledFrom: '', 'isExclusion': false
  }


  saveOriginalTargetingData(data: any): void {
    this.demoData = data;
  }
  constructor(private http: HttpClient,private liadserv:LiAdGroupAdsTreeService) {
    this.domain = environment.domain
  }

  fetchIoTargetingList(selectedIoId, advertiserId,emailId): Observable<any> {
    const params = new HttpParams().set("user_email", emailId)
    return this.http.get<any>(`${this.domain}${'api/campaign/fetch_io_targeting/'}${selectedIoId}/${advertiserId}`,{params:params}).pipe(map(res => res.insertionOrderTargetingData[0]));

  }
  generateSdf(data): Observable<any> {
    return this.http.post<any>(`${this.domain}${'api/campaign/create_io_sdf'}`, data)
  }
  getGeoSearchData(searchfilter,advertiserId,emailId){
    if (!advertiserId) {
      console.error('Advertiser ID is undefined. Cannot proceed with geo region search.');
      return of([]); // Return an empty observable to prevent errors.
    }
    const data = { "geoRegionQuery": searchfilter };
    const params = new HttpParams().set("user_email",emailId)
    const header = new Headers;
    header.append('Access-Control-Allow-Origin', '*');
   return this.http.post<any>(`${this.domain}${'api/campaign/geo_region_search_terms/'}${advertiserId}/`, data,{params:params});
  }

  filter(filter: string,mainData): any {
    if (filter) {
      return mainData.filter((option) => {
        return (
          option.displayName.toLowerCase().indexOf(filter.toLowerCase()) >= 0
        );
      });
    } else {
      return mainData.slice();
    }
  }

  formatTaregtData(data):[]
  {
    const new_val =  data.slice(0, -1).split(';').map((item) => item.trim()).filter((item) => item !== '');
    return new_val
  }

  setListData(data):string
  {
   return data.length > 0 ? data.join(';').concat(';') : "";
  }

  checkLimit(treeIndex) :number{
    let data = this.liadserv.NonIoLevelData[treeIndex.LineItemIndex].adGroups[treeIndex.AdGroupIndex];
    let count = this.getLineCountforLimit(data['Keyword Targeting - Exclude']) + this.getLineCountforLimit(data['Keyword Targeting - Include']) +
     this.getLineCountforLimit(data['Placement Targeting - Apps - Exclude']) +
    this.getLineCountforLimit(data['Placement Targeting - Apps - Include']) +
     this.getLineCountforLimit(data['Placement Targeting - URLs - Exclude']) +
      this.getLineCountforLimit(data['Placement Targeting - URLs - Include']) +
       this.getLineCountforLimit(data['Placement Targeting - YouTube Channels - Exclude']) +
        this.getLineCountforLimit(data['Placement Targeting - YouTube Channels - Include']) +
     this.getLineCountforLimit(data['Placement Targeting - YouTube Videos - Exclude']) +
      this.getLineCountforLimit(data['Placement Targeting - YouTube Videos - Include']) +
      this.getLineCountforLimit(data['Affinity & In Market Targeting - Include']) + this.getLineCountforLimit(data['Affinity & In Market Targeting - Exclude'])+this.getLineCountforLimit(data['Category Targeting - Exclude']) +  this.getLineCountforLimit(data['Category Targeting - Include']);
      return count;
  }

   getLineCountforLimit(data:string):number
   {
    if(data === '')
    return 0;
    return this.formatTaregtData(data).length;
    }
    validateYoutubeIds(youtubeLabel,list)
  {
    const data = {id_type:youtubeLabel,ids:list}
    return this.http.post<any>(`${this.domain}${'api/campaign/validate-youtube-ids'}`, data)
  }
  getFetchIds(handles: string[]): Observable<any> {    
    const requestBody = { handles };         
    return this.http.post<any>(`${this.domain}${'api/get_channel_ids'}`, requestBody);
  }

}