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
import { AfterViewInit, Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatCheckboxModule } from "@angular/material/checkbox";
import { MatChipsModule } from "@angular/material/chips";
import { MatOption } from '@angular/material/core';
import { MatIconModule } from "@angular/material/icon";
import { MatFormField, MatInput } from '@angular/material/input';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { map, startWith } from 'rxjs';
import { Dv360IoTargetService } from '../../dv360-io-targetting/dv360-io-targetting.service';
import { MatDialog } from '@angular/material/dialog';
import { BulkListDialogComponent } from '../bulk-list-dialog/bulk-list-dialog.component';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ToastrService } from 'ngx-toastr';
@Component({
  selector: 'app-audience-list',
  standalone: true,
  imports: [MatCheckboxModule,MatChipsModule,MatOption,MatProgressSpinnerModule, MatIconModule,MatInput,MatSlideToggle,CommonModule,FormsModule,ReactiveFormsModule,MatFormField],
  templateUrl: './audience-list.component.html',
  styleUrl: './audience-list.component.scss'
})
export class AudienceListComponent implements OnChanges,AfterViewInit {
@Input() inclusionValues = [];
itemControl = new FormControl();
@Input() ioRouterFlag = true;
@Input() exlusionValues =  [];
@Input() listItems = [];
@Input() height = '65vh';
@Input() placeHolder = '';
@Output()  audienceListData :any = new EventEmitter();
lastFilter ='';
inclusionList = []
exclusionList = [];
originalList =[]
toggleBtn = false;
constructor(private iotargetservice:Dv360IoTargetService, public dialog: MatDialog,private toastr:ToastrService){
  this.itemControl.valueChanges
  .pipe(
    startWith<string>(''),
    map((value) => (typeof value === 'string' ? value : this.lastFilter)),
    map((filter) => this.iotargetservice.filter(filter, this.originalList))
  )
  .subscribe((data) => {
      if (!this.toggleBtn) {
        this.inclusionList = data;
      } else {
        this.exclusionList = data;
      }
    })
  
}
isloader= true;
ngAfterViewInit(): void {
  setTimeout(() => {
    this.isloader = false;
  }, 2000);
  
}

ngOnChanges(changes: SimpleChanges): void {
  this.inclusionList = JSON.parse(JSON.stringify(this.listItems)).map(re=> { return {googleAudienceId:re['Category ID'],displayName:re['Category path'],name:this.getCategoryName(re)}});
  this.originalList = JSON.parse(JSON.stringify(this.inclusionList))
this.exclusionList =  JSON.parse(JSON.stringify(this.listItems)).map(x=> { return {googleAudienceId:x['Category ID'],displayName:x['Category path'],name:this.getCategoryName(x)}});
}

remove(item: any): void {
    if (!this.toggleBtn) {
       const i = this.inclusionValues.findIndex((value) => value.label === item.label);
       this.inclusionValues.splice(i, 1);
    } else {
        const i = this.exlusionValues.findIndex((value) => value.label === item.label);
        this.exlusionValues.splice(i, 1);
    }
    this.updateAudienceList(this.inclusionValues,this.exlusionValues);
}


getCategoryName(category: any): string {
  return category['Category path'].split('/').pop();
}
clearAll(){
  !this.toggleBtn ? (this.inclusionValues = []) : (this.exlusionValues = []);
   this.updateAudienceList(this.inclusionValues,this.exlusionValues);
}


toggleInclusionOrExclusion(event) {
  this.toggleBtn = event ? true : false;
}
toggleSelectionCheckbox(item: any, event) {
  item.selected = !item.selected;
  if (event.checked) {
     if (!this.toggleBtn) {
      this.inclusionValues.push({label: item.name,id: item.googleAudienceId})
     } 
     else {
        this.exlusionValues.push({label: item.name,id: item.googleAudienceId})
     }
  } 
  else {
    if (!this.toggleBtn) {
        const i = this.inclusionValues.findIndex((value) => value.label === item.name);
        this.inclusionValues.splice(i, 1);
      } 
      else {
        const i = this.exlusionValues.findIndex((value) => value.label === item.name);
        this.exclusionList.splice(i, 1);
      }
    
    }
  
  this.updateAudienceList(this.inclusionValues,this.exlusionValues);
}

setCheckbox( name: string,optionList: { id: string | number; label: string }[]): boolean
 {
  return optionList?.map((re) => re.label).includes(name);
 }
setDisabled(name: string, optionList: { id: string | number; label: string }[]): boolean {
  return optionList?.map((re) => re.label).includes(name);
}

updateAudienceList(incVal, excVal): void {
  const incList = (incVal.length > 0 ?incVal:[]);
  const excList = (excVal.length > 0 ?excVal:[]);
  this.audienceListData.emit({inclusion:incList,exclusion:excList});
}
 addBulk(){
  const dialogIn = this.dialog.open(BulkListDialogComponent, {
    width: '850px',
    height: '620px',
    data: {
      list:this.originalList,
      label:!this.toggleBtn ? 'inclusionList' : 'exclusionList'
    }
  });
  dialogIn.afterClosed().subscribe((response) => {
    if (response) {
       if(response.label == 'inclusionList')
       {
        let exData = this.exlusionValues.map(ix=> ix.id);
        const fnindata=  response.bulkData.filter(t => !exData.includes(t.id))
        this.inclusionValues = [...this.inclusionValues, ...fnindata];
        if(response.bulkData.some(er=> exData.includes(er.id)))
        {
          this.toastr.info('Duplicate value has been removed','Info',{closeButton:true,positionClass:'toast-bottom-right',timeOut:2500});
        }
       }
      else{
        let inData = this.inclusionValues.map(ix=> ix.id);
       const fnexdata=  response.bulkData.filter(t => !inData.includes(t.id))
        this.exlusionValues = [...this.exlusionValues,...fnexdata];
        if(response.bulkData.some(er=> inData.includes(er.id)))
          {
            this.toastr.info('Duplicate value has been removed','Info',{closeButton:true,positionClass:'toast-bottom-right',timeOut:2500});
          }
      }
      this.audienceListData.emit({inclusion:this.inclusionValues,exclusion:this.exlusionValues});
    }
  });
 }
}