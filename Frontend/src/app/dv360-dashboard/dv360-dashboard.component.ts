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

import { Component } from '@angular/core';
import { Dv360DashboardService } from './dv360-dashboard.service';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatButtonModule } from '@angular/material/button';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatPaginatorModule } from '@angular/material/paginator';
import { ClientSideRowModelModule } from '@ag-grid-community/client-side-row-model';
import { AgGridAngular } from '@ag-grid-community/angular';
ModuleRegistry.registerModules([ClientSideRowModelModule]);

import {
  GridApi,
  GridReadyEvent,
  ModuleRegistry,
} from '@ag-grid-community/core';
import { actionRendererComponent } from './renderer.component';
import { ToastrService } from 'ngx-toastr';
import { MainScreenService } from '../main-screen/main-screen.service';
@Component({
  selector: 'app-dv360-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    AgGridAngular,
    MatIconModule,
    MatProgressSpinner,
    MatButtonModule,
    ReactiveFormsModule,
    MatPaginatorModule,
  ],
  templateUrl: './dv360-dashboard.component.html',
  styleUrl: './dv360-dashboard.component.scss',
})
export class Dv360DashboardComponent {
  private gridApi!: GridApi;
  advertiserId: number;
  rowData = [];
  loadCheck = false;
  loadedCampaigns: any;
  campaignDetailsFlag: boolean = false;
  advertiserName: string = '';
  partnerName: string = '';
  currencyCode: string = '';
  timezone: string = '';
  partnerId: string = '';
  emailId: string = '';
  isModalOpen = false;
  campaigns = [];
  campaignForm: FormGroup;
  showModal = false;
  columnDefs = [
    {
      field: 'campaignId',
      headerName: 'Campaign Id',
      resizable: true,
      width: 200,
      cellStyle: { textAlign: 'center' },
      floatingFilter: false,
      sortable: true,
    },
    {
      field: 'displayName',
      headerName: 'Campaign Name',
      resizable: true,
      floatingFilter: false,
      width: 640,
      cellStyle: { textAlign: 'center' },
      sortable: true,
    },
    {
      field: 'status',
      headerName: 'Status',
      suppressSizeToFit: true,
      resizable: true,
      width: 200,
      cellStyle: { textAlign: 'center' },
      cellRenderer: actionRendererComponent,
      sortable: false,
    },
    {
      field: 'action',
      headerName: 'Action',
      suppressSizeToFit: true,
      resizable: false,
      width: 290,
      cellRenderer: actionRendererComponent,
      cellRendererParams: {
        onClick: this.openEditModal.bind(this),
        cloneCamp: this.navigateToCloneExisting.bind(this),
        addPlacement:this.navigateToAddPlacement.bind(this)
      },
      sortable: false,
    },
  ];
  isFrequencyCapLimited = false;
  campaignData = [];
  searchOption: string = '';
  utcOnboardingPage: string = '';

  constructor(
    private _dv360DashboardService: Dv360DashboardService,
    private toastr: ToastrService,
    private _activatedRoute: ActivatedRoute,
    private router: Router,
    private fb: FormBuilder,
    private mainscreenservice:MainScreenService
  ) {}
  onGridReady(params: GridReadyEvent) {
    this.gridApi = params.api;
    this.gridApi.sizeColumnsToFit();
    window.onresize = () => {
      this.gridApi.sizeColumnsToFit();
    };
  }

  ngOnInit(): void {
    this.emailId = history.state.id || history.state.emailId || '';
    if (!this.emailId) {
      console.error('Email ID is missing in the state.');
    }
    this.advertiserId = Number(history.state.advertiserId);
    this.advertiserName = history.state.advertiserName;
    this.partnerName = history.state.partnerName;
    this.currencyCode = history.state.currencyCode;
    this.timezone = history.state.timezone;
    this.partnerId = history.state.partnerId;
    this.utcOnboardingPage = history.state.utcOnboardingPage;
    this.campaignDetailsFlag = false;
    this._dv360DashboardService
      .fetchCampaignList(this.advertiserId, this.partnerId, this.emailId)
      .subscribe((response) => {
        this.loadedCampaigns = response;
        this.rowData = response;
        this.campaignDetailsFlag = true;
      });

    this.campaignForm = this.fb.group({
      budget: ['', Validators.nullValidator],
      campaignGoal: ['', Validators.required],
      displayName: ['', Validators.required],
      endDate: ['', Validators.nullValidator],
      startDate: ['', Validators.required],
      entityStatus: ['', Validators.required],
      performanceGoal: ['', Validators.required],
      frequencyCap: [true],
      maxImpressions: [{ value: '', disabled: true }, Validators.required],
      timeUnitCount: [{ value: '', disabled: true }, Validators.required],
      timeUnit: [{ value: '', disabled: true }, Validators.required],
    });
    this.mainscreenservice.app_header$.next('DV360-Youtube Ads Setup');
  }

