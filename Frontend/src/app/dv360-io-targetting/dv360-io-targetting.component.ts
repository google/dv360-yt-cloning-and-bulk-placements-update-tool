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

import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { map, startWith } from 'rxjs';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatListModule } from '@angular/material/list';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Dv360IoTargetService } from './dv360-io-targetting.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ListBoxData } from './models/io-targetting-interface';
import { Dv360DemographicsComponent } from './dv360-demographics/dv360-demographics.component';
import { Dv360CloneIoService } from '../dv360-clone-io/dv360-clone-io.service';
import { ToastrModule, ToastrService } from 'ngx-toastr';
import { BrandSafetyLineItemComponent } from '../brand-safety-line-item/brand-safety-line-item.component';
import { LanguageInclusionLIComponent } from '../language-inclusion-li/language-inclusion-li.component';
import { Dv360DemographicsAdgrpComponent } from './dv360-demographics-adgrp/dv360-demographics-adgrp.component';
import { Dv360EnvironmentComponent } from './dv360-environment/dv360-environment.component';
import { Dv360DeviceComponent } from './dv360-device/dv360-device.component';
import { Dv360BrandSafetyComponent } from './dv360-brand-safety/dv360-brand-safety.component';
import { Dv360IoGeographyComponent } from './dv360-io-geography/dv360-io-geography.component';
import { MatRadioModule } from '@angular/material/radio';
import { DateTimeComponent } from './date-time/date-time.component';
import { ChannelsComponent } from './channels/channels.component';
import { CategoryTargetingComponent } from '../category-targeting/category-targeting.component';
import { ListboxComponent } from '../common-modules/listbox/listbox.component';
import { AD_GROUP_TARGET_OPTIONS, IO_TARGET_OPTIONS, LINE_TARGET_OPTIONS, TreeIndex } from '../li-ad-group-ads-tree/models/li-ad-group.model';
import { LiAdGroupAdsTreeService } from '../li-ad-group-ads-tree/li-ad-group-ads-tree.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MainScreenService } from '../main-screen/main-screen.service';
import { AD_GRP_MAX_COUNT, AD_GRP_MAX_COUNT_MSG } from './models/targeting.model';
@Component({
  selector: 'app-dv360-io-targetting',
  standalone: true,
  imports: [
    CommonModule,
    MatSelectModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatChipsModule,
    MatIconModule,
    MatInputModule,
    MatListModule,
    MatTabsModule,
    MatProgressSpinnerModule,
    MatSlideToggleModule,
    MatTooltipModule,
    ToastrModule,
    Dv360DemographicsComponent,
    BrandSafetyLineItemComponent,
    Dv360DemographicsAdgrpComponent,
    LanguageInclusionLIComponent,
    Dv360EnvironmentComponent,
    Dv360DeviceComponent,
    Dv360BrandSafetyComponent,
    MatIconModule,
    ListboxComponent,
    Dv360IoGeographyComponent,
    MatRadioModule,
    DateTimeComponent,
    ChannelsComponent,
    CategoryTargetingComponent,
  ],
  templateUrl: './dv360-io-targetting.component.html',
  styleUrl: './dv360-io-targetting.component.scss',
})
export class Dv360IoTargettingComponent implements AfterViewInit ,OnChanges {
  selelectedTabs = ['Affinity', 'In-Market'];
  @Input() treeIndex :TreeIndex
  @Output() liimitcheck = new EventEmitter();
  appsTargetingIOData: any = {};
  deviceIncLists: any;
  categorytargetingData: any = {};
  deliveryVal = [];
  onDemandCheck = false;
  yChannelTargetingIOData: any = {};
  advertiserId: any;
  selectedIoId: any;
  timezone: string = '';
  advertiserName: any;
  partnerName: any;
  negativeKeywordsDetails: any;
  livestreamCheck = false;
  utcOnboardingPage: string = '';
  demoAdGrp: any;
  itemControl = new FormControl();
  urlsTargetingIOData: {} = {}
  populateFlag = false;
  toggleBtn = false;
  languageTargetingIO: any = {
    name: '',
    id: '',
    calledFrom: '',
    langIdLists: [],
  };
  lastFilter = '';
  prevSelectorClass: any;
  prevSelectorStyle: any;
  ioRouterFlag = false;
  ioTargetData: Object = null;
  mainData = JSON.parse(localStorage.getItem('audienceAffinity'));
  afntyincListOptions = [];
  afntyexcListOptions = [];
  inMarincListOptions = [];
  inMarexcListOptions = [];
  option: string = '';
  responseReceived: any;
  partnerId: string = '';
  selectedCampaignId: any;
  newCampaignId: any;
  newCampaignName: any;
  newIOName: any;

