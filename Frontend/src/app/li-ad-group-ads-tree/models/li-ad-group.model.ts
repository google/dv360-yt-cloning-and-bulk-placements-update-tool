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