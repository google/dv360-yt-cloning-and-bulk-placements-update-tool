interface Insertion_order_targeting {
  'Demographic Targeting'?: string;
  'Demographic Targeting Age'?: string;
  Demographic_Targeting_Household_Income?: string;
  'Demographic Targeting Parental Status'?: string;
  'Affinity & In Market Targeting - Exclude'?: string;
  'Affinity & In Market Targeting - Include'?: string;
}

export interface DayTime {
  dayOfWeek: string;
  startHour: number;
  endHour: number;
}

export interface IdList {
  channelId: string;
  displayName: string;
  negativeKeywordListId:string;
}

export interface ListBoxData{
  incList :[],
  excList :[],
  negativeKeywords?:[]
}
