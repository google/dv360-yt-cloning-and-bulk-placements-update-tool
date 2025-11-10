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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Dv360CloneIoService } from './dv360-clone-io.service';
import { CommonModule } from '@angular/common';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  MatDatepicker,
  MatDatepickerModule,
} from '@angular/material/datepicker';
import { MatIcon } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerToggle } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { MatTooltipModule } from '@angular/material/tooltip';
import { startWith, map, Observable, distinctUntilChanged } from 'rxjs';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { NgSelectComponent, NgSelectModule } from '@ng-select/ng-select';
import { CloneIoReportComponent } from './clone-io-report/clone-io-report.component';
import { MatDialog } from '@angular/material/dialog';
import { CurrencySymbolPipe } from '../common-modules/currency-symbol.pipe';


interface InsertionOrder {
  insertionOrderId: number;
  displayName: string;
}
function addControlError(control: AbstractControl, errorKey: string, errorValue: any): void {
  const currentErrors = control.errors || {};
  control.setErrors({ ...currentErrors, [errorKey]: errorValue });
}


@Component({
  selector: 'app-dv360-clone-io',
  standalone: true,
  imports: [
    CurrencySymbolPipe,
    ReactiveFormsModule,
    FormsModule,
    MatDatepickerToggle,
    MatTooltipModule,
    ToastrModule,
    MatSlideToggleModule,
    MatCheckbox,
    MatNativeDateModule,
    CommonModule,
    MatProgressSpinner,
    MatDatepicker,
    MatIcon,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatAutocompleteModule,
    RouterLink,
    NgSelectModule
  ],
  templateUrl: './dv360-clone-io.component.html',
  styleUrl: './dv360-clone-io.component.scss',
})


export class Dv360CloneIoComponent implements OnInit {
  insertionOrderForm: FormGroup;
  insertionOrders = [];
  filteredInsertionOrders$: Observable<any[]>;
  filterControl = new FormControl('');
  ioListFlag: boolean = false;
  advertiserId: number;
  advertiserName: string;
  partnerName: string;
  partnerId: string = '';
  emailId: string = '';
  selectedCampaignId: number;
  newCampaignId: any;
  newCampaignName: any;
  selectedIoId: any;
  newIoId: any;
  newIOName: string = '';
  populateFlag: boolean = false;
  showForm: boolean = false;
  automationTypeChecked: boolean = false;
  isFrequencyCapLimited: boolean = false;
  frequencyCapFlag = false;
  showKpiAmountMicros = false;
  isHours = false;
  isDays = false;
  isWeeks = false;
  isMonths = false;
  isLifetime = false;
  units: any = [];
  ioNameUnique = false;
  disableSubmit = false;
  timezone: string = '';
  pacingTypeOptions = [];
  utcOnboardingPage: string = '';
  insertionOrder: InsertionOrder | null = null;
  showInputField: boolean = false;
  inputValue: number | null = null;
  minValue: number = 1;            
  maxValue: number = 7;  
  stepValue: number = 1;
  isDailySpendDefault=false;  
  currencyCode :any;


  entityStatuses = [
    { name: 'Draft', value: 'Draft', disabled: false },
    { name: 'Active', value: 'Active', disabled: true },
    { name: 'Paused', value: 'Paused', disabled: true }
  ];


  pacingPeriods = [
    { name: 'Flight', value: 'Flight' },
    { name: 'Daily', value: 'Daily' }
  ];


  kpiTypes = [
    { name: 'Cost per thousand impressions (CPM)', value: 'KPI_TYPE_CPM',disabled: false },
    { name: 'Cost per click (CPC)', value: 'KPI_TYPE_CPC',disabled: false },
    { name: 'Cost per thousand viewable impressions (VCPM)', value: 'KPI_TYPE_VCPM',disabled: false },
    { name: 'Impression click-through rate (CTR)', value: 'KPI_TYPE_CTR',disabled: false },
    { name: 'Viewability %', value: 'KPI_TYPE_VIEWABILITY',disabled: false },
    { name: 'Click conversion rate (CVR)', value: 'KPI_TYPE_CLICK_CVR',disabled: false },
    { name: 'Cost per action (CPA)', value: 'KPI_TYPE_CPA',disabled: true },
    { name: 'Cost per impression audible and visible at completion (CPIAVC)', value: 'KPI_TYPE_CPIAVC',disabled: true },
    { name: 'Impression conversion rate (CVR)', value: 'KPI_TYPE_IMPRESSION_CVR',disabled: true },
    { name: 'Completion rate (Video)', value: 'KPI_TYPE_VIDEO_COMPLETION_RATE',disabled: true }
  ];


