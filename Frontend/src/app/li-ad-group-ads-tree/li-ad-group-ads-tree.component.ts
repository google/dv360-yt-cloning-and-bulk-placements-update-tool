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

import { ChangeDetectorRef, Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NestedTreeControl } from '@angular/cdk/tree';
import { MatTreeNestedDataSource, MatTreeModule } from '@angular/material/tree';
import { MatButtonModule } from '@angular/material/button';
import { MatSidenav } from '@angular/material/sidenav';
import { MatSidenavContent } from '@angular/material/sidenav';
import { MatSidenavContainer } from '@angular/material/sidenav';
import { DatePipe, CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { NgModule } from '@angular/core';
import { MatNativeDateModule } from '@angular/material/core';
import { LiAdGroupAdsTreeService } from './li-ad-group-ads-tree.service';
import { DetailsEditFormComponent } from '../details-edit-form/details-edit-form.component';
import { concatMap, of, Subscription } from 'rxjs';
import { DetailsEditFormService } from '../details-edit-form/details-edit-form.service';
import { Dv360IoTargetService } from '../dv360-io-targetting/dv360-io-targetting.service';
import { TreeIndex } from './models/li-ad-group.model';
import { ToastrService } from 'ngx-toastr';
import { MainScreenService } from '../main-screen/main-screen.service';
import { AD_GRP_MAX_COUNT } from '../dv360-io-targetting/models/targeting.model';
import { Router } from '@angular/router';
interface dataNode {
  name: string;
  children?: dataNode[];
  id: string;
}

@Component({
  selector: 'app-li-ad-group-ads-tree',
  standalone: true,
  providers: [MatDatepickerModule, MatNativeDateModule, NgModule, DatePipe],
  imports: [
    FormsModule,
    CommonModule,
    MatSidenav,
    MatSidenavContainer,
    MatSidenavContent,
    MatTooltipModule,
    DetailsEditFormComponent,
    ReactiveFormsModule,
    MatSlideToggleModule,
    MatInputModule,
    MatExpansionModule,
    MatIconModule,
    MatSelectModule,
    MatFormFieldModule,
    MatTreeModule,
    MatProgressSpinner,
    MatButtonModule,
    MatIconModule,
  ],
  templateUrl: './li-ad-group-ads-tree.component.html',
  styleUrl: './li-ad-group-ads-tree.component.scss',
})
export class LiAdGroupAdsTreeComponent {
  treeControl = new NestedTreeControl<dataNode>((node) => node.children);
  dataSource = new MatTreeNestedDataSource<dataNode>();
  treeResponse: dataNode[] = [];
  advertiserId: string = '';
  isAPICallDone: boolean = false;
  insertionOrderId: string = '';
  lineItemNameAndIdMap: {} = {};
  isDownloading: boolean = false;
  adGroupNameAndIdMap: {} = {};
  adsNameAndIdMap: {} = {};
  private subscriptions = new Subscription();
  opened: boolean = true;
  treeIndex: TreeIndex;
  responseReceived: any = { lineItemDetails: [] };
  formEnable = false;
  emailId: string = '';
  isStreamAPIDone = false;
  lineItemCounter: number = 1;
  partnerId: string = '';
  adGroupCounter: number = 1;
  adsMandatoryFields: string[] = ['Name', 'Status', 'Video Id'];
  adsCounter = 1;
  responseInvalid: boolean = false;
  invalidItems: string[] = [];
  newInsertionOrderId: string = '';
  formData: object = {};
  prevSelector: any;
  prevAdSelector: any
  newCampaignName: string
  newIOName: string;
  partnerName: string;
  advertiserName: string;
  timezone: string = '';
  selectedCampaignId: any;
  newCampaignId: any;
  utcOnboardingPage: string = '';
  lineItemStartTime: string = '';
  linitemdata = [];
  currentSelector: HTMLElement;
  currentAdSelector: HTMLElement;
  loader = false;
  validatedVideoIds = false;
  disableValidateButton = false;
  showNoAdsPopup: boolean = false;
  noAdsAdGroupNames: string[] = [];

  constructor(
    private _LiAdGroupAdsTreeService: LiAdGroupAdsTreeService,
    private toastr: ToastrService,
    private changeDetectorRef: ChangeDetectorRef,
    private datePipe: DatePipe,
    private mainscreenservice: MainScreenService,
    public _DetailsEditFormService: DetailsEditFormService,
    private _Dv360IoTargetService: Dv360IoTargetService,
    private router: Router
  ) {
    this.mainscreenservice.app_header$.next('DV360 Youtube Ads Setup');
    this.dataSource.data = this.treeResponse;
  }

  hasChild = (_: number, node: dataNode) =>
    !!node.children && node.children.length > 0;


  getName(event: { formValue: any, index: TreeIndex }): void {
    if (Object.keys(event.index).length == 1) {
      this.treeResponse[event.index.LineItemIndex].name = event.formValue.name;
      if (new Date(event.formValue.startDate).setHours(0, 0, 0, 0) >= new Date().setHours(0, 0, 0, 0)) {
        let ind = this.invalidItems.indexOf(this.treeResponse[event.index.LineItemIndex].id)
        this.invalidItems.splice(ind, 1)
      }
    }
    if (Object.keys(event.index).length == 2) {
      this.treeResponse[event.index.LineItemIndex].children[event.index.AdGroupIndex].name = event.formValue.name
      if (event.formValue.videoAdFormat) {
        let ind = this.invalidItems.indexOf(this.treeResponse[event.index.LineItemIndex].children[event.index.AdGroupIndex].id)
        this.invalidItems.splice(ind, 1)
      }
    }
    if (Object.keys(event.index).length == 3) {
      this.treeResponse[event.index.LineItemIndex].children[event.index.AdGroupIndex].children[event.index.AdIndex].name = event.formValue.name;
      if (this._LiAdGroupAdsTreeService.NonIoLevelData[event.index.LineItemIndex].adGroups[event.index.AdGroupIndex]['Video Ad Format'] == 'Responsive') {
        if (!event.formValue.headline && !event.formValue.callToAction) {
          let ind = this.invalidItems.indexOf(this.treeResponse[event.index.LineItemIndex].children[event.index.AdGroupIndex].children[event.index.AdIndex].id)
          this.invalidItems.splice(ind, 1)
        }
        if (event.formValue.headline && event.formValue.callToAction) {



          let ind = this.invalidItems.indexOf(this.treeResponse[event.index.LineItemIndex].children[event.index.AdGroupIndex].children[event.index.AdIndex].id)
          this.invalidItems.splice(ind, 1);

        }
        if (event.formValue['In-feed Video Headline'] && event.formValue['Description 1']) {
          let ind = this.invalidItems.indexOf(this.treeResponse[event.index.LineItemIndex].children[event.index.AdGroupIndex].children[event.index.AdIndex].id)
          this.invalidItems.splice(ind, 1);
        }
      }


      if (this._LiAdGroupAdsTreeService.NonIoLevelData[event.index.LineItemIndex].adGroups[event.index.AdGroupIndex]['Video Ad Format'] == 'In-feed video') {
        if (event.formValue.headline && event.formValue.description1 && event.formValue.description2) {
          this.removeInvalidId(event)
        }
      }

      if (!event.formValue.headline && !event.formValue.callToAction) {
        let ind = this.invalidItems.indexOf(this.treeResponse[event.index.LineItemIndex].children[event.index.AdGroupIndex].children[event.index.AdIndex].id)
        this.invalidItems.splice(ind, 1)
      }
      if (event.formValue.headline && event.formValue.callToAction) {

        if (event.formValue.displayUrl) {

          let ind = this.invalidItems.indexOf(this.treeResponse[event.index.LineItemIndex].children[event.index.AdGroupIndex].children[event.index.AdIndex].id)
          this.invalidItems.splice(ind, 1);
        }
      }

    }
    this.disableValidateButton = false;
  }

  removeInvalidId(event) {
    let ind = this.invalidItems.indexOf(this.treeResponse[event.index.LineItemIndex].children[event.index.AdGroupIndex].children[event.index.AdIndex].id)
    this.invalidItems.splice(ind, 1)
  }

  ngOnInit() {
    const now = new Date();
    this.emailId = history.state.email;
    this.timezone = history.state.timezone;
    this.utcOnboardingPage = history.state.utcOnboardingPage;
    this.advertiserId = history.state.advertiserId;
    this.advertiserName = history.state.advertiserName;
    this.partnerId = history.state.partnerId;
    this.partnerName = history.state.partnerName;
    this.selectedCampaignId = history.state.selectedCampaignId;
    this.newCampaignId = history.state.newCampaignId;
    this.advertiserId = history.state.advertiserId;
    this.insertionOrderId = history.state.ioId;
    this.newInsertionOrderId = history.state.newIOId;
    this.newCampaignName = history.state.newCampaignName;
    this.newIOName = history.state.newIOName;
    this.loader = true;
    this.getData();
  }
  getSaveData(data) {
    this.responseReceived = data;
    this.setTreeStructureValues();
  }
  setTreeStructureValues(flag?: string) {
    this.treeResponse = [];
    this.lineItemNameAndIdMap = {}
    this.adGroupNameAndIdMap = {}
    this.adsNameAndIdMap = {}
    let lineItemNodeData;
    let adGroupNodeData;
    let adsNodeData;
    if (
      this.responseReceived &&
      this.responseReceived != undefined &&
      this.responseReceived.hasOwnProperty('lineItemDetails') &&
      this.responseReceived['lineItemDetails'].length > 0
    ) {
      for (let lineItem of this.responseReceived['lineItemDetails']) {
        lineItemNodeData = {
          name: lineItem['Name'],
          children: [],
          id: lineItem['Line Item Id'],
        };
        this.lineItemNameAndIdMap[lineItem['Line Item Id']] = lineItem['Name'];
        if (this._LiAdGroupAdsTreeService.idsPushed && !this._LiAdGroupAdsTreeService.idsPushed.includes(lineItem['Line Item Id'])) {
          this._LiAdGroupAdsTreeService.idsPushed.push(lineItem['Line Item Id']);
        }
        if (
          lineItem &&
          lineItem['adGroups'] &&
          lineItem['adGroups'].length > 0
        ) {
          for (let adGroupData of lineItem['adGroups']) {
            adGroupNodeData = {
              name: adGroupData['Name'],
              children: [],
              id: adGroupData['adGroupId'],
            };
            this.adGroupNameAndIdMap[adGroupData['adGroupId']] =
              adGroupData['Name'];
            if (
              adGroupData &&
              adGroupData['adGroupAds'] &&
              adGroupData['adGroupAds'].length > 0
            ) {
              for (let adsData of adGroupData['adGroupAds']) {
                adsNodeData = { name: adsData['Name'], id: adsData['Ad Id'] };
                this.adsNameAndIdMap[adsData['Ad Id']] = adsData['Name'];
                if (adsNodeData != undefined) {
                  if (flag == 'unshift')
                    adGroupNodeData['children'].unshift(adsNodeData);
                  if (flag = 'pop')
                    adGroupNodeData['children'].push(adsNodeData);
                }
              }
            }
            if (adGroupNodeData != undefined) {
              if (flag == 'unshift')
                lineItemNodeData['children'].unshift(adGroupNodeData);
              if (flag = 'pop')
                lineItemNodeData['children'].push(adGroupNodeData);

            }
          }
        }
        if (lineItemNodeData != undefined) {
          if (flag == 'unshift')
            this.treeResponse.unshift(lineItemNodeData);
          if (flag = 'pop')
            this.treeResponse.push(lineItemNodeData);
        }
      }
    }
    this.dataSource.data = this.treeResponse;
    this.expandAllNodes();
    this._LiAdGroupAdsTreeService.updateNameAndIdMap(this.lineItemNameAndIdMap)
  }
  getChildIndex(node: any): number {
    let parentNode = this.findParentNode(this.treeResponse, node);
    if (parentNode) {
      return parentNode.children.findIndex(idx => idx.id === node.id) ?? -1;
    }
    return -1;
  }


  findParentNode(nodes: any[], targetNode: any): any | null {
    for (let node of nodes) {


      if (node.children != undefined && (node.children.some(nd => nd.id === targetNode.id))) {
        return node;
      }
      if (node.children) {
        let found = this.findParentNode(node.children, targetNode);
        if (found) {
          return found;
        }
      }
    }
    return null;
  }
  getTreeIndex(node) {
    let lineItemIndex = null;
    let AdGroupIndex = null;
    let adIndex = null;
    this.treeIndex = {} as TreeIndex;

    const index = this.findNodeIndex(node, this.treeResponse);
    if (index >= 0) {
      for (let [index, val] of this.treeResponse.entries()) {
        if (val.id == node.id) {
          lineItemIndex = index;
          break;
        }
      }
    }
    else {
      const childnd = this.getChildIndex(node);
      for (const [lid, lineItemVal] of this.treeResponse.entries()) {
        {

          {
            if ((lineItemVal.children.length > 0 && lineItemVal.children?.[childnd] != undefined) && lineItemVal.children?.[childnd]['id'] === node.id) {
              lineItemIndex = lid;
              AdGroupIndex = childnd;
              break;
            }
            else {

              for (const [aid, adVal] of lineItemVal.children.entries()) {
                for (let [adid, adgrpval] of adVal.children.entries()) {
                  for (let obj in adgrpval) {
                    if (adgrpval['id'] === node.id) {
                      lineItemIndex = lid;
                      AdGroupIndex = aid;
                      adIndex = adid;
                      break;
                    }
                  }
                }
              }

            }


          }
        }

      }

    }

    this.treeIndex = { LineItemIndex: lineItemIndex, ...((AdGroupIndex > -1 && AdGroupIndex != null) && { AdGroupIndex: AdGroupIndex }), ...((adIndex > -1 && adIndex != null) && { AdIndex: adIndex }) }
  }

  openDetailsEditFormDialog(name, id, elementSelector?: HTMLElement, node?, el?: HTMLElement) {
    this.currentSelector = elementSelector;
    this.currentAdSelector = el;

    this.getTreeIndex(node);
    let nodeSelected;
    let nameAndIdMap;
    this._LiAdGroupAdsTreeService.selectedTabIndex = 0
    if (this.prevSelector != undefined)
      this.prevSelector.classList.remove('selected');
    if (this.prevAdSelector != undefined)
      this.prevAdSelector.classList.remove('selected');
    if (elementSelector != undefined)
      elementSelector.classList.add('selected');


    if (el != undefined) {

      el.classList.add('selected');
    }
    if (name) {
      let lineItemkeysList = Object.keys(this.lineItemNameAndIdMap);
      let adGroupkeysList = Object.keys(this.adGroupNameAndIdMap);
      let adkeysList = Object.keys(this.adsNameAndIdMap);
      if (
        lineItemkeysList.includes(id) &&
        this.lineItemNameAndIdMap[id] == name
      ) {
        nodeSelected = 'Line Item';
        nameAndIdMap = this.lineItemNameAndIdMap;
      } else if (
        adGroupkeysList.includes(id) &&
        this.adGroupNameAndIdMap[id] == name
      ) {
        nodeSelected = 'Ad Group';
        nameAndIdMap = this.adGroupNameAndIdMap;
      } else if (adkeysList.includes(id) && this.adsNameAndIdMap[id] == name) {
        nodeSelected = 'Ad';
        nameAndIdMap = this.adsNameAndIdMap;
      }

      this.formData = {
        option: name,
        nodeSelected: nodeSelected,
        nameAndIdMapToUse: nameAndIdMap,
        respDetails: this.responseReceived,
        idSelected: id,
      };
      this.formEnable = true;
    }
    this.prevSelector = elementSelector;
    this.prevAdSelector = el;
  }
  checkLineItem(name, id) {
    let lineItemkeysList = Object.keys(this.lineItemNameAndIdMap);
    if (
      lineItemkeysList.includes(id) &&
      this.lineItemNameAndIdMap[id] == name
    ) {
      return true;
    }
    return false;
  }
  onClickGenerateSDF() {
    let hasAds = false;
    let adGroupsWithoutAds: string[] = [];
    for (let line of this._LiAdGroupAdsTreeService.NonIoLevelData) {
      for (let adGrp of line.adGroups) {
        if (adGrp.adGroupAds && adGrp.adGroupAds.length > 0) {
          hasAds = true;
        } else {
          adGroupsWithoutAds.push(adGrp.Name);
        }
      }
    }

    if (adGroupsWithoutAds.length > 0) {
      this.noAdsAdGroupNames = adGroupsWithoutAds;
      this.showNoAdsPopup = true;
      return;
    }

    if (hasAds) {
      this.validateIds();
      return;
    }

    this.generateSDF();
  }

  onContinueNoAds() {
    this.showNoAdsPopup = false;
    let hasAds = false;
    for (let line of this._LiAdGroupAdsTreeService.NonIoLevelData) {
      for (let adGrp of line.adGroups) {
        if (adGrp.adGroupAds && adGrp.adGroupAds.length > 0) {
          hasAds = true;
          break;
        }
      }
      if (hasAds) break;
    }
    if (hasAds) {
      this.validateIds();
    } else {
      this.generateSDF();
    }
  }

  onCancelNoAds() {
    this.showNoAdsPopup = false;
  }

  validateIds() {
    let videoids = [];
    for (let line of this._LiAdGroupAdsTreeService.NonIoLevelData) {
      for (let adGrp of line.adGroups) {
        for (let ad of adGrp.adGroupAds) {
          videoids.push(ad['Video Id'])
        }
      }
    }
    this.loader = true;
    this._LiAdGroupAdsTreeService.getValidIds(videoids).subscribe({
      next: (res) => {
        let invalidIds = [];
        const validVideoIds = new Set<string>();
        for (let item of res) {
          if (!item.invalid_videoIds) {
            validVideoIds.add(Object.keys(item)[0]);
          }
        }
        let invalidVideoIds: string[] = [];
        for (let item of res) {
          if (item.invalid_videoIds) {
            invalidVideoIds = invalidVideoIds.concat(Object.keys(item.invalid_videoIds));
          }
        }
        this.invalidItems = this.invalidItems.filter(id => {
          for (let line of this._LiAdGroupAdsTreeService.NonIoLevelData) {
            for (let adGrp of line.adGroups) {
              for (let ad of adGrp.adGroupAds) {
                if (ad['Ad Id'] === id && invalidVideoIds.includes(ad['Video Id'])) {
                  return false;
                }
              }
            }
          }
          return true;
        });
        for (let line of this._LiAdGroupAdsTreeService.NonIoLevelData) {
          for (let adGrp of line.adGroups) {
            for (let ad of adGrp.adGroupAds) {
              let isValid = validVideoIds.has(ad['Video Id']);
              if (!isValid) {
                invalidIds.push(ad['Video Id']);
                if (!this.invalidItems.includes(ad['Ad Id'])) {
                  this.invalidItems.push(ad['Ad Id']);
                }
              } else {
                const idx = this.invalidItems.indexOf(ad['Ad Id']);
                if (idx !== -1) this.invalidItems.splice(idx, 1);
              }
            }
          }
        }
        this.loader = false;
        if (invalidIds.length > 0) {
          this.toastr.error('Unable to Validate the following Video IDs: ' + invalidIds.join(', '), 'Validation Error', {
            closeButton: true,
            positionClass: 'toast-bottom-right',
            timeOut: 3000,
          });
        } else {
          this.validatedVideoIds = true;
          this.disableValidateButton = true;
          this.toastr.success('Validation Completed Successfully and Generating SDF', 'Success', {
            closeButton: true,
            positionClass: 'toast-bottom-right',
            timeOut: 3000,
          });
          setTimeout(() => {
            this.generateSDF();
          }, 3000);
        }
      },
      error: (err) => {
        this.loader = false;
        console.error('Error during validation:', err);
        this.toastr.error('Unable to Validate the Video IDs, Please try again.', 'Error', {
          closeButton: true,
          positionClass: 'toast-bottom-right',
          timeOut: 3000,
        });
      },
    });
  }

  generateSDF() {
    let tempResponseReceived;
    let lineItemNameList = [];
    this.validateResponseDetails();
    if (this.invalidItems.length == 0) {
      tempResponseReceived = JSON.parse(JSON.stringify(this.responseReceived));
      if (
        tempResponseReceived &&
        tempResponseReceived.hasOwnProperty['nextPageToken']
      ) {
        delete tempResponseReceived['nextPageToken'];
      }
      if (tempResponseReceived && tempResponseReceived['lineItemDetails']) {
        tempResponseReceived['Io Id'] = this.newInsertionOrderId;
        tempResponseReceived['advertiser Id'] = this.advertiserId;
        tempResponseReceived['TimeZone'] = this.timezone;
        tempResponseReceived['insertion_order_targeting'] = this.formatData(
          [this._Dv360IoTargetService.ioTargetLevelData][0]
        );
        const clone_Non_Io_Data = JSON.parse(JSON.stringify(this._LiAdGroupAdsTreeService.NonIoLevelData));
        for (let line of clone_Non_Io_Data) {
          line['Line Item Id'] = '';
          line = this._LiAdGroupAdsTreeService.sdfLineFormat(line);
          if (line.adGroups.length > 0) {
            for (let adGrp of line.adGroups) {
              delete adGrp.adGroupId;
              adGrp['Ad Group Id'] = '';
              adGrp = this._LiAdGroupAdsTreeService.sdfAdGrpFormat(adGrp);
              for (let ad of adGrp.adGroupAds) {
                ad['Ad Id'] = '';
              }
              for (let ad of adGrp.adGroupAds) {
                ad['Ad Type'] = adGrp['Video Ad Format'];
                if (adGrp['Video Ad Format'] == 'In-feed video') {
                  ad['In-feed Video Thumbnail'] = 0;
                  ad['In-feed Video Landing Page'] = 'Watch page'
                }
                if (adGrp['Video Ad Format'] != 'In-feed video') {
                  if (typeof ad['Companion Banner Asset IDs'] !== 'string') {
                    ad['Companion Banner Asset IDs'] = '';
                  }
                  if (ad['Companion Banner Asset IDs'] && ad['Companion Banner Asset IDs'].length > 0) {
                    ad['Companion Banner Asset IDs'] = ad['Companion Banner Asset IDs'] + ';';
                  }
                }
              }
            }

          }

        }
        tempResponseReceived['lineItemDetails'] = clone_Non_Io_Data;
      }
      lineItemNameList = tempResponseReceived['lineItemDetails'].map(n => n.Name)
      this.isDownloading = true;
      this.loader = true;
      this._LiAdGroupAdsTreeService
        .generateSDF(tempResponseReceived, this.emailId)
        .subscribe((blob) => {
          this.loader = false;
          this.isDownloading = false;
          const link = document.createElement('a');
          const url = window.URL.createObjectURL(blob);
          link.href = url;
          link.download = 'sdfFiles.zip';
          document.body.appendChild(link);
          link.click();
          this.toastr.success('Downloaded Successfully', 'Success', { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 2000 });
        },
          (error) => {
            this.toastr.error('Server Error Unable to download', 'Error', { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 2000 });
            this.loader = false;
          });

      const data = {
        timestamp_start: this.utcOnboardingPage,
        timestamp_generation: this.datePipe.transform(new Date(), 'yyyy-MM-dd HH:mm:ss', 'UTC'),
        timestamp_lineItem_start: this.lineItemStartTime,
        partnerId: this.partnerId,
        advertiserId: this.advertiserId,
        campaignId: this.newCampaignId,
        insertionOrderId: this.newInsertionOrderId,
        lineItemName: lineItemNameList,
        user_email: this.emailId
      };
      this._LiAdGroupAdsTreeService.sendTelemetryDetails({ telemetry_data: data }).subscribe((resp) => console.log(resp));
    }
  }

  deleteTheSelectedField(id, name, node) {
    this.formEnable = false;
    let array = []
    array = JSON.parse(JSON.stringify(this.treeResponse));
    this.getTreeIndex(node);
    if (Object.keys(this.treeIndex).length == 1) {
      this._LiAdGroupAdsTreeService.NonIoLevelData.splice(this.treeIndex.LineItemIndex, 1);
      array.splice(this.treeIndex.LineItemIndex, 1);
    }


    if (Object.keys(this.treeIndex).length == 2) {
      this._LiAdGroupAdsTreeService.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups.splice(this.treeIndex.AdGroupIndex, 1)
      array[this.treeIndex.LineItemIndex].children.splice(this.treeIndex.AdGroupIndex, 1);
    }


    if (Object.keys(this.treeIndex).length == 3) {
      this._LiAdGroupAdsTreeService.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex].adGroupAds.splice(this.treeIndex.AdIndex, 1);
      array[this.treeIndex.LineItemIndex].children[this.treeIndex.AdGroupIndex].children.splice(this.treeIndex.AdIndex, 1);
    }
    this.changeDetectorRef.detectChanges();
    this.dataSource.data = array;
    this.treeResponse = array;
    this.expandAllNodes();
    this.disableValidateButton = false;
  }


  addLineItem() {
    if (this._LiAdGroupAdsTreeService.NonIoLevelData[0]?.saveSuccess != undefined && !this._LiAdGroupAdsTreeService.NonIoLevelData[0]?.saveSuccess) {
      this.toastr.error('Please Save Last Added Line Item to Add New Line Item', 'Error', { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 2500 });
      return;
    }
    if (this.currentSelector != undefined)
      this.currentSelector.classList.remove('selected')
    if (this.currentAdSelector != undefined)
      this.currentAdSelector.classList.remove('selected')

    if (this.treeResponse.length == 0) {
      this.treeIndex = {} as TreeIndex
      this.treeIndex.LineItemIndex = 0;
    }
    let lineItemTemplate = {
      "saveSuccess": false,
      'Budget Type': 'TrueView Budget',
      'Conversion Counting Pct': 100,
      'Conversion Counting Type': 'Count all',
      'End Date': new Date(),
      "Geography Targeting - Exclude": [],
      "Device Targeting - Include": "30000;30001;30002;30004;",
      "Geography Targeting - Include": [],
      // "TrueView Category Exclusions Targeting": "Embedded Videos; Live Streaming;",
      "Keyword List Targeting - Exclude": "",
      "Keyword Targeting - Exclude": "",
      "Language Targeting - Include": "",
      'Line Item Id': 'Untitled_LineItem_Id_' + this.lineItemCounter.toString(),
      Type: 'TrueView',
      Name: 'Untitled_LineItem_Name_' + this.lineItemCounter.toString(),
      Pacing: {
        dailyMaxMicros: null,
        pacingPeriod: '',
        pacingType: '',
      },
      'Primary Attribution Model Id': 0,
      'Start Date': new Date(),
      Status: 'Active',
      Subtype: '',
      'Inventory Mode': 'Standard',
      'TrueView Inventory Source Targeting': 'YouTube;',
      'Trueview Frequency Cap': {
        maxViews: null,
        timeUnit: '',
        timeUnitCount: 1,
      },
      adGroups: [],
      frequencyCap: {
        unlimited: true,
      },
      "dayAndTimeDetails": [],
      updateTime: '2024-09-03T13:45:39.216Z',
    };
    this.responseReceived['lineItemDetails'].push(lineItemTemplate);
    this._LiAdGroupAdsTreeService.NonIoLevelData.unshift(lineItemTemplate)
    this.lineItemCounter += this.lineItemCounter;
    let lineItemNodeData = {
      name: lineItemTemplate['Name'],
      children: [],
      id: lineItemTemplate['Line Item Id'],
    };
    this.treeResponse.unshift(lineItemNodeData);
    this.dataSource.data = this.treeResponse;
    this.formEnable = false;
    this.disableValidateButton = false;

  }
  addAdGroupOrAd(id, name, node) {
    let scrollPos = document.getElementById('mat-tree').scrollTop;
    this.getTreeIndex(node);
    let adgrIndex = null;
    let array = []
    array = JSON.parse(JSON.stringify(this.treeResponse));
    let adIndex = null;
    let adGroupTemplate;
    adGroupTemplate = {
      "Affinity & In Market Targeting - Exclude": "",
      "Affinity & In Market Targeting - Include": "",
      "Audience Targeting - Exclude": "",
      "Audience Targeting - Include": "",
      'Audience Expansion Seed List Excluded': 'FALSE',
      "Category Targeting - Exclude": "",
      "Category Targeting - Include": "",
      'Bid Cost': "",
      'Demographic Targeting Age':
        '18-24;25-34;35-44;45-54;55-64;65+;Unknown;',
      'Demographic Targeting Gender': 'Male;Female;Unknown;',
      'Demographic Targeting Household Income':
        'Top 10%;11-20%;21-30%;31-40%;41-50%;Lower 50%;Unknown;',
      'Demographic Targeting Parental Status': 'Not a parent;Parent;Unknown;',
      "Keyword Targeting - Exclude": "",
      "Keyword Targeting - Include": "",
      "Placement Targeting - Apps - Exclude": "",
      "Placement Targeting - Apps - Include": "",
      "Placement Targeting - URLs - Exclude": "",
      "Placement Targeting - URLs - Include": "",
      "Placement Targeting - YouTube Channels - Exclude": "",
      "Placement Targeting - YouTube Channels - Include": "",
      "Placement Targeting - YouTube Videos - Exclude": "",
      "Placement Targeting - YouTube Videos - Include": "",
      Name: 'Untitled_AdGroup_Name' + this.adGroupCounter.toString(),
      Status: '',
      'Video Ad Format': '',
      adGroupAds: [],
      adGroupId: 'Untitled_AdGroup_Id' + this.adGroupCounter.toString(),
    };
    if (Object.keys(this.treeIndex).length == 1) {


      if (this._LiAdGroupAdsTreeService.NonIoLevelData[this.treeIndex.LineItemIndex].saveSuccess != undefined && !this._LiAdGroupAdsTreeService.NonIoLevelData[this.treeIndex.LineItemIndex]?.saveSuccess) {
        this.toastr.error('Please Save Last  Line Item to Add New Ad Group', 'Error', { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 2500 });
        return;
      }
      this._LiAdGroupAdsTreeService.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups.unshift(adGroupTemplate)
      adgrIndex = 0;
      this.adGroupCounter += 1;

      let adGroupNodeData = {
        name: adGroupTemplate['Name'],
        children: [],
        id: adGroupTemplate['adGroupId'],
      };
      array[this.treeIndex.LineItemIndex]['children'].unshift(adGroupNodeData);

    }

    let adTemplate;
    let adTemplateInFeed;
    let adTemplateResponsive;
    adTemplateInFeed = {
      'Description 2': '',
      'Description 1': '',
      'Call to Action': '',
      'Headline': '',
      'Display URL': '',
      'Ad Id': 'Untitled_Ad_Id_' + this.adsCounter.toString(),
      'In-feed Video Headline': '',
      'In-feed Video Thumbnail': '0',
      'Landing Page URL': '',
      Name: 'Untitled_Ad_Name_' + this.adsCounter.toString(),
      Status: '',
      'Video Id': '',
      'In-feed Video Landing Page': '',
      'Ad Type': ''


    }
    adTemplateResponsive = {

      'Description 1': '',
      'Ad Id': 'Untitled_Ad_Id_' + this.adsCounter.toString(),
      'Headline': '',
      'In-feed Video Headline': '',
      Name: 'Untitled_Ad_Name_' + this.adsCounter.toString(),
      Status: '',
      'Video Id': '',
      'Landing Page URL': '',
      'Ad Type': '',
      'Companion Banner Asset IDs': '',
    }
    adTemplate = {
      'Call to Action': '',
      'Headline': '',
      'Ad Id': 'Untitled_Ad_Id_' + this.adsCounter.toString(),
      'Display URL': '',
      'Landing Page URL': '',
      Name: 'Untitled_Ad_Name_' + this.adsCounter.toString(),
      Status: '',
      'Video Id': '',
      'Ad Type': '',
      'Companion Banner Asset IDs': '',
    };

    if (Object.keys(this.treeIndex).length == 2) {
      this._LiAdGroupAdsTreeService.NonIoLevelData[this.treeIndex.LineItemIndex].adGroups[this.treeIndex.AdGroupIndex]['adGroupAds'].unshift(adTemplateInFeed)
      adgrIndex = 0;
      this.adsCounter += 1;

      let adsNodeData = { name: adTemplate['Name'], id: adTemplate['Ad Id'] };
      array[this.treeIndex.LineItemIndex]['children'][this.treeIndex.AdGroupIndex].children.unshift(adsNodeData);

    }
    if (adgrIndex != null)
      this.treeIndex.AdGroupIndex = 0;
    if (adIndex != null)
      this.treeIndex.AdIndex = 0;
    this.dataSource.data = array;
    this.treeResponse = array;
    this.expandAllNodes();
    setTimeout(() => {
      document.getElementById('mat-tree').scrollTop = scrollPos;
    }, 0)
    this.disableValidateButton = false;

  }

  checklimit(value) {
  }
  validateResponseDetails() {
    this.invalidItems = [];
    for (let [lindid, line] of this._LiAdGroupAdsTreeService.NonIoLevelData.entries()) {
      let limiFlag = false;
      if (new Date(line['Start Date']).setHours(0, 0, 0, 0) < new Date().setHours(0, 0, 0, 0))
        this.invalidItems.push(line['Line Item Id'])
      for (const [id, adgrp] of line.adGroups.entries()) {
        if (!adgrp['Video Ad Format'])
          this.invalidItems.push(adgrp['adGroupId'])
        this.toastr.clear();
        const treeindex = { LineItemIndex: lindid, AdGroupIndex: id }
        if (this._Dv360IoTargetService.checkLimit(treeindex) > AD_GRP_MAX_COUNT) {
          this.toastr.error('Looks like you have crossed the limit of 10,000 targeting options for the Adgroup. Please reduce the targeting options in order to download sdf', 'Error', { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 2000 });
          if (this.invalidItems.indexOf(adgrp['adGroupId']) == -1)
            this.invalidItems.push(adgrp['adGroupId'])
          limiFlag = true
          break;
        }
        for (let ad of adgrp.adGroupAds) {
          if (adgrp['Video Ad Format'] == 'Responsive') {
            if (!(ad['In-feed Video Headline'] && ad['Description 1']))
              this.addInvalidId(ad['Ad Id'])


            if (ad['Headline'] && !ad['Call to Action']) {
              this.addInvalidId(ad['Ad Id'])
            }
            if (!ad['Headline'] && ad['Call to Action']) {
              this.addInvalidId(ad['Ad Id'])
            }


          }

          if (adgrp['Video Ad Format'] == 'Efficient reach' || adgrp['Video Ad Format'] == 'In-stream' || adgrp['Video Ad Format'] == 'Non skippable') {
            if (!ad['Landing Page URL']) {
              this.addInvalidId(ad['Ad Id']);
            }
            if (!ad['Display URL']) {
              this.addInvalidId(ad['Ad Id'])
            }
            if (ad['Headline'] && !ad['Call to Action']) {
              this.addInvalidId(ad['Ad Id'])
            }
            if (!ad['Headline'] && ad['Call to Action']) {
              this.addInvalidId(ad['Ad Id'])
            }



          }
          if (adgrp['Video Ad Format'] == 'In-feed video') {

            if (!(ad['Description 1'] && ad['Description 2'] && ['In-feed Video Headline']))
              this.addInvalidId(ad['Ad Id'])
          }
        }
      }
      if (limiFlag)
        break;
    }
  }


  addInvalidId(id) {
    if (this.invalidItems.indexOf(id) == -1)
      this.invalidItems.push(id)
  }


  toggleSidenav() {
    this.opened = !this.opened;
  }


  formatData(data) {
    const obj = { ...data };
    if (obj['Affinity & In Market Targeting - Exclude'] && obj['Affinity & In Market Targeting - Exclude'].length > 0 && obj['Affinity & In Market Targeting - Exclude'].includes(';')) {
      obj['Affinity & In Market Targeting - Exclude'] = obj[
        'Affinity & In Market Targeting - Exclude'
      ].replaceAll(';', '; ');
    }
    if (obj['Affinity & In Market Targeting - Include'] && obj['Affinity & In Market Targeting - Include'].length > 0 && obj['Affinity & In Market Targeting - Include'].includes(';')) {
      obj['Affinity & In Market Targeting - Include'] = obj[
        'Affinity & In Market Targeting - Include'
      ].replaceAll(';', '; ');
    }
    if (obj['App Targeting - Exclude'] && obj['App Targeting - Exclude'].length > 0 && obj['App Targeting - Exclude'].includes(';')) {


      obj['App Targeting - Exclude'] = obj['App Targeting - Exclude'].replaceAll(
        ';',
        '; '
      );
    }
    if (obj['App Targeting - Include'] && obj['App Targeting - Include'].length > 0 && obj['App Targeting - Include'].includes(';')) {
      obj['App Targeting - Include'] = obj['App Targeting - Include'].replaceAll(
        ';',
        '; '
      );
    }
    if (obj['Brand Safety Custom Settings'] && obj['Brand Safety Custom Settings'].length > 0 && obj['Brand Safety Custom Settings'].includes(';')) {
      obj['Brand Safety Custom Settings'] = obj[
        'Brand Safety Custom Settings'
      ].replaceAll(';', '; ');
    }
    if (obj['Category Targeting - Exclude'] && obj['Category Targeting - Exclude'].length > 0 && obj['Category Targeting - Exclude'].includes(';')) {
      obj['Category Targeting - Exclude'] = obj['Category Targeting - Exclude'] == ';' ? '' : obj['Category Targeting - Exclude'].replaceAll(';', '; ');
    }
    if (obj['Category Targeting - Include'] && obj['Category Targeting - Include'].length > 0 && obj['Category Targeting - Include'].includes(';')) {
      obj['Category Targeting - Include'] = obj['Category Targeting - Include'] == ';' ? '' : obj['Category Targeting - Include'].replaceAll(';', '; ');
    }
    if (obj['Channel Targeting - Exclude'] && obj['Channel Targeting - Exclude'].length > 0 && obj['Channel Targeting - Exclude'].includes(';')) {
      obj['Channel Targeting - Exclude'] = obj[
        'Channel Targeting - Exclude'
      ].replaceAll(';', '; ');
    }
    if (obj['Channel Targeting - Include'] && obj['Channel Targeting - Include'].length > 0 && obj['Channel Targeting - Include'].includes(';')) {
      obj['Channel Targeting - Include'] = obj[
        'Channel Targeting - Include'
      ].replaceAll(';', '; ');
    }
    if (obj['Device Targeting - Exclude'] && obj['Device Targeting - Exclude'].length > 0 && obj['Device Targeting - Exclude'].includes(';')) {
      obj['Device Targeting - Exclude'] = obj['Device Targeting - Exclude'] == ';' ? '' : obj['Device Targeting - Exclude'].replaceAll(';', '; ');
    }
    if (obj['Device Targeting - Include'] && obj['Device Targeting - Include'].length > 0 && obj['Device Targeting - Include'].includes(';')) {
      obj['Device Targeting - Include'] = obj['Device Targeting - Include'] == ';' ? '' : obj['Device Targeting - Include'].replaceAll(';', '; ');
    }

    if (obj['Digital Content Labels - Exclude'] && obj['Digital Content Labels - Exclude'].length > 0 && obj['Digital Content Labels - Exclude'].includes(';')) {
      obj['Digital Content Labels - Exclude'] = obj[
        'Digital Content Labels - Exclude'
      ].replaceAll(';', '; ');
    }
    if (obj['Environment Targeting'] && obj['Environment Targeting'].length > 0 && obj['Environment Targeting'].includes(';')) {
      obj['Environment Targeting'] = obj['Environment Targeting'].replaceAll(
        ';',
        '; '
      );
    }
    if (obj['Keyword List Targeting - Exclude'] && obj['Keyword List Targeting - Exclude'].length > 0 && obj['Keyword List Targeting - Exclude'].includes(';')) {
      obj['Keyword List Targeting - Exclude'] = obj[
        'Keyword List Targeting - Exclude'
      ].replaceAll(';', '; ');
    }
    if (obj['Keyword Targeting - Exclude'] && obj['Keyword Targeting - Exclude'].length > 0 && obj['Keyword Targeting - Exclude'].includes(';')) {
      obj['Keyword Targeting - Exclude'] = obj[
        'Keyword Targeting - Exclude'
      ].replaceAll(';', '; ');
    }
    if (obj['Keyword Targeting - Include'] && obj['Keyword Targeting - Include'].length > 0 && obj['Keyword Targeting - Include'].includes(';')) {
      obj['Keyword Targeting - Include'] = obj[
        'Keyword Targeting - Include'
      ].replaceAll(';', '; ');
    }
    if (obj['Language Targeting - Exclude'] && obj['Language Targeting - Exclude'].length > 0 && obj['Language Targeting - Exclude'].includes(';')) {
      obj['Language Targeting - Exclude'] = obj[
        'Language Targeting - Exclude'
      ].replaceAll(';', '; ');
    }
    if (obj['Language Targeting - Include'] && obj['Language Targeting - Include'].length > 0 && obj['Language Targeting - Include'].includes(';')) {
      obj['Language Targeting - Include'] = obj[
        'Language Targeting - Include'
      ].replaceAll(';', '; ');
    }
    if (obj['Site Targeting - Exclude'] && obj['Site Targeting - Exclude'].length > 0 && obj['Site Targeting - Exclude'].includes(';')) {
      obj['Site Targeting - Exclude'] = obj[
        'Site Targeting - Exclude'
      ].replaceAll(';', '; ');
    }
    if (obj['Site Targeting - Include'] && obj['Site Targeting - Include'].length > 0 && obj['Site Targeting - Include'].includes(';')) {
      obj['Site Targeting - Include'] = obj[
        'Site Targeting - Include'
      ].replaceAll(';', '; ');
    }


    return [obj];
  }


  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  getData(newToekn = '') {
    this.subscriptions.add(of(newToekn).pipe(concatMap((newToekn) =>
      this._LiAdGroupAdsTreeService.getLineItem_AdGroup_AdsData(this.advertiserId, this.insertionOrderId, newToekn, this.emailId))).subscribe({
        next: (data) => {
          this.lineItemStartTime = this.datePipe.transform(new Date(), 'yyyy-MM-dd HH:mm:ss', 'UTC')
          if (data.lineItemDetails) {
            this.isAPICallDone = true;
            this.loader = false;
            if (data.nextPageToken) {
              this.getData(data.nextPageToken);
              for (let lidata of data['lineItemDetails']) {
                this.responseReceived['lineItemDetails'].push(lidata);
                this._LiAdGroupAdsTreeService.NonIoLevelData.push(lidata);
              }
            } else {
              for (let lidata of data['lineItemDetails']) {
                this.responseReceived['lineItemDetails'].push(lidata);
                this._LiAdGroupAdsTreeService.NonIoLevelData.push(lidata)
              }
              this.isStreamAPIDone = true;
              this._LiAdGroupAdsTreeService.isStreamAPIDone = true
            }
            this.setTreeStructureValues('pop');
          }
        },
        error: (error) => {
          if (this.treeResponse.length > 0)
            this.isStreamAPIDone = true;
          this.loader = false;
        },
      })
    );
  }
  expandAllNodes() {
    this.dataSource.data.forEach((node) => {
      this.treeControl.expand(node);
      if (node.children) {
        this.expandChildren(node.children);
      }
    });
  }


  expandChildren(children) {
    children.forEach((child) => {
      this.treeControl.expand(child);
      if (child.children) {
        this.expandChildren(child.children);
      }
    });
  }


  private findNodeIndex(node: any, treeData: any[]): number {
    for (let i = 0; i < treeData.length; i++) {
      if (treeData[i].id === node.id) {
        return i;
      }
      if (treeData[i].children) {
        const childIndex = this.findNodeIndex(node, treeData[i].children);
        if (childIndex !== -1) {
          return undefined;
        }
      }
    }
    return -1;
  }

  navigateToDashboard() {
    if (!this.emailId) {
      console.error('Email ID is undefined. Cannot navigate to the dashboard.');
      return;
    }
    this.router.navigate(['/dv360Dashboard'], {
      state: {
        partnerName: this.partnerName,
        partnerId: this.partnerId,
        advertiserId: this.advertiserId,
        advertiserName: this.advertiserName,
        emailId: this.emailId,
      },
    });
  }
}