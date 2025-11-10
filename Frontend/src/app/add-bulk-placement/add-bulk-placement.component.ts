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
import { MatChip, MatChipRow } from '@angular/material/chips';
import { MatIcon } from '@angular/material/icon';
import { NgSelectModule } from '@ng-select/ng-select';
import { ListboxComponent } from '../common-modules/listbox/listbox.component';
import { Dv360CloneIoService } from '../dv360-clone-io/dv360-clone-io.service';
import { FormControl, FormsModule } from '@angular/forms';
import { forkJoin, map, Observable, startWith, tap } from 'rxjs';
import { CommonModule } from '@angular/common';
import { MatSpinner } from '@angular/material/progress-spinner';
import { MatOption, MatSelect, MatSelectModule } from '@angular/material/select';
import { Dv360DashboardService } from '../dv360-dashboard/dv360-dashboard.service';
import { MatCheckbox, MatCheckboxChange, MatCheckboxModule } from '@angular/material/checkbox';
import { MatRadioButton, MatRadioGroup } from '@angular/material/radio';
import { AdGroupData, Payload } from './model';
import { ToastrService } from 'ngx-toastr';
import { MatFormFieldModule } from '@angular/material/form-field';
import { Router } from '@angular/router';
import { BulkPlacementListboxComponent } from './bulk-placement-listbox/bulk-placement-listbox.component';
import { MatProgressBarModule } from '@angular/material/progress-bar';
  
interface InsertionOrder {
  insertionOrderId: number;
  displayName: string;
}
interface AdGroup {
  adGroupId: number;
  displayName: string;
  isChecked: boolean;
  lineItemId: string;
}
interface LineItem {
  lineItemId: string;
  displayName: string;
  lineItemName: string;
}

@Component({
  selector: 'app-add-bulk-placement',
  standalone: true,
  imports: [NgSelectModule,MatChip,MatIcon,MatChipRow,ListboxComponent,CommonModule,FormsModule,MatSpinner,MatSelect,MatOption,MatRadioGroup,MatRadioButton,MatCheckbox,MatSelectModule,MatFormFieldModule,MatCheckboxModule,BulkPlacementListboxComponent,MatProgressBarModule],
  templateUrl: './add-bulk-placement.component.html',
  styleUrl: './add-bulk-placement.component.scss'
})
export class AddBulkPlacementComponent implements OnInit{

  filterControl = new FormControl('');
  partnerName: any;
  partnerId: string = '';
  advertiserId: number;
  advertiserName: any;
  emailId: string = '';
  campaignName:string='';
  ioListFlag:boolean=false;
  selectedCampaignId:number;
  insertionOrders: InsertionOrder[] = [];
  selectedIoId: any;
  insertionOrder: InsertionOrder | null = null;
  filteredInsertionOrders$: Observable<InsertionOrder[]>;
  incListFlag:boolean=true;
  validIdFlag: boolean=false;
  loadedAdGrps:AdGroup[]=[];
  selectedAdGrps:any[]=[];
  adGrpFlag:boolean=true;
  finalSelectedData:AdGroupData[]=[];
  targetingData:any={}
  showAdGrpDropdown:boolean;
  exclusionList: any = null;
  exclusionListLoaded: boolean = false;
  selectAllChecked: boolean = false;
  lineItems: LineItem[] = [];
  selectedLineItemIds: string[] = [];
  selectAllLineItemsChecked: boolean = false;
  allAdGrps: AdGroup[] = [];
  private lineItemSelectionChanged: boolean = false;
  resetFlag: boolean = false;
  timestampStart: string = '';
  showStatusPopup: boolean = false;
  statusPopupTitle: string = '';
  statusPopupMessage: string = '';
  isGeneratingAndUploading: boolean = false;
  adGroupOldPlacementCounts: { [adGroupId: number]: number } = {};
  totalPlacementsLimit: number = 400000;
  jobStatus: any = null;
  private operationID: string | null = null;

  private generateOperationId(): string {
    return Math.random().toString(36).slice(-8);
  }

