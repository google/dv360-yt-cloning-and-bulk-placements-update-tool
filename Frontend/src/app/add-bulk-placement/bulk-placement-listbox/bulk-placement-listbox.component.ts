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
import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatList } from '@angular/material/list';
import { MatIcon } from '@angular/material/icon';
import { ToastrService } from 'ngx-toastr';
import { MatChipsModule } from '@angular/material/chips';
import { Dv360IoTargetService } from '../../dv360-io-targetting/dv360-io-targetting.service';
import { AD_GRP_MAX_COUNT_MSG_2 } from '../../dv360-io-targetting/models/targeting.model';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { concatMap, of } from 'rxjs';
import { MatRadioModule } from '@angular/material/radio';

@Component({
  selector: 'app-bulk-placement-listbox',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCheckbox,
    MatList,
    MatIcon,
    MatChipsModule,
    MatProgressSpinner,
    MatRadioModule
  ],
  templateUrl: './bulk-placement-listbox.component.html',
  styleUrl: './bulk-placement-listbox.component.scss'
})
export class BulkPlacementListboxComponent implements OnDestroy, OnChanges {
  maxLines = 5000;
  @Output() listData = new EventEmitter();
  @Output() clearType = new EventEmitter<'channel' | 'video'>();
  @Output() clearAllTypes = new EventEmitter<void>();
  @Input() targetingData: any
  validButtonIndicator: boolean = false;
  @Input() isTextAreaVisible: boolean = false;
  @Input() bulkPlacementInclusion = true;
  incTextAreaValue = '';
  isValidateSuccess = true;
  @Input() incHeight = '71vh'
  @Input() matChipAreaHeight = '45vh'
  @Input() incListFlag = true;
  @Input() placeHolder = 'Keywords'
  @Input() limitChecker = false;
  @Input() maxLimit
  clearAllFlag: boolean = false;
  placeHolderText = ''
  loader = false;
  @Input() width = '98%'
  inclusionLists: { [key: string]: string[] } = { channel: [], video: [], mixed: [] };
  validIdCount = 0;
  private accumulatedInvalidIds: string[] = [];
  private totalInvalidIdsCount: number = 0;
  idTypeSelection: string = 'channel';
  showMixExtractedMsg: boolean = false;
  @Input() resetFlag: boolean;

  constructor(private toastr: ToastrService, private iotarserv: Dv360IoTargetService) {
  }
  ngOnInit() {
    this.updatePlaceholderText();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (
      (changes['targetingData'] && !changes['targetingData'].firstChange) ||
      (changes['incListFlag'] && !changes['incListFlag'].firstChange)
    ) {
      this.inclusionLists['channel'] = [];
      this.inclusionLists['video'] = [];
      this.inclusionLists['mixed'] = [];
      this.incTextAreaValue = '';
      this.validButtonIndicator = false;
      this.showMixExtractedMsg = false;
      this.emitListData();
    }
    if (changes['resetFlag'] && !changes['resetFlag'].firstChange) {
      this.inclusionLists['channel'] = [];
      this.inclusionLists['video'] = [];
      this.inclusionLists['mixed'] = [];
      this.incTextAreaValue = '';
      this.validButtonIndicator = false;
      this.showMixExtractedMsg = false;
      this.emitListData();
    }
    this.updatePlaceholderText();
  }

  onRadioChange() {
    this.updatePlaceholderText();
    this.incTextAreaValue = '';
  }

  updatePlaceholderText() {
    let typeLabel = '';
    if (this.idTypeSelection === 'channel') typeLabel = 'Channels';
    else if (this.idTypeSelection === 'video') typeLabel = 'Video Ids';
    else if (this.idTypeSelection === 'mixed') typeLabel = 'Mix Data';
    this.placeHolderText = `Type or paste the Youtube ${typeLabel} here and click on Add & Validate`;
  }

  updateList() {
    this.incTextAreaValue = '';
    this.clearAllFlag = false;
    this.emitListData()
  }
  showLimitError() {
    this.toastr.error(
      AD_GRP_MAX_COUNT_MSG_2,
      'Error',
      { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 3000 }
    );
  }


  formatValue(data): string[] {
    return data.split('\n').map(item => item.trim()).filter(er => er.trim() !== '');
  }

  validateLists(inArray: any[], exArray: any[], label?: string): void {
    if (!inArray[inArray.length - 1])
      return;
    this.isValidateSuccess = true;
  }

