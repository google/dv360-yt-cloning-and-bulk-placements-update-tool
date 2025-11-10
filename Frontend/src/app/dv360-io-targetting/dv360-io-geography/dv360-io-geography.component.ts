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

import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnInit } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { debounceTime, switchMap } from 'rxjs';
import {AsyncPipe} from '@angular/common';
import { Dv360IoTargetService } from '../dv360-io-targetting.service';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { DetailsEditFormService } from '../../details-edit-form/details-edit-form.service';

@Component({
  selector: 'app-dv360-io-geography',
  standalone: true,
  imports: [MatIconModule, MatChipsModule,MatProgressSpinnerModule, AsyncPipe,CommonModule,MatInputModule,MatAutocompleteModule,FormsModule,ReactiveFormsModule,MatFormFieldModule],
  templateUrl: './dv360-io-geography.component.html',
  styleUrl: './dv360-io-geography.component.scss',
})
export class Dv360IoGeographyComponent implements OnInit {
  @Input() ioRouterFlag: boolean;
  @Input() ioTargetData :any;
  @Input() advertiserId :string; 
  @Input() prefillingDetails :any;
  populateFlag = false;
  exclusionList = [];
  options: string[] = [];
  inclusionList = [];
  myControl = new FormControl('');
  filteredOptions: any[];
  setNonIoGeoData =  new EventEmitter();
  constructor(private iotargetservice: Dv360IoTargetService,private _DetailsEditFormService: DetailsEditFormService){}
  ngOnInit() {
    if (!this.advertiserId) {
      console.error('Advertiser ID is undefined. Please ensure it is set correctly.');
      return; // Prevent further execution if advertiserId is undefined.
    }

    if(this.ioRouterFlag)
    {
      this.exclusionList = this.iotargetservice.ioTargetLevelData['Geography Targeting - Exclude'];
      this.inclusionList = this.iotargetservice.ioTargetLevelData['Geography Targeting - Include'];
    }

    else{
      this.exclusionList = this.prefillingDetails['Geography Targeting - Exclude'];
      this.inclusionList = this.prefillingDetails['Geography Targeting - Include'];
    }
   
    this.myControl.valueChanges.pipe(debounceTime(300), switchMap(value => {
      this.populateFlag = true;
      return this.iotargetservice.getGeoSearchData(value, this.advertiserId, this.iotargetservice.emailId);
    })).subscribe(data => {
      this.filteredOptions = data.filter(re => 
        this.exclusionList.findIndex(i => i.targetingOptionId.split(';')[0] == re.targetingOptionId) == -1 &&
        this.inclusionList.findIndex(j => j.targetingOptionId.split(';')[0] == re.targetingOptionId) == -1
      );
      this.populateFlag = false;
    }, () => {
      this.populateFlag = false;
    });
  }
 
  clearAll(listName: string): void {
      listName == 'Excluded'? this.exclusionList = [] :   this.inclusionList = [];
       this.updateList();
  }

  include(name:{display_name:string,targetingOptionId:string}):void{
    this.removeExc(name.targetingOptionId);
     if(this.inclusionList.findIndex(id=> id.targetingOptionId == name.targetingOptionId) == -1)
      this.inclusionList.push(name);
    this.updateList();
   document.getElementById('inc-'+name.targetingOptionId).style.color ="green";
   document.getElementById('exc-'+name.targetingOptionId).style.color ="#5f6368";
  }
  

  exclude(name:{display_name:string,targetingOptionId:string}):void{
    this.removeInc(name.targetingOptionId);
    if(this.exclusionList.findIndex(id=> id.targetingOptionId == name.targetingOptionId) == -1)
      this.exclusionList.push(name);
    this.updateList();
    document.getElementById('exc-'+name.targetingOptionId).style.color ="#e82f2f";
    document.getElementById('inc-'+name.targetingOptionId).style.color ="#5f6368";
  }

  removeInc(id:string):void{
    const ind = this.inclusionList.findIndex(i=> i.targetingOptionId === id);
    ind != -1 && this.inclusionList.splice(ind,1)
    this.updateList();
  }
  removeExc(id:string):void{
    const ind = this.exclusionList.findIndex(i=> i.targetingOptionId === id);
    ind  != -1 && this.exclusionList.splice(ind,1);
    this.updateList();
    
    }
    updateList():void{
    
      if(this.ioRouterFlag)
        {
          this.iotargetservice.ioTargetLevelData['Geography Targeting - Include'] = this.inclusionList;
          this.iotargetservice.ioTargetLevelData['Geography Targeting - Exclude'] = this.exclusionList;
        }
    
        else{
         this.setNonIoGeoData.emit({incList:this.inclusionList,excList: this.exclusionList
         })
          
        
        }
    }
}
