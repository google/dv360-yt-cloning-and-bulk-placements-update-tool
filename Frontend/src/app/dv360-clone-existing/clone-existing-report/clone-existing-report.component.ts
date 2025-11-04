import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { CurrencySymbolPipe } from '../../common-modules/currency-symbol.pipe';

@Component({
  selector: 'app-clone-existing-report',
  standalone: true,
  imports: [CurrencySymbolPipe,MatIconModule,CommonModule],
  templateUrl: './clone-existing-report.component.html',
  styleUrl: './clone-existing-report.component.scss'
})
export class CloneExistingReportComponent {
  displayData:any = {}
  currencyCode:any;
constructor(public matDialogRef: MatDialogRef<CloneExistingReportComponent>,
  @Inject(MAT_DIALOG_DATA) private data: any){
    
  }
  ngOnInit() {
    this.currencyCode = this.data.currencyCode;
this.displayData = this.data.campData;
  }

  cancel() {
    this.matDialogRef.close();
  }
  submit()
  {
    this.matDialogRef.close({success:true});
  }
}
