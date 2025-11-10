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
import { FormGroup, FormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { Dv360NewCampaignService } from './dv360-new-campaign.service';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-dv360-new-campaign',
  standalone: true,
  imports: [ReactiveFormsModule,CommonModule],
  templateUrl: './dv360-new-campaign.component.html',
  styleUrl: './dv360-new-campaign.component.scss'
})
export class Dv360NewCampaignComponent {
  campaignForm: FormGroup;
  isFrequencyCapLimited = false;
  advertiserName: any;
  partnerName: any;

  constructor(private fb: FormBuilder, private campaignService: Dv360NewCampaignService,private _activatedRoute: ActivatedRoute) {
    this.campaignForm = this.fb.group({
      budget: ['', Validators.nullValidator],
      campaignGoal: ['', Validators.required],
      displayName: ['', Validators.required],
      endDate: ['',Validators.nullValidator],
      startDate: ['', Validators.required],
      entityStatus: ['', Validators.required],
      performanceGoal: ['', Validators.required],
      frequencyCap: [false],
      maxImpressions: [{ value: '', disabled: true }, Validators.required],
      timeUnitCount: [{ value: '', disabled: true },Validators.required],
      timeUnit: [{ value: '', disabled: true },Validators.required]
    },{
    });
  }

  

  ngOnInit(): void {
    this.advertiserName = history.state.advertiserName
    this.partnerName = history.state.partnerName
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

  onSubmit(): void {
  }
}
