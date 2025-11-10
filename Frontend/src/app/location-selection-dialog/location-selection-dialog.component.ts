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

import { Component, ElementRef, EventEmitter, Inject, Input, NgZone, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatInputModule } from '@angular/material/input';
import { GoogleMapsModule } from '@angular/google-maps';
import { MatFormFieldModule } from '@angular/material/form-field';
import { ChangeDetectorRef } from '@angular/core';
import { MatList } from '@angular/material/list';
import { MatListItem } from '@angular/material/list';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatIcon } from '@angular/material/icon';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { LocationSelectionDialogService } from './location-selection-dialog.service';
@Component({
  selector: 'app-location-selection-dialog',
  standalone: true,
  imports: [CommonModule, MatButton, FormsModule, MatList, MatIcon, MatProgressSpinner, MatInputModule, MatListItem, GoogleMapsModule, MatFormFieldModule],
  templateUrl: './location-selection-dialog.component.html',
  styleUrl: './location-selection-dialog.component.scss'
})
export class LocationSelectionDialogComponent {
  @ViewChild('searchInput', { static: true })
  searchInputRef!: ElementRef<HTMLInputElement>;
  @Input() index: any;
  textareaValue: string = '';
  textareaValueList: string[] = [];
  backUpTextAreaValList: string[] = [];
  uniqureInputData: string[] = []
  firstCount: number = 0;
  secondCount: number = 0;
  selectedLocations: string[] = [];
  suggestions: any[] = [];
  errorMessage: string;
  dispSpinner: boolean;
  indexValue: any;
  calledFrom: string = ''
  constructor(public matDialogRef: MatDialogRef<LocationSelectionDialogComponent>, @Inject(MAT_DIALOG_DATA) private data: any, private _LocationSelectionDialogService: LocationSelectionDialogService) { }


  ngOnInit() {
    this.calledFrom = this.data.calledFrom;
    this.indexValue = this.data.indexVal;
    if (this._LocationSelectionDialogService.backUpLocationsData != undefined) {
      for (let a of this._LocationSelectionDialogService.backUpLocationsData) {
        if (a && this.indexValue == this._LocationSelectionDialogService.backUpLocationsData.indexOf(a) && this.calledFrom == a['calledFrom']) {
          this.textareaValue = '';
          this.selectedLocations = [];
          this.dispSpinner = false;
          this.textareaValueList = this.selectedLocations;
        }
      }
    }
  }


  async initializeAutocomplete(input) {
    return new Promise<void>((resolve, reject) => {
      const geocoder = new google.maps.Geocoder();
      geocoder.geocode({ address: input }, (results, status) => {
        if (status === 'OK' && results[0]) {
          const selectedPlace = results[0];

          // Extracting address components
          const addressComponents = selectedPlace.address_components;

          // Process address components to determine the type of input and format the output accordingly
          let city = '';
          let state = '';
          let country = '';
          let pincode = '';

          for (const component of addressComponents) {
            if (component.types.includes('locality')) {
              city = component.long_name;
            } else if (component.types.includes('administrative_area_level_1')) {
              state = component.long_name;
            } else if (component.types.includes('country')) {
              country = component.long_name;
            } else if (component.types.includes('postal_code')) {
              pincode = component.long_name;
            }
          }

          // Generate the formatted output based on available address components
          let formattedOutput = '';
          if (city) {
            formattedOutput = `${city}, ${state}, ${country}`;
            if (pincode) {
              formattedOutput = `${pincode}, ${state}, ${country}`;
            }
          } else if (state) {
            formattedOutput = `${state}, ${country}`;
          } else if (country) {
            formattedOutput = country;
          } else {
            resolve();
            return;
          }

          // Check if the input is already in the selected locations before adding
          const formattedInput = formattedOutput.toLowerCase(); // Ensure case-insensitive comparison
          const isDuplicate = this.selectedLocations.some(location =>
            location.toLowerCase() === formattedInput
          );

          if (!isDuplicate) {
            this.selectedLocations.push(formattedOutput);
          }
          resolve();

          // Check if all inputs have been processed to hide the spinner
          if (this.selectedLocations.length === this.uniqureInputData.length) {
            this.dispSpinner = false;
          }
        } else {
          this.errorMessage = 'Location not found';
        }
        resolve();
      });
    });
  }

  formatAddress(place: any): string {
    const addressComponents = place.address_components;
    const pincode = this.extractComponent(addressComponents, 'postal_code');
    const city = this.extractComponent(addressComponents, 'locality');
    const state = this.extractComponent(addressComponents, 'administrative_area_level_1');
    const country = this.extractComponent(addressComponents, 'country');

    let formattedAddress = '';

    if (pincode) {
      formattedAddress += `${pincode}, `;
    }

    if (city && !pincode) {
      formattedAddress += `${city}, `;
    }

    if (state) {
      formattedAddress += `${state}, `;
    }

    if (country) {
      formattedAddress += `${country}`;
    }
    return formattedAddress.trim();
  }


  extractComponent(components: any[], type: string): string {
    const component = components.find((comp) => comp.types.includes(type));
    return component ? component.long_name : '';
  }


  async getList() {
    this.dispSpinner = true;
    this.errorMessage = '';
    this.textareaValueList = this.textareaValue.split('\n').filter(location => location.trim() !== '');
    let lowerCaseArray = this.textareaValueList.map(item => item.toLowerCase());
    this.uniqureInputData = Array.from(new Set(lowerCaseArray));
    this.selectedLocations = [];
    for (let a of this.textareaValueList) {
      await this.initializeAutocomplete(a);
    }
    // Step 4: Final deduplication of formatted locations
    this.selectedLocations = this.selectedLocations.filter((location, index, self) =>
      index === self.findIndex((t) => (
        t.toLowerCase() === location.toLowerCase()
      ))
    );
    this.dispSpinner = false; // Hide spinner after processing
    if (this.errorMessage && this.selectedLocations.length === 0 && this.textareaValueList.length !== 0) {
      const errorElement = document.getElementById('error-message');
      if (errorElement) {
        errorElement.innerText = this.errorMessage;
      }
    }
  }

  resetValues() {
    this.textareaValue = '';
    this.textareaValueList = [];
    this.selectedLocations = [];
  }

  onChangeInputLocations() {
    this.resetValues();
    this.errorMessage = '';  
    const errorElement = document.getElementById('error-message');
    if (errorElement) {
      errorElement.innerText = ''; // Clear error message on UI
    }
  }

  onclickRemove(index: any) {
    this.selectedLocations.splice(index, 1);
  }

  onClickSave() {
    this.backUpTextAreaValList = this.textareaValue.split('\n');
    let backUpData = Object.assign({}, { "textAreaFields": this.backUpTextAreaValList, "selectedLocations": this.selectedLocations, "calledFrom": this.calledFrom })
    if (!this._LocationSelectionDialogService.backUpLocationsData[this.indexValue]) {
      this._LocationSelectionDialogService.backUpLocationsData[this.indexValue] = []
    }
    this.textareaValue = '';
    this._LocationSelectionDialogService.backUpLocationsData[this.indexValue] = backUpData;
    this.matDialogRef.close(this.selectedLocations)
   
  }

  onNoClick() {
    this.matDialogRef.close();
  }
}


