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

import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { GListboxComponent } from '../../common-modules/gadslist/glistbox.component';
@Component({
  selector: 'app-location-listbox',
  standalone: true,
  imports: [GListboxComponent],
  templateUrl: './location-listbox.component.html',
  styleUrl: './location-listbox.component.scss'
})
export class LocationListboxComponent {
  selectedLocations:string[] = [];
  submitFlag = true;
  locationValues= {}
 
  constructor(public matDialogRef: MatDialogRef<LocationListboxComponent>, @Inject(MAT_DIALOG_DATA) private data: any,){
    this.locationValues = {Include:this.data.locationValues};
  } 
   
    submit() {
      this.matDialogRef.close({list:this.selectedLocations,index:this.data.campIndx})
    }

    cancel(){
      this.matDialogRef.close();
    }
  
    getLocationList(event?){
      if(event.validButtonFlag)
      {
      this.selectedLocations =  event.incList;
      if(event.clearAll)
      {
        this.submitFlag = false;
        return;
      }
      if(this.selectedLocations.length > 0)
        this.submitFlag = false;
      else
      this.submitFlag = true;
      }
    }   
}