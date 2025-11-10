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


import { Component, Inject, OnChanges, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatIcon } from '@angular/material/icon';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { BulkExclusionDialogService } from '../../bulk-exclusion-dialog/bulk-exclusion-dialog.service';
@Component({
  selector: 'app-bulk-list-dialog',
  standalone: true,
  imports: [CommonModule, MatButton, FormsModule,ReactiveFormsModule, MatTooltipModule, MatIcon, MatIconModule],
  templateUrl: './bulk-list-dialog.component.html',
  styleUrl: './bulk-list-dialog.component.scss'
})
export class BulkListDialogComponent implements OnChanges {
  textareaValue: string = '';
  isValidateSelected = false;
  validInputs: string[] = [];
  invalidInputs: any[] = [];

  textArea = new FormControl()
  list:any[]= []
  targetOptionSelected = '';
  constructor(public matDialogRef: MatDialogRef<BulkListDialogComponent>, @Inject(MAT_DIALOG_DATA) private data: any,private _bulkExService: BulkExclusionDialogService) { }
  ngOnInit() {
    this.list = this.data.list;
  }
  onNoClick() {
    this.matDialogRef.close();
  }

  ngOnChanges(changes: SimpleChanges): void {
    this.list = this.data.list;
  }

  onKeyUp(e){
    console.log(e.target.value);
    this.textArea.patchValue(e.target.value)
  }

  onClickValidate() {
    this.invalidInputs = [];
    this.validInputs = [];
    let inputList = this.textArea.value.split('\n').filter(value => value.trim() !== '');
    this.validInputs = this.data.list.filter(item => inputList.includes(item.displayName)).map(x=> {return {label:x.name,id:x.googleAudienceId}});

    this.invalidInputs = inputList.filter(rt => !this.data.list.map(ex=>ex.displayName).includes(rt));
    console.log(this.invalidInputs);
    this.isValidateSelected = true;
  }

  downloadInvalidInputs() {
    this._bulkExService.exportAsCsvFile(this.invalidInputs, 'Invalid Inputs '.concat(this.targetOptionSelected));
  }

  update()
  {
    this.matDialogRef.close({ bulkData: this.validInputs,label:this.data.label })
  }

}