  afntyIncStedItems: { id: string | number; label: string }[] = [];
  afntyexcStedItems: { id: string | number; label: string }[] = [];
  languageInclusionLI: any = {};

  demographicsIOData: any;
  inMarIncStedItems: { id: string | number; label: string }[] = [];
  inMarexcStedItems: { id: string | number; label: string }[] = [];
  emailId: string = '';
 
  insertionorderIdNew: string = '';
  isAffinity = true;
  selectedTarget :string;
  selectedLineItem:[]=[]
  treeLevel:number;
  navbarOption :string[] = [];
  keywordsTargetingDataIO  = {}
  constructor(
    public iotargetservice: Dv360IoTargetService,
    private route: ActivatedRoute,
    private snackBar:MatSnackBar,
    public cloneioservice: Dv360CloneIoService,
    private router: Router,
    private toastr:ToastrService,
    private mainscreenservice:MainScreenService,
    public liadserv:LiAdGroupAdsTreeService
  ) {
    this.mainscreenservice.app_header$.next('DV360 Youtube Ads Setup');
    this.getfileteredOptions('Affinity');
  }
  ngAfterViewInit(): void {
    document.getElementById('tar0').childNodes[0].childNodes[0]['style'].color =
      '#fff';
      if(this.ioRouterFlag)
      document.getElementById('tar1')['style'].background =
      'lightgray';
  }

ngOnChanges(): void {
  this.treeLevel = !this.ioRouterFlag ? Object.keys(this.treeIndex).length :null;
}

  ngOnInit() {
    this.emailId = history.state.email;
    this.iotargetservice.emailId = this.emailId;
    this.timezone = history.state.timezone;
    this.ioRouterFlag = Boolean(this.route.snapshot.params['ioflag']) || false;
    this.advertiserId = Number(history.state.advertiserId);
    this.insertionorderIdNew = history.state.newIOId;
    this.advertiserName = history.state.advertiserName;
    this.partnerName = history.state.partnerName;
    this.partnerId = history.state.partnerId;
    this.selectedCampaignId = history.state.selectedCampaignId;
    this.newCampaignId = history.state.newCampaignId;
    this.newCampaignName = history.state.newCampaignName;
    this.newIOName = history.state.newIOName;
    this.selectedIoId = history.state.selectedIoId;
    this.utcOnboardingPage = history.state.utcOnboardingPage;
    if (this.ioRouterFlag) {
      this.navbarOption = IO_TARGET_OPTIONS;
    
    } 
    else {
       if (this.treeLevel == 1) {   
      this.setCategoryExclusion();
      this.navbarOption = LINE_TARGET_OPTIONS;
      this.selectedTarget = LINE_TARGET_OPTIONS[0];
    } 
    if (this.treeLevel == 2) {
      this.setdemoGraphicData(this.responseReceived);
      this.navbarOption = AD_GROUP_TARGET_OPTIONS;
      this.selectedTarget = AD_GROUP_TARGET_OPTIONS[0];
    }
   
  }
    this.populatelist();
    this.itemControl.valueChanges
      .pipe(
        startWith<string>(''),
        map((value) => (typeof value === 'string' ? value : this.lastFilter)),
        map((filter) => this.iotargetservice.filter(filter, this.mainData))
      )
      .subscribe((data) => {
        if (this.isAffinity) {
          if (!this.toggleBtn) {
            this.afntyincListOptions = data;
          } else {
            this.afntyexcListOptions = data;
          }
        } else {
          if (!this.toggleBtn) {
            this.inMarincListOptions = data;
          } else {
            this.inMarexcListOptions = data;
          }
        }
      });
  }

  populatelist() {
    if (this.ioRouterFlag) {
      this.populateFlag = true;
      this.iotargetservice.fetchIoTargetingList(this.advertiserId,this.selectedIoId,this.emailId)
        .subscribe((rdata) => {
         delete rdata['Affinity & In Market Targeting - Exclude'];
         delete rdata['Affinity & In Market Targeting - Include'];
          this.ioTargetData = { ...rdata };
          this.iotargetservice.ioTargetLevelData = rdata;
          console.log('this.ioTargetData', this.ioTargetData);
          this.populateFlag = false;       
          this.selectedTarget = IO_TARGET_OPTIONS[0];
          this.setdemoGraphicData(rdata);
        });
    }
  }

