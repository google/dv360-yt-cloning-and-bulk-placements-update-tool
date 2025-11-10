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

@Injectable({
  providedIn: 'root'
})
export class DetailsEditFormService {

  demographics_adGrp ={name: '', id: '',}
  device_lineItem={name:'',id: '',}
  audience_LI:any[]=[]
  selectedGenders: any[] = [];
  selectedAgeRanges: any[] = [];
  selectedParentalStatuses: any[] = [];
  selectedHouseholdIncomes: any[] = [];
  deviceInclusion: any[]=[]
  deviceExclusion: any[]=[]
  language_inclusion_LI: any[] = []
  category_exclusionLI:any[] = [];
  affinityLI:any[] = [];
  dateTimeLI :any[] = [];
  keywordLI :any[] = [];
  categoryTargetingData :any[] = []
  urlDataLI :any[] =[];
  keywordadgrpLI :any[] =[];
  appDataLI :any[] =[];
  ychannelDataLI:any[] =[]
  vchannelDataLI:any[] =[]
  Geography_LI: any[] = []
  keywordExclusionLIData: any[] = []
  keywordTargetAdGrp: any[] = []
  appsTargetingDataAdGrp: any[]= []
  urlsWebsitesTargetingDataAdGrp: any[]=[]
  constructor() { }
}
