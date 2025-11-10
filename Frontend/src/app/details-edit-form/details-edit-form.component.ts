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

import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { MatError, MatHint } from '@angular/material/form-field';
import { FormBuilder, FormsModule, Validators, FormControl, FormGroup, ReactiveFormsModule, AbstractControl } from '@angular/forms';
import { CommonModule, formatDate } from '@angular/common';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatInputModule } from '@angular/material/input';
import { MatStepperModule } from '@angular/material/stepper';
import { DatePipe } from '@angular/common';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { NgModule } from '@angular/core';
import { MatDatepickerToggle } from '@angular/material/datepicker';
import { MatNativeDateModule } from "@angular/material/core";
import { MatCheckbox } from '@angular/material/checkbox';
import { Dv360IoTargettingComponent } from '../dv360-io-targetting/dv360-io-targetting.component';
import { MatTabsModule } from '@angular/material/tabs';
import { MatSnackBar } from '@angular/material/snack-bar';
import { LiAdGroupAdsTreeService } from '../li-ad-group-ads-tree/li-ad-group-ads-tree.service';
import { TreeIndex,VideoAdFormat } from '../li-ad-group-ads-tree/models/li-ad-group.model';
import moment from 'moment';
@Component({
  selector: 'app-details-edit-form',
  standalone: true,
  providers: [MatDatepickerModule, MatNativeDateModule, NgModule, DatePipe],
  imports: [FormsModule, CommonModule, MatError, MatTooltipModule, MatButtonModule, MatCheckbox, MatDatepickerToggle, ReactiveFormsModule, MatNativeDateModule, MatDatepickerModule, MatSlideToggleModule, MatInputModule, MatExpansionModule, MatIconModule, MatStepperModule, MatSelectModule, MatFormFieldModule, MatTabsModule, Dv360IoTargettingComponent, MatHint],
  templateUrl: './details-edit-form.component.html',
  styleUrl: './details-edit-form.component.scss'
})
export class DetailsEditFormComponent implements OnChanges {
  @Input() data: any;
  @Input()treeIndex :TreeIndex;
  @Output() setName = new EventEmitter<{ formValue: string; index: TreeIndex }>();
  frequenceToggleCheck = true;
  selectedTabIndex: number;
  nodeSelected: string = '';
  dateToggleCheck : boolean = false;
  multiFormatVal = true;
  lineItemForm: FormGroup;
  adsFormatList: string[] = ['In-stream', 'In-feed', 'Shorts']
  adItemForm:FormGroup
  adGrpItemForm:FormGroup;
  enableTargetingFormData = false;
  selectedLineItem: string[] = [];
  lineItemTypeList: string[] = ["Display", "Video", "TrueView"]
  lineItemSubTypeList: string[] = ["Non Skippable", "Reach", "View"]
  lineItemStatus: string[] = ['Active', "Paused", "Draft"]
  adGroupStatus: string[] = ['Active', "Paused"]
  adGroupVideoAdFormat: {name:string,val:string}[] = []
  pacingOptionsList: string[] = ['Daily', 'Flight']
  frequencyCapPeriodList: any[] = [{ name: 'Days', val: 'Day' }, { name: 'Weeks', val: 'Week' }, { name: 'Months', val: 'Month' }]
  pacingRateList: string[] = ['ASAP', 'Even']
  inventorySourceTargetingList: string[] = ['YouTube', 'Google TV', 'Video Partners']
  selectedSourceTargtingList: string[] = [];
  itemlevel :number;
  adsFormatControl: FormControl;
  disabledAdsFormats: string[] = [];
  lastSelectedOption: string | null = null;
  duplicateLineItemName: boolean = false;


  constructor(
    private snackBar: MatSnackBar,
    private fb: FormBuilder,
    public _liAdGroupAdsTreeService: LiAdGroupAdsTreeService,
    public lineItemservice: LiAdGroupAdsTreeService
  ) {
    this.adsFormatControl = new FormControl([...this.adsFormatList], [this.atLeastOneValidator]);
  }
  ngOnInit(): void {
    this.adsFormatControl.valueChanges.subscribe((newValue) => {
      if (this.adsFormatControl.value.length > 0) {
        const difference = newValue.filter(x => !(this.adsFormatControl.value as string[]).includes(x));
        if (difference.length === 1) {
          this.lastSelectedOption = difference[0];
        } else if (newValue.length === 1) {
          this.lastSelectedOption = newValue[0];
        }
      } else {
        this.lastSelectedOption = null;
      }
      this.updateDisabledAdsFormats();
      this.lineItemForm?.patchValue({ adsFormat: this.adsFormatControl.value });
    });
  }
  onAdsFormatChange(): void {
    this.updateDisabledAdsFormats();
  }

