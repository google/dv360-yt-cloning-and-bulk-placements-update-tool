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
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { DAYS, DAY_TIME, TIME_LABEL, TIME_ZONES } from '../models/targeting.model';
import { MatIconModule } from '@angular/material/icon';
import { DayTime } from '../models/io-targetting-interface';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { Dv360IoTargetService } from '../dv360-io-targetting.service';
import { DetailsEditFormService } from '../../details-edit-form/details-edit-form.service';
import { ToastrService } from 'ngx-toastr';
import { NgSelectModule } from '@ng-select/ng-select';

@Component({
  selector: 'app-date-time',
  standalone: true,
  imports: [FormsModule, MatIconModule,MatAutocompleteModule,ReactiveFormsModule, CommonModule, MatFormFieldModule, MatSelectModule, MatInputModule,NgSelectModule],
  templateUrl: './date-time.component.html',
  styleUrl: './date-time.component.scss'
})
export class DateTimeComponent {
  @Input() dayLabel = 'Day';
  @Input() timeLabel = 'Time';
  @Input() ioRouterFlag = false;
  @Input() prefillingDetails :any;
  days = DAYS;
  myControl = new FormControl('Advertiser');
  mintTimeoption = TIME_LABEL
  sundayValues: DayTime[] = []
  startTimeValid = false;
  endTimeValid = false;
  mondayValues: DayTime[] = []
  tuedayValues: DayTime[] = []
  zone:string = 'Advertiser'
  wednesdayValues: DayTime[] = []
  thrudayValues: DayTime[] = []
  fridayValues: DayTime[] = []
  satdayValues: DayTime[] = []
  zoneList = TIME_ZONES;
  filteredOptions = TIME_ZONES;
  @Output() setDayTime =  new EventEmitter();

  maxTimeoption = JSON.parse(JSON.stringify(TIME_LABEL))
  constructor(private fb: FormBuilder,private iotargetservice: Dv360IoTargetService,private _DetailsEditFormService: DetailsEditFormService,private toastr:ToastrService) {
    this.maxTimeoption[0].value = 24;
  }
  dateTimeForm: FormGroup;
  finalArray:   DayTime[] = [];
  ngOnInit() {
    this.myControl.valueChanges.subscribe(res => {
      this.zone = res;
      this.filterVlues(this.finalArray)
       this.updateTime()
      
     });

     this.dateTimeForm = this.fb.group({
      items: this.fb.array([])
    });

    this.populateDateTimes();
    this.dateTimeForm.valueChanges.subscribe((form: {items:DayTime[]}) => {
      this.filterVlues(form.items.filter(er=> (er.startHour < er.endHour)))
      this.updateTime();
      
    });
  }

  filter(name: string): string[] {
    return this.zoneList.filter(option => option.toLowerCase().indexOf(name.toLowerCase()) === 0);
  }

  onzoneChange(e){
    this.zone = e.target.value;
    this.filterVlues(this.finalArray)
    if(this.ioRouterFlag)
    {
      this.finalArray.forEach(res=>
        {
         res['endHour'] = Number(res['endHour'])
         res['startHour'] = Number(res['startHour'])
        });
    this.iotargetservice.ioTargetLevelData['dayAndTimeDetails']= this.finalArray
    }
    else{
      this.setDayTime.emit(this.finalArray);
    }
  }

  filterVlues(form) {
    this.sundayValues = this.filterValues(form, 6).length > 0 ? this.validateTime(form.filter(re => re.dayOfWeek === this.days[6])) : []
    this.mondayValues = this.filterValues(form, 0).length > 0 ? this.validateTime(this.filterValues(form, 0)) : []
    this.tuedayValues = this.filterValues(form, 1).length > 0 ? this.validateTime(this.filterValues(form, 1)) : []

    this.wednesdayValues = this.filterValues(form, 2).length > 0 ? this.validateTime(this.filterValues(form, 2)) : []

    this.thrudayValues = this.filterValues(form, 3).length > 0 ? this.validateTime(this.filterValues(form, 3)) : []

    this.fridayValues = this.filterValues(form, 4).length > 0 ? this.validateTime(this.filterValues(form, 4)) : []

    this.satdayValues = this.filterValues(form, 5).length > 0 ? this.validateTime(this.filterValues(form, 5)) : []

    this.finalArray = [...this.sundayValues, ...this.mondayValues, ...this.tuedayValues, ...this.wednesdayValues, ...this.thrudayValues, ...this.fridayValues, ...this.satdayValues]
  }

