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

import { Component, Input, OnInit } from '@angular/core';
import { Dv360IoTargetService } from '../dv360-io-targetting.service';
import { MatCheckbox } from '@angular/material/checkbox';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatLabel } from '@angular/material/form-field';
import { ToastrService } from 'ngx-toastr';
import { MatIcon } from '@angular/material/icon';

@Component({
  selector: 'app-dv360-brand-safety',
  standalone: true,
  imports: [CommonModule, MatCheckbox, MatLabel, FormsModule,MatIcon],
  templateUrl: './dv360-brand-safety.component.html',
  styleUrl: './dv360-brand-safety.component.scss',
})
export class Dv360BrandSafetyComponent implements OnInit {
  @Input() ioTargetBrandSafety;
  brandSafetySenSet: any;
  digitalContentBoolean=false;
  sensitiveCategoriesBoolean=false;

  digitalContentLabels = [
    { label: 'DL-G: General audiences', code: 'G', checked: false },
    {
      label: 'DL-PG: Audiences with parental guidance',
      code: 'PG',
      checked: false,
    },
    { label: 'DL-T: Teens and older audiences', code: 'T', checked: false },
    { label: 'DL-MA: Mature audiences', code: 'MA', checked: false },
    { label: 'DL-?: Not yet labeled', code: '?', checked: false },
  ];

  sensitiveCategories = [
    { label: 'Sexual', checked: false },
    { label: 'Derogatory', checked: false },
    { label: 'Downloads & Sharing', checked: false },
    { label: 'Weapons', checked: false },
    { label: 'Gambling', checked: false },
    { label: 'Violence', checked: false },
    { label: 'Suggestive', checked: false },
    { label: 'Profanity', checked: false },
    { label: 'Alcohol', checked: false },
    { label: 'Drugs', checked: false },
    { label: 'Tobacco', checked: false },
    { label: 'Politics', checked: false },
    { label: 'Religion', checked: false },
    { label: 'Tragedy', checked: false },
    { label: 'Transportation Accidents', checked: false },
    { label: 'Shocking', checked: false },
    { label: 'Sensitive social issues', checked: false },
  ];
  private lastDigitalContentState = new Map<string, boolean>();
  private lastSensitiveCategoryState = new Map<string, boolean>()

  constructor(private _ioTargetingService: Dv360IoTargetService, private toastr: ToastrService) {}

  ngOnInit(): void {
   
      this.prefillSelectionsFromIoTargetLevelData();
 
    this.initializeLastStates();

  }

  prefillSelectionsFromIoTargetLevelData(): void {

    const digitalContentExclude = (
      this._ioTargetingService.ioTargetLevelData['Digital Content Labels - Exclude'] || ''
    )
      .split(';')
      .map((value) => value.trim())
      .filter((value) => value);
  
    this.digitalContentLabels.forEach((label) => {
      label.checked = digitalContentExclude.includes(label.code);
    });
  
  
    if (!this._ioTargetingService.ioTargetLevelData['Digital Content Labels - Exclude']) {
      this.digitalContentLabels.forEach((label) => {
        if (label.code === 'MA' || label.code === '?') {
          label.checked = true; 
        }
      });
    }
  

    const sensitiveCategoriesExclude = (
      this._ioTargetingService.ioTargetLevelData['Brand Safety Custom Settings'] || ''
    )
      .split(';')
      .map((value) => value.trim())
      .filter((value) => value);
  
    this.sensitiveCategories.forEach((category) => {
      category.checked = sensitiveCategoriesExclude.includes(category.label);
    });
  
    if (!this._ioTargetingService.ioTargetLevelData['Brand Safety Custom Settings']) {
      this.sensitiveCategories.forEach((category) => {
        category.checked = true; 
      });
    }
  }
  

  
  initializeLastStates(): void {
    this.digitalContentLabels.forEach((label) =>{
      if ((label.code === 'MA' || label.code === '?')&& !label.checked) {
        this.digitalContentBoolean=true;
      }
      this.lastDigitalContentState.set(label.code, label.checked)
  });
 
  
    this.sensitiveCategories.forEach((category) =>{
      const previousState = this.lastSensitiveCategoryState.get(category.label);
      if (!category.checked) {
        this.sensitiveCategoriesBoolean=true;
      }
      this.lastSensitiveCategoryState.set(category.label, category.checked)
  });
  }

  onSelectionChange(): void {
    this.digitalContentLabels.forEach((label) => {
      const previousState = this.lastDigitalContentState.get(label.code);
      if ((label.code === 'MA' || label.code === '?')&& !label.checked) {
        this.digitalContentBoolean=true;
      }
      this.lastDigitalContentState.set(label.code, label.checked);
    });
    if(this.digitalContentLabels[3].checked && this.digitalContentLabels[4].checked){
      this.digitalContentBoolean=false;
    }

  
    this.sensitiveCategories.forEach((category) => {
      const previousState = this.lastSensitiveCategoryState.get(category.label);
      if (previousState && !category.checked) {
        this.sensitiveCategoriesBoolean=true;
      }
      this.lastSensitiveCategoryState.set(category.label, category.checked);
    });
    if(this.sensitiveCategories.every(x=>x.checked)){
      this.sensitiveCategoriesBoolean=false;
    }
  
    this.saveSelections(); 
  }
  
  

  saveSelections(): void {
    const selectedDigitalContentLabels: string[] = [];
    const selectedSensitiveCategories: string[] = [];
  
    this.digitalContentLabels.forEach((label) => {
      if (label.checked) {
        selectedDigitalContentLabels.push(label.code);
      }
    });
  
    this.sensitiveCategories.forEach((category) => {
      if (category.checked) {
        selectedSensitiveCategories.push(category.label);
      }
    });
  
   
    this._ioTargetingService.ioTargetLevelData['Digital Content Labels - Exclude'] = 
      selectedDigitalContentLabels.length > 0
        ? selectedDigitalContentLabels.join(';').concat(';')
        : '';
  
    this._ioTargetingService.ioTargetLevelData['Brand Safety Custom Settings'] = 
      selectedSensitiveCategories.length > 0
        ? selectedSensitiveCategories.join(';').concat(';')
        : '';
  
  }
  
}