  constructor(
    private _dv360CloneIoService: Dv360CloneIoService,
    private _dv360dashboardService: Dv360DashboardService,
    private toastr: ToastrService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.partnerName=history.state.partnerName;
    this.partnerId=history.state.partnerId;
    this.advertiserId=Number(history.state.advertiserId);
    this.advertiserName=history.state.advertiserName
    this.emailId= history.state.email;
    this.campaignName=history.state.cName;
    this.selectedCampaignId=history.state.cId;
    this.timestampStart = history.state.timestamp_start || '';

    this.loadInsertionOrders();
    this.filteredInsertionOrders$ = this.filterControl.valueChanges.pipe(
      startWith(''),
      map((value) => this._filterInsertionOrder(value || ''))
    );
  }

  private _filterInsertionOrder(value: string): InsertionOrder[] {
    const filterValue = typeof value === 'string' ? value.toLowerCase() : '';
    return this.insertionOrders.filter(
      (io) =>
        io.displayName.toLowerCase().includes(filterValue) ||
        io.insertionOrderId.toString().includes(filterValue)
    );
  }

  compareLists(finalData, e) {
    if (!this.exclusionList) return;

    if (e && e.type === 'channel') {
      this.exclusionList.forEach((exclusionAdGroup: any) => {
        const adGroupId = exclusionAdGroup['Ad Group Id'];
        const excludeChannels = exclusionAdGroup['Placement Targeting - YouTube Channels - Exclude'];
        if (!excludeChannels) return;
        const finalAdGroup = finalData.find(
          (adGroup: any) => adGroup['adGroupIds'] === adGroupId
        );
        if (finalAdGroup != undefined) {
          const includeChannels = finalAdGroup['Placement Targeting - YouTube Channels - Include'];
          finalAdGroup['Placement Targeting - YouTube Channels - Include'] = includeChannels.filter(
            (channel: string) => !excludeChannels.includes(channel)
          );
          finalAdGroup['channel_ids_count'] = finalAdGroup['Placement Targeting - YouTube Channels - Include'].length;
        }
      });
    }

    if (e && e.type === 'video') {
      this.exclusionList.forEach((exclusionAdGroup: any) => {
        const adGroupId = exclusionAdGroup['Ad Group Id'];
        const excludeVideos = exclusionAdGroup['Placement Targeting - YouTube Videos - Exclude'];
        if (!excludeVideos) return;
        const finalAdGroup = finalData.find(
          (adGroup: any) => adGroup['adGroupIds'] === adGroupId
        );
        if (finalAdGroup != undefined) {
          const includeVideos = finalAdGroup['Placement Targeting - YouTube Videos - Include'];
          finalAdGroup['Placement Targeting - YouTube Videos - Include'] = includeVideos.filter(
            (video: string) => !excludeVideos.includes(video)
          );
          finalAdGroup['video_ids_count'] = finalAdGroup['Placement Targeting - YouTube Videos - Include'].length;
        }
      });
    }
  }
 
