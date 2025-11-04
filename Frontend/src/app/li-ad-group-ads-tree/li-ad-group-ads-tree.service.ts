import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { BehaviorSubject } from 'rxjs';
@Injectable({
  providedIn: 'root'
})
export class LiAdGroupAdsTreeService {
  domain : string | undefined;
  idsPushed: string [] =[]
  selectedTabIndex:number=0;
  isStreamAPIDone: boolean = false;
  incompleteLIDetails: any = {};
  NonIoLevelData :any[] = [];
  jsonObject: Record<string, string> = {};
  private nameAndIdMapSubject = new BehaviorSubject<Record<string, string>>(this.jsonObject);
  nameAndIdMap$ = this.nameAndIdMapSubject.asObservable();
  constructor(private http: HttpClient) { 
    this.domain = environment.domain
  }
  updateNameAndIdMap(newMap): void {
    this.nameAndIdMapSubject.next(newMap);
    console.log(this.nameAndIdMapSubject)
  }
  getLineItem_AdGroup_AdsData(advertiserId, insertionOrderId,newToken,emailId){
    const params = new HttpParams().set("user_email", emailId)
    let token = localStorage.getItem('Token');
   const url = `${this.domain}${'api/campaign/fetch_line_item_list/'}${advertiserId}?insertion_order_id=${insertionOrderId}&nextPageToken=${newToken}&Token=${token}`;
     return this.http.get<any>(url,{params:params})
  }
  getValidIds(inputData): Observable<any>{
    const Ids = {video_ids:inputData}
    return this.http.post<any>(`${this.domain}${'api/video-duration_multiple'}`,Ids);
  }
  generateSDF(inputData,emailId): Observable<any>{
    console.log('inside generate sdf method')
    const params = new HttpParams().set("user_email", emailId)
    return this.http.post<any>(`${this.domain}${'api/campaign/create_sdf'}`,inputData, {
      responseType: 'blob' as 'json', params:params
});
  }
  sendTelemetryDetails(details){
    let payload_data = {"details": details}
    return this.http.post<any>(`${this.domain}${'api/campaign/telemetry'}`, payload_data);
  }
  sdfLineFormat(obj:any) :object
  {
    obj['Device Targeting - Include'] = '';
    obj['Device Targeting - Exclude'] = '';
    obj['Keyword List Targeting - Exclude'] = this.replaceString(obj['Keyword List Targeting - Exclude']);
    obj['Keyword Targeting - Exclude'] = this.replaceString(obj['Keyword Targeting - Exclude']);
    obj['Language Targeting - Include'] = this.replaceString(obj['Language Targeting - Include']);
    obj['Keyword List Targeting - Exclude'] = this.replaceString(obj['Keyword List Targeting - Exclude']);
    obj['TrueView Inventory Source Targeting'] = 'YouTube;';
    obj['Contains EU Political Ads'] = obj['Contains EU Political Ads'] || 'No';
    return obj;
  }
  sdfAdGrpFormat(obj:any): object
    {
    obj['Affinity & In Market Targeting - Exclude'] = this.replaceString(obj['Affinity & In Market Targeting - Exclude']);
    obj['Affinity & In Market Targeting - Include'] = this.replaceString(obj['Affinity & In Market Targeting - Include']);
    obj['Category Targeting - Exclude'] = this.replaceString(obj['Category Targeting - Exclude']);
    obj['Category Targeting - Include'] = this.replaceString(obj['Category Targeting - Include']);
    obj['Keyword Targeting - Exclude'] = this.replaceString(obj['Keyword Targeting - Exclude']);
    obj['Keyword Targeting - Include'] = this.replaceString(obj['Keyword Targeting - Include']);
    obj['Placement Targeting - Apps - Exclude'] = this.replaceString(obj['Placement Targeting - Apps - Exclude']);
    obj['Placement Targeting - Apps - Include'] = this.replaceString(obj['Placement Targeting - Apps - Include']);
    obj['Placement Targeting - URLs - Exclude'] = this.replaceString(obj['Placement Targeting - URLs - Exclude']);
    obj['Placement Targeting - URLs - Include'] = this.replaceString(obj['Placement Targeting - URLs - Include']);
    obj['Placement Targeting - YouTube Channels - Exclude'] = this.replaceString(obj['Placement Targeting - YouTube Channels - Exclude']);
    obj['Placement Targeting - YouTube Channels - Include'] = this.replaceString(obj['Placement Targeting - YouTube Channels - Include']);
    obj['Placement Targeting - YouTube Videos - Include'] = this.replaceString(obj['Placement Targeting - YouTube Videos - Include']);
    obj['Placement Targeting - YouTube Videos - Exclude'] = this.replaceString(obj['Placement Targeting - YouTube Videos - Exclude']);
    return obj;
  
  }
  replaceString(val:string):string
  {
    return val.replaceAll(';','; ');
  }

  bulkUpdateLineItem(id:number,selectedIndex:number){
   this.NonIoLevelData[id]['Geography Targeting - Exclude'] =  this.NonIoLevelData[selectedIndex]['Geography Targeting - Exclude']
   this.NonIoLevelData[id]['Geography Targeting - Include'] = this.NonIoLevelData[selectedIndex]['Geography Targeting - Include']
   this.NonIoLevelData[id]['dayAndTimeDetails'] =  this.NonIoLevelData[selectedIndex]['dayAndTimeDetails'];
   this.NonIoLevelData[id]['Keyword List Targeting - Exclude'] = this.NonIoLevelData[selectedIndex]['Keyword List Targeting - Exclude'];
   this.NonIoLevelData[id]['Keyword Targeting - Exclude'] =  this.NonIoLevelData[selectedIndex]['Keyword Targeting - Exclude'];
   this.NonIoLevelData[id]['Language Targeting - Include'] =   this.NonIoLevelData[selectedIndex]['Language Targeting - Include'];
   this.NonIoLevelData[id]['Device Targeting - Include'] =  this.NonIoLevelData[selectedIndex]['Device Targeting - Include'];
   this.NonIoLevelData[id]['Inventory Mode'] =  this.NonIoLevelData[selectedIndex]['Inventory Mode'];
  }
}