  emitListData(): void {  
    if (this.idTypeSelection === 'mixed') {
      this.listData.emit({
        validButtonFlag: this.validButtonIndicator,
        validIdCount: this.validIdCount,
        channel: this.inclusionLists['channel'] || [],
        video: this.inclusionLists['video'] || [],
        clearAll: this.clearAllFlag,
        type: this.idTypeSelection,
      });
    } else {
      this.listData.emit({
        validButtonFlag: this.validButtonIndicator,
        validIdCount: this.validIdCount,
        incList: this.inclusionList || [],
        clearAll: this.clearAllFlag,
        type: this.idTypeSelection,
      });
    }
  }

  clearAll(flag: boolean): void {
    this.clearAllFlag = true;
    this.validButtonIndicator = true;
    this.inclusionLists['channel'] = [];
    this.inclusionLists['video'] = [];
    this.inclusionLists['mixed'] = [];
    this.showMixExtractedMsg = false;
    this.emitListData();
    this.isValidateSuccess = true;
    this.clearAllTypes.emit();
  }

  clearCurrentType(): void {
    this.inclusionLists[this.idTypeSelection] = [];
    this.emitListData();
    if (this.idTypeSelection === 'channel' || this.idTypeSelection === 'video') {
      this.clearType.emit(this.idTypeSelection);
    }
  }

  removeInc(item: string): void {
    this.validButtonIndicator = true;
    const ind = this.inclusionList.findIndex((i) => i === item);
    ind != -1 && this.inclusionList.splice(ind, 1);
    this.clearAllFlag = false;
    this.emitListData();
  }

  private processValidatedIds(val: any): { showMix: boolean, invalid_count: number } {
    let validToAdd: string[] = [];
    let invalid_count = 0;
    let showMix = false;

    if (this.idTypeSelection === 'channel' && val.channel) {
      validToAdd = val.channel.valid_ids || [];
      invalid_count = val.channel.invalid_count || 0;
      this.inclusionLists['channel'] = [
        ...new Set([...(this.inclusionLists['channel'] || []), ...validToAdd])
      ];
    } else if (this.idTypeSelection === 'video' && val.video) {
      validToAdd = val.video.valid_ids || [];
      invalid_count = val.video.invalid_count || 0;
      this.inclusionLists['video'] = [
        ...new Set([...(this.inclusionLists['video'] || []), ...validToAdd])
      ];
    } else if (this.idTypeSelection === 'mixed') {
      if (val.channel) {
        const before = this.inclusionLists['channel'].length;
        this.inclusionLists['channel'] = [
          ...new Set([...(this.inclusionLists['channel'] || []), ...(val.channel.valid_ids || [])])
        ];
        if ((val.channel.valid_ids || []).length > 0 && this.inclusionLists['channel'].length > before) {
          showMix = true;
        }
        invalid_count += val.channel.invalid_count || 0;
      }
      if (val.video) {
        const before = this.inclusionLists['video'].length;
        this.inclusionLists['video'] = [
          ...new Set([...(this.inclusionLists['video'] || []), ...(val.video.valid_ids || [])])
        ];
        if ((val.video.valid_ids || []).length > 0 && this.inclusionLists['video'].length > before) {
          showMix = true;
        }
        invalid_count += val.video.invalid_count || 0;
      }
    }
    return { showMix, invalid_count };
  }

  validateForBulkPlacement(strtIndex, endIndex, list, label = 'inc') {
    let batches = 5000;
    let validList = list.slice(strtIndex, endIndex);

    (of('').pipe(concatMap(() =>
      this.iotarserv.validateYoutubeIds(this.idTypeSelection, validList)
    ))).subscribe({
      next: (data) => {
        if (
          (data?.channel?.unrecognized?.length > 0) ||
          (data?.video?.unrecognized?.length > 0) ||
          (data?.unrecognized?.length > 0)
        ) {
          this.toastr.error(
            'Data entered is unrecognized, Kindly check the data',
            'Error',
            { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 4000 }
          );
          this.loader = false;
          return;
        }
        if (this.idTypeSelection === 'channel' || this.idTypeSelection === 'video' || this.idTypeSelection === 'mixed') {
          const { showMix, invalid_count } = this.processValidatedIds(data);

          if (this.idTypeSelection === 'channel' && data.channel) {
            this.accumulatedInvalidIds.push(...(data.channel.invalid_ids || []));
            this.totalInvalidIdsCount += data.channel.invalid_count || 0;
          } else if (this.idTypeSelection === 'video' && data.video) {
            this.accumulatedInvalidIds.push(...(data.video.invalid_ids || []));
            this.totalInvalidIdsCount += data.video.invalid_count || 0;
          } else if (this.idTypeSelection === 'mixed') {
            if (data.channel) {
              this.accumulatedInvalidIds.push(...(data.channel.invalid_ids || []));
              this.totalInvalidIdsCount += data.channel.invalid_count || 0;
            }
            if (data.video) {
              this.accumulatedInvalidIds.push(...(data.video.invalid_ids || []));
              this.totalInvalidIdsCount += data.video.invalid_count || 0;
            }
          }
          if (showMix) {
            this.showMixExtractedMsg = true;
          }
        }
        const sId = endIndex;
        const eId = endIndex + batches;

        if (endIndex < list.length) {
          this.validateForBulkPlacement(sId, eId, list, label);
        } else {
          const showMix = this.idTypeSelection === 'mixed' && (this.inclusionLists['channel'].length > 0 || this.inclusionLists['video'].length > 0);
          if (showMix) {
            this.showMixExtractedMsg = true;
          }
          const successMessage = `Placements successfully validated and added to the targeting. <br/> Total invalid placements removed: (${this.totalInvalidIdsCount}).` +
            (this.totalInvalidIdsCount > 0 ? ` <br/> A file with the invalid IDs has been downloaded.` : '');

          this.toastr.success(successMessage, 'Success', {
            closeButton: true,
            positionClass: 'toast-bottom-right',
            timeOut: 2500,
            enableHtml: true
          });

          setTimeout(() => {
            if (this.accumulatedInvalidIds.length > 0) {
              this.downloadInvalidIds(this.accumulatedInvalidIds);
              this.accumulatedInvalidIds = [];
            }
          }, 0);

          this.totalInvalidIdsCount = 0;
          this.loader = false;
          this.emitListData();
        }
      },
      error: (err) => {
        this.toastr.error('Error during validation', 'Error', { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 2500 });
        this.loader = false;
      }
    });
  }

