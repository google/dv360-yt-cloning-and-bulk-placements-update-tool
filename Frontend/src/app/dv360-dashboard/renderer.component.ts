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

import { ICellRendererAngularComp } from '@ag-grid-community/angular';
import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import {
  MatProgressSpinnerModule,
  MatSpinner,
} from '@angular/material/progress-spinner';

@Component({
  selector: 'app-report-button-renderer',
  standalone: true,
  styles: [
    'mat-spinner {height: 19px !important;width: 23px !important;padding-left: 0vh;left:-2% !important; transform:none !important}',
    '.disable {color:grey;cursor: not-allowed !important;}',
    'mat-icon {height:35px !important;line-height: 21px;font-size:14px;}',
  ],
  imports: [
    MatIconModule,
    actionRendererComponent,
    CommonModule,
    MatProgressSpinnerModule,
  ],
  template: ` <ng-container *ngIf="field == 'status'">
      <mat-icon
        *ngIf="getSatatus(params.data) == 'Active'"
        style="line-height: 41px;font-size:17px;color:#34a853"
        [title]="getSatatus(params.data)"
        >lens</mat-icon
      >
      <mat-icon    style="line-height: 41px;font-size:17px;"
        *ngIf="getSatatus(params.data) == 'Paused'"
        [title]="getSatatus(params.data)"
        >pause_circle_outline</mat-icon
      >
         <mat-icon  style="line-height: 41px;font-size:17px;"
        *ngIf="getSatatus(params.data) == 'Completed'"
        [title]="getSatatus(params.data)"
        >check_circle_outline</mat-icon
      >
    </ng-container>
    <ng-container *ngIf="field == 'action'">
      <div class="row col-md-10 al-ct" style="justify-content: center;padding-top:2px;gap:5px;">
        <mat-icon
          style="cursor:pointer;width:23%;"
          *ngIf="false"
          [ngClass]="{ disable: !params.data.loader }"
          (click)="onClick($event)"
          >edit</mat-icon
        >
        <mat-spinner
          *ngIf="params.data.loader"
          [diameter]="50"
          color="custom-spinner-color"
        ></mat-spinner>
      <div class="col-md-5">
        <button type="button" style="font-size: 14px;height: 34px;line-height: 19px;font-weight: 600;color: #1A73E8;background: #D6E3FA;" class="btn btn-primary d-flex"   title="Click Here to Navigate to Clone Campaign Page" (click)="cloneCamp($event)" [disabled]="false">
        <mat-icon class="btn-icon">filter_none</mat-icon>
        Clone </button>
        </div>
        <div class="col-md-5">
        <button type="button" [ngClass]="{'disabled-button': getSatatus(params.data) == 'Completed'}" [disabled]="getSatatus(params.data) == 'Completed'" style="font-size: 14px;height: 34px;line-height: 19px;font-weight: 600;color: #1A73E8;background: #D6E3FA; padding:1vh;" class="btn btn-primary d-flex"  [title]="getSatatus(params.data) == 'Completed' ? 'This Campaign is completed' : 'Click Here to Navigate to Add Placement Page'"
          (click)="addPlacement($event)">
          <mat-icon>add_circle_outline</mat-icon>
        Placement</button>
        </div>
      </div>
    </ng-container>`,
})
export class actionRendererComponent implements ICellRendererAngularComp {
  params: any;
  field: string;
  agInit(params: any): void {
    this.params = params;
    this.field = params.colDef.field;
  }
  refresh(params: any): boolean {
    return false;
  }
  onClick($event) {
    return;
    if (this.params.onClick instanceof Function) {
      const params = {
        event: { rowval: $event },
        rowData: this.params.node.data,
      };
      if (!params.rowData.loader) this.params.onClick(params);
    }
  }
  cloneCamp(event) {
    if (this.params.onClick instanceof Function) {
      const params = {
        event: { rowval: event },
        rowData: this.params.node.data,
      };
      this.params.cloneCamp(params);
    }
  }
  addPlacement(event) {
    if (this.params.onClick instanceof Function) {
      const params = {
        event: { rowval: event },
        rowData: this.params.node.data,
      };
      this.params.addPlacement(params);
    }
  }
  getSatatus(rowData:any){
    console.log(rowData)
    if(rowData.entityStatus == 'Paused')
      return rowData.entityStatus
    else{
      if(rowData.entityStatus == 'Active')
      {
        if(rowData.endDate)
        {
          if(new Date(rowData.endDate) < new Date())
            return 'Completed'
          else 
          return 'Active'
        }
        else 
        return 'Active'
      }
      else if(rowData.entityStatus == 'Completed'){
        return 'Completed'
      }
    }
    return '';
  }
}
