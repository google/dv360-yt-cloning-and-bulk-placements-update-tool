import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { saveAs } from 'file-saver';
import { environment } from '../../environments/environment';
@Injectable({
  providedIn: 'root'
})
export class TargetCreationDialogService {
  domain: string | undefined;
  exclusion_targeting_tableData: any[] = [];
  inclusionData: any[] = [];
  inclusion_IndexVal: any;
  bulkInmarketOldVal: string[] = []
  bulkAffinityOldVal: string[] = []
  bulkMobAppCatOldVal: string[] = []
  bulkTopicsOldVal: string[] = []
  
  
  constructor(private http: HttpClient) { 
    this.domain = environment.domain
  }
  getTargetingCSVData(): Observable<any> {
    return this.http.get<any>(`${this.domain}${'api/get_json_tarteging_dropdown_data'}`);
  }

  TargetingCSVDataStore() {
    this.http.get<any>(`${this.domain}${'api/get_json_tarteging_dropdown_data'}`).subscribe(res=> {
    localStorage.setItem('gadsInmarket',res.json_inMarket);
    localStorage.setItem('gadsaffinity',res.json_data_affinity);
    localStorage.setItem('gadsmobAppCat',res.json_mobAppCat);
    localStorage.setItem('gadstopics',res.json_topics);
    });
  }

  getFetchIds(handles: string[]): Observable<any> {
    // payload to be sent in the api request
    const requestBody = { handles };              
    return this.http.post<any>(`${this.domain}${'api/get_channel_ids'}`, requestBody);
  }

  public exportAsCsvFile(strings: string[], csvFileName: string): void {
    const csvContent = this.convertToCsv(strings);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    saveAs(blob, csvFileName + '.csv');
  }


  private convertToCsv(strings: string[]): string {
    return strings.map(str => `"${str}"`).join(',');
  }


}