  setCheckbox(name: string,optionList: { id: string | number; label: string }[]): boolean {
    return optionList.map((re) => re.label).includes(name);
  }
  setDisabled(name: string,optionList: { id: string | number; label: string }[]): boolean {
    return optionList.map((re) => re.label).includes(name);
  }

  setOptionAndValues() {
    this.afntyIncStedItems = [];
    this.afntyexcStedItems = [];
    this.inMarIncStedItems = [];
    this.inMarexcStedItems = [];
      this.afntyincListOptions.forEach((res) => {
      
          for (let k of (this.ioRouterFlag ?this.iotargetservice.ioTargetLevelData['Affinity & In Market Targeting - Include'].split(';'): this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Affinity & In Market Targeting - Include']))) {
            if (k == res.googleAudienceId) {
              this.afntyIncStedItems.push({
                label: res.displayName,
                id: res.googleAudienceId,
              });
            }
          }
        
      });

      this.afntyexcListOptions.forEach((resi) => {
      
            for (let i of (this.ioRouterFlag ?this.iotargetservice.ioTargetLevelData['Affinity & In Market Targeting - Exclude'].split(';'): this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Affinity & In Market Targeting - Exclude']))) {
            if (i == resi.googleAudienceId) {
              this.afntyexcStedItems.push({
                label: resi.displayName,
                id: resi.googleAudienceId,
              });
            }
          }
        });

      this.inMarincListOptions.forEach((resm) => {
          for (let k of (this.ioRouterFlag ?this.iotargetservice.ioTargetLevelData['Affinity & In Market Targeting - Include'].split(';'): this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Affinity & In Market Targeting - Include']))) {
            if (k == resm.googleAudienceId) {
              this.inMarIncStedItems.push({
                label: resm.displayName,
                id: resm.googleAudienceId,
              });
            }
          }
        
      });

      this.inMarexcListOptions.forEach((resim) => {
          for (let i of (this.ioRouterFlag ?this.iotargetservice.ioTargetLevelData['Affinity & In Market Targeting - Exclude'].split(';'): this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Affinity & In Market Targeting - Exclude']))) {
            if (i == resim.googleAudienceId) {
              this.inMarexcStedItems.push({
                label: resim.displayName,
                id: resim.googleAudienceId,
              });
            }
          }
        
      });
    
  }

  tabChange(event) {
    if (event.tab.textLabel == 'Affinity') {
      this.isAffinity = true;
    } else {
      this.isAffinity = false;
    }
  }
  getfileteredOptions(label?) {
    this.afntyincListOptions = JSON.parse(
      localStorage.getItem('audienceAffinity')
    );
    this.afntyexcListOptions = JSON.parse(
      JSON.stringify(this.afntyincListOptions)
    );
    this.inMarexcListOptions = JSON.parse(
      localStorage.getItem('audienceInMarket')
    );
    this.inMarincListOptions = JSON.parse(
      JSON.stringify(this.inMarexcListOptions)
    );
    this.mainData =
      label == 'Affinity'
        ? JSON.parse(
          JSON.stringify(JSON.parse(localStorage.getItem('audienceAffinity')))
        )
        : JSON.parse(
          JSON.stringify(JSON.parse(localStorage.getItem('audienceInMarket')))
        );
  }

  openDetailsEditFormDialog(option, elementSelector) {
   if(this.ioRouterFlag && option == 'Audience List')
    return;
    document.getElementById('tar0').classList.remove('menu-selected');
    document.getElementById('tar0').childNodes[0].childNodes[0]['style'].color =
      'black';
    if (this.prevSelectorClass != undefined) {
      this.prevSelectorClass._hostElement.classList.remove('menu-selected');
      this.prevSelectorStyle.style.color = 'black';
    }

    elementSelector._hostElement.classList.add('menu-selected');
    elementSelector._hostElement.childNodes[0].childNodes[0].style.color =
      '#fff';
    switch (option) {
      case 'Demographics':
        this.setdemoGraphicData(this.ioTargetData);
        this.selectedTarget = IO_TARGET_OPTIONS[0];
        break;

      case 'Audience List':
        if(this.ioRouterFlag)
         return;
        this.selectedTarget = IO_TARGET_OPTIONS[1];
        this.isAffinity = true;
        this.setOptionAndValues();
        break;

      case 'Category exclusions':
        this.selectedTarget = LINE_TARGET_OPTIONS[0];
        this.setCategoryExclusion();
        break;

      case 'Language':    
        if (this.ioRouterFlag) {
          this.selectedTarget = IO_TARGET_OPTIONS[8]
          this.setLanguageTargetingData(this.ioTargetData);
        } else  {
          this.selectedTarget = LINE_TARGET_OPTIONS[4];
          this.languageInclusionLI['langIdLists'] = this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]?.['Language Targeting - Include'])        
        }
        break;

      case 'Environment':
        this.selectedTarget = IO_TARGET_OPTIONS[11];
        break;

      case 'Device':
      
        if(this.ioRouterFlag)
        {
          this.selectedTarget = IO_TARGET_OPTIONS[12];
         this.deviceIncLists = this.ioTargetData;
        }
        else{
          this.selectedTarget = LINE_TARGET_OPTIONS[5];
          this.deviceIncLists =  this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]['Device Targeting - Include']
        }
        break;

      case 'Brand Safety':
        this.selectedTarget = IO_TARGET_OPTIONS[10];
        break;

      case 'Keyword exclusions':
        this.selectedTarget = LINE_TARGET_OPTIONS[1];
          this.keywordsTargetingDataIO['Exclude'] = this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]?.['Keyword Targeting - Exclude'])
          this.keywordsTargetingDataIO['negativeKeywordList'] = this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]?.['Keyword List Targeting - Exclude'])
          this.selectedTarget = LINE_TARGET_OPTIONS[1]
        break;

      case 'Keyword Targeting':
        if (this.ioRouterFlag) { 
          this.selectedTarget = IO_TARGET_OPTIONS[3];
          this.keywordsTargetingDataIO['Include']= this.iotargetservice.formatTaregtData(this.iotargetservice.ioTargetLevelData['Keyword Targeting - Include']); 
          this.keywordsTargetingDataIO['Exclude']= this.iotargetservice.formatTaregtData(this.iotargetservice.ioTargetLevelData['Keyword Targeting - Exclude']);
          this.keywordsTargetingDataIO['negativeKeywordList'] = this.iotargetservice.formatTaregtData(this.iotargetservice.ioTargetLevelData['Keyword List Targeting - Exclude']);
        }
        break;

      case 'Keywords':
        this.keywordsTargetingDataIO['Include'] = this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]?.['Keyword Targeting - Include'])
        this.keywordsTargetingDataIO['Exclude'] =  this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]?.['Keyword Targeting - Exclude']);
        this.selectedTarget =  AD_GROUP_TARGET_OPTIONS[3];
        break;

      case 'Apps':
        this.selectedTarget = IO_TARGET_OPTIONS[4];
        if (this.ioRouterFlag) {         
          this.appsTargetingIOData['Exclude'] =
          this.iotargetservice.formatTaregtData(this.iotargetservice.ioTargetLevelData['App Targeting - Exclude']);
          this.appsTargetingIOData['Include'] =
          this.iotargetservice.formatTaregtData(this.iotargetservice.ioTargetLevelData['App Targeting - Include']);
        } else  {
          this.appsTargetingIOData['Exclude'] =
          this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]?.['Placement Targeting - Apps - Exclude']);
          this.appsTargetingIOData['Include'] =
          this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]?.['Placement Targeting - Apps - Include']); 
        }
        break;

      case 'URLs':
        this.selectedTarget =  IO_TARGET_OPTIONS[5];
        if (this.ioRouterFlag) {
          
          this.urlsTargetingIOData['Exclude'] =
          this.iotargetservice.formatTaregtData(this.iotargetservice.ioTargetLevelData['Site Targeting - Exclude']);
          this.urlsTargetingIOData['Include'] =
          this.iotargetservice.formatTaregtData(this.iotargetservice.ioTargetLevelData['Site Targeting - Include']);
        } else  {
          this.selectedTarget =  IO_TARGET_OPTIONS[5];
          this.urlsTargetingIOData['Exclude'] =
          this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]?.['Placement Targeting - URLs - Exclude']);
          this.urlsTargetingIOData['Include'] =
          this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]?.['Placement Targeting - URLs - Include']); 
        
        }
        break;

      case 'Geography':
        this.selectedTarget = IO_TARGET_OPTIONS[7];
        
        if (!this.ioRouterFlag) {
          this.selectedTarget = LINE_TARGET_OPTIONS[3];
          this.geographyLI['Geography Targeting - Include'] =this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]?.['Geography Targeting - Include'];
          this.geographyLI['Geography Targeting - Exclude'] =this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]?.['Geography Targeting - Exclude'];
        }
        break;

      case 'Viewability':
        this.selectedTarget = IO_TARGET_OPTIONS[9];
        break;

      case 'Condtent Delivery Type(Stream Type) Targeting':
        this.populateDeliveryValue();
        break;

      case 'Day & Time':
        this.selectedTarget = IO_TARGET_OPTIONS[6]
        if (!this.ioRouterFlag) {
          this.selectedTarget = LINE_TARGET_OPTIONS[2]
          this.dateTimeLI['dayAndTimeDetails'] =this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]?.dayAndTimeDetails;
        }
        break;

      case 'Channel':
        this.selectedTarget = IO_TARGET_OPTIONS[13];
        break;

      case 'Category Targeting':
        this.setCategoryTargetingValue();              
        this.selectedTarget = IO_TARGET_OPTIONS[2];
        break;

      case 'Youtube Channel':
        this.selectedTarget =  AD_GROUP_TARGET_OPTIONS[6];
        this.yChannelTargetingIOData['Exclude'] =
          this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]?.['Placement Targeting - YouTube Channels - Exclude']);
          this.yChannelTargetingIOData['Include'] =
          this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]?.['Placement Targeting - YouTube Channels - Include']); 
        
        break;
      case 'Youtube Video':
        this.selectedTarget =  AD_GROUP_TARGET_OPTIONS[7];
        this.vChannelTargetingIOData['Exclude'] =
        this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]?.['Placement Targeting - YouTube Videos - Exclude']);
        this.vChannelTargetingIOData['Include'] =
        this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]?.['Placement Targeting - YouTube Videos - Include']); 
        break;
    }
    this.prevSelectorClass = elementSelector;
    this.prevSelectorStyle =
      elementSelector._hostElement.childNodes[0].childNodes[0];
  }

  populateDeliveryValue(): void {

  }

  changeViewability(e: { source: any; value: string }): void {
    this.iotargetservice.ioTargetLevelData[
      'Viewability Targeting Active View'
    ] = e.value;
  }

  updateDelivery(val: boolean, label: string): void {
    if (val) {
      if (this.deliveryVal.indexOf(label) == -1) this.deliveryVal.push(label);
    } else {
      const ind = this.deliveryVal.indexOf(label);
      ind != -1 && this.deliveryVal.splice(ind, 1);
    }
    if (
      this.deliveryVal.indexOf('livestream;') > -1 &&
      this.deliveryVal.indexOf('on-demand;') > -1
    )
      this.iotargetservice.ioTargetLevelData['Content Stream Type Targeting'] =
        '';
    else
      this.iotargetservice.ioTargetLevelData['Content Stream Type Targeting'] =
        this.deliveryVal.join('');
  }

  optionClicked(event: Event, item: any) {
    event.stopPropagation();
    this.toggleSelectionCheckbox(item, event);
  }
  geographyLI = {};
  dateTimeLI = {};
  

  category_exclusionLI: any = {};
  setCategoryExclusion() {
    this.category_exclusionLI['Inventory Mode'] = (this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]?.['Inventory Mode'])
  }

  toggleSelectionCheckbox(item: any, event) {
    if(this.treeLevel > 1 && this.iotargetservice.checkLimit(this.treeIndex) >= AD_GRP_MAX_COUNT){
      event.source.checked = !event.checked;
      this.showLimitError()
      return;
    }
    item.selected = !item.selected;
    if (event.checked) {
      if (!this.toggleBtn) {
        this.isAffinity
          ? this.afntyIncStedItems.push({
            label: item.displayName,
            id: item.googleAudienceId,
          })
          : this.inMarIncStedItems.push({
            label: item.displayName,
            id: item.googleAudienceId,
          });
      } else {
        this.isAffinity
          ? this.afntyexcStedItems.push({
            label: item.displayName,
            id: item.googleAudienceId,
          })
          : this.inMarexcStedItems.push({
            label: item.displayName,
            id: item.googleAudienceId,
          });
      }
    } else {
      if (!this.toggleBtn) {
        if (this.isAffinity) {
          const i = this.afntyIncStedItems.findIndex(
            (value) => value.label === item.displayName
          );
          this.afntyIncStedItems.splice(i, 1);
        } else {
          const i = this.inMarIncStedItems.findIndex(
            (value) => value.label === item.displayName
          );
          this.inMarIncStedItems.splice(i, 1);
        }
      } else {
        if (this.isAffinity) {
          const i = this.afntyexcStedItems.findIndex(
            (value) => value.label === item.displayName
          );
          this.afntyexcStedItems.splice(i, 1);
        } else {
          const i = this.inMarexcStedItems.findIndex(
            (value) => value.label === item.displayName
          );
          this.inMarexcStedItems.splice(i, 1);
        }
      }
    }  
    this.updateAudienceList(
      this.afntyIncStedItems,
      this.afntyexcStedItems,
      this.inMarIncStedItems,
      this.inMarexcStedItems
    );
 
  }
  showLimitError()
  {
    this.toastr.error(AD_GRP_MAX_COUNT_MSG,'Error',{closeButton:true,positionClass:'toast-bottom-right',timeOut:2500});
  }

  toggleInclusionOrExclusion(event) {
    this.toggleBtn = event ? true : false;
  }
  getGeoData(value)
  {
    this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]['Geography Targeting - Include'] = value.incList;
    this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]['Geography Targeting - Exclude'] = value.excList;
  }

  getDayTime(value)
  {
    this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].dayAndTimeDetails = value;
  }

  generateSdf() {
    console.log(
      'this.iotargetservice.ioTargetLevelData',
      this.iotargetservice.ioTargetLevelData
    );
    this.router.navigate(['/lineItem-AdGroup-Ads-Tree'], {
      state: {
        partnerName: this.partnerName,
        partnerId: this.partnerId,
        advertiserName: this.advertiserName,
        advertiserId: this.advertiserId,
        newIOId: this.insertionorderIdNew,
        newCampaignId: this.newCampaignId,
        selectedCampaignId: this.selectedCampaignId,
        timezone: this.timezone,
        newCampaignName: this.newCampaignName,
        newIOName: this.newIOName,
        utcOnboardingPage: this.utcOnboardingPage,
        email: this.emailId,
        ioId: this.selectedIoId,
      },
    });
  }

  remove(item: any): void {
    if (this.isAffinity) {
      if (!this.toggleBtn) {
        const i = this.afntyIncStedItems.findIndex(
          (value) => value.label === item.label
        );
        this.afntyIncStedItems.splice(i, 1);
      } else {
        const i = this.afntyexcStedItems.findIndex(
          (value) => value.label === item.label
        );
        this.afntyexcStedItems.splice(i, 1);
      }
    } else {
      if (!this.toggleBtn) {
        const i = this.inMarIncStedItems.findIndex(
          (value) => value.label === item.label
        );
        this.inMarIncStedItems.splice(i, 1);
      } else {
        const i = this.inMarexcStedItems.findIndex(
          (value) => value.label === item.label
        );
        this.inMarexcStedItems.splice(i, 1);
      }
    }
    this.updateAudienceList(
      this.afntyIncStedItems,
      this.afntyexcStedItems,
      this.inMarIncStedItems,
      this.inMarexcStedItems
    );
  }

  ClearAllAff() {
    !this.toggleBtn ? (this.afntyIncStedItems = []) : (this.afntyexcStedItems = []);
    this.updateAudienceList(this.afntyIncStedItems,this.afntyexcStedItems,this.inMarIncStedItems,this.inMarexcStedItems);
  }
  ClearAllMar() {
    !this.toggleBtn ? (this.inMarIncStedItems = []) : (this.inMarexcStedItems = []);
    this.updateAudienceList(this.afntyIncStedItems,this.afntyexcStedItems,this.inMarIncStedItems,this.inMarexcStedItems);
  }

  keyworddateLi: any = {};
  appDataLI: any = {};
  setdemoGraphicData(inputData) {
    if (this.ioRouterFlag) {
      if (
        this.iotargetservice &&
        !(
          this.iotargetservice.demoAge == null &&
          this.iotargetservice.demoParentalStatus == null &&
          this.iotargetservice.demoHouseholdIncome == null &&
          this.iotargetservice.demoGenders == null
        )
      ) {
        this.demographicsIOData = {
          'Demographic Targeting Age': this.iotargetservice.demoAge,
          'Demographic Targeting Gender': this.iotargetservice.demoGenders,
          'Demographic Targeting Household Income':
            this.iotargetservice.demoHouseholdIncome,
          'Demographic Targeting Parental Status':
            this.iotargetservice.demoParentalStatus,
          name: '',
          id: '',
          calledFrom: 'IO',
        };
      } else if (
        this.iotargetservice &&
        this.iotargetservice.demoAge == null &&
        this.iotargetservice.demoParentalStatus == null &&
        this.iotargetservice.demoHouseholdIncome == null &&
        this.iotargetservice.demoGenders == null
      ) {
        if (inputData) {
          this.demographicsIOData = {
            'Demographic Targeting Age': inputData['Demographic Targeting Age'],
            'Demographic Targeting Gender':
              inputData['Demographic Targeting Gender'],
            'Demographic Targeting Household Income':
              inputData['Demographic Targeting Household Income'],
            'Demographic Targeting Parental Status':
              inputData['Demographic Targeting Parental Status'],
            name: '',
            id: '',
            calledFrom: 'IO',
          };
        }
      }
    }
    if (this.treeLevel == 2) {
              this.demoAdGrp = {
                age: this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Demographic Targeting Age']),
                gender: this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Demographic Targeting Gender']),
                householdIncome: this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Demographic Targeting Household Income']),
                parentalStatus: this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Demographic Targeting Parental Status'])
              };
            } 
  }
 
  setLanguageTargetingData(inputData) {
     if (this.ioRouterFlag) {
      this.languageTargetingIO['calledFrom'] = 'IO';
      this.languageTargetingIO['isExclusion'] = this.iotargetservice.language_Target_IO['isExclusion']
      if ((this.iotargetservice.ioTargetLevelData['Language Targeting - Exclude']
        .length > 0 ||
        this.iotargetservice.ioTargetLevelData['Language Targeting - Include']
          .length > 0)
      ) {
        this.languageTargetingIO['langIdLists'] =
          this.iotargetservice.ioTargetLevelData['Language Targeting - Exclude']
            .slice(0, -1)
            .split(';')
            .filter(Boolean).length > 0
            ? this.iotargetservice.ioTargetLevelData[
              'Language Targeting - Exclude'
            ]
              .slice(0, -1)
              .split(';')
              .filter(Boolean)
            : this.iotargetservice.ioTargetLevelData[
              'Language Targeting - Include'
            ]
              .slice(0, -1)
              .split(';')
              .filter(Boolean);
      }
      else {
        if (this.iotargetservice.ioTargetLevelData['Language Targeting - Exclude']
          .length == 0 && this.iotargetservice.ioTargetLevelData['Language Targeting - Include']
            .length == 0) {
          this.languageTargetingIO['langIdLists'] = ""
        }
      }
    }
  }
 
  isSaveBtnDis = true;
  vChannelTargetingIOData: any = {};
  getApplist(event: ListBoxData) {
    if (this.ioRouterFlag) {
      this.iotargetservice.ioTargetLevelData['App Targeting - Exclude'] =this.iotargetservice.setListData(event.excList);
      this.iotargetservice.ioTargetLevelData['App Targeting - Include'] =this.iotargetservice.setListData(event.incList);
    } 
    else 
    {
      this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Placement Targeting - Apps - Exclude'] = this.iotargetservice.setListData(event.excList);
      this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Placement Targeting - Apps - Include'] = this.iotargetservice.setListData(event.incList);
      this.liimitcheck.emit(this.treeIndex);
    }
  }

  getUrllist(event: ListBoxData) {
    if (this.ioRouterFlag) {
      this.iotargetservice.ioTargetLevelData['Site Targeting - Exclude'] =this.iotargetservice.setListData(event.excList);
      this.iotargetservice.ioTargetLevelData['Site Targeting - Include'] =this.iotargetservice.setListData(event.incList);
    } 
    else {
    
      this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Placement Targeting - URLs - Exclude'] = this.iotargetservice.setListData(event.excList);
      this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Placement Targeting - URLs - Include'] = this.iotargetservice.setListData(event.incList);
      this.liimitcheck.emit(this.treeIndex);
    }
  }
  getKeywordList(event: ListBoxData) {
    if (this.ioRouterFlag) {
      this.iotargetservice.ioTargetLevelData['Keyword Targeting - Exclude'] = this.iotargetservice.setListData(event.excList);
      this.iotargetservice.ioTargetLevelData['Keyword Targeting - Include'] = this.iotargetservice.setListData(event.incList);
      this.iotargetservice.ioTargetLevelData['Keyword List Targeting - Exclude'] = this.iotargetservice.setListData(event.negativeKeywords);

    } else if (this.treeLevel == 1) {
      this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]['Keyword Targeting - Exclude'] =  this.iotargetservice.setListData(event.excList);
      this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]['Keyword List Targeting - Exclude'] =  this.iotargetservice.setListData(event.negativeKeywords);
    }
     else if(this.treeLevel == 2){
      this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Keyword Targeting - Exclude'] = this.iotargetservice.setListData(event.excList);
      this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Keyword Targeting - Include'] = this.iotargetservice.setListData(event.incList);
      this.liimitcheck.emit(this.treeIndex);
    }
  }
  getYoutubeChannellist(event) {
    this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Placement Targeting - YouTube Channels - Exclude'] = this.iotargetservice.setListData(event.excList);
    this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Placement Targeting - YouTube Channels - Include'] = this.iotargetservice.setListData(event.incList);
    this.liimitcheck.emit(this.treeIndex);
  }

  getVideoChannellist(event) {
    this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Placement Targeting - YouTube Videos - Exclude'] = this.iotargetservice.setListData(event.excList);
    this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Placement Targeting - YouTube Videos - Include'] = this.iotargetservice.setListData(event.incList);
    this.liimitcheck.emit(this.treeIndex);
  }

  setCategoryTargetingValue() {
    if (this.ioRouterFlag) {
       this.categorytargetingData['catExcList'] = this.iotargetservice.formatTaregtData(this.iotargetservice.ioTargetLevelData["Category Targeting - Exclude"]);
       this.categorytargetingData['catIncList'] = this.iotargetservice.formatTaregtData(this.iotargetservice.ioTargetLevelData["Category Targeting - Include"]);
    }
      else {
        this.categorytargetingData['catExcList'] = this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Category Targeting - Exclude']);
        this.categorytargetingData['catIncList'] =  this.iotargetservice.formatTaregtData(this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Category Targeting - Include']);
      }
    
  }

  updateAudienceList(afIncList, affExList, inMarIncList, inMarExList): void {

    const incList = this.iotargetservice.setListData(afIncList.map((ai) => ai.id)).concat(this.iotargetservice.setListData(inMarIncList.map((ai) => ai.id)));
    const excList = this.iotargetservice.setListData(affExList.map((ai) => ai.id)).concat(this.iotargetservice.setListData(inMarExList.map((ai) => ai.id)));

    if (this.ioRouterFlag) {
      this.iotargetservice.ioTargetLevelData['Affinity & In Market Targeting - Include'] = incList
      this.iotargetservice.ioTargetLevelData['Affinity & In Market Targeting - Exclude'] = excList
    }
    else {
      this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Affinity & In Market Targeting - Include'] = incList
      this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Affinity & In Market Targeting - Exclude'] = excList
    }
  }

  getCategoryValues(values:{incList:[],excList:[]}){
  if(this.ioRouterFlag)
   {
    this.iotargetservice.ioTargetLevelData['Category Targeting - Include'] = this.iotargetservice.setListData(values.incList)
    this.iotargetservice.ioTargetLevelData['Category Targeting - Exclude'] =  this.iotargetservice.setListData(values.excList)
   } 
   else
   {
    this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Category Targeting - Include'] =  this.iotargetservice.setListData(values.incList)
    this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Category Targeting - Exclude'] =  this.iotargetservice.setListData(values.excList)
   }
  }

  getLanguageValues(event)
  {
    this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]['Language Targeting - Include'] = this.iotargetservice.setListData(event)
  }
  getDemoGraphicData(values)
  {
   this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Demographic Targeting Age'] = values['Demographic Targeting Age'];
   this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Demographic Targeting Gender'] = values['Demographic Targeting Gender'];
   this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Demographic Targeting Household Income'] = values['Demographic Targeting Household Income']; 
   this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['Demographic Targeting Parental Status'] = values['Demographic Targeting Parental Status'];
  }

  getCategoryExclc(value)
  {
    this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]['Inventory Mode'] = value;
  }

  bulkUpdateSubmit() :void{
    for(let index of this.selectedLineItem)
    {
     this.liadserv.bulkUpdateLineItem(Number(index),this.treeIndex.LineItemIndex);
    }
    this.snackBar.open('Applied Successfully','Close',{duration: 1000,});
  }

  getDeviceData(event):void
  {
    this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]['Device Targeting - Include'] = event.include
    this.liadserv.NonIoLevelData[this.treeIndex.LineItemIndex]['Device Targeting - Exclude'] = event.exclude
  }
}