  getWebsiteList(event){
    if(event.clearAll){
      return;
    }
    if(!event.validButtonFlag){
      return;
    }
    if(event.validButtonFlag){
      const adGroupMap = new Map<number, any>();
      for (const data of this.finalSelectedData) {
        adGroupMap.set(data.adGroupIds, { ...data });
      }
      for(let val of this.selectedAdGrps){
        const adGroupId = Number(val.adGroupId);

        let channels: string[] = [];
        let videos: string[] = [];
        if (event.type === 'mixed') {
          channels = event.channel || [];
          videos = event.video || [];
        } else if (event.type === 'channel') {
          channels = event.incList || [];
        } else if (event.type === 'video') {
          videos = event.incList || [];
        }

        let existingData = adGroupMap.get(adGroupId);
        if (!existingData) {
          existingData = {
            adGroupIds: adGroupId,
            'Placement Targeting - YouTube Channels - Include': [],
            'Placement Targeting - YouTube Videos - Include': [],
          };
        }
        existingData['Placement Targeting - YouTube Channels - Include'] = [
          ...(existingData['Placement Targeting - YouTube Channels - Include'] || []),
          ...channels
        ];
        existingData['Placement Targeting - YouTube Channels - Include'] = [...new Set(existingData['Placement Targeting - YouTube Channels - Include'])];
        existingData['Placement Targeting - YouTube Videos - Include'] = [
          ...(existingData['Placement Targeting - YouTube Videos - Include'] || []),
          ...videos
        ];
        existingData['Placement Targeting - YouTube Videos - Include'] = [...new Set(existingData['Placement Targeting - YouTube Videos - Include'])];

        adGroupMap.set(adGroupId, existingData);
      }
      this.finalSelectedData = Array.from(adGroupMap.values());

      this.compareLists(this.finalSelectedData, { type: 'channel' });
      this.compareLists(this.finalSelectedData, { type: 'video' });

      for (let adGroup of this.finalSelectedData) {
        adGroup['channel_ids_count'] = (adGroup['Placement Targeting - YouTube Channels - Include'] || []).length;
        adGroup['video_ids_count'] = (adGroup['Placement Targeting - YouTube Videos - Include'] || []).length;
      }
    }
  }
  updateList(e, finalSelData, selecAdGrps){
    const adGroupMap = new Map<number, any>();
    for (const data of finalSelData) {
      adGroupMap.set(data.adGroupIds, { ...data });
    }
    for (let s of selecAdGrps) {
      const adGroupId = Number(s.adGroupId);

      let channels: string[] = [];
      let videos: string[] = [];
      if (e.type === 'mixed') {
        channels = e.channel || [];
        videos = e.video || [];
      } else if (e.type === 'channel') {
        channels = e.incList || [];
      } else if (e.type === 'video') {
        videos = e.incList || [];
      }

      let existingData = adGroupMap.get(adGroupId);
      if (!existingData) {
        existingData = {
          adGroupIds: adGroupId,
          'Placement Targeting - YouTube Channels - Include': [],
          'Placement Targeting - YouTube Videos - Include': [],
        };
      }
      existingData['Placement Targeting - YouTube Channels - Include'] = [
        ...(existingData['Placement Targeting - YouTube Channels - Include'] || []),
        ...channels
      ];
      existingData['Placement Targeting - YouTube Channels - Include'] = [...new Set(existingData['Placement Targeting - YouTube Channels - Include'])];
      existingData['Placement Targeting - YouTube Videos - Include'] = [
        ...(existingData['Placement Targeting - YouTube Videos - Include'] || []),
        ...videos
      ];
      existingData['Placement Targeting - YouTube Videos - Include'] = [...new Set(existingData['Placement Targeting - YouTube Videos - Include'])];

      adGroupMap.set(adGroupId, existingData);
    }
    const mergedData = Array.from(adGroupMap.values());

    this.compareLists(mergedData, { type: 'channel' });
    this.compareLists(mergedData, { type: 'video' });

    for (let adGroup of mergedData) {
      adGroup['channel_ids_count'] = (adGroup['Placement Targeting - YouTube Channels - Include'] || []).length;
      adGroup['video_ids_count'] = (adGroup['Placement Targeting - YouTube Videos - Include'] || []).length;
    }
    this.finalSelectedData = JSON.parse(JSON.stringify(mergedData));
  }

  onSelectionChange(event: any){
    this.targetingData = {
      'Include':[]
    }
    this.selectAllChecked = this.selectedAdGrps.length === this.loadedAdGrps.length;
  }

  toggleSelection(adGrp: any, event: MatCheckboxChange) {
    if (event.checked) {
      if (!this.selectedAdGrps.includes(adGrp)) {
        this.selectedAdGrps.push(adGrp);
      }
    } else {
      this.selectedAdGrps = this.selectedAdGrps.filter(item => item !== adGrp);
    }
  }

  toggleSelectAll(event: MatCheckboxChange) {
    this.selectAllChecked = event.checked;
    if (this.selectAllChecked) {
      this.selectedAdGrps = [...this.loadedAdGrps];
    } else {
      this.selectedAdGrps = [];
    }
  }

