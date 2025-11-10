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
import { FormsModule, MinValidator, ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelect } from '@angular/material/select';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { NgxSliderModule } from '@angular-slider/ngx-slider';
import { Dv360IoTargetService } from '../dv360-io-targetting.service';

@Component({
  selector: 'app-dv360-demographics',
  standalone: true,
  imports: [
    CommonModule,
    MatCheckbox,
    MatFormFieldModule,
    FormsModule,
    ReactiveFormsModule,
    MatAutocompleteModule,
    MatSelect,
    MatProgressSpinner,
    NgxSliderModule,
  ],
  templateUrl: './dv360-demographics.component.html',
  styleUrls: ['./dv360-demographics.component.scss'],
})
export class Dv360DemographicsComponent implements OnInit {
  @Input() ioTargetData;
  @Output() setDemoGraphicData = new EventEmitter();

  minAgeValue: number = 0;
  maxAgeValue: number = 6;
  minIncomeValue: number = 0;
  maxIncomeValue: number = 5;
  unknownAge: boolean = false;
  unknownHouseholdIncome: boolean = false;

  genders: any[] = ['Male', 'Female', 'Unknown'];
  parentalStatus: any[] = ['Parent', 'Not a parent', 'Unknown'];
  age: any[] = ['18', '25', '35', '45', '55', '65', '65+'];
  householdIncome: any[] = [
    'Top 10%',
    'Top 11-20%',
    'Top 21-30%',
    'Top 31-40%',
    'Top 41-50%',
    'Lower 50%', 
  ];

  selectedGenders: number[] = [];
  selectedParentalStatus: number[] = [];
  disabledGenderIndex: number | null = null;
  disabledParentalStatusIndex: number | null = null;
  saveToServiceCount = 0;

  
  ageOptions: any = {
    floor: 0,
    ceil: 6,
    step: 1,
    noSwitching: true,
    translate: (value: any): string => this.age[value],
    showTicks: true,
    showTicksValues: true,
    tickStep: 1,
    vertical: false,
  };


  incomeOptions: any = {
    floor: 0,
    ceil: 5,
    step: 1,
    noSwitching: true,
    translate: (value: number): string => this.householdIncome[value],
    showTicks: true,
    showTicksValues: true,
    tickStep: 1,
    vertical: false,
  };

  incomeMappings = {
    'Top 10%': 'Top 10%',
    'Top 11-20%': '11-20%',
    'Top 21-30%': '21-30%',
    'Top 31-40%': '31-40%',
    'Top 41-50%': '41-50%',
    'Lower 50%': 'Lower 50%',
  };

  incomeMappingsReverse = {
    'Top 10%': 'Top 10%',
    '11-20%': 'Top 11-20%',
    '21-30%': 'Top 21-30%',
    '31-40%': 'Top 31-40%',
    '41-50%': 'Top 41-50%',
    'Lower 50%': 'Lower 50%',
  };

  constructor(private _ioTargetingService: Dv360IoTargetService) {}

  ngOnInit(): void {
    this.updateAgeSliderOptions();
    this.updateIncomeSliderOptions();
    if (
      this._ioTargetingService.demoAge ||
      this._ioTargetingService.demoGenders ||
      this._ioTargetingService.demoParentalStatus ||
      this._ioTargetingService.demoHouseholdIncome
    ) {
      this.prepopulateFromService();
    } else {
      this.prepopulateFromInput();
    }
    this.saveToService();
  }

