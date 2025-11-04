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
