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

import { Component, OnInit } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Dv360DashboardService } from '../dv360-dashboard/dv360-dashboard.service';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Dv360CloneExistingService } from './dv360-clone-existing.service';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelect, MatSelectModule } from '@angular/material/select';
import {
  MatDatepicker,
  MatDatepickerModule,
} from '@angular/material/datepicker';
import { MatIcon } from '@angular/material/icon';
import { MatDatepickerToggle } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MainScreenService } from '../main-screen/main-screen.service';
import { MatDialog } from '@angular/material/dialog';
import { CloneExistingReportComponent } from './clone-existing-report/clone-existing-report.component';
import { CurrencySymbolPipe } from '../common-modules/currency-symbol.pipe';


interface Campaign {
  campaignId: number;
  displayName: string;
}


@Component({
  selector: 'app-dv360-clone-existing',
  standalone: true,
  imports: [
    CurrencySymbolPipe,
    ReactiveFormsModule,
    FormsModule,
    MatNativeDateModule,
    ToastrModule,
    MatSlideToggleModule,
    MatDatepickerToggle,
    CommonModule,
    MatProgressSpinner,
    MatDatepicker,
    MatIcon,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSelect,
    MatAutocompleteModule,
    RouterModule
  ],
  templateUrl: './dv360-clone-existing.component.html',
  styleUrl: './dv360-clone-existing.component.scss',
})
export class Dv360CloneExistingComponent implements OnInit {
  campaigns = [];
  campaignForm: FormGroup;
  loadedCampaigns: any;
  isFrequencyCapLimited = false;
  advertiserName: any;
  partnerName: any;
  partnerId: string = '';
  emailId: string = '';
  advertiserId: number;
  currencyCode: string = '';
  timezone: string = '';
  selectedCampaignId: any;
  newCampaignId: any;
  campaignListFlag: boolean = false;
  populateFlag: boolean = false;
  showForm: boolean = false;
  formValid = false;
  frequencyCapFlag = false;
  utcOnboardingPage: string = '';
  isHours = false;
  isDays = false;
  isWeeks = false;
  isMonths = false;
  isLifetime = false;
  units: any = [];
  showKpiAmountMicros = false;
  newCampaignName: any;
  showSuccessMessage = false;
  disableSubmit = false;
  loading = false;
  constructor(
    private fb: FormBuilder,
    private toastr: ToastrService,
    private router: Router,
    private _dv360DashboardService: Dv360DashboardService,
    private _dv360CloneExistingService: Dv360CloneExistingService,
    private snackBar: MatSnackBar,
    public dialog: MatDialog,
    private mainscreenservice: MainScreenService
  ) { }


  ngOnInit(): void {
    this.advertiserId = Number(history.state.advertiserId);
    this.emailId = history.state.email;
    this.advertiserName = history.state.advertiserName;
    this.partnerName = history.state.partnerName;
    this.partnerId = history.state.partnerId;
    this.currencyCode = history.state.currencyCode;
    this.timezone = history.state.timezone;
    this.loadedCampaigns = history.state.loadedCampaigns;
    this.selectedCampaignId = history.state.cId;
    this.onNextClick(history.state.cId);
    this.mainscreenservice.app_header$.next('DV360 Youtube Ads Setup')
    this.utcOnboardingPage = history.state.utcOnboardingPage;
    this.campaignForm = this.fb.group({
      budget: ['', Validators.min(0)],
      campaignGoal: ['', Validators.required],
      displayName: ['', Validators.required],
      endDate: [],
      startDate: ['', [Validators.required, this.startDateValidator]],
      entityStatus: ['', Validators.required],
      performanceGoal: ['', Validators.required],
      performanceGoalAmountMicros: [''],
      performanceGoalPercentageMicros: ['', Validators.required],
      frequencyCap: [false],
      maxImpressions: ['', Validators.min(0), this.frequencyCapFlag ? Validators.required : []],
      timeUnitCount: [''],
      timeUnit: [''],
    });


    this.markFormGroupTouched(this.campaignForm);


    const startDateControl = this.campaignForm.get('startDate');
    const endDateControl = this.campaignForm.get('endDate');
    if (endDateControl && startDateControl) {
      endDateControl.setValidators([this.endDateValidator(startDateControl)]);
      startDateControl.setValidators([this.startDateValidator(endDateControl)]);
      endDateControl.updateValueAndValidity();


      startDateControl.valueChanges.subscribe(() => {
        endDateControl.updateValueAndValidity({ emitEvent: false });
      });

      endDateControl.valueChanges.subscribe(() => {
        startDateControl.updateValueAndValidity({ emitEvent: false });
      });
    }


    this.loadCampaigns();
  }