  prepopulateFromInput(): void {
    const targetingData = this.ioTargetData;
    const ageRange = targetingData['Demographic Targeting Age']
      .split(';')
      .map((age) => age.trim());
    const unknownAgeFlag = ageRange.includes('True')
      ? true
      : ageRange.includes('False')
      ? false
      : null;
    const validAges = ageRange.filter(
      (age) => age !== '' && age !== 'True' && age !== 'False'
    );

    if (ageRange.length === 0 || ageRange[0] === '') {
      this.minAgeValue = 0;
      this.maxAgeValue = this.age.length - 1;
      this.unknownAge = true;
      this._ioTargetingService.demoAge = [...this.age];
    } else if (validAges.length > 0) {
      this.minAgeValue =  this.age.indexOf(validAges[0]); 
      this.maxAgeValue =  this.age.indexOf(
        validAges[validAges.length - 1] === '+'
          ? '65+'
          : validAges[validAges.length - 1]
      );
      this.unknownAge = unknownAgeFlag;
      this._ioTargetingService.demoAge = this.age
        .slice(this.minAgeValue+1,this.maxAgeValue,)
    }
    this._ioTargetingService.unknownAge = this.unknownAge;

    const householdIncomes = targetingData[
      'Demographic Targeting Household Income'
    ]
      ?.split(';')
      .map((income) => income.trim());
    const unknownIncomeFlag = householdIncomes.includes('True')? true
    : householdIncomes.includes('False')
    ? false
    : null;
    const validIncomes = householdIncomes.filter(
      (income) => income !== '' && income !== 'True' && income !== 'False'
    );
    if (householdIncomes.length === 0 || householdIncomes[0] === '') {
      this.minIncomeValue = 0;
      this.maxIncomeValue = this.householdIncome.length - 1;
      this.unknownHouseholdIncome = true;
      this._ioTargetingService.demoHouseholdIncome = `${
        this.incomeMappings[this.householdIncome[this.minIncomeValue]]
      }; ${this.incomeMappings[this.householdIncome[this.minIncomeValue]]}; ${
        this.unknownHouseholdIncome
      };`;
    } else {
      if (validIncomes[1] == 'Lower 50%') {
        this.maxIncomeValue = this.householdIncome.indexOf(validIncomes[1]);
      } else {
        this.maxIncomeValue = this.householdIncome.indexOf(
          'Top ' + validIncomes[1]
        );
      }
      
      if (validIncomes[0] == 'Top 10%') {
       
        this.minIncomeValue = this.householdIncome.indexOf(validIncomes[0]);
      } else {
        this.minIncomeValue = this.householdIncome.indexOf(
          'Top ' + validIncomes[0]
        );
      }
      this.unknownHouseholdIncome = unknownIncomeFlag;
      }
      
      const minIncomeMapped =
        this.incomeMappings[this.householdIncome[this.minIncomeValue]];
      const maxIncomeMapped =
        this.incomeMappings[this.householdIncome[this.maxIncomeValue]];

      this._ioTargetingService.demoHouseholdIncome = `${maxIncomeMapped}; ${minIncomeMapped}${
        this.unknownHouseholdIncome ? '; True;' : ';'
      }`;
    

    const genders = targetingData['Demographic Targeting Gender']
      .split(';')
      .map((gender) => gender.trim())
      .filter((gender) => gender !== '');
    if (genders.length === 0) {
      this.selectedGenders = this.genders.map((_, index) => index);
      this._ioTargetingService.demoGenders = [...this.genders];
    } else {
      this.selectedGenders = genders.map((gender) =>
        this.genders.indexOf(gender)
      );
      this._ioTargetingService.demoGenders = this.selectedGenders.map(
        (index) => this.genders[index]
      );
    }

    const parentalStatus = targetingData[
      'Demographic Targeting Parental Status'
    ]
      .split(';')
      .map((status) => status.trim())
      .filter((status) => status !== '');
    if (parentalStatus.length === 0) {
      this.selectedParentalStatus = this.parentalStatus.map(
        (_, index) => index
      );
      this._ioTargetingService.demoParentalStatus = [...this.parentalStatus];
    } else {
      this.selectedParentalStatus = parentalStatus.map((status) =>
        this.parentalStatus.indexOf(status)
      );
      this._ioTargetingService.demoParentalStatus =
        this.selectedParentalStatus.map((index) => this.parentalStatus[index]);
    }
    this.updateLastSelectedCheckboxState();
  }