  ioObjectiveOptions = [
    { display: 'Insertion order without objective', value: 'NO_OBJECTIVE' },
    { display: 'Brand Awareness', value: 'BRAND_AWARENESS' },
    { display: 'Conversion', value: 'CONVERSION' },
    { display: 'Click', value: 'CLICK' }
  ];


  constructor(
    private fb: FormBuilder,
    private _activatedRoute: ActivatedRoute,
    private toastr: ToastrService,
    private _dv360CloneIoService: Dv360CloneIoService,
    private router: Router,
    private snackBar: MatSnackBar,
    public dialog: MatDialog,
  ) {}


  ngOnInit(): void {
    this.emailId = history.state.email;
    this.timezone = history.state.timezone;
    this.advertiserId = Number(history.state.advertiserId);
    this.utcOnboardingPage = history.state.utcOnboardingPage;
    this.advertiserName = history.state.advertiserName;
    this.partnerName = history.state.partnerName;
    this.partnerId = history.state.partnerId;
    this.currencyCode = history.state.currencyCode;
    this.selectedCampaignId = history.state.selectedCampaignId;
    this.newCampaignId = history.state.newCampaignId;
    this.newCampaignName = history.state.newCampaignName;
    this.insertionOrderForm = this.fb.group({
      displayName: ['', Validators.required],
      entityStatus: ['ENTITY_STATUS_DRAFT', Validators.required],
      optimizationObjective: ['NO_OBJECTIVE', Validators.required],
      budget: this.fb.group({
        budgetSegments: this.fb.array([this.createBudgetSegment()]),
        automationType: ['INSERTION_ORDER_AUTOMATION_TYPE_NONE'],
      }),


      pacing: this.fb.group({
        pacingType: ['', Validators.required],
        pacingPeriod: ['', Validators.required],
        dailyMaxMicros: [{ value: 0, disabled: true }, Validators.min(0)],
      }),
      kpi: this.fb.group({
        kpiType: ['', Validators.required],
        kpiAmountMicros: [0, Validators.min(0)],
        kpiPercentageMicros: [0, Validators.min(0)],
      }),
      frequencyCap: [false],
      maxImpressions: ['', Validators.min(0), this.frequencyCapFlag ? Validators.required : []],
      timeUnitCount: [''],
      timeUnit: [''],
    });
   
    this.loadInsertionOrders();
    this.markFormGroupTouched(this.insertionOrderForm);
    this.filteredInsertionOrders$ = this.filterControl.valueChanges.pipe(
      startWith(''),
      map((value) => this._filterInsertionOrder(value || ''))
    );
    this.insertionOrderForm.valueChanges.pipe(distinctUntilChanged()).subscribe(() => {
      this.insertionOrderForm.updateValueAndValidity({ emitEvent: false });
    });
  }

  private _filterInsertionOrder(value: string): any[] {
    const filterValue = typeof value === 'string' ? value.toLowerCase() : '';
    return this.insertionOrders.filter((io) =>
      io.displayName.toLowerCase().includes(filterValue) || io.insertionOrderId.toString().includes(filterValue)
    );
  }

  onIoChange(event: InsertionOrder) {
    this.selectedIoId = event.insertionOrderId;
    this.insertionOrder = event;
    this.insertionOrderForm.patchValue({displayName:event.displayName})
  }


