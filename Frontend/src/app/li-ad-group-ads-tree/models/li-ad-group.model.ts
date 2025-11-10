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

export interface TreeIndex{
    LineItemIndex:number;
    AdGroupIndex:number;
    AdIndex:number
}

export const VideoAdFormat : {name:string,val:string}[] = [
    { name: 'Non Skippable Ads', val: 'Non skippable' },
    { name: 'Efficient reach', val: 'Efficient reach' },
    { name: 'Responsive Ads', val: 'Responsive' },
    { name: 'In-feed Ads', val: 'In-feed video' },
    { name: 'Skippable Ads', val: 'In-stream' }
]

export const LINE_TARGET_OPTIONS = [
    'Category exclusions',
    'Keyword exclusions',
    'Day & Time',
    'Geography',
    'Language',
  ];

  export const AD_GROUP_TARGET_OPTIONS  = [
    'Demographics',
    'Audience List',
    'Category Targeting',
    'Keywords',
    'Apps',
    'URLs',
    'Youtube Channel',
    'Youtube Video',
  ];

  export const IO_TARGET_OPTIONS = [
    'Demographics',
    'Audience List',
    'Category Targeting',
    'Keyword Targeting',
    'Apps',
    'URLs',
    'Day & Time',
    'Geography',
    'Language',
    'Viewability',
    'Brand Safety',
    'Environment',
    'Device',
    'Channel',
  ];