  downloadInvalidIds(invalidIds: string[]): void {
    const csvContent = 'data:text/csv;charset=utf-8,' + invalidIds.map(id => `"${id}"`).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.href = encodedUri;
    link.download = 'invalid_ids.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  addAndValidateItems(list: string[], label: string): void {
    if (list.length > 0) {
      this.loader = true;
      const limit = this.maxLimit;
      let currentLength = 0;
      if (this.idTypeSelection === 'channel') {
        currentLength = this.inclusionLists['channel'].length;
      } else if (this.idTypeSelection === 'video') {
        currentLength = this.inclusionLists['video'].length;
      } else if (this.idTypeSelection === 'mixed') {
        currentLength = this.inclusionLists['channel'].length + this.inclusionLists['video'].length;
      }
      if (this.limitChecker && list.length + currentLength > limit) {
        this.showLimitError();
        this.loader = false;
        return;
      }
      if (this.bulkPlacementInclusion) {
        this.clearAllFlag = false;
        this.validButtonIndicator = true;
        this.validateForBulkPlacement(0, 5000, list, 'inc');
        this.incTextAreaValue = '';
      } else {
        this.iotarserv.validateYoutubeIds(this.idTypeSelection, list).subscribe(
          val => {
            const { showMix, invalid_count } = this.processValidatedIds(val);
            this.incTextAreaValue = '';
            if (showMix) {
              this.showMixExtractedMsg = true;
            }
            this.toastr.success(
              `Placements successfully validated and added to the targeting. <br/> Total invalid placements removed: (${invalid_count}).`,
              'Success',
              { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 2500, enableHtml: true }
            );
            this.loader = false;
            this.emitListData();
          },
          error => {
            this.toastr.error('Unable to Fetch', 'Error', { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 1000 });
            this.loader = false;
          }
        );
      }
    } else {
      this.emitListData();
    }
  }
    ngOnDestroy(): void {
      this.toastr.clear();
    }

  get inclusionList(): string[] {
    return this.inclusionLists[this.idTypeSelection] || [];
  }
  set inclusionList(val: string[]) {
    this.inclusionLists[this.idTypeSelection] = val;
  }

  get channelCount(): number {
    return this.inclusionLists['channel']?.length || 0;
  }
  get videoCount(): number {
    return this.inclusionLists['video']?.length || 0;
  }
  get mixCount(): number {
    return this.inclusionLists['mixed']?.length || 0;
  }
  get totalIncludedCount(): number {
    return this.channelCount + this.videoCount + this.mixCount;
  }
  get pendingChannelCount(): number {
    return this.channelCount + (this.idTypeSelection === 'channel' && this.incTextAreaValue ? this.formatValue(this.incTextAreaValue).length : 0);
  }
  get pendingVideoCount(): number {
    return this.videoCount + (this.idTypeSelection === 'video' && this.incTextAreaValue ? this.formatValue(this.incTextAreaValue).length : 0);
  }
  get pendingMixCount(): number {
    return this.mixCount + (this.idTypeSelection === 'mixed' && this.incTextAreaValue ? this.formatValue(this.incTextAreaValue).length : 0);
  }
}