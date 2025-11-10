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
import { LoginService } from '../login/login.service';
import { Router } from '@angular/router';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { CommonModule, DatePipe } from '@angular/common';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { ToastrService } from 'ngx-toastr';
import { MainScreenService } from '../main-screen/main-screen.service';
@Component({
  selector: 'app-dv360-onboard',
  standalone: true,
  providers: [DatePipe],
  imports: [
    MatProgressSpinner,
    CommonModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    FormsModule,
    NgSelectModule
  ],
  templateUrl: './dv360-onboard.component.html',
  styleUrl: './dv360-onboard.component.scss'
})
export class Dv360OnboardComponent {
  emailId: string = '';
  cities = [
    {id: 1, name: 'MA, Boston'},
    {id: 2, name: 'FL, Miami'},
    {id: 3, name: 'NY, New York', disabled: true},
    {id: 4, name: 'CA, Los Angeles'},
    {id: 5, name: 'TX, Dallas'}
];
  fetchingDetails: boolean = false;
  partnerList = [];
  utcOnboardingPage: string = '';
  partnerId: string = '';
  partnerFlag: boolean = false;
  advertiserList = [];
  advertiserValue = null;
  partnerValue = null;
  partAdvFlag: boolean = false;
  AdvPartName: string = '';
  partnerNameFlag: boolean = false;
  userRoleFlag: boolean = true;
  advertiserId:  string;
  advertiserName: string = '';
  partnerName: string = '';
  currencyCode: string = '';
  timezone: string = '';
  loader = false;
  advertiserFlag = true;

  constructor(
    private _loginService: LoginService,
    private router: Router,
    private datePipe: DatePipe,
    private toastr: ToastrService,
    private mainscreenservice:MainScreenService

  ) {}

  ngOnInit(): void {
    this.mainscreenservice.app_header$.next('DV360 Youtube Ads Setup');
    this.emailId = history.state.id || this.mainscreenservice.decryptEmail(localStorage.getItem('dv360loggedInUser'),'dv360loggedInUser')
    this.partnerValue = null;
    this.advertiserValue = null;
    this.partnerNameFlag = false;
    this.AdvPartName = '';
    this.partnerId = '';
    this.advertiserId = '';
    this.advertiserName = '';
    this.partnerName = '';
    this.currencyCode = '';
    this.timezone = '';
    this.advertiserFlag = true;
    this.partAdvFlag = false;
    this.utcOnboardingPage = '';
    if (
      history.state.hasOwnProperty('utcOnboardingPage') &&
      history.state.utcOnboardingPage.length > 0
    ) {
      this.utcOnboardingPage = history.state.utcOnboardingPage;
    }
    this.fetchDetails(this.emailId);
  }
  fetchDetails(emailId) {
    this.fetchingDetails = true;

    if (this.mainscreenservice.partnerAndAdvertiserList.has('partnerList'))
    {
     this.setOptions(this.mainscreenservice.partnerAndAdvertiserList.get('partnerList').details);
    }
    else{
      this.fetchList(emailId)
    }
  }

  setOptions(response)
  {
    this.setPartnerList(response.partners);
    this.setAdvertiserList(response.advertisers);
  }

  fetchList(emailId)
  {

       this.loader = true;
       this.mainscreenservice.fetchList(emailId).subscribe((response) => {
        this.mainscreenservice.partnerAndAdvertiserList.set('partnerList',response);
        this.loader = false;
        if(!response.is_allowed)
        {
          this.toastr.error(
            `You don't have access to this tool, kindly reachout to your DV360 Admin`,
            'Error',
            {
              closeButton: true,
              positionClass: 'toast-top-right',
              timeOut: 5000,
            })
        }
        this.setPartnerList(response.details.partners);
        this.setAdvertiserList(response.details.advertisers);
      },
      (error)=>{
        this.loader = false;
        this.toastr.error(
          'Unable to Fetch','Error', {
            closeButton: true,
            positionClass: 'toast-bottom-right',
            timeOut: 3000,
          }
        );
      }
    );
  }

  setPartnerList(response) {
    const NOW = new Date();
    this.utcOnboardingPage = this.datePipe.transform(
      NOW,
      'yyyy-MM-dd HH:mm:ss',
      'UTC'
    )!;
    this.partnerList = response;
    this.fetchingDetails = false;
  }

  onPartnerChange(partner) {
    if(partner != undefined)
    {
    this.partnerId = partner.id;
    this.partnerName = partner.name;
      this.loader = true;
      this._loginService
        .fetchPartAdvList(this.partnerId, this.emailId)
        .subscribe((response) => {
          this.advertiserFlag = true;
          this.loader = false;
          this.advertiserList = this.convertToNgxStr(response['partAdvList']);
        },
        (error)=>{
          this.loader = false;
          this.toastr.error(error.message,'Error',{closeButton: true, positionClass: 'toast-bottom-right',timeOut: 3000})
        }
      );
      }
  }

  onAdvertiserChange(val :any) {
    if(val != undefined)
    {
    this.advertiserId = val.id;
    this.advertiserName = val.name;
    this.currencyCode = val.currency_code;
    this.timezone = val.timezone;
  
      
      if(!this.partnerValue)
      {
        this.loader = true;
      this._loginService.fetchPartnerName(this.advertiserId,this.emailId)
      .subscribe((response) => {
      
        this.loader = false;
        this.AdvPartName = JSON.parse(JSON.stringify(response['partnerName']));
        this.partnerNameFlag = true;
        this.partnerId = response.partnerId;
      });
    }
    
    }
  }



  setAdvertiserList(response) {
    this.advertiserList =  response;
    if(this.advertiserList.length >0)
      this.advertiserFlag = true;
    else
    this.advertiserFlag = false;
    this.partAdvFlag = false;
  }
  redirectToDashboardPage() {
    this.router.navigate(['/dv360Dashboard'], {
      state: {
        id: this.emailId,
        partnerName:
          this.partnerName.length > 0 ? this.partnerName : this.AdvPartName,
        partnerId: this.partnerId,
        advertiserName: this.advertiserName,
        advertiserId: this.advertiserId,
        currencyCode: this.currencyCode,
        timezone: this.timezone,
        utcOnboardingPage: this.utcOnboardingPage,
      },
    });
  }
  convertToNgxStr(data:any[]) :any[]
  {
    data.forEach(ix=> {
      ix['id'] = ix.Id;
        delete ix.Id
      ix['name'] = ix.Name;
        delete ix.Name
      }
  )
  return data.sort((a,b)=>a.name.localeCompare(b.name));
}

checkContinueBtnDis():boolean
{
 if(this.advertiserValue && this.partnerValue)
  return false;

  if(this.partnerNameFlag)
    return false;

  return true;
}

resetOptions()
{
  this.partnerNameFlag = false;
  this.partnerValue = null;
  this.advertiserValue = null;
  this.setOptions(this.mainscreenservice.partnerAndAdvertiserList.get('partnerList').details);
}
}