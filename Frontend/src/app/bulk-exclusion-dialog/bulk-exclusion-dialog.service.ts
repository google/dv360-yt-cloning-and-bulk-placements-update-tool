import { Injectable } from '@angular/core';
import { saveAs } from 'file-saver';

@Injectable({
  providedIn: 'root'
})

export class BulkExclusionDialogService {
  backUpData: any[] = [];

  constructor() { }


  public exportAsCsvFile(strings: string[], csvFileName: string): void {
    const csvContent = this.convertToCsv(strings);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    saveAs(blob, csvFileName + '.csv');
  }

  private convertToCsv(strings: string[]): string {
    return strings.map(str => `"${str}"`).join(',');
  }
}
