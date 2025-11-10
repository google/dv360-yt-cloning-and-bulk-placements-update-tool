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

import { AfterViewInit, Component, OnChanges, OnInit } from '@angular/core';
import { Dv360IoTargetService } from '../dv360-io-targetting.service';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatOption } from '@angular/material/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { IdList } from '../models/io-targetting-interface';
import { map } from 'rxjs';

@Component({
  selector: 'app-channels',
  standalone: true,
  imports: [
    MatIconModule,
    MatChipsModule,
    MatInput,
    MatOption,
    FormsModule,
    MatFormFieldModule,
    CommonModule,
    ReactiveFormsModule,
  ],
  templateUrl: './channels.component.html',
  styleUrl: './channels.component.scss',
})
export class ChannelsComponent implements OnInit,AfterViewInit {
  channelList: IdList[] = [];
  permanentExcludedIds: any=[]
  exclusionList: IdList[] = [];
  inclusionList: IdList[] = [];
  mainData :IdList[] = [];
  itemControl = new FormControl();
  constructor(private iotargetservice: Dv360IoTargetService) {
    this.channelList = JSON.parse(localStorage.getItem('channels_targeting_data'));
    if (localStorage.getItem('advertiser_excluded_channel_id')) {
      this.permanentExcludedIds = JSON.parse(localStorage.getItem('advertiser_excluded_channel_id')); 
    }
    
    this.mainData = JSON.parse(JSON.stringify(this.channelList))

    this.channelList = this.channelList.filter((channel) => !this.permanentExcludedIds.includes(channel.channelId));
  }


  ngAfterViewInit(): void {
     this.updateColourForItems()
  }

  updateColourForItems()
  {
    for(let exc of this.exclusionList)
      document.getElementById('exc-' + exc.channelId).style.color = '#e82f2f';

    for(let inc of this.inclusionList)
        document.getElementById('inc-' + inc.channelId).style.color = 'green';
  }

  ngOnInit(){
    this.itemControl.valueChanges.pipe(map((filter) => this.iotargetservice.filter(filter,this.mainData))).subscribe(res=> 
    {
    this.channelList = res.filter((channel) => !this.permanentExcludedIds.includes(channel.channelId)
      );
      this.updateColourForItems();
    }
    );
    this.exclusionList = this.channelList.filter((ch) => {
      if(this.iotargetservice.ioTargetLevelData['Channel Targeting - Exclude'].trim().split(';').includes(ch.channelId))
      {
      
        return true;
      }
      return false;
    })
    this.inclusionList = this.channelList.filter((ch) =>{
      if(this.iotargetservice.ioTargetLevelData['Channel Targeting - Include'].trim().split(';').includes(ch.channelId))
      {
    
        return true;
      }
      return false;
    });
  }

  include(data: IdList): void {
    this.removeExc(data.channelId);
    if (this.inclusionList.findIndex((id) => id.channelId == data.channelId) == -1)
        this.inclusionList.push(data);
    this.updateList();
    document.getElementById('inc-' + data.channelId).style.color = 'green';
    document.getElementById('exc-' + data.channelId).style.color = '#5f6368';
  }

  exclude(data: IdList): void {
    this.removeInc(data.channelId);
    if (this.exclusionList.findIndex((id) => id.channelId == data.channelId) == -1)
       this.exclusionList.push(data);
    this.updateList();
    document.getElementById('exc-' + data.channelId).style.color = '#e82f2f';
    document.getElementById('inc-' + data.channelId).style.color = '#1A73E8';
  }

  removeInc(id: string): void {
    const ind = this.inclusionList.findIndex((i) => i.channelId === id);
    ind != -1 && this.inclusionList.splice(ind, 1);
    this.updateColour(id,'inc-');
    this.updateList();
  }
  removeExc(id: string): void {
    const ind = this.exclusionList.findIndex((i) => i.channelId === id);
    ind != -1 && this.exclusionList.splice(ind, 1);
    this.updateColour(id,'exc-');
    this.updateList();
  }

  clearAll(listName: string): void {
   if(listName == 'Excluded')
   {
    this.exclusionList.forEach(id=>{
     this.updateColour(id.channelId,'exc-');
    })
    this.exclusionList = []
   
  }
  else{
    this.inclusionList.forEach(id=>{
      this.updateColour(id.channelId,'inc-');
     })
     this.inclusionList = []
  }

  this.updateList();

  }

  updateColour(id:string,label:string)
  {
    if(label == 'inc-')
      document.getElementById(label + id).style.color = '#1A73E8';
      if(label == 'exc-')
        document.getElementById(label + id).style.color = '#5f6368';
  }

  updateList(): void {
    const updatedExclusionList = [
      ...this.exclusionList.map((cx) => cx.channelId),
      ...this.permanentExcludedIds,
    ];
    const uniqueExclusions = Array.from(new Set(updatedExclusionList));
    this.iotargetservice.ioTargetLevelData['Channel Targeting - Include'] = this.inclusionList.map((ci) => ci.channelId).join(';').concat(';').trim()=== ';' ? '' : this.inclusionList.map((ci) => ci.channelId).join(';').concat(';').trim();
    this.iotargetservice.ioTargetLevelData['Channel Targeting - Exclude'] =uniqueExclusions.join(';').concat(';').trim() === ';'
    ? '' :  uniqueExclusions.join(';').concat(';').trim() ;
  }
}
