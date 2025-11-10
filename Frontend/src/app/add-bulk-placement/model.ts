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
  