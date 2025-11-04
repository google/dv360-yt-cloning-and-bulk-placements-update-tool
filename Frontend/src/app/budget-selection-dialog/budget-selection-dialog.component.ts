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

