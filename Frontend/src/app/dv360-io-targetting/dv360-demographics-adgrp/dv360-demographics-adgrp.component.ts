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
import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatLabel } from '@angular/material/form-field';
import { DetailsEditFormService } from '../../details-edit-form/details-edit-form.service';
import { MatCheckboxChange } from '@angular/material/checkbox';


@Component({
  selector: 'app-dv360-demographics-adgrp',
  standalone: true,
  imports: [
    CommonModule,
    MatLabel,
    MatCheckbox,
  ],
  templateUrl: './dv360-demographics-adgrp.component.html',
  styleUrls: ['./dv360-demographics-adgrp.component.scss']
})
export class Dv360DemographicsAdgrpComponent implements OnInit {
  @Input() prefillingDetails: any;
  @Output() setDemoGraphicData = new EventEmitter();
 
  genders: any[] = ['Male', 'Female', 'Unknown'];
  ageRanges: any[] = ['18-24', '25-34', '35-44', '45-54', '55-64', '65+', 'Unknown'];
  parentalStatuses: any[] = ['Parent', 'Not a parent', 'Unknown'];
  householdIncomes: any[] = ['Top 10%', 'Top 11-20%', 'Top 21-30%', 'Top 31-40%', 'Top 41-50%', 'Lower 50%', 'Unknown'];


  storedFormatHouseholdIncomes: string[] = [
    'Top 10%',
    '11-20%',
    '21-30%',
    '31-40%',
    '41-50%',
    'Lower 50%',
    'Unknown'
  ];
  householdIncomeArry = [{key:'Top 10%',value:'Top 10%'},{key:'Top 11-20%',value:'11-20%'},{key:'Top 21-30%',value:'21-30%'},{key:'Top 31-40%',value:'31-40%'},{key:'Top 41-50%',value:'41-50%'},{key:'Lower 50%',value:'Lower 50%'},{key:'Unknown',value:'Unknown'}]


  selectedGenders: any[] = [];
  selectedAgeRanges: any[] = [];
  selectedParentalStatuses: any[] = [];
  selectedHouseholdIncomes: any[] = [];


  constructor(private _DetailsEditFormService: DetailsEditFormService) {}


  ngOnInit(): void {
    this.loadDemographicSelections();
  }


  loadDemographicSelections(): void {
    const genderEntry = this.prefillingDetails.gender;
    this.selectedGenders =
      Array.isArray(genderEntry) && genderEntry.length === 0
        ? [...this.genders]
        : genderEntry
          ? [...genderEntry]
          : [];
 
    const ageRangeEntry = this.prefillingDetails.age;
    this.selectedAgeRanges =
      Array.isArray(ageRangeEntry) && ageRangeEntry.length === 0
        ? [...this.ageRanges]
        : ageRangeEntry
          ? [...ageRangeEntry]
          : [];
 
    const parentalStatusEntry = this.prefillingDetails.parentalStatus;
    this.selectedParentalStatuses =
      Array.isArray(parentalStatusEntry) && parentalStatusEntry.length === 0
        ? [...this.parentalStatuses]
        : parentalStatusEntry
          ? [...parentalStatusEntry]
          : [];

    const householdIncomeEntry = this.prefillingDetails.householdIncome;
    this.selectedHouseholdIncomes =this.householdIncomeArry.map(res=>res.value).filter(x=>householdIncomeEntry.includes(x))
    
  }
 
 
  saveDemographicSelections(): void {
    const latestData = {
      'Demographic Targeting Age': this.selectedAgeRanges.join(';').concat(';'),
      'Demographic Targeting Gender': this.selectedGenders.join(';').concat(';'),
      'Demographic Targeting Household Income': this.selectedHouseholdIncomes.join(';').concat(';'),
      'Demographic Targeting Parental Status': this.selectedParentalStatuses.join(';').concat(';')
    };
    this.setDemoGraphicData.emit(latestData);
  }
 
  onChangeSelection(event: MatCheckboxChange, type: string, value: string): void {
    switch (type) {
      case 'Demographic Targeting Gender':
        this.toggleSelection(this.selectedGenders, value, event.checked);
        break;
      case 'Demographic Targeting Age':
        this.toggleSelection(this.selectedAgeRanges, value, event.checked);
        break;
      case 'Demographic Targeting Parental Status':
        this.toggleSelection(this.selectedParentalStatuses, value, event.checked);
        break;
      case 'Demographic Targeting Household Income':
        this.toggleSelectionhousehold(this.selectedHouseholdIncomes, value, event.checked);
        break;
    }


    this.saveDemographicSelections();
  }

  toggleSelectionhousehold(selectedArray: string[], value: string, isChecked: boolean): void {
    if (isChecked) {
      if (!selectedArray.includes(value)) {
        selectedArray.push(value);
      }
    } else if (selectedArray.length > 1) {
      const index = selectedArray.indexOf(value);
      if (index > -1) {
        selectedArray.splice(index, 1);
      }
    }
  }

  toggleSelection(selectedArray: string[], value: string, isChecked: boolean): void {
    if (isChecked) {
      if (!selectedArray.includes(value)) {
        selectedArray.push(value);
      }
    } else if (selectedArray.length > 1) {
      const index = selectedArray.indexOf(value);
      if (index > -1) {
        selectedArray.splice(index, 1);
      }
    }
  }


  isDisabledCheckbox(selectedArray: string[], value: string): boolean {
    return selectedArray.length === 1 && selectedArray.includes(value);
  }
  isDisabledCheckboxHousehold(selectedArray: string[], value: string): boolean {
    return selectedArray.length === 1 && selectedArray.includes(value);
  }

  convertToDisplayFormat(value: string): string {
    const index = this.storedFormatHouseholdIncomes.indexOf(value.trim());
    return index > -1 ? this.householdIncomes[index] : value;
  }


  convertToStoredFormat(value: string): string {
    const index = this.householdIncomes.indexOf(value.trim());
    return index > -1 ? this.storedFormatHouseholdIncomes[index] : value;
  }
}