  prepopulateFromService(): void {
    const targetingData = this._ioTargetingService.ioTargetLevelData;
    const ageRange = targetingData['Demographic Targeting Age']
      .split(';')
      .map((age) => age.trim());
    const unknownAgeFlag = ageRange.includes('True')
      ? true
      : ageRange.includes('False')
      ? false
      : null;
    const validAges = ageRange.filter(
      (age) => age !== '' && age !== 'True' && age !== 'False'
    );

    if (ageRange.length === 0 || ageRange[0] === '') {
      this.minAgeValue = 0;
      this.maxAgeValue = this.age.length - 1;
      this.unknownAge = true;
      this._ioTargetingService.demoAge = [...this.age];
    } else if (validAges.length > 0) {
      this.minAgeValue = this.age.indexOf(validAges[0]);
      this.maxAgeValue =  this.age.indexOf(
        validAges[validAges.length - 1] === '+'
          ? '65+'
          : validAges[validAges.length - 1]
      );
      this.unknownAge = unknownAgeFlag;
      this._ioTargetingService.demoAge = this.age
        .slice(this.minAgeValue+1,this.maxAgeValue);
    }

    this._ioTargetingService.unknownAge = this.unknownAge;

    const householdIncomes = targetingData[
      'Demographic Targeting Household Income'
    ]
      ?.split(';')
      .map((income) => income.trim());
    const unknownIncomeFlag = householdIncomes.includes('True') ? true
    : householdIncomes.includes('False')
    ? false
    : null;
    const validIncomes = householdIncomes.filter(
      (income) => income !== '' && income !== 'True' && income !== 'False'
    );
    if (householdIncomes.length === 0 || householdIncomes[0] === '') {
      this.minIncomeValue = 0;
      this.maxIncomeValue = this.householdIncome.length - 1;
      this.unknownHouseholdIncome = true;
      this._ioTargetingService.demoHouseholdIncome = `${
        this.incomeMappings[this.householdIncome[this.minIncomeValue]]
      }; ${this.incomeMappings[this.householdIncome[this.minIncomeValue]]}; ${
        this.unknownHouseholdIncome
      };`;
    } else {
      if (validIncomes[1] == 'Lower 50%') {
        this.maxIncomeValue = this.householdIncome.indexOf(validIncomes[1]);
      } else {
        this.maxIncomeValue = this.householdIncome.indexOf(
          'Top ' + validIncomes[1]
        );
      }
      if (validIncomes[0] == 'Top 10%') {

        this.minIncomeValue = this.householdIncome.indexOf(validIncomes[0]);
      } else {
        this.minIncomeValue = this.householdIncome.indexOf(
          'Top ' + validIncomes[0]
        );
      }
   
        
      this.unknownHouseholdIncome = unknownIncomeFlag;
      const minIncomeMapped =
        this.incomeMappingsReverse[this.householdIncome[this.minIncomeValue]];
      const maxIncomeMapped =
        this.incomeMappingsReverse[this.householdIncome[this.maxIncomeValue]];

      this._ioTargetingService.demoHouseholdIncome = `${maxIncomeMapped}; ${minIncomeMapped}${
        this.unknownHouseholdIncome ? '; True;' : '; False;'
      }`;
    }

    const genders = targetingData['Demographic Targeting Gender']
      .split(';')
      .map((gender) => gender.trim())
      .filter((gender) => gender !== '');
    if (genders.length === 0) {
      this.selectedGenders = this.genders.map((_, index) => index);
      this._ioTargetingService.demoGenders = [...this.genders];
    } else {
      this.selectedGenders = genders.map((gender) =>
        this.genders.indexOf(gender)
      );
      this._ioTargetingService.demoGenders = this.selectedGenders.map(
        (index) => this.genders[index]
      );
    }

    const parentalStatus = targetingData[
      'Demographic Targeting Parental Status'
    ]
      .split(';')
      .map((status) => status.trim())
      .filter((status) => status !== '');
    if (parentalStatus.length === 0) {
      this.selectedParentalStatus = this.parentalStatus.map(
        (_, index) => index
      );
      this._ioTargetingService.demoParentalStatus = [...this.parentalStatus];
    } else {
      this.selectedParentalStatus = parentalStatus.map((status) =>
        this.parentalStatus.indexOf(status)
      );
      this._ioTargetingService.demoParentalStatus =
        this.selectedParentalStatus.map((index) => this.parentalStatus[index]);
    }
    this.updateLastSelectedCheckboxState();
  }

  updateLastSelectedCheckboxState() {
    if (this.selectedGenders.length === 1) {
      this.disabledGenderIndex = this.selectedGenders[0];
    } else {
      this.disabledGenderIndex = null;
    }

    if (this.selectedParentalStatus.length === 1) {
      this.disabledParentalStatusIndex = this.selectedParentalStatus[0];
    } else {
      this.disabledParentalStatusIndex = null;
    }
  }

  updateAgeSliderOptions(): void {
    this.ageOptions = {
      ...this.ageOptions,
      floor: 0,
      minRange: 1,
      ceil: this.age.length - 1,
      translate: (value: number): string => this.age[value],
    };
  }
  
  updateIncomeSliderOptions(): void {

    this.incomeOptions = {
      ...this.incomeOptions,
      floor: 0,
      ceil: this.householdIncome.length - 1,
      translate: (value: number): string => this.householdIncome[value],
    };
  }
  

