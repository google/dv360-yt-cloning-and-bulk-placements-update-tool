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