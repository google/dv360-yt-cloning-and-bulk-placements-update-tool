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
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatList } from '@angular/material/list';
import { MatListItem } from '@angular/material/list';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatIcon } from '@angular/material/icon';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { BulkExclusionDialogService } from './bulk-exclusion-dialog.service';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
@Component({
  selector: 'app-bulk-exclusion-dialog',
  standalone: true,
  imports: [CommonModule, MatButton, FormsModule, MatList, MatTooltipModule, MatIcon, MatIconModule, MatProgressSpinner, MatInputModule, MatListItem, MatFormFieldModule],
  templateUrl: './bulk-exclusion-dialog.component.html',
  styleUrl: './bulk-exclusion-dialog.component.scss'
})
export class BulkExclusionDialogComponent {
  textareaValue: string = '';
  textareaValueList: string[] = [];
  uniqureInputData: string[] = [];
  categories: any[] = [];
  idSelected: any[] = [];
  isValidateSelected: boolean = false;
  targetOptionSelected: string = '';
  valuesToExclude: any[] = [];
  inclusionValues: any[] = [];
  isduplicatePresent: boolean = false;
  duplaicateValues: string[] = [];
  validInputs: string[] = [];
  invalidInputs: string[] = [];
  constructor(public matDialogRef: MatDialogRef<BulkExclusionDialogComponent>, @Inject(MAT_DIALOG_DATA) private data: any, private _bulkExService: BulkExclusionDialogService) { }
  ngOnInit() {
    this.categories = this.data.dataOfOptionSelected
    this.targetOptionSelected = this.data.optionSelected
    this.valuesToExclude = this.data.exclusionData
    if (this._bulkExService.backUpData && this._bulkExService.backUpData[this.data.panelIndexVal] && this._bulkExService.backUpData[this.data.panelIndexVal][this.data.tableIndexVal]) {
      for (let a of this._bulkExService.backUpData[this.data.panelIndexVal][this.data.tableIndexVal]) {
        if (a && Object.keys(a) && Object.keys(a)[0] == this.targetOptionSelected) {
          this.textareaValue = (a[this.targetOptionSelected].textAreaVal).join('\n')
        }
      }
    }
    //Extract the category path of the ids selected in inclusion, so that it can be used to 
    //check on the duplicate text box values
    if (this.data.inclusionValues && this.data.inclusionValues.length > 0) {
      this.inclusionValues = []
      for (let a of this.categories) {
        for (let value of this.data.inclusionValues) {
          if (a['Category ID'] == value) {
            this.inclusionValues.push(a['Category path'])
          }
        }
      }
    }
  }
  onNoClick() {
    this.matDialogRef.close();
  }
  //Get the list of category id selected for the corresponding input entered in the text area
  getList() {
    this.idSelected = [];
    this.textareaValueList = this.textareaValue.split('\n').filter(value => value.trim() !== '');
    let lowerCaseArray = this.textareaValueList.map(item => item.toLowerCase());
    this.uniqureInputData = Array.from(new Set(lowerCaseArray));
    for (let a of this.uniqureInputData) {
      for (let category of this.categories) {
        if (a.toLowerCase() == (category['Category path']).toLowerCase()) {
          if (this.valuesToExclude && !this.valuesToExclude.includes(category['Category ID'])) {
            this.idSelected.push(category['Category ID'])
          }
        }
      }
    }
    let outputData = { type: this.targetOptionSelected, idSelected: this.idSelected, textAreaVal: this.textareaValueList }
    if (!this._bulkExService.backUpData[this.data.panelIndexVal]) {
      this._bulkExService.backUpData[this.data.panelIndexVal] = []
    }
    if (!this._bulkExService.backUpData[this.data.panelIndexVal][this.data.tableIndexVal]) {
      this._bulkExService.backUpData[this.data.panelIndexVal][this.data.tableIndexVal] = []
    }
    if (this._bulkExService.backUpData[this.data.panelIndexVal][this.data.tableIndexVal].length > 0) {
      for (let a of this._bulkExService.backUpData[this.data.panelIndexVal][this.data.tableIndexVal]) {
        if (a && a[this.targetOptionSelected]) {
          this._bulkExService.backUpData[this.data.panelIndexVal][this.data.tableIndexVal].splice(this._bulkExService.backUpData[this.data.panelIndexVal][this.data.tableIndexVal].indexOf(a), 1)
        }
      }
    }
    this._bulkExService.backUpData[this.data.panelIndexVal][this.data.tableIndexVal].push({ [this.targetOptionSelected]: outputData });
    this.matDialogRef.close({ bulkData: outputData })
  }
  onClickValidate() {
    let categoryPathList = [];
    for (let a of this.categories) {
      categoryPathList.push(a['Category path'])
    }
    let inputList = this.textareaValue.split('\n').filter(value => value.trim() !== '');
    this.invalidInputs = inputList.filter(item => !categoryPathList.includes(item))
    this.isValidateSelected = true;
  }
  downloadInvalidInputs() {
    this._bulkExService.exportAsCsvFile(this.invalidInputs, 'Invalid Inputs '.concat(this.targetOptionSelected));
  }
  onChangeInputLocations() {
    this.textareaValueList = []
    this.textareaValue = ''
    this.isValidateSelected = false;
  }


  //To check for any duplicate data entered, ie, the data added inside either inclusion mat list or the inclusion bulk upload, is not allowed to enter in the text area of exclusion bulk upload.
  onKeyUp(x) {
    if (this.inclusionValues && this.inclusionValues.length > 0) {
      if (x && x.target) {
        let bulkTextAreaList: string[] = [];
        if (typeof x.target.value === 'string') {
          bulkTextAreaList = x.target.value.split('\n').map(item => item.trim());
        }
        this.isduplicatePresent = false;
        this.duplaicateValues = [];
        for (let value of bulkTextAreaList) {
          if (this.inclusionValues.includes(value)) {
            this.isduplicatePresent = true;
            this.duplaicateValues.push(value);
          }
        }
      }
    }
  }
}