  updateAgeMinValue(value: number): void {
    if (value >= this.maxAgeValue) {
      this.minAgeValue = Math.max(0, this.maxAgeValue - 1); 
    } else {
      this.minAgeValue = value;
    }
    this.updateAgeSliderOptions();
    this.saveToService();
  }
  
  updateAgeMaxValue(value: number): void {
    if (value <= this.minAgeValue) {
      this.maxAgeValue = Math.min(this.age.length - 1, this.minAgeValue + 1); 
    } else {
      this.maxAgeValue = value;
    }
    this.updateAgeSliderOptions();
    this.saveToService();
  }
  
  updateUnknownAgeRange(): void {
    this._ioTargetingService.unknownAge = this.unknownAge;
    this.saveToService();
  }

  updateHouseholdIncomeRange(): void {
    this._ioTargetingService.unknownHouseholdIncome=this.unknownHouseholdIncome
    this.saveToService();
  }



  updateGenderSelection(): void {
    this._ioTargetingService.demoGenders = this.selectedGenders.map(
      (i) => this.genders[i]
    );
    this.saveToService();
  }
  onGenderCheckboxChange(event: any, index: number): void {
    if (event.checked) {
      this.selectedGenders.push(index);
    } else {
      if (this.selectedGenders.length > 1) {
        this.selectedGenders = this.selectedGenders.filter((i) => i !== index);
      }
    }
    this.updateGenderSelection();
  }

  updateParentalStatusSelection(): void {
    this._ioTargetingService.demoParentalStatus =
      this.selectedParentalStatus.map((i) => this.parentalStatus[i]);
    this.saveToService();
  }

  updateParentalStatus(event: any, index: number): void {
    if (event.checked) {
      this.selectedParentalStatus.push(index);
    } else {
      if (this.selectedParentalStatus.length > 1) {
        this.selectedParentalStatus = this.selectedParentalStatus.filter(
          (i) => i !== index
        );
      }
    }
    this.updateParentalStatusSelection();
  }
  saveToService(): void {
    const ageMin = this.age[this.minAgeValue];
    const ageMax = this.age[this.maxAgeValue];
    const minAgeValueFormatted = ageMax === '65+' ? '+' : ageMax;
    this._ioTargetingService.demoAge = [ageMin, minAgeValueFormatted]

    const ageFormatted =
      this.maxAgeValue === 0 &&
      this.minAgeValue === this.age.length - 1 &&
      this.unknownAge
        ? ''
        : this._ioTargetingService.demoAge.join('; ') +
          (this.unknownAge ? '; True;' : '; False;');

    const incomeMin = this.householdIncome[this.minIncomeValue];
    const incomeMax = this.householdIncome[this.maxIncomeValue];
    const mappedIncomeMin = this.incomeMappings[incomeMin];
    const mappedIncomeMax = this.incomeMappings[incomeMax];
    this._ioTargetingService.demoHouseholdIncome = [
      mappedIncomeMin,
      mappedIncomeMax,
    ]
    const incomeFormatted =
      this.minIncomeValue === 0 &&
      this.maxIncomeValue === this.householdIncome.length - 1 &&
      this.unknownHouseholdIncome
        ? `${this.incomeMappings['Top 10%']}; ${this.incomeMappings['Lower 50%']}; True;`
        : this._ioTargetingService.demoHouseholdIncome.join('; ') +
          (this.unknownHouseholdIncome ? '; True;' : '; False;');
    const gendersFormatted =
      this._ioTargetingService.demoGenders.join('; ') + ';';
    const parentalStatusFormatted =
      this._ioTargetingService.demoParentalStatus.join('; ') + ';';

    this._ioTargetingService.ioTargetLevelData['Demographic Targeting Age'] =
      ageFormatted;
    this._ioTargetingService.ioTargetLevelData['Demographic Targeting Gender'] =
      gendersFormatted;
    this._ioTargetingService.ioTargetLevelData[
      'Demographic Targeting Household Income'
    ] = incomeFormatted;
    this._ioTargetingService.ioTargetLevelData[
      'Demographic Targeting Parental Status'
    ] = parentalStatusFormatted;
    const latestData = {
      'Demographic Targeting Age': ageFormatted,
      'Demographic Targeting Gender': gendersFormatted,
      'Demographic Targeting Household Income': incomeFormatted,
      'Demographic Targeting Parental Status': parentalStatusFormatted,
    };
    this.saveToServiceCount = 1;
    this.setDemoGraphicData.emit(latestData);
    this._ioTargetingService.saveOriginalTargetingData(latestData);
  }
}