  toggleSelectAllLineItems(event: MatCheckboxChange) {
    this.selectAllLineItemsChecked = event.checked;
    if (this.selectAllLineItemsChecked) {
      this.selectedLineItemIds = this.lineItems.map((lineItem) => lineItem.lineItemId);
      this.loadedAdGrps = this.allAdGrps.filter((adGrp) =>
        this.selectedLineItemIds.includes(adGrp.lineItemId)
      );
      this.selectedAdGrps = [...this.loadedAdGrps];
      this.selectAllChecked = true;
    } else {
      this.selectedLineItemIds = [];
      this.loadedAdGrps = [];
      this.selectedAdGrps = [];
      this.selectAllChecked = false;
    }
  }

  loadInsertionOrders(){
    this.ioListFlag = true;
    this._dv360CloneIoService
      .fetchIoList(this.advertiserId, this.selectedCampaignId, this.emailId)
      .subscribe((response: any) => {
        this.insertionOrders = response.insertionOrders.map((io: any) => ({
          insertionOrderId: io.insertionOrderId,
          displayName: io.displayName,
        }));
        this.ioListFlag = false;
        this.filterControl.setValue('');
      });
     
  }
  onIoChange(event: InsertionOrder) {
    this.showAdGrpDropdown = false;
    this.targetingData = { Include: [] };
    this.finalSelectedData = [];
    this.selectedIoId = event?.insertionOrderId;
    this.insertionOrder = event;
    this.ioListFlag = true;
    this.exclusionListLoaded = false;

    this._dv360dashboardService.fetchJobStatus(this.advertiserId, this.selectedIoId).subscribe({
      next: (jobStatusResponse) => {
        forkJoin([
          this._dv360dashboardService
            .getAdGrpList(this.advertiserId, this.selectedIoId, this.emailId)
            .pipe(
              tap((getResponse) => {
                this.ioListFlag = false;
                this.showAdGrpDropdown = true;
                const lineItemMap = new Map();
                getResponse.forEach((adGroup: any) => {
                  if (!lineItemMap.has(adGroup.lineItemId)) {
                    lineItemMap.set(adGroup.lineItemId, {
                      lineItemId: adGroup.lineItemId,
                      lineItemName: adGroup.lineItemName,
                    });
                  }
                });
                this.lineItems = Array.from(lineItemMap.values());
                this.selectedLineItemIds = this.lineItems.map((lineItem) => lineItem.lineItemId);
                this.selectAllLineItemsChecked = true;
                this.allAdGrps = getResponse
                  .filter((adGroup: any) => adGroup.adGroupId && adGroup.displayName)
                  .map((adGroup: any) => ({
                    adGroupId: adGroup.adGroupId,
                    displayName: adGroup.displayName,
                    lineItemId: adGroup.lineItemId,
                    isChecked: false,
                  }));
                this.loadedAdGrps = [...this.allAdGrps];
                this.selectedAdGrps = [...this.loadedAdGrps];
                this.selectAllChecked = true;
              })
            ),
          this._dv360dashboardService.fetchExclusionList(
            this.advertiserId,
            this.selectedIoId,
            this.emailId
          )
        ]).subscribe({
          next: ([getResponse, Responses]) => {
            this.exclusionList = Responses.adGroups;
            this.exclusionListLoaded = true;
            this.adGroupOldPlacementCounts = {};
            this.jobStatus = jobStatusResponse;
            if (Array.isArray(this.exclusionList)) {
              for (const adGrp of this.exclusionList) {
                const adGroupId = adGrp['Ad Group Id'];
                const countChannels = Number(adGrp['include_count_channels'] || 0);
                const countVideos = Number(adGrp['include_count_videos'] || 0);
                this.adGroupOldPlacementCounts[adGroupId] = countChannels + countVideos;
              }
            }
          },
          error: (err) => {
            this.exclusionListLoaded = false;
          },
        });
      },
      error: (err) => {
        if (err.status === 409 && err.error?.status === 'processing') {
          this.ioListFlag = false;
          this.statusPopupTitle = "Inprogress!";
          this.statusPopupMessage = "<strong>Updates for the selected IO is already in progress:</strong><br>The placements targeting data is already being updated for the Ad Groups under selected IO.";
          this.showStatusPopup = true;
        } else {
          this.exclusionListLoaded = false;
        }
      },
    });
  }
  