  filterValues(value: DayTime[], index: number): DayTime[] {
    return value.filter(re => re.dayOfWeek === this.days[index])
  }

  validateTime(values: DayTime[]): DayTime[] {
    let arr = JSON.parse(JSON.stringify(values));
    arr.sort((a, b) => a.startHour - b.startHour);
    arr[0].timeZoneResolution = this.zone
    let res = [arr[0]];
    for (let i = 1; i < arr.length; i++) {
      let last = res[res.length - 1];
      let curr = arr[i];
      if (curr.startHour <= last.endHour) {
        last.endHour = Math.max(last.endHour, curr.endHour);
      } else {
        curr.timeZoneResolution = this.zone
        res.push(curr);
      }
    }
    return res;

  }

  populateDateTimes():void {
    if(this.ioRouterFlag)
    {
     this.zone = this.iotargetservice.ioTargetLevelData['dayAndTimeDetails'][0]?.timeZoneResolution || 'Local';
     this.iotargetservice.ioTargetLevelData['dayAndTimeDetails'].forEach(contact => {
      this.addItem(contact)
    })
    }
    else
    {
    this.zone = this.prefillingDetails['dayAndTimeDetails'][0]?.timeZoneResolution || 'Advertiser';
    this.prefillingDetails['dayAndTimeDetails'].forEach(contact => {
     this.addItem(contact)
        })
    }

    this.myControl.setValue(this.zone);
    this.finalArray = this.dateTimeForm.get('items').value;
    this.filterVlues(this.finalArray);
  }

  createItem(ct): FormGroup {
    return this.fb.group({
      dayOfWeek: ct.dayOfWeek,
      startHour: [ct.startHour,[this.validStartDate.bind(this)]],
      endHour: [ct.endHour,[this.validEndDate.bind(this)]],
      timeZoneResolution:ct.timeZoneResolution
    });
  }
  private  validStartDate(control: AbstractControl): {[key: string]: any} | null  {
    let endTime = control['_parent']?.controls.endHour.value;
    let startTime= control.value;
    if(Number(startTime) > Number(endTime))
    {
      this !== undefined && (this.startTimeValid = true);
      this.toastr.error('Start time cannot be greater than End time. Please correct it, or it will not be considered.','Error',{closeButton:true,positionClass:'toast-top-right',timeOut:3000});

    }
    else{
      this !== undefined && (this.startTimeValid = false,this.endTimeValid = false);
    }
    return null;
  }

  private validEndDate(control: AbstractControl): {[key: string]: any} | null  {
    let startTime = control['_parent']?.controls.startHour.value
    let endTime= control.value;
    if(Number(endTime) < Number(startTime))
    {
      this !== undefined && (this.endTimeValid = true);
      this.toastr.error('End time cannot be smaller than start time. Please correct it, or it will not be considered.','Error',{closeButton:true,positionClass:'toast-top-right',timeOut:3000});
    }
    else{
      this !== undefined && (this.endTimeValid = false ,this.startTimeValid = false);
    }
    return null;
  }

  addNewItem(): void {
    this.addItem({ dayOfWeek: DAYS[0], startHour: 0, endHour: 24,timeZoneResolution:this.zone });
    this.finalArray = this.dateTimeForm.get('items').value;
    this.updateTime();
  }

  addItem(ct): void {
    this.items.push(this.createItem(ct));
    this.finalArray = this.dateTimeForm.get('items').value;
     this.updateTime();
  }
  removeGroup(i: number):void {
    this.items.removeAt(i);
    this.updateTime();
  }

  get items(): FormArray {
    return <FormArray>this.dateTimeForm.get('items');
  }

  updateTime() :void{
   this.filterVlues(this.finalArray)
   let final_data = JSON.parse(JSON.stringify(this.finalArray));
   final_data.forEach(res=>
   {
    res['endHour'] = Number(res['endHour'])
    res['startHour'] = Number(res['startHour'])
   }
   )
    if(this.ioRouterFlag)
      this.iotargetservice.ioTargetLevelData['dayAndTimeDetails']= final_data;
    else
    {
      this.setDayTime.emit(final_data);
    }
  }
}