  private  validStartDate(control: AbstractControl): {[key: string]: any} | null  {
    if(!control.parent) return null;
    const currentDate = new Date();
    currentDate.setHours(0, 0, 0, 0);
    let startDate= control.value ? new Date(control.value) : null;
    const endDateControl = control.parent?.get('endDate');
    let endDate= control['_parent']?.controls.endDate.value ? new Date(control['_parent']?.controls.endDate.value)
    : null;


    if (startDate==null || endDate==null) {
      return null;
    }
    if (startDate < currentDate) {
      return { startDateInvalid: true };
    }
 
    if (endDate && startDate > endDate) {
      return { startAfterEnd: true };
    }


    if (endDateControl && endDateControl.hasError('endBeforeStart')) {
      const { endBeforeStart, ...otherErrors } = endDateControl.errors || {};
      endDateControl.setErrors(Object.keys(otherErrors).length ? otherErrors : null);
    }
   
   
    return null;
  }
  private validEndDate(control: AbstractControl): {[key: string]: any} | null  {
    const currentDate = new Date();
    currentDate.setHours(0, 0, 0, 0);
    let startDate= control['_parent']?.controls.startDate.value
    ? new Date(control['_parent']?.controls.startDate.value)
    : null;
    const startDateControl = control.parent?.get('startDate');


    let endDate=control.value ? new Date(control.value) : null;
    if(startDate==null || endDate==null){
      return null
    }
    if (startDate && endDate < startDate) {
      return { endBeforeStart: true };
    }


    if (startDateControl && startDateControl.hasError('startAfterEnd')) {
      const { startAfterEnd, ...otherErrors } = startDateControl.errors || {};
      startDateControl.setErrors(Object.keys(otherErrors).length ? otherErrors : null);
    }


    return null;
  }