  onLineItemChange(selectedLineItemIds: string[]) {
    this.lineItemSelectionChanged = true;
    this.selectedLineItemIds = selectedLineItemIds;
    this.selectAllLineItemsChecked = this.selectedLineItemIds.length === this.lineItems.length;

    this.loadedAdGrps = this.allAdGrps.filter((adGrp) =>
      this.selectedLineItemIds.includes(adGrp.lineItemId)
    );
    this.selectedAdGrps = [...this.loadedAdGrps];
    this.selectAllChecked = this.selectedAdGrps.length === this.loadedAdGrps.length;

    this.targetingData = { Include: [] };
  }

  onLineItemDropdownClose() {
    if (this.lineItemSelectionChanged) {
      if (this.selectedLineItemIds.length > 0) {
        this.loadedAdGrps = this.allAdGrps.filter((adGrp) =>
          this.selectedLineItemIds.includes(adGrp.lineItemId)
        );
        this.selectedAdGrps = [...this.loadedAdGrps];
        this.selectAllChecked = true;
      } else {
        this.loadedAdGrps = [...this.allAdGrps];
        this.selectedAdGrps = [];
        this.selectAllChecked = false;
      }
    }
    this.lineItemSelectionChanged = false;
  }

  private getTotalOldPlacementsForSelected(): number {
    let total = 0;
    for (const adGrp of this.selectedAdGrps) {
      const adGroupId = Number(adGrp.adGroupId);
      total += this.adGroupOldPlacementCounts[adGroupId] || 0;
    }
    return total;
  }

  private getTotalNewPlacementsForSelected(): number {
    let total = 0;
    for (const adGrp of this.finalSelectedData) {
      total += (adGrp['channel_ids_count'] || 0) + (adGrp['video_ids_count'] || 0);
    }
    return total;
  }

  private BulkPlacementTelemetry() {
    const lineItemMap: { [lineItemId: string]: any[] } = {};
    for (const adGrp of this.selectedAdGrps) {
      const adGroupIdNum = Number(adGrp.adGroupId);
      const adGroupIdStr = String(adGrp.adGroupId);
      const lineItemId = String(adGrp.lineItemId);
      const oldCount = this.adGroupOldPlacementCounts[adGroupIdNum] || 0;
      const updatedData = this.finalSelectedData.find(d => Number(d.adGroupIds) === adGroupIdNum);
      const updatedCount =
        ((updatedData && typeof updatedData['channel_ids_count'] === 'number' ? updatedData['channel_ids_count'] : 0) +
         (updatedData && typeof updatedData['video_ids_count'] === 'number' ? updatedData['video_ids_count'] : 0));
      if (!lineItemMap[lineItemId]) {
        lineItemMap[lineItemId] = [];
      }
      lineItemMap[lineItemId].push({
        ad_group_id: adGroupIdStr,
        old_count: oldCount,
        updated_count: updatedCount
      });
    }

    const telemetryPayload = {
      details: {
        telemetry_data: {
          campaignId: String(this.selectedCampaignId),
          insertionOrderId: String(this.selectedIoId),
          advertiserId: String(this.advertiserId),
          user_email: String(this.emailId),
          timestamp_start: String(this.timestampStart),
          operationId: this.operationID,
          data: lineItemMap
        }
      }
    };

    this._dv360dashboardService.sendTelemetry(telemetryPayload).subscribe();
  }