  updateDisabledAdsFormats(): void {
    const selectedFormats = this.adsFormatControl.value as string[];
    if (selectedFormats && selectedFormats.length === 1 && this.lastSelectedOption) {
      this.disabledAdsFormats = [this.lastSelectedOption];
    } else {
      this.disabledAdsFormats = [];
    }
  }

  isOptionDisabled(format: string): boolean {
    return this.disabledAdsFormats.includes(format);
  }

  atLeastOneValidator(control: FormControl) {
    if (control.value && control.value.length > 0) {
        return null;
    }
    return { atLeastOne: true };
  }


  ngOnChanges() {
    this.selectedTabIndex = 0
    this.selectedLineItem = []
    this.itemlevel = Object.keys(this.treeIndex).length;
    this.enableTargetingFormData = false
    if(this.itemlevel == 1)
    {
      this.nodeSelected = 'LINE ITEM';
      if (!('Contains EU Political Ads' in this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex])) {
        this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex]['Contains EU Political Ads'] = '';
      }
      this.createLineItemSetupForm(this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex])
      if (this.lineItemForm && this.lineItemForm.get('name')) {
        this.lineItemForm.get('name').valueChanges.subscribe(name => {
          this.checkDuplicateLineItemName(name);
        });
      }
      if (this.lineItemForm && this.lineItemForm.get('lineItemSubType').value === this.lineItemSubTypeList[1]) {
        this.setReachMultiFormatBehavior();
      }
    }
    if(this.itemlevel == 3)
    {
      this.nodeSelected = 'AD';
      this.createAdSetupForm(this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex])
    }
    if(this.itemlevel == 2)
      {
        this.nodeSelected = 'AD Group';
        this.setVideoAdFormat();
        this.createAdGrpSetupForm(this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex])
      }
  }

  checkDuplicateLineItemName(name: string) {
    const allNames = this.lineItemservice.NonIoLevelData
      .map((li, idx) => idx !== this.treeIndex.LineItemIndex ? (li.Name || '').trim().toLowerCase() : null)
      .filter(n => n);
    if (allNames.includes((name || '').trim().toLowerCase())) {
      this.duplicateLineItemName = true;
      this.lineItemForm.get('name').setErrors({ ...this.lineItemForm.get('name').errors, duplicate: true });
    } else {
      this.duplicateLineItemName = false;
      const errors = this.lineItemForm.get('name').errors;
      if (errors) {
        delete errors['duplicate'];
        if (Object.keys(errors).length === 0) {
          this.lineItemForm.get('name').setErrors(null);
        } else {
          this.lineItemForm.get('name').setErrors(errors);
        }
      }
    }
  }

  setVideoAdFormat()
  {
    if (this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].Subtype === 'Simple') {
      this.adGroupVideoAdFormat = [VideoAdFormat[3], VideoAdFormat[4]];
    }

    if (this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].Subtype === 'View') {
      this.adGroupVideoAdFormat = [VideoAdFormat[2]];
    }

    if (this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].Subtype === 'Non Skippable') {
      this.adGroupVideoAdFormat = [VideoAdFormat[0]];
    }

    if (this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].Subtype === 'Reach' &&!('TrueView Video Ad Inventory Control' in this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex]))
     {
      if(this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Video Ad Format'] == 'Responsive')
      {
        this.adGroupVideoAdFormat = [VideoAdFormat[2]];
      }
      else
      this.adGroupVideoAdFormat = [VideoAdFormat[1]];
    }

    if (
      this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].Subtype === 'Reach' &&
      'TrueView Video Ad Inventory Control' in this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex]) {
      this.adGroupVideoAdFormat = [VideoAdFormat[2]];
    }
  }

  createLineItemSetupForm(value) {
    const startDateRaw = new Date(value['Start Date']);
    startDateRaw.setHours(5, 30, 0, 0);
    const endDateRaw = new Date(value['End Date']);
    endDateRaw.setHours(5, 30, 0, 0);
    this.lineItemForm = this.fb.group({
      name: [value.Name, [Validators.required]],
      lineItemType: [value.Type, Validators.required],
      status: [value.Status, Validators.required],
      lineItemSubType: [value.Subtype == 'Simple' ? this.lineItemSubTypeList[2] : value.Subtype, Validators.required],
      adsFormat: [value['TrueView Video Ad Inventory Control']?.split(';') || this.adsFormatList, [this.atLeastOneValidator]],
      startDate: [(value['Start Date'] === 'same as insertion order' ? new Date() : startDateRaw.toISOString().split('T')[0]), [this.startDateValidator]],
      endDate: [(value['End Date'] === 'same as insertion order' ? new Date() : endDateRaw.toISOString().split('T')[0]), [this.endDateValidator]],
      pacingPeriod: [value.Pacing.pacingPeriod, Validators.required],
      dailyMaxMicros: [value.Pacing.dailyMaxMicros, Validators.required],
      pacingType: [value.Pacing.pacingType, Validators.required],
      maxViews: [value['Trueview Frequency Cap'].maxViews],
      timeUnit: [value['Trueview Frequency Cap'].timeUnit],
      selectedSourceTargtingList: [(value['TrueView Inventory Source Targeting']).split(';'), Validators.required],
      containsEuPoliticalAds: [value['Contains EU Political Ads'] || '', Validators.required],
    });

    this.adsFormatControl.setValue(this.lineItemForm.get('adsFormat').value);

    this.lineItemForm.get('lineItemSubType').valueChanges.subscribe(() => {
      this.onChangeLineItemSubType();
    });

    if (value.Pacing.pacingPeriod == 'Flight') {
      if (value.Pacing.pacingType == 'ASAP')
        value.Pacing.pacingType == 'Even';
    }
    this.markFormGroupTouched(this.lineItemForm);

    const startDateControl = this.lineItemForm.get('startDate');
    const endDateControl = this.lineItemForm.get('endDate');
    if (endDateControl && startDateControl) {
      endDateControl.setValidators([this.endDateValidator.bind(this)]);
      startDateControl.setValidators([this.startDateValidator.bind(this)]);
      endDateControl.updateValueAndValidity();

      startDateControl.valueChanges.subscribe(() => {
        endDateControl.updateValueAndValidity({ emitEvent: false });
      });

      endDateControl.valueChanges.subscribe(() => {
        startDateControl.updateValueAndValidity({ emitEvent: false });
      });
    }

    if (value['Start Date'] === 'same as insertion order')
      this.toggle(true);
    else
      this.toggle(false);

    if (value.Subtype == this.lineItemSubTypeList[1]) {
      if ('TrueView Category Exclusions Targeting' in value || 'TrueView Inventory Source Targeting' in value) {
        this.multiFormatVal = true;
        this.setValidator('adsFormat');
        this.lineItemForm.get('adsFormat').setValue(this.adsFormatList);
      } else {
        if (this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups.length > 0 && this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[0]['Video Ad Format'] == 'Responsive') {
          this.multiFormatVal = true;
          this.setValidator('adsFormat');
          this.lineItemForm.get('adsFormat').setValue(this.adsFormatList);
        } else {
          this.multiFormatVal = false;
          this.clearValidatorLineItem('adsFormat');
        }
      }
    } else if (value.Subtype == this.lineItemSubTypeList[2]) {
      this.clearValidatorLineItem('adsFormat');
      this.multiFormatVal = true;
      this.lineItemForm.get('adsFormat').setValue(this.adsFormatList);
    } else if (value.Subtype == 'Simple' || value.Subtype == this.lineItemSubTypeList[0]) {
      this.clearValidatorLineItem('adsFormat');
      this.multiFormatVal = false;
    }
    if (value.Subtype == this.lineItemSubTypeList[1] && !('TrueView Category Exclusions Targeting' in value || 'TrueView Inventory Source Targeting' in value)) {
      this.multiFormatVal = false;
    }
    if ('unlimited' in value['Trueview Frequency Cap']) {
      this.frequenceToggleCheck = false;
      this.clearValidatorLineItem('maxViews');
      this.clearValidatorLineItem('timeUnit');
    } else {
      this.frequenceToggleCheck = true;
      this.setValidator('maxViews');
      this.setValidator('timeUnit');
    }
  }


  private startDateValidator(control: AbstractControl): {[key: string]: any} | null {
    const currentDate = new Date();
    currentDate.setHours(5, 30, 0, 0);
    let startDate= control.value ? new Date(control.value) : null;
    const endDateControl = control.parent?.get('endDate');
    let endDate= control['_parent']?.controls.endDate.value ? new Date(control['_parent']?.controls.endDate.value)
    : null;
    startDate?.setHours(5, 30, 0, 0);
    endDate?.setHours(5,30,0,0);
    if (startDate==null || endDate==null) {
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

private endDateValidator(control: AbstractControl): {[key: string]: any} | null {
    const currentDate = new Date();
    currentDate.setHours(5, 30, 0, 0);
    let endDate= control.value ? new Date(control.value) : null;
    const startDateControl = control.parent?.get('startDate');
    let startDate= control['_parent']?.controls.startDate.value ? new Date(control['_parent']?.controls.startDate.value)
    : null;

    startDate?.setHours(5, 30, 0, 0);

    endDate?.setHours(5, 30, 0, 0);

    if(startDate==null || endDate==null){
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
  frequcnytoggle(val:boolean)
  {
    if(val)
    {
      this.frequenceToggleCheck = true;
      this.setValidator('maxViews');
      this.setValidator('timeUnit');
    }
    else{
      this.frequenceToggleCheck = false;
      this.clearValidatorLineItem('maxViews');
      this.clearValidatorLineItem('timeUnit');
    }
  }
  setValidator(key)
  {
    this.lineItemForm.controls[key].setValidators(Validators.required);
    this.lineItemForm.controls[key].updateValueAndValidity();
  }

  clearValidatorLineItem(key)
  {
    this.lineItemForm.controls[key].clearValidators();
    this.lineItemForm.controls[key].updateValueAndValidity();
  }
  clearValidatorAd(key)
  {
    this.adItemForm.controls[key].clearValidators();
    this.adItemForm.controls[key].updateValueAndValidity();
  }

  createAdSetupForm(value)
  {
    this.adItemForm = this.fb.group({
      name: [value.Name, Validators.required],
      adStatus: [value.Status, Validators.required],
      videoId: [value['Video Id'], Validators.required],
      finalUrl: [value['Landing Page URL']],
      displayUrl:[value['Display URL']],
      callToAction:[value['Call to Action']],
      landingPageUrl:[value['Landing Page URL']],
      headline:[value['Headline']],
      longHeadline:[value['In-feed Video Headline']],
      description1:[value['Description 1']],
      description2:[value['Description 2']],
      adType: [{value:this.setAdTypeValue(),disabled:true}],
      companionBannerId:[value['Companion Banner Asset IDs']]

    });
    this.setvalueForFeed(value);
    this.setAdFormValidator();
  }
  setAdTypeValue(){
    if( this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Video Ad Format']=='Responsive')
      return 'Responsive Ads';
    if( this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Video Ad Format']=='Non skippable')
      return 'Non Skippable Ads';
    if( this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Video Ad Format']=='In-stream')
      return 'Skippable Ads';
    if( this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Video Ad Format']=='In-feed video')
      return 'In-feed Ads';
    return 'Efficient Reach';
  }

  setvalueForFeed(value)
  {
    if(this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Video Ad Format'] == VideoAdFormat[3].val)
      {
    this.adItemForm.get('headline').patchValue(value['Headline']);
      }
  }

  validationCheck()
  {
     if(!this.adItemForm.get('headline').value && !this.adItemForm.get('callToAction').value)
     {
      this.clearValidatorAd('headline');
      this.clearValidatorAd('callToAction');
     }

     if(this.adItemForm.get('headline').value)
     {
      this.updateAdValidator('callToAction');
      this.updateAdValidator('headline');
     }
     if(this.adItemForm.get('callToAction').value)
      {
       this.updateAdValidator('callToAction');
       this.updateAdValidator('headline');
      }
  }

  updateAdValidator(key)
  {
    this.adItemForm.controls[key].setValidators(Validators.required);
    this.adItemForm.controls[key].updateValueAndValidity();
  }
  setUrlValidator(key)
  {
    let urlRegex = "([a-zA-Z0-9]+://)?([a-zA-Z0-9_]+:[a-zA-Z0-9_]+@)?([a-zA-Z0-9.-]+\\.[A-Za-z]{2,4})(:[0-9]+)?(/.*)?"
    this.adItemForm.controls[key].setValidators([Validators.required,Validators.pattern(urlRegex)]);
    this.adItemForm.controls[key].updateValueAndValidity();
  }
  removeAllAdValidator()
  {
    this.clearValidatorAd('finalUrl');
    this.clearValidatorAd('displayUrl');
    this.clearValidatorAd('callToAction');
    this.clearValidatorAd('landingPageUrl');
    this.clearValidatorAd('headline');
    this.clearValidatorAd('longHeadline');
    this.clearValidatorAd('description1');
    this.clearValidatorAd('description2');
  }

  setAdFormValidator()
  {
    this.removeAllAdValidator()
    this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Landing Page URL'] = this.adItemForm.value.finalUrl;
       this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Description 1'] = '';
       this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Description 2'] = '';
       this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['In-feed Video Headline'] = '';
       this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Call to Action'] = '';
       this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Headline'] = '';
       this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Landing Page URL'] = ''
      this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Display URL'] = '';
      this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['In-feed Video Landing Page'] = '';

    if(this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Video Ad Format'] == VideoAdFormat[2].val)
    {
       this.setUrlValidator('finalUrl')
       this.updateAdValidator('description1')
       this.updateAdValidator('longHeadline')
       this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Landing Page URL'] = this.adItemForm.value.finalUrl;

       this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Description 1'] = this.adItemForm.value.description1;
       this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['In-feed Video Headline'] = this.adItemForm.value.longHeadline;
       this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Call to Action'] = this.adItemForm.value.callToAction;
       this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Headline'] = this.adItemForm.value.headline;
       this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['In-feed Video Thumbnail'] = '';
       this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Companion Banner Asset IDs'] =  this.adItemForm.value.companionBannerId;
       this.validationCheck();

    }
    if(this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Video Ad Format'] == VideoAdFormat[0].val || this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Video Ad Format'] == VideoAdFormat[1].val || this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Video Ad Format'] == VideoAdFormat[4].val )
      {
        this.setUrlValidator('finalUrl')
        this.setUrlValidator('displayUrl')
        this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Landing Page URL'] = this.adItemForm.value.finalUrl;
        this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Display URL'] = this.adItemForm.value.displayUrl;
        this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Headline'] = this.adItemForm.value.headline;
        this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Call to Action'] = this.adItemForm.value.callToAction;
        this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['In-feed Video Thumbnail'] = '';
        this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Companion Banner Asset IDs'] =  this.adItemForm.value.companionBannerId;


        this.validationCheck();
      }
      if(this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Video Ad Format'] == VideoAdFormat[3].val)
        {
          this.updateAdValidator('headline')
          this.updateAdValidator('description1')
          this.updateAdValidator('description2')
          this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Headline'] = this.adItemForm.value.headline;
          this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Description 1'] = this.adItemForm.value.description1;
          this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Description 2'] = this.adItemForm.value.description2;
          this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['In-feed Video Landing Page'] = 'Watch page';
          this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['In-feed Video Thumbnail'] =  0;
        }
  }
  createAdGrpSetupForm(value){
    this.adGrpItemForm = this.fb.group({
      name: [value.Name, Validators.required],
      adGrpStatus: [value.Status, Validators.required],
      bidCost: [value['Bid Cost'], Validators.required],
      videoAdFormat: [value['Video Ad Format'],Validators.required],
    });
  }

  @Output() adgrplimitcheck = new EventEmitter();
  deleteInvetoryControl():void
  {
    if('TrueView Video Ad Inventory Control' in this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex])
     {
    delete this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex]['TrueView Video Ad Inventory Control']
    }
  }

  showSaveNotification()
  {
    this.snackBar.open('Updated Successfully','Close',{duration: 1000,});
  }

  lineFormSubmit()
  {
    this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].Name =  this.lineItemForm.value.name;
    this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].Status =  this.lineItemForm.value.status;
    this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].Pacing =  {dailyMaxMicros: this.lineItemForm.value.dailyMaxMicros,pacingPeriod: this.lineItemForm.value.pacingPeriod ,pacingType: this.lineItemForm.value.pacingType};
    this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex]['TrueView Inventory Source Targeting'] = this.lineItemForm.value.selectedSourceTargtingList.join(';')

    const startDateString = this.lineItemForm.get('startDate').value;
    const startDateFormat = new Date(startDateString);
    startDateFormat.setHours(5, 30, 0, 0);
    const startDate = startDateFormat.toISOString().split('T')[0];
    let endDate = new Date(this.lineItemForm.get('endDate').value).toISOString().split('T')[0];
    const currentDateString = new Date();
    currentDateString.setHours(5, 30, 0, 0);
    const currentDate = currentDateString.toISOString().split('T')[0];

    if (startDate < currentDate)
      return;
    if (endDate < startDate)
     return;

    if(this.lineItemForm.value.lineItemSubType === this.lineItemSubTypeList[1] && this.multiFormatVal)
      this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex]['TrueView Video Ad Inventory Control'] =  this.adsFormatControl.value.join(';');

    if(this.lineItemForm.value.lineItemSubType === this.lineItemSubTypeList[1] && !this.multiFormatVal){
      this.deleteInvetoryControl();
    }

    if((this.lineItemForm.get('lineItemSubType').value == this.lineItemSubTypeList[0])  || (this.lineItemForm.get('lineItemSubType').value ==  this.lineItemSubTypeList[2] ) || (this.lineItemForm.get('lineItemSubType').value ==  'Simple'))
      {
        this.deleteInvetoryControl()
      }
      this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex]['Subtype'] = this.lineItemForm.get('lineItemSubType').value


      if((this.lineItemForm.get('lineItemSubType').value == this.lineItemSubTypeList[2]) && !this.multiFormatVal)
      {
        this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex]['Subtype'] = 'Simple';
      }

    if(this.dateToggleCheck)
     {
      this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex]['Start Date'] = 'same as insertion order';
      this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex]['End Date'] = 'same as insertion order';
     }
     else{
      this._liAdGroupAdsTreeService.NonIoLevelData[this.treeIndex.LineItemIndex]['Start Date'] =  moment(this.lineItemForm.value.startDate).format('MM/DD/YYYY');
      this._liAdGroupAdsTreeService.NonIoLevelData[this.treeIndex.LineItemIndex]['End Date'] =  moment(this.lineItemForm.value.endDate).format('MM/DD/YYYY');
     }

     if(this.frequenceToggleCheck)
     {
      this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex]['Trueview Frequency Cap'] = {
        maxViews:this.lineItemForm.get('maxViews').value,
        timeUnit:this.lineItemForm.get('timeUnit').value,
        timeUnitCount:1
      }
     }
     else{
      this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex]['Trueview Frequency Cap'] = {unlimited: true}
     }

     if (this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].Subtype === 'Simple') {
      this.setAdGrpVideoFrmtValue('');
     }
     if (this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].Subtype === this.lineItemSubTypeList[2] && this.multiFormatVal) {
      this.setAdGrpVideoFrmtValue(VideoAdFormat[2].val);
     }
     if (this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].Subtype === this.lineItemSubTypeList[0]) {
      this.setAdGrpVideoFrmtValue(VideoAdFormat[0].val);
     }

     if (this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].Subtype === 'Reach' &&!('TrueView Video Ad Inventory Control' in this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex])){
      this.setAdGrpVideoFrmtValue(VideoAdFormat[1].val);
     }
     if (this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].Subtype === 'Reach' &&'TrueView Video Ad Inventory Control' in this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex]) {
      this.setAdGrpVideoFrmtValue(VideoAdFormat[2].val);
      }
      if('saveSuccess' in this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex])
      {
        this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].saveSuccess = true;
      }
     this.showSaveNotification();
     this.setName.emit({formValue: this.lineItemForm.value,index:this.treeIndex})
  }

  setAdGrpVideoFrmtValue(value)
  {
    for(let lineVal of this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups)
    {
      lineVal['Video Ad Format'] = value;
    }
  }

  adFormSubmit()
  {
    const videoIdInput = this.adItemForm.value.videoId;
    const trimmedVideoId = this.extractVideoId(videoIdInput);
    this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex]['Video Id'] = trimmedVideoId;
    this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex].Name = this.adItemForm.value.name;
    this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds[this.treeIndex.AdIndex].Status = this.adItemForm.value.adStatus;
    this.setAdFormValidator();
    this.showSaveNotification();
    this.setName.emit({ formValue: this.adItemForm.value, index: this.treeIndex });
  }

  private extractVideoId(url: string): string {
    const match = url.match(/v=([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : url;
  }

  adGrpFormSubmit()
  {
    this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].Name =  this.adGrpItemForm.value.name;
    this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].Status =  this.adGrpItemForm.value.adGrpStatus;
    this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Bid Cost'] =  this.adGrpItemForm.value.bidCost;
    this.lineItemservice.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Video Ad Format'] =  this.adGrpItemForm.value.videoAdFormat;
    this.showSaveNotification();
    this.setName.emit({formValue: this.adGrpItemForm.value,index:this.treeIndex})
  }

  toggle(val:boolean)
  {
    this.dateToggleCheck =val;
    if(val)
    {
    this.lineItemForm.get('startDate').patchValue(new Date().toISOString().split('T')[0]);
    this.lineItemForm.get('endDate').patchValue(new Date().toISOString().split('T')[0])
    this.lineItemForm.controls['startDate'].removeValidators([Validators.required]);
    this.lineItemForm.controls['endDate'].removeValidators([Validators.required]);
    this.lineItemForm.controls['startDate'].updateValueAndValidity();
    this.lineItemForm.controls['endDate'].updateValueAndValidity();
    }
    else{
      this.lineItemForm.controls['startDate'].setValidators([Validators.required,this.startDateValidator]);
      this.lineItemForm.controls['endDate'].setValidators([Validators.required,this.endDateValidator]);
      this.lineItemForm.controls['startDate'].updateValueAndValidity();
      this.lineItemForm.controls['endDate'].updateValueAndValidity();
    }
    if(!this.frequenceToggleCheck)
      {
        this.clearValidatorLineItem('maxViews');
        this.clearValidatorLineItem('timeUnit');
      }

  }

  tabChange(e, node) {
    this.selectedTabIndex = 0;
    this.enableTargetingFormData = false
    if (e.tab.textLabel == 'Setup details') {
      this.selectedTabIndex = 0;
    }
    if (e.tab.textLabel == 'Targeting details' && node == 'lineItem') {
      this.selectedTabIndex = 1
      this.enableTargetingFormData = true
    }
    if (e.tab.textLabel == 'Targeting details' && node == 'adGrp') {
      this.selectedTabIndex = 1;
      this.enableTargetingFormData = true
    }
  }
  onMFAChange(val :boolean) {

  }
  

  onChangeLineItemSubType() {
    if(this.lineItemForm.get('lineItemSubType').value == this.lineItemSubTypeList[0] || this.lineItemForm.get('lineItemSubType').value == this.lineItemSubTypeList[2])
      this.clearValidatorLineItem('adsFormat')
    if(this.lineItemForm.get('lineItemSubType').value == this.lineItemSubTypeList[1])
    {
      if(this.multiFormatVal)
        this.setValidator('adsFormat')
      else
        this.clearValidatorLineItem('adsFormat')
      this.setReachMultiFormatBehavior();
    }
  }
    

  bulkUpdateSubmit() {
    for(let index of this.selectedLineItem)
    {
     this._liAdGroupAdsTreeService.bulkUpdateLineItem(Number(index),this.treeIndex.LineItemIndex);
    }
    this.snackBar.open('Updated Successfully','Close',{duration: 1000});
  }

  setReachMultiFormatBehavior() {
    if (this.lineItemForm && this.lineItemForm.get('lineItemSubType').value === this.lineItemSubTypeList[1]) {
      this.multiFormatVal = true;
      this.adsFormatControl.setValue([...this.adsFormatList]);
    }
  }

  onEuPoliticalAdsChange(val: 'Yes' | 'No') {
    this.lineItemForm.get('containsEuPoliticalAds').setValue(val);
    this.lineItemForm.get('containsEuPoliticalAds').markAsTouched();
  }
}