  displayFn(insertionOrder?: InsertionOrder): string | undefined {
    return insertionOrder ? `${insertionOrder.insertionOrderId} - ${insertionOrder.displayName}` : undefined;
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
  loadInsertionOrders(): void {
    this.ioListFlag = true;
    this._dv360CloneIoService
      .fetchIoList(this.advertiserId, this.selectedCampaignId, this.emailId)
      .subscribe((response: any) => {
        this.insertionOrders = response.insertionOrders;
        this.ioListFlag = false;
        this.filterControl.setValue('');
      });
  }


  onNextClick(): void {
    this.populateFlag = true;
    this._dv360CloneIoService 
      .getInsertionOrderDetails(
        this.advertiserId,
        this.selectedIoId,
        this.emailId
      )
      .subscribe(
        (insertionOrder: any) => {
          this.populateForm(insertionOrder);
          this.populateFlag = false;
          this.showForm = true;
          this.disableSubmit = false;
        },
        (error: any) => {
          console.error('Error fetching campaign:', error);
        }
      );
    this.setupValueChanges();
  }


  createBudgetSegment(): FormGroup {
    const segment=this.fb.group({
      startDate: ['', [Validators.required,this.validStartDate.bind(this)]],
      endDate: ['', [Validators.required,this.validEndDate.bind(this)]],
      budget_amount_micros: [0.1, [Validators.required,Validators.min(0.1)]],
      description: [''],
    });


    segment.get('startDate')?.valueChanges.pipe(distinctUntilChanged()).subscribe(() => {
      this.refreshValidations(segment, 'startDate');
    });
 
    segment.get('endDate')?.valueChanges.pipe(distinctUntilChanged()).subscribe(() => {
      this.refreshValidations(segment, 'endDate');
    });
 

    return segment
  }
 
  refreshValidations(segment: AbstractControl, fieldChanged: string): void {
    const formGroup = segment as FormGroup;
 
    const startDateControl = formGroup.get('startDate');
    const endDateControl = formGroup.get('endDate');
    const budgetAmountControl = formGroup.get('budget_amount_micros');


    if (fieldChanged === 'startDate') {
      startDateControl?.updateValueAndValidity({ onlySelf: true, emitEvent: false });
      endDateControl?.updateValueAndValidity({ onlySelf: true, emitEvent: false });
    } else if (fieldChanged === 'endDate') {
      endDateControl?.updateValueAndValidity({ onlySelf: true, emitEvent: false });
      startDateControl?.updateValueAndValidity({ onlySelf: true, emitEvent: false });
    } else if (fieldChanged === 'budget_amount_micros') {
      budgetAmountControl?.updateValueAndValidity({ onlySelf: true, emitEvent: false });
    }
 
    this.validateBudgetSegments();




    this.insertionOrderForm.updateValueAndValidity();
  }


  addBudgetSegment(): void {
    const budgetSegments = this.insertionOrderForm.get(
      'budget.budgetSegments'
    ) as FormArray;
    budgetSegments.push(this.createBudgetSegment());
    this.setupDynamicValidation();
  }


  removeBudgetSegment(index: number): void {
    const budgetSegments = this.insertionOrderForm.get(
      'budget.budgetSegments'
    ) as FormArray;
    budgetSegments.removeAt(index);
    this.validateBudgetSegments();
  }


  get budgetSegmentsControls(): AbstractControl[] {
    return (this.insertionOrderForm.get('budget.budgetSegments') as FormArray)
      .controls;
  }


  setupValueChanges(): void {
    this.insertionOrderForm
      .get('pacing.pacingPeriod')
      .valueChanges.subscribe((value) => {
        const pacingTypeControl =
          this.insertionOrderForm.get('pacing.pacingType');
        const dailyMaxMicrosControl = this.insertionOrderForm.get(
          'pacing.dailyMaxMicros'
        );
        if (value === 'Daily') {
          pacingTypeControl.setValidators([Validators.required]);
          pacingTypeControl.updateValueAndValidity();
          this.pacingTypeOptions = ['ASAP','Even'];
          this.insertionOrderForm.get('pacing.pacingType').patchValue('ASAP')
          dailyMaxMicrosControl.enable();
          this.isDailySpendDefault=true;
          dailyMaxMicrosControl.setValidators([
            Validators.required,
            Validators.min(0),
          ]);
        } else if (value === 'Flight') {
          pacingTypeControl.setValidators([Validators.required]);
          pacingTypeControl.updateValueAndValidity();
          this.pacingTypeOptions = ['Even','Ahead'];
          this.insertionOrderForm.get('pacing.pacingType').patchValue('Even')
          dailyMaxMicrosControl.disable();
          this.isDailySpendDefault=false;
          dailyMaxMicrosControl.clearValidators();
          dailyMaxMicrosControl.setValue(0);
        }
        dailyMaxMicrosControl.updateValueAndValidity();
      });
  }
  restrictPositiveIntegerInput(event: KeyboardEvent): void {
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
  restrictPositiveIntegerInputKpi(event: KeyboardEvent): void {
    if(this.insertionOrderForm.value.kpi.kpiType=='KPI_TYPE_VIEWABILITY'){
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
        this.insertionOrderForm.get(controlName)?.setValue(parsedValue);
      }
      event.preventDefault();
    }
  }


  populateForm(data: any): void {
    if (
      data.kpi.kpiType== 'KPI_TYPE_CPM' ||
      data.kpi.kpiType == 'KPI_TYPE_CPC' ||
      data.kpi.kpiType == 'KPI_TYPE_VCPM'
    ) {
      this.showKpiAmountMicros = true;
    }
   
    this.insertionOrderForm.patchValue({
      displayName: data.displayName,
      entityStatus: 'Draft',
      optimizationObjective: data.optimizationObjective || 'NO_OBJECTIVE',
      budget: {
        automationType: data.budget.automationType,
        budgetSegments: [],
      },
      pacing: {
        pacingType: data.pacing.pacingType,
        pacingPeriod: data.pacing.pacingPeriod,
        dailyMaxMicros: data.pacing.dailyMaxMicros || 0,
      },
      kpi: {
        kpiType: data.kpi.kpiType=='KPI_TYPE_CPM'||data.kpi.kpiType=='KPI_TYPE_CPC'||data.kpi.kpiType=='KPI_TYPE_VCPM'||data.kpi.kpiType=='KPI_TYPE_CTR'||data.kpi.kpiType=='KPI_TYPE_VIEWABILITY' ? data.kpi.kpiType : null,
        kpiAmountMicros: data.kpi.kpiAmountMicros,
        kpiPercentageMicros: data.kpi.kpiPercentageMicros,
      },
    });
    const budgetSegmentsFormArray = this.insertionOrderForm.get(
      'budget.budgetSegments'
    ) as FormArray;
    budgetSegmentsFormArray.clear();
    data.budget.budgetSegments.forEach((budgetSegment: any) => {
      const budgetSegments = this.createBudgetSegment();
      const startDate = new Date(
        budgetSegment.dateRange.startDate.year,
        budgetSegment.dateRange.startDate.month - 1,
        budgetSegment.dateRange.startDate.day
      );
      const endDate = new Date(
        budgetSegment.dateRange.endDate.year,
        budgetSegment.dateRange.endDate.month - 1,
        budgetSegment.dateRange.endDate.day
      );


      const startDateString = `${startDate.getFullYear()}-${(
        startDate.getMonth() + 1
      )
        .toString()
        .padStart(2, '0')}-${startDate.getDate().toString().padStart(2, '0')}`;
      const endDateString = `${endDate.getFullYear()}-${(endDate.getMonth() + 1)
        .toString()
        .padStart(2, '0')}-${endDate.getDate().toString().padStart(2, '0')}`;


      budgetSegments.patchValue({
        startDate: startDateString,
        endDate: endDateString,
        budget_amount_micros: parseFloat(budgetSegment.budgetAmountMicros),
        description: budgetSegment.description || ''
      });
      budgetSegmentsFormArray.push(budgetSegments);
    });


    this.automationTypeChecked =
      data.budget.automationType === 'INSERTION_ORDER_AUTOMATION_TYPE_BUDGET';
    this.onFrequencyUnitTypeChange(data.frequencyCap.timeUnit);
    if (!('timeUnitCount' in data.frequencyCap)) {
      this.frequencyCapFlag = false;
      this.insertionOrderForm.patchValue({
        maxImpressions: '',
        timeUnitCount: '',
        timeUnit: '',
      });
    } else if ('timeUnitCount' in data.frequencyCap) {
      this.frequencyCapFlag = true;
      this.insertionOrderForm.patchValue({
        maxImpressions: data.frequencyCap.maxImpressions,
        timeUnitCount: data.frequencyCap.timeUnitCount.toString(),
        timeUnit: data.frequencyCap.timeUnit,
      });
    }
  }




  onKpiTypeChange(event: any) {
    this.insertionOrderForm.get('kpi.kpiAmountMicros').patchValue(null);
    this.insertionOrderForm.get('kpi.kpiPercentageMicros').patchValue(null);
    this.showKpiAmountMicros = [
      'KPI_TYPE_CPM',
      'KPI_TYPE_CPC',
      'KPI_TYPE_VCPM',
    ].includes(event.target.value);
  }


  onAutomationTypeChange(event): void {
    const input = event;
    const isChecked = input.checked;
    this.automationTypeChecked = isChecked;
    const automationTypeControl = this.insertionOrderForm.get(
      'budget.automationType'
    );
    if (automationTypeControl) {
      if (isChecked) {
        automationTypeControl.setValue(
          'INSERTION_ORDER_AUTOMATION_TYPE_BUDGET'
        );
      } else {
        automationTypeControl.setValue('INSERTION_ORDER_AUTOMATION_TYPE_NONE');
      }
    }
  }


  onFrequencyCapToggle(event: any) {
    this.frequencyCapFlag = event.checked;
    if (this.frequencyCapFlag) {
      this.isLifetime = true;
      this.insertionOrderForm.patchValue({
        timeUnit: 'Lifetime',
        timeUnitCount: null,
      });
      this.units = [];
    } else {
      this.insertionOrderForm.patchValue({ timeUnitCount: this.units[0]});
      this.resetFrequencyCapFields();
    }
    const maxImpressionsControl = this.insertionOrderForm.get('maxImpressions');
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
      this.insertionOrderForm.patchValue({ timeUnitCount: null });
    } else if (interval === 'Hours') {
      this.units = ['1', '2', '3', '4', '5', '6','7', '8', '9', '10', '11', '12','13', '14', '15', '16', '17', '18','19', '20', '21', '22', '23'];
      this.insertionOrderForm.patchValue({ timeUnitCount: this.units[0]});
    } else if (interval === 'Days') {
      this.units = ['1', '2', '3', '4', '5', '6'];
      this.insertionOrderForm.patchValue({ timeUnitCount: this.units[0]});
    } else if (interval === 'Weeks') {
      this.units = ['1', '2', '3', '4'];
      this.insertionOrderForm.patchValue({ timeUnitCount: this.units[0]});
    } else if (interval === 'Months') {
      this.units = ['1'];
      this.insertionOrderForm.patchValue({ timeUnitCount: this.units[0]});
    }
  }
  private resetFrequencyCapFields() {
    this.insertionOrderForm.patchValue({
      maxImpressions: null,
      timeUnitCount: null,
      timeUnit: null,
    });
    this.isLifetime = false;
    this.units = [];
  }