  onFilterTextBoxChanged() {
    this.gridApi.setGridOption(
      'quickFilterText',
      (document.getElementById('filter-text-box') as HTMLInputElement).value
    );
  }

  openModal() {
    this.isModalOpen = true;
  }

  closeModal() {
    this.isModalOpen = false;
  }

  navigateToNewCampaign() {
    this.router.navigate(['/dv360newCampaign'], {
      state: {
        partnerName: this.partnerName,
        advertiserName: this.advertiserName,
      },
    });
    this.closeModal();
  }
  navigateToCloneExisting(event) {
    this.router.navigate(['/dv360cloneCampaign'], {
      state: {
        partnerName: this.partnerName,
        partnerId: this.partnerId,
        advertiserId: this.advertiserId,
        advertiserName: this.advertiserName,
        currencyCode: this.currencyCode,
        email: this.emailId,
        loadedCampaigns: this.loadedCampaigns,
        timezone: this.timezone,
        utcOnboardingPage: this.utcOnboardingPage,
        cId: event.rowData.campaignId
      },
    });
    this.closeModal();
  }

  navigateToAddPlacement(event){
    const timestamp_start = new Date().toISOString().replace('T', ' ').substring(0, 19);
    this.router.navigate(['/dv360addPlacement'], {
      state: {
        partnerName: this.partnerName,
        partnerId: this.partnerId,
        advertiserId: this.advertiserId,
        advertiserName: this.advertiserName,
        email: this.emailId,
        cId: event.rowData.campaignId,
        cName: event.rowData.displayName,
        timestamp_start
      },
    });
  }

  openEditModal(event: any): void {
    this.toastr.clear();
    if (this.loadCheck) {
      this.toastr.error(
        'Current Operation is in Progress Please Wait !!',
        'Error',
        {
          closeButton: true,
          positionClass: 'toast-bottom-right',
          timeOut: 3000,
        }
      );
      return;
    }
    this.loadCheck = event.rowData['loader'] = true;
    this._dv360DashboardService
      .getCampaignDetails(
        this.advertiserId,
        event.rowData.campaignId,
        this.emailId
      )
      .subscribe(
        (campaign: any) => {
          event.rowData['loader'] = false;
          this.populateForm(campaign);
          this.showModal = true;
          this.loadCheck = false;
        },
        (error: any) => {
          console.error('Error fetching campaign:', error);
        }
      );
  }

  closeEditModal(): void {
    this.showModal = false;
  }

  onFrequencyCapToggle(): void {
    this.isFrequencyCapLimited = this.campaignForm.get('frequencyCap')!.value;
    if (this.isFrequencyCapLimited) {
      this.campaignForm.get('maxImpressions')!.enable();
      this.campaignForm.get('timeUnitCount')!.enable();
      this.campaignForm.get('timeUnit')!.enable();
    } else {
      this.campaignForm.get('maxImpressions')!.disable();
      this.campaignForm.get('timeUnitCount')!.disable();
      this.campaignForm.get('timeUnit')!.disable();
    }
  }

  populateForm(data: any): void {
    this.campaignForm.patchValue({
      budget: data.budget,
      campaignGoal: data.campaignGoal,
      displayName: data.displayName,
      endDate: this.formatDate(data.endDate),
      startDate: this.formatDate(data.startDate),
      performanceGoal: data.performanceGoal,
      frequencyCap: !!data.frequencyCap.maxImpressions,
      maxImpressions: {
        value: data.frequencyCap.maxImpressions,
        disabled: !data.frequencyCap.maxImpressions,
      },
      timeUnitCount: {
        value: data.frequencyCap.timeUnitCount,
        disabled: !data.frequencyCap.timeUnitCount,
      },
      timeUnit: {
        value: data.frequencyCap.timeUnit,
        disabled: !data.frequencyCap.timeUnit,
      },
    });

    if (data.frequencyCap.maxImpressions) {
      this.campaignForm.get('maxImpressions').enable();
      this.campaignForm.get('timeUnitCount').enable();
      this.campaignForm.get('timeUnit').enable();
    }
  }

  formatDate(date: string): string {
    const [month, day, year] = date.split('/');
    return `${year}-${month}-${day}`;
  }

  saveChanges(): void {
    if (this.campaignForm.valid) {
      const updatedCampaign = this.campaignForm.value;
      this.closeEditModal();
    }
  }
  redirectToOnboardPage() {
    this.router.navigate(['/dv360Onboard'], {
      state: { id: this.emailId }
    });
  }
}
