export class PlacementTargeting {
    'Placement Targeting - YouTube Channels - Include': string[];
    count: number;
  }
  
  export class AdGroupData {
    adGroupIds: number;
    'Placement Targeting - YouTube Channels - Include': string[];
    count: number;
  }
  
  export class Payload {
    user_email: string;
    advertiser_id: number;
    data: AdGroupData[];
  
    constructor(user_email: string, advertiser_id: number, data: AdGroupData[]) {
      this.user_email = user_email;
      this.advertiser_id = advertiser_id;
      this.data = data;
    }
  }
  