  markFormGroupTouched(formGroup: FormGroup) {
    Object.keys(formGroup.controls).forEach(key => {
      const control = formGroup.get(key);
      if (control instanceof FormControl) {
        control.markAsTouched();
      } else if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
      }
    });
  }

  startDateValidator(endDateControl: AbstractControl): ValidatorFn | null {
    return (control: AbstractControl): ValidationErrors | null => {
      if (!control.value || !endDateControl.value) {
        const currentDate = new Date();
        currentDate.setHours(5, 30, 0, 0);
        const startDate = new Date(control.value);
        startDate.setHours(5, 30, 0, 0);
        if (startDate < currentDate) {
          return { startDateInvalid: true };
        }
        return null;
      }

      const currentDate = new Date();
      currentDate.setHours(5, 30, 0, 0);
      const startDate = new Date(control.value);
      startDate.setHours(5, 30, 0, 0);
      const endDate = new Date(endDateControl.value)
      endDate.setHours(5, 30, 0, 0);
      if (startDate == null || endDate == null) {
        return null;
      }
      if (startDate < currentDate) {
        return { startDateInvalid: true };
      }

      if (endDate && startDate > endDate) {
        return { startAfterEnd: true };
      }


      const endDateErrors = endDateControl.errors || {};
      if (endDateErrors['endBeforeStart']) {
        const { endBeforeStart, ...otherErrors } = endDateErrors;
        endDateControl.setErrors(Object.keys(otherErrors).length ? otherErrors : null);
      }

      return null;
    }
  }

  endDateValidator(startDateControl: AbstractControl): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      if (!control.value || !startDateControl.value) {
        return null;
      }
      const currentDate = new Date();
      currentDate.setHours(5, 30, 0, 0);


      const startDate = new Date(startDateControl.value);
      startDate.setHours(5, 30, 0, 0);
      const endDate = new Date(control.value);
      endDate.setHours(5, 30, 0, 0);
      if (startDate == null || endDate == null) {
        return null
      }
      if (startDate && endDate < startDate) {
        return { endBeforeStart: true };
      }

      const startDateErrors = startDateControl.errors || {};
      if (startDateErrors['startAfterEnd']) {
        const { startAfterEnd, ...otherErrors } = startDateErrors;
        startDateControl.setErrors(Object.keys(otherErrors).length ? otherErrors : null);
      }
      return null;
    };
  }

  displayFn(campaign?: Campaign): string | undefined {
    return campaign ? campaign.displayName : undefined;
  }

  loadCampaigns(): void {
    this.campaignListFlag = true;
    this.campaigns = this.loadedCampaigns;
    this.campaignListFlag = false;
  }

  onNextClick(campaignId: string): void {
    this.populateFlag = true;
    this._dv360DashboardService
      .getCampaignDetails(this.advertiserId, campaignId, this.emailId)
      .subscribe(
        (campaign: any) => {
          this.populateForm(campaign);
          this.populateFlag = false;
          this.showForm = true;
          this.showSuccessMessage = false;
        },
        (error: any) => {
          console.error('Error fetching campaign:', error);
        }
      );
  }

  restrictPositiveIntegerInput(event: KeyboardEvent): void {

    if (this.campaignForm.value.performanceGoal == 'Viewability') {
      if (event.key === '.') {
        event.preventDefault();
      }
    }
    const allowedKeys = [
      'Backspace',
      'ArrowLeft',
      'ArrowRight',
      'Tab',
      'Delete',
      '.'
    ];
    if (
      allowedKeys.includes(event.key) ||
      (event.key >= '0' && event.key <= '9')
    ) {
      return;
    } else {
      event.preventDefault();
    }
  }


  handlePaste(event: ClipboardEvent, controlName: string): void {
    const clipboardData = event.clipboardData?.getData('text');
    if (clipboardData) {
      const parsedValue = parseInt(clipboardData, 10);
      if (!isNaN(parsedValue) && parsedValue > 0) {
        this.campaignForm.get(controlName)?.setValue(parsedValue);
      }
      event.preventDefault();
    }
  }

  populateForm(data: any): void {
    if (
      data.performanceGoal == 'CPM' ||
      data.performanceGoal == 'CPC'
    ) {
      this.showKpiAmountMicros = true;
    }
    this.setValidator();
    const startDateRaw = !data.startDate ? data.startDate : new Date(data.startDate);
    startDateRaw.setHours(5, 30, 0, 0);
    const endDateRaw = !data.endDate ? data.endDate : new Date(data.endDate);

    !endDateRaw || endDateRaw.setHours(5, 30, 0, 0);
    this.campaignForm.patchValue({
      budget: data.budget,
      campaignGoal: data.campaignGoal === 'CAMPAIGN_GOAL_TYPE_BRAND_AWARENESS'
        ? data.campaignGoal
        : null,
      displayName: data.displayName,
      endDate: !endDateRaw ? data.endDate : endDateRaw.toISOString().split('T')[0],
      startDate: startDateRaw.toISOString().split('T')[0],
      entityStatus: data.entityStatus,
      performanceGoal: data.performanceGoal === 'CPM' || data.performanceGoal === 'CPC' || data.performanceGoal === 'CTR' || data.performanceGoal === 'Viewability' ? data.performanceGoal
        : null,
      performanceGoalAmountMicros: data.performanceGoalAmountMicros,
      performanceGoalPercentageMicros: data.performanceGoalPercentageMicros,
    });
    this.onFrequencyUnitTypeChange(data.frequencyCap.timeUnit);
    if (!('timeUnitCount' in data.frequencyCap)) {
      this.frequencyCapFlag = false;
      this.campaignForm.patchValue({
        maxImpressions: '',
        timeUnitCount: '',
        timeUnit: '',
      });
    } else if ('timeUnitCount' in data.frequencyCap) {
      this.frequencyCapFlag = true;
      this.campaignForm.patchValue({
        maxImpressions: data.frequencyCap.maxImpressions,
        timeUnitCount: data.frequencyCap.timeUnitCount.toString(),
        timeUnit: data.frequencyCap.timeUnit,
      });
    }
  }


  formatDate(date: any): any {
    const [month, day, year] = date.split('/');
    return new Date(`${year}-${month}-${day}`);
  }


  setValidator() {
    if (this.showKpiAmountMicros) {
      this.campaignForm.controls['performanceGoalAmountMicros'].setValidators(Validators.required);

      this.campaignForm.controls['performanceGoalAmountMicros'].updateValueAndValidity();
      this.campaignForm.controls['performanceGoalPercentageMicros'].clearValidators();
      this.campaignForm.controls['performanceGoalPercentageMicros'].updateValueAndValidity();
    }
    else {

      this.campaignForm.controls['performanceGoalPercentageMicros'].setValidators(Validators.required);
      this.campaignForm.controls['performanceGoalPercentageMicros'].updateValueAndValidity();
      this.campaignForm.controls['performanceGoalAmountMicros'].clearValidators();
      this.campaignForm.controls['performanceGoalAmountMicros'].updateValueAndValidity();
    }
  }
  onKpiTypeChange(event: any) {
    this.campaignForm.get('performanceGoalPercentageMicros').patchValue(null);
    this.campaignForm.get('performanceGoalAmountMicros').patchValue(null);
    this.showKpiAmountMicros = ['CPM', 'CPC'].includes(event.target.value);
    this.setValidator();
  }


  onFrequencyCapToggle(event: any) {
    this.frequencyCapFlag = event.checked;
    if (this.frequencyCapFlag) {
      this.isLifetime = true;
      this.campaignForm.patchValue({
        timeUnit: 'Lifetime',
        timeUnitCount: null,
      });
      this.units = [];
    } else {
      this.campaignForm.patchValue({ timeUnitCount: this.units[0] });
      this.resetFrequencyCapFields();
    }
    const maxImpressionsControl = this.campaignForm.get('maxImpressions');
    if (this.frequencyCapFlag) {
      maxImpressionsControl?.setValidators([Validators.required]);
    } else {
      maxImpressionsControl?.clearValidators();
    }
    maxImpressionsControl?.updateValueAndValidity();
  }


  onFrequencyUnitTypeChange(interval: string) {
    this.isLifetime = interval === 'Lifetime';
    if (this.isLifetime) {
      this.units = [];
      this.campaignForm.patchValue({ timeUnitCount: null });
    } else if (interval === 'Hours') {
      this.units = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23'];
      this.campaignForm.patchValue({ timeUnitCount: this.units[0] });
    } else if (interval === 'Days') {
      this.units = ['1', '2', '3', '4', '5', '6'];
      this.campaignForm.patchValue({ timeUnitCount: this.units[0] });
    } else if (interval === 'Weeks') {
      this.units = ['1', '2', '3', '4'];
      this.campaignForm.patchValue({ timeUnitCount: this.units[0] });
    } else if (interval === 'Months') {
      this.units = ['1'];
      this.campaignForm.patchValue({ timeUnitCount: this.units[0] });
    }
  }
  private resetFrequencyCapFields() {
    this.campaignForm.patchValue({
      maxImpressions: null,
      timeUnitCount: null,
      timeUnit: null,
    });
    this.isLifetime = false;
    this.units = [];
  }


  checkCampaignNameUniqueness(): Promise<boolean> {
    const campaignName = this.campaignForm.get('displayName').value;

    return new Promise((resolve) => {
      const existingCampaign = this.loadedCampaigns.find(
        (campaign) => campaign.displayName === campaignName
      );


      if (existingCampaign) {
        this.toastr.error(
          'Please use different Campaign name.',
          'Error',
          {
            closeButton: true,
            positionClass: 'toast-bottom-right',
            timeOut: 3000,
          }
        );
        this.campaignForm.get('displayName').setValue('');
        this.campaignForm.get('displayName').setErrors({ required: true });
        resolve(false);
      } else {
        this.campaignForm.get('displayName').setErrors(null);
        resolve(true);
      }
    });
  }


  onSubmit(): void {
    const formData = this.campaignForm.value;


    const requiredFields = [
      'campaignGoal',
      'displayName',
      'startDate',
      'entityStatus',
      'performanceGoal'
    ];


    const allFieldsFilled = requiredFields.every((field) => {
      return formData[field] !== '' && formData[field] !== null;
    });


    if (!allFieldsFilled) {
      this.snackBar.open('Please fill in all required fields.', 'Close', {
        duration: 4000,
      });
      return;
    }


    if (this.frequencyCapFlag && this.isLifetime) {
      this.campaignForm.patchValue({ timeUnitCount: 1 });
    }
    const startDateString = this.campaignForm.get('startDate').value;
    const startDateFormat = new Date(startDateString);
    startDateFormat.setHours(5, 30, 0, 0);
    const startDate = startDateFormat.toISOString().split('T')[0];
    let endDate;
    if (this.campaignForm.get('endDate').value == "") {
      endDate = {}
    } else {
      endDate = new Date(this.campaignForm
        .get('endDate')
        .value).toISOString()
        .split('T')[0];
    }
    const currentDateString = new Date();
    currentDateString.setHours(5, 30, 0, 0);
    const currentDate = currentDateString.toISOString().split('T')[0];


    if (startDate < currentDate) {

      return;
    }


    if (endDate < startDate) {

      return;
    }


    this.checkCampaignNameUniqueness()
      .then((isUnique) => {
        if (!isUnique) {
          this.loading = false;
          return;
        }
        const plannedDates = {
          ...(this.campaignForm.get('endDate').value != "" ? {
            endDate: {
              day: Number(endDate.split('-')[2]),
              month: Number(endDate.split('-')[1]),
              year: Number(endDate.split('-')[0]),
            }
          } : endDate),
          startDate: {
            day: Number(startDate.split('-')[2]),
            month: Number(startDate.split('-')[1]),
            year: Number(startDate.split('-')[0]),
          },
        };
        const campaignFlight = {
          plannedSpendAmountMicros: !formData.budget ? 0 : formData.budget,
          plannedDates
        };
        const campaignGoal = {
          campaignGoalType: formData.campaignGoal,
          performanceGoal: {
            performanceGoalType: formData.performanceGoal,
            ...(this.showKpiAmountMicros
              ? {
                performanceGoalAmountMicros: !formData.performanceGoalAmountMicros ? 0 : formData.performanceGoalAmountMicros,
              }
              : {
                performanceGoalPercentageMicros: !formData.performanceGoalPercentageMicros ? 0 : formData.performanceGoalPercentageMicros,
              }),
          },
        };
        const frequencyCap = this.frequencyCapFlag
          ? {
            maxImpressions: formData.maxImpressions,
            timeUnit: formData.timeUnit,
            timeUnitCount:
              formData.timeUnit === 'Lifetime'
                ? 1
                : Number(formData.timeUnitCount),
          }
          : {
            unlimited: !this.frequencyCapFlag,
          };
        const data = {
          campaignFlight,
          displayName: formData.displayName,
          entityStatus: formData.entityStatus,
          campaignGoal,
          frequencyCap,
        };

        const dialogRef = this.dialog.open(CloneExistingReportComponent, {
          width: '50rem',
          height: '475px',
          maxWidth: 'none',
          data: {
            campData: data,
            currencyCode: this.currencyCode
          }, disableClose: true
        });
        dialogRef.afterClosed().subscribe((response) => {
          if (response?.success) {
            this.loading = true;
            this._dv360CloneExistingService
              .createCampaign(this.advertiserId, data, this.emailId)
              .subscribe(
                (response) => {
                  this.newCampaignId = response.campaignId;
                  this.newCampaignName = response.displayName;
                  this.toastr.success('Campaign Created Successfully', 'Success', {
                    closeButton: true,
                    positionClass: 'toast-bottom-right',
                    timeOut: 3000,
                  });
                  this.router.navigate(['/dv360cloneIO'], {
                    state: {
                      partnerName: this.partnerName,
                      partnerId: this.partnerId,
                      advertiserName: this.advertiserName,
                      advertiserId: this.advertiserId,
                      newCampaignId: this.newCampaignId,
                      email: this.emailId,
                      timezone: this.timezone,
                      currencyCode: this.currencyCode,
                      selectedCampaignId: this.selectedCampaignId,
                      newCampaignName: this.newCampaignName,
                      utcOnboardingPage: this.utcOnboardingPage,
                    },
                  });
                  this.showSuccessMessage = true;
                  this.loading = false;
                  this.disableSubmit = true;
                },
                (error) => {
                  this.loading = false;
                  let errorMsg = 'Failed to create campaign.';
                  if (error?.error?.message) {
                    const match = error.error.message.match(/"([^"]*Campaign name already exists[^"]*)"/i);
                    if (match && match[1]) {
                      errorMsg = 'Campaign name already exists for this advertiser.';
                      this.campaignForm.get('displayName')?.setErrors({ nameExists: true });
                    }
                  }
                  this.toastr.error(
                    errorMsg,
                    'Error',
                    {
                      closeButton: true,
                      positionClass: 'toast-bottom-right',
                      timeOut: 3000,
                    }
                  );
                }
              );
          }
        });
      })

  }
}