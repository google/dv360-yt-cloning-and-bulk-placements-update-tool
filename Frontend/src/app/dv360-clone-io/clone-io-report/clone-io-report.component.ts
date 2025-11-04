import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { CloneExistingReportComponent } from '../../dv360-clone-existing/clone-existing-report/clone-existing-report.component';
import { CurrencySymbolPipe } from '../../common-modules/currency-symbol.pipe';

@Component({
  selector: 'app-clone-io-report',
  standalone: true,
  imports: [CurrencySymbolPipe,MatIconModule, CommonModule],
  templateUrl: './clone-io-report.component.html',
  styleUrl: './clone-io-report.component.scss',
})
export class CloneIoReportComponent {
  displayData: any = {};
  currencyCode :any;
  constructor(
    public matDialogRef: MatDialogRef<CloneExistingReportComponent>,
    @Inject(MAT_DIALOG_DATA) private data: any
  ) {}

  ngOnInit() {
    this.currencyCode = this.data.currencyCode,
    this.displayData = this.data.campIoData;
  }

  cancel() {
    this.matDialogRef.close();
  }
  submit() {
    this.matDialogRef.close({ success: true });
  }
}
