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


import { Component, Inject, Input } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
@Component({
  selector: 'app-budget-selection-dialog',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './budget-selection-dialog.component.html',
  styleUrl: './budget-selection-dialog.component.scss'
})
export class BudgetSelectionDialogComponent {
  accountBudget: any;
  @Input() accountBudgetVal: any;
  columnSequence = ["Budget Name", "Total Budget", "Budget spent", "Remaining Budget"]
  constructor(public matDialogRef: MatDialogRef<BudgetSelectionDialogComponent>,
    @Inject(MAT_DIALOG_DATA) private data: any){}
    ngOnInit(){
      this.accountBudget = this.data.accountBudget;
    }
    onNoClick() {
      this.matDialogRef.close();
    }
}