  setupDynamicValidation(): void {
    this.budgetSegmentsControls.forEach((segment) => {
      segment.get('startDate')?.valueChanges.subscribe(() => {
        this.refreshValidations(segment, 'startDate');
      });
      segment.get('endDate')?.valueChanges.subscribe(() => {
        this.refreshValidations(segment, 'endDate');
      });
    });
  }


  validateBudgetSegments(): void {
    const budgetSegments = this.budgetSegmentsControls as FormGroup[];
 
   
    budgetSegments.forEach((segment) => {
      const startDateControl = segment.get('startDate');
      const endDateControl = segment.get('endDate');
 
     
      if (startDateControl) {
        const { startSegmentOverlap, ...otherErrors } = startDateControl.errors || {};
        startDateControl.setErrors(Object.keys(otherErrors).length ? otherErrors : null);
      }
      if (endDateControl) {
        const { endSegmentOverlap, ...otherErrors } = endDateControl.errors || {};
        endDateControl.setErrors(Object.keys(otherErrors).length ? otherErrors : null);
      }
    });
 
   
    for (let i = 0; i < budgetSegments.length; i++) {
      const currentSegment = budgetSegments[i];
      const startDate = new Date(currentSegment.get('startDate')?.value);
      const endDate = new Date(currentSegment.get('endDate')?.value);
 
     
      if (!startDate || !endDate || isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        continue;
      }
 
      for (let j = 0; j < budgetSegments.length; j++) {
        if (i === j) continue;
 
        const otherSegment = budgetSegments[j];
        const otherStartDate = new Date(otherSegment.get('startDate')?.value);
        const otherEndDate = new Date(otherSegment.get('endDate')?.value);
 
     
        if (
          (startDate <= otherEndDate && endDate >= otherStartDate) ||
          (otherStartDate <= endDate && otherEndDate >= startDate)
        ) {
          addControlError(currentSegment.get('startDate'), 'startSegmentOverlap', true);
          addControlError(currentSegment.get('endDate'), 'endSegmentOverlap', true);
 
          addControlError(otherSegment.get('startDate'), 'startSegmentOverlap', true);
          addControlError(otherSegment.get('endDate'), 'endSegmentOverlap', true);
        }
      }
    }
  }
 