  generateAndUpload() {
    this.operationID = this.generateOperationId();

    this.isGeneratingAndUploading = true;
    const totalOld = this.getTotalOldPlacementsForSelected();
    const totalNew = this.getTotalNewPlacementsForSelected();
    const totalPlacements = totalOld + totalNew;
    const downloadOnly = totalPlacements > this.totalPlacementsLimit;

    const payload = {
      user_email: this.emailId,
      download_only: downloadOnly,
      total_placements: totalPlacements,
      operationId: this.operationID,
      io_id: this.selectedIoId,
      data: this.finalSelectedData
    };
    this.ioListFlag = true;
    this._dv360dashboardService.onClickDownloadAndUpload(this.advertiserId, this.emailId, payload).subscribe({
      next: async (response) => {
        this.ioListFlag = false;
        this.isGeneratingAndUploading = false;

        if (response.status === 202) {
          this.BulkPlacementTelemetry();
        }

        this.statusPopupTitle = "Successful!";
        this.statusPopupMessage = "<strong>SDFs are Generated Successfully and Uploading</strong><br>Placements targeting is now being updated in background for the selected Ad Groups.<br>You will receive an email notification by DV360 once the process is complete.<br>You may close the window or perform another operation.";
        this.showStatusPopup = true;
      },
      error: (error) => {
        this.ioListFlag = false;
        this.isGeneratingAndUploading = false;
        if (error.status === 429) {
          this.statusPopupTitle = "Unsuccessful!";
          this.statusPopupMessage = `
            <strong>Unsuccessful due to Quota limit:</strong><br>
            We couldn't update the Placements targeting for the selected AdGroups, as you have exhausted the SDF upload limit through the tool.<br>
            Please upload the downloaded SDF files (in a mentioned order) to DV360 UI to complete the process.
          `;
          this.showStatusPopup = true;

          const blob = error.error;
          const link = document.createElement('a');
          const url = window.URL.createObjectURL(blob);
          link.href = url;
          link.download = error.headers?.get('Content-Disposition')?.split('filename=')[1] || 'sdfFiles.zip';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          window.URL.revokeObjectURL(url);
          return;
        }
        if (error.status === 500) {
          this.toastr.error('Request Time out, Please retry to Generate and Upload SDF again', 'Error', {
            closeButton: true,
            positionClass: 'toast-bottom-right',
            timeOut: 4000
          });
          this.finalSelectedData = [];
          this.resetFlag = !this.resetFlag;
        } else {
          this.toastr.error('Error generating and uploading SDF', 'Error', {
            closeButton: true,
            positionClass: 'toast-bottom-right',
            timeOut: 4000
          });
          this.finalSelectedData = [];
          this.resetFlag = !this.resetFlag;
        }
      }
    });
  }

  closeStatusPopup() {
    this.showStatusPopup = false;
    this.statusPopupTitle = '';
    this.statusPopupMessage = '';
    this.navigateToDashboard();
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
  
  onClearCurrentType(type: 'channel' | 'video') {
    if (!this.selectedAdGrps?.length) return;
    for (const adGrp of this.selectedAdGrps) {
      const adGroupId = Number(adGrp.adGroupId);
      const idx = this.finalSelectedData.findIndex(d => d.adGroupIds === adGroupId);
      if (idx !== -1) {
        if (type === 'channel') {
          this.finalSelectedData[idx]['Placement Targeting - YouTube Channels - Include'] = [];
          this.finalSelectedData[idx]['channel_ids_count'] = 0;
        }
        if (type === 'video') {
          this.finalSelectedData[idx]['Placement Targeting - YouTube Videos - Include'] = [];
          this.finalSelectedData[idx]['video_ids_count'] = 0;
        }
      }
    }
    this.finalSelectedData = this.finalSelectedData.filter(d =>
      (d['Placement Targeting - YouTube Channels - Include']?.length || 0) > 0 ||
      (d['Placement Targeting - YouTube Videos - Include']?.length || 0) > 0
    );
  }

  onClearAllTypes() {
    if (!this.selectedAdGrps?.length) return;
    for (const adGrp of this.selectedAdGrps) {
      const adGroupId = Number(adGrp.adGroupId);
      const idx = this.finalSelectedData.findIndex(d => d.adGroupIds === adGroupId);
      if (idx !== -1) {
        this.finalSelectedData[idx]['Placement Targeting - YouTube Channels - Include'] = [];
        this.finalSelectedData[idx]['Placement Targeting - YouTube Videos - Include'] = [];
        this.finalSelectedData[idx]['channel_ids_count'] = 0;
        this.finalSelectedData[idx]['video_ids_count'] = 0;
      }
    }
    this.finalSelectedData = this.finalSelectedData.filter(d =>
      (d['Placement Targeting - YouTube Channels - Include']?.length || 0) > 0 ||
      (d['Placement Targeting - YouTube Videos - Include']?.length || 0) > 0
    );
  }

}