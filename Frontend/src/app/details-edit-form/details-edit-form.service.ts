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