  updateControlValidation(control: AbstractControl, validators: ValidatorFn[]): void {
    control.clearValidators();
    control.setValidators(validators);
    control.updateValueAndValidity({ onlySelf: true });
  }
 
 


  onSubmit(): void {
    const formData = this.insertionOrderForm.value;


    const requiredFields = [
      'displayName',
      'entityStatus',
      'optimizationObjective',
      'budget.budgetSegments.startDate',
      'budget.budgetSegments.endDate',
      'budget.budgetSegments.budget_amount_micros',
      'pacing.pacingType',
      'pacing.pacingPeriod',
      'kpi.kpiType',
    ];


    const allFieldsFilled = requiredFields.every((field) => {
      return formData[field] !== '' && formData[field] !== null;
    });


    if (!allFieldsFilled) {
      this.snackBar.open('Please fill in all required fields.', 'Close', {
        duration: 3000,
      });
      return;
    }
    if(formData.pacing.pacingPeriod=='Daily' && formData.pacing.dailyMaxMicros<=0){
      this.snackBar.open(
        'Daily spend cannot be 0 for pacing period "Daily".',
        'Close',
        { duration: 4500 }
      );
      return;
    }
    if (this.frequencyCapFlag && this.isLifetime) {
      this.insertionOrderForm.patchValue({ timeUnitCount: 1 });
    }


    if (this.frequencyCapFlag) {
      if (!formData.maxImpressions || !formData.timeUnit) {
        this.snackBar.open(
          'Please fill in all frequency cap fields.',
          'Close',
          { duration: 3000 }
        );
        return;
      }
    }
   


    const frequencyCap = this.frequencyCapFlag
      ? {
          maxImpressions: this.insertionOrderForm.get('maxImpressions').value,
          timeUnit: this.insertionOrderForm.get('timeUnit').value,
          timeUnitCount: Number(
            this.insertionOrderForm.get('timeUnitCount').value
          ),
        }
      : {
          unlimited: !this.frequencyCapFlag,
        };


    const requestBody = {
      campaignId: this.newCampaignId.toString(),
      budget: {
        budgetUnit: 'BUDGET_UNIT_CURRENCY',
        automationType: this.automationTypeChecked
          ? 'INSERTION_ORDER_AUTOMATION_TYPE_BUDGET'
          : 'INSERTION_ORDER_AUTOMATION_TYPE_NONE',
        budgetSegments: this.insertionOrderForm
          .get('budget.budgetSegments')
          .value.map((segment: any) => {
            const startDate = new Date(segment.startDate);
            const endDate = new Date(segment.endDate);
            const roundedBudgetAmountMicros=Math.round(segment.budget_amount_micros*100)/100
            return {
              budgetAmountMicros: Math.round(roundedBudgetAmountMicros*1000000),
              dateRange: {
                startDate: {
                  day: startDate.getDate(),
                  month: startDate.getMonth() + 1,
                  year: startDate.getFullYear(),
                },
                endDate: {
                  day: endDate.getDate(),
                  month: endDate.getMonth() + 1,
                  year: endDate.getFullYear(),
                },
              },
              description: segment.description || ''
            };
          }),
      },
      displayName: this.insertionOrderForm.get('displayName').value,
      entityStatus: this.insertionOrderForm.get('entityStatus').value,
      optimizationObjective: this.insertionOrderForm.get('optimizationObjective').value,
      pacing: {
        ...(this.insertionOrderForm.get('pacing.dailyMaxMicros').value !== 0 &&
        this.insertionOrderForm.get('pacing.dailyMaxMicros').value !== null
          ? {
              dailyMaxMicros: this.insertionOrderForm.get(
                'pacing.dailyMaxMicros'
              ).value,
            }
          : {}),
        pacingPeriod: this.insertionOrderForm.get('pacing.pacingPeriod').value,
        pacingType: this.insertionOrderForm.get('pacing.pacingType').value,
      },
      kpi: {
        kpiType: this.insertionOrderForm.get('kpi.kpiType').value,
        ...(this.showKpiAmountMicros
          ? {
              kpiAmountMicros: this.insertionOrderForm.get(
                'kpi.kpiAmountMicros'
              ).value,
            }
          : {
              kpiPercentageMicros: this.insertionOrderForm.get(
                'kpi.kpiPercentageMicros'
              ).value,
            }),
      },
      frequencyCap: frequencyCap,
    };


    const dialogRef = this.dialog.open(CloneIoReportComponent, {
      width: '50rem',
      height: '583px',
      maxWidth:'none',
      data: {
       campIoData:requestBody,
       currencyCode:this.currencyCode,
      }, disableClose: true
    });

    dialogRef.afterClosed().subscribe((response) => {
      if(response?.success)
      {

    this.populateFlag = true;
    this._dv360CloneIoService
      .createInsertionOrderDetails(
        this.advertiserId,
        this.newCampaignId,
        requestBody,
        this.emailId, this.selectedIoId
      )
      .subscribe(
        (response) => {
          this.newIoId = response.insertionOrderId;
          this.newIOName = response.displayName;
          this._dv360CloneIoService.advertiserId = String(this.advertiserId);
          this._dv360CloneIoService.insertionOrderId = this.selectedIoId;
          this._dv360CloneIoService.newIoId = this.newIoId;
          this.router.navigate(['/io-targetting/', true], {
            state: {
              partnerName: this.partnerName,
              partnerId: this.partnerId,
              advertiserName: this.advertiserName,
              advertiserId: this.advertiserId,
              email: this.emailId,
              timezone: this.timezone,
              newCampaignId: this.newCampaignId,
              selectedCampaignId: this.selectedCampaignId,
              newCampaignName: this.newCampaignName,
              newIOName: this.newIOName,
              selectedIoId: this.selectedIoId,
              newIOId: this.newIoId,
              utcOnboardingPage: this.utcOnboardingPage,
            },
          });
          this.toastr.success('IO Created Successfully', 'Success', {
            closeButton: true,
            positionClass: 'toast-bottom-right',
            timeOut: 3000,
          });
          this.populateFlag = false;
          this.disableSubmit = true;
        },
        (error) => {
          this.toastr.error('Uanble To Create IO', 'Error', {
            closeButton: true,
            positionClass: 'toast-bottom-right',
            timeOut: 3000,
          });
          this.populateFlag = false;
        }
      );
    }
  });
  }


  toTargetting() {
    this._dv360CloneIoService.advertiserId = String(this.advertiserId);
    this._dv360CloneIoService.insertionOrderId = this.selectedIoId;


    this.router.navigate(['/io-targetting/', true], {
      state: {
        ioId: this.selectedIoId,
        utcOnboardingPage: this.utcOnboardingPage,
        email: this.emailId,
        timezone: this.timezone,
      },
    });
  }
}