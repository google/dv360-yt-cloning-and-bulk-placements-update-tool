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
import { IdList } from '../../dv360-io-targetting/models/io-targetting-interface';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatList } from '@angular/material/list';
import { MatIcon } from '@angular/material/icon';
import { ToastrService } from 'ngx-toastr';
import { MatChipsModule } from '@angular/material/chips';
import { Dv360IoTargetService } from '../../dv360-io-targetting/dv360-io-targetting.service';
import { AD_GRP_MAX_COUNT, AD_GRP_MAX_COUNT_MSG, AD_GRP_MAX_COUNT_MSG_2 } from '../../dv360-io-targetting/models/targeting.model';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { concatMap, of, pipe, Subscription } from 'rxjs';

@Component({
  selector: 'app-listbox',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCheckbox, MatList, MatIcon, MatChipsModule, MatProgressSpinner],
  templateUrl: './listbox.component.html',
  styleUrl: './listbox.component.scss'
})
export class ListboxComponent implements OnDestroy, OnChanges {
  maxLines = 5000;
  @Output() listData = new EventEmitter();
  @Input() targetingData: any
  @Input() validIdFlag = null;
  validButtonIndicator: boolean = false;
  @Input() urlFlag = false;
  @Input() isTextAreaVisible: boolean = false;
  @Input() prefillingDetails: any;
  @Input() isExclusionVisible = true;
  @Input() bulkPlacementInclusion = true;
  incTextAreaValue = '';
  isValidateSuccess = true;
  excTextAreaValue = '';
  @Input() incHeight = '71vh'
  @Input() excHeight = '71vh'
  @Input() excTextAreHeight = '100%'
  @Input() matChipAreaHeight = '45vh'
  @Input() incListFlag = true;
  @Input() nkwHeight = '28vh';
  @Input() treeIndex = null;
  @Input() placeHolder = 'Keywords'
  @Input() limitChecker = false;
  @Input() maxLimit
  @Input() maxCount = 9950
  clearAllFlag: boolean = false;
  placeHolderText = ''
  loader = false;
  @Input() width = '98%'
  negativekeywordFlag = false;
  negativeKeywordList: IdList[] = [];
  checkboxList: string[] = [];
  inclusionList: string[] = [];
  exclusionList: string[] = [];
  validIdCount = 0;
  extractedIdsList: string[] = [];
  subscriptions: Subscription
  private accumulatedInvalidIds: string[] = [];
  private totalInvalidIdsCount: number = 0;

  constructor(private toastr: ToastrService, private iotarserv: Dv360IoTargetService) {
    this.negativeKeywordList = JSON.parse(localStorage.getItem('get_negative_keyword_data'));
  }
  ngOnInit() {
    this.placeHolderText = `Type or paste the ${this.placeHolder} here and click on ${this.validIdFlag ? 'validate' : 'add'}`;

    console.log(this.inclusionList)
    if (this.targetingData) {
        this.negativekeywordFlag = this.targetingData.negativeKeywordList;

        if (this.targetingData['Exclude'] && this.targetingData['Exclude'].length > 0) {
            this.exclusionList = this.targetingData['Exclude']
        }

        if (this.targetingData['Include'] && this.targetingData['Include'].length > 0) {
            this.inclusionList = this.targetingData['Include'];
        }
        else {
            this.inclusionList = []
        }
    }
  }

  ngOnChanges() {
    if (this.targetingData['Include'] && this.targetingData['Include'].length > 0) {
      this.inclusionList = this.targetingData['Include'];
    }
    else {
      this.inclusionList = []
    }
  }

  onKeyUp(x: any, label: string): void {
    if (x.key === 'Enter') {

      this.toastr.clear()
      if (x && x.target) {
        this.validButtonIndicator = false;
        if (!x.target.value.includes(',')) {
          label == 'inc' ? this.incTextAreaValue = x.target.value : this.excTextAreaValue = x.target.value;
        } else if (x.target.value.includes(',')) {
          this.incTextAreaValue = x.target.value;
        }
        let urlcheck: boolean;
        if (this.urlFlag && x.target.value.trim() != '') {
          this.isValidUrl(x.target.value.split('\n').map(item => item.trim()).filter(er => er.trim() !== ''));
          urlcheck = this.isValidateSuccess;
        }
        else {
          urlcheck = false;
          this.isValidateSuccess = true;
          this.validateLists(label == 'inc' ? this.formatValue(this.incTextAreaValue) : this.inclusionList, label == 'exc' ? this.formatValue(this.excTextAreaValue) : this.exclusionList, label);
        }

        (this.incListFlag && urlcheck) && this.validateLists(label == 'inc' ? this.formatValue(this.incTextAreaValue) : this.inclusionList, label == 'exc' ? this.formatValue(this.excTextAreaValue) : this.exclusionList, label);
        if (!this.isValidateSuccess && this.urlFlag)
          return;


        if (label == 'inc') {
          if (this.limitChecker) {
            const data = this.formatValue(this.incTextAreaValue);
            if (data.length + this.inclusionList.length > this.maxLimit) {
              this.showLimitError();
              return;
            }

          }
          if (this.treeIndex) {
            if (this.iotarserv.checkLimit(this.treeIndex) < this.maxCount) {
              let count = this.maxCount - this.iotarserv.checkLimit(this.treeIndex);
              if (count > 0) {
                const data = this.formatValue(this.incTextAreaValue);
                data.splice(count);
                this.inclusionList.push(...data.filter(i => !this.exclusionList.includes(i)));
                this.inclusionList = [...new Set(this.inclusionList)];
                this.updateList();
              }
              return;
            }
            else if (this.iotarserv.checkLimit(this.treeIndex) == this.maxCount) {
              this.showLimitError();
              return;
            }
          }
          else {
            this.inclusionList.push(...(this.formatValue(this.incTextAreaValue)).filter(i => !this.exclusionList.includes(i)));
            this.inclusionList = [...new Set(this.inclusionList)];

          }
        }
        else {
          if (this.treeIndex) {
            if (this.iotarserv.checkLimit(this.treeIndex) < AD_GRP_MAX_COUNT) {
              let count = AD_GRP_MAX_COUNT - this.iotarserv.checkLimit(this.treeIndex);
              if (count > 0) {
                const data = this.formatValue(this.excTextAreaValue);
                data.splice(count);
                this.exclusionList.push(...data.filter(i => !this.inclusionList.includes(i)));
                this.exclusionList = [...new Set(this.exclusionList)];
                this.updateList();
              }
              return
            }
            else if (this.iotarserv.checkLimit(this.treeIndex) == AD_GRP_MAX_COUNT) {
              this.showLimitError();
              return;
            }
          }
          else {
            this.exclusionList.push(...(this.formatValue(this.excTextAreaValue)).filter(x => !this.inclusionList.includes(x)));

            this.exclusionList = [...new Set(this.exclusionList)]
          }
        }
        this.updateList();

      }
      this.extractedIdsList = this.inclusionList.map((item) => {
        if (item.includes('youtube.com/channel/')) {
          return item.split('/channel/')[1];
        }
        return item;
      });
    }
  }
  updateList() {
    this.incTextAreaValue = '';
    this.excTextAreaValue = '';
    this.clearAllFlag = false;
    this.emitListData()
  }
  showLimitError() {
    // Use the correct error message based on the max limit
    this.toastr.error(
      this.maxLimit === 19500
        ? AD_GRP_MAX_COUNT_MSG_2
        : AD_GRP_MAX_COUNT_MSG,
      'Error',
      { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 2500 }
    );
  }


  formatValue(data): string[] {
    return data.split('\n').map(item => item.trim()).filter(er => er.trim() !== '');
  }
  duplicateErrorMsg(label: string, vals: string | string[]) {
    const list = label == 'inc' ? 'exclusion' : 'inclusion';
    if (Array.isArray(vals)) {
      if (vals.length === 0) return;
      this.toastr.error(
        `Already present in the ${list} list:<br><ul>${vals.map(v => `<li>${v}</li>`).join('')}</ul>`,
        'Warn',
        { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 4000, enableHtml: true }
      );
    } else {
      this.toastr.error(`${vals}  is already present in the ${list} list`, 'Warn', { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 4000 });
    }
  }

  validateLists(inArray: any[], exArray: any[], label?: string): void {
    if (!inArray[inArray.length - 1] && !exArray[exArray.length - 1])
      return;
    for (let val of inArray) {
      if (this.urlFlag) {
        let flagCheck
        for (let ex of exArray) {
          if (val === ex) {
            this.isValidateSuccess = false;
            {
              this.duplicateErrorMsg(label, val);

              flagCheck = true;
              break;
            }
          } else {
            this.isValidateSuccess = true;

          }
        }
      }
      else {

        if (exArray.includes(val)) {
          this.isValidateSuccess = false;
          this.duplicateErrorMsg(label, val)
          break;
        }
        else
          this.isValidateSuccess = true;
      }
    }
  }

  private normalizeUrl(url): string {
    let regex;
    if (url.includes('.com'))
      regex = /([^\/]+)\.com/;
    if (url.includes('.in'))
      regex = /([^\/]+)\.in/;

    let match = url.match(regex);
    let splited_word = '';
    if (match[1].includes('.'))
      splited_word = match[1].split('.')[1]
    else
      splited_word = match[1];
    return splited_word
  }

  checkboxkeywordChanges(event, keywordId: string): void {
    if (event) {
      this.targetingData['negativeKeywordList'].push(keywordId)
    }
    else {
      let ind = this.targetingData['negativeKeywordList'].indexOf(keywordId);
      ind > -1 && this.targetingData['negativeKeywordList'].splice(ind, 1);
    }
    this.clearAllFlag = false;
    this.emitListData();

  }

  emitListData(): void {  
    this.listData.emit({
      validButtonFlag: this.validButtonIndicator,
      validIdCount: this.validIdCount,
      incList: this.inclusionList,
      excList: this.exclusionList,
      clearAll: this.clearAllFlag,
      ...(this.negativekeywordFlag && { negativeKeywords: this.targetingData['negativeKeywordList'] })
    })
  }

  clearAll(flag: boolean): void {
    this.clearAllFlag = true;
    this.validButtonIndicator = true;
    if (flag) {
      this.inclusionList = [];
    }
    else {
      this.exclusionList = [];
    }
    this.emitListData();
    this.isValidateSuccess = true;

  }

  isValidUrl(urlArray: string[]) {
    if (!urlArray[urlArray.length - 1]) {
      this.isValidateSuccess = true;
      return;
    }
    this.toastr.clear();
    for (let val of urlArray) {
      if (new RegExp("([a-zA-Z0-9]+://)?([a-zA-Z0-9_]+:[a-zA-Z0-9_]+@)?([a-zA-Z0-9.-]+\\.[A-Za-z]{2,4})(:[0-9]+)?(/.*)?").test(val)) {
        this.isValidateSuccess = true;
      }
      else {
        this.isValidateSuccess = false;
        this.toastr.error('Inavlid Url :- ' + val, 'Error', { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 4000 });
        break;
      }
    }
  }

  removeInc(item: string): void {
    this.validButtonIndicator = true;
    const ind = this.inclusionList.findIndex((i) => i === item);
    ind != -1 && this.inclusionList.splice(ind, 1);
    this.clearAllFlag = false;
    this.emitListData();
  }
  removeExc(item: string): void {
    const ind = this.exclusionList.findIndex((i) => i === item);
    ind != -1 && this.exclusionList.splice(ind, 1);
    this.clearAllFlag = false;
    this.emitListData();
  }


  validateForBulkPlacement(strtIndex, endIndex, list, label = 'inc') {
    let batches = 5000;
    let validList = list.slice(strtIndex, endIndex);

    (of('').pipe(concatMap(() =>
      this.iotarserv.validateYoutubeIds(this.validIdFlag, validList)
    ))).subscribe({
      next: (data) => {
        const key = this.validIdFlag === 'video' ? 'video' : 'channel';
        const valid_ids = data[key]?.valid_ids || [];
        const invalid_ids = data[key]?.invalid_ids || [];
        const invalid_ids_count = data[key]?.invalid_count || 0;

        if (invalid_ids.length > 0) {
          this.accumulatedInvalidIds.push(...invalid_ids);
          this.totalInvalidIdsCount += invalid_ids.length;
        }
        if (label === 'inc') {
          const skipped = valid_ids.filter(i => this.exclusionList.includes(i));
          this.duplicateErrorMsg(label, skipped);
          const validToAdd = valid_ids.filter(i => !this.exclusionList.includes(i));
          this.inclusionList = [...validToAdd, ...this.inclusionList];
          this.inclusionList = [...new Set(this.inclusionList)];
        } else if (label === 'exc') {
          const skipped = valid_ids.filter(i => this.inclusionList.includes(i));
          this.duplicateErrorMsg(label, skipped);
          const validToAdd = valid_ids.filter(i => !this.inclusionList.includes(i));
          this.exclusionList = [...validToAdd, ...this.exclusionList];
          this.exclusionList = [...new Set(this.exclusionList)];
        }
        const sId = endIndex;
        const eId = endIndex + batches;

        if (endIndex < list.length) {
          this.validateForBulkPlacement(sId, eId, list, label);
        } else {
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

  addItems(list: string[], label: string): void {
    const data = this.formatValue(label === 'inc' ? this.incTextAreaValue : this.excTextAreaValue);
    if (this.placeHolder === 'Keywords') {
        const invalidKeywords = data.filter(keyword => /[!@#$%^&*<>{}+=~`]/.test(keyword));
        if (invalidKeywords.length > 0) {
            this.toastr.error(
                  `Invalid keywords (contains one of: <b>!@#$%^&*<>{}+=~\u0060</b>):<br><ul>${invalidKeywords.map(k => `<li>${k}</li>`).join('')}</ul>`,
                'Error',
                { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 2500, enableHtml: true }
            );
            return;
        }
    }
    if (label === 'inc') {
        const skipped = data.filter(i => this.exclusionList.includes(i));
        this.duplicateErrorMsg(label, skipped);

        const alreadyPresent = data.filter(i => this.inclusionList.includes(i));
        if (alreadyPresent.length > 0) {
            this.toastr.error(
                `Already present in the inclusion list:<br><ul>${alreadyPresent.map(k => `<li>${k}</li>`).join('')}</ul>`,
                'Warn',
                { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 4000, enableHtml: true }
            );
        }

        this.inclusionList.push(...data.filter(i => !this.exclusionList.includes(i) && !this.inclusionList.includes(i)));
        this.inclusionList = [...new Set(this.inclusionList)];
        this.incTextAreaValue = '';
    } else if (label === 'exc') {
        const skipped = data.filter(i => this.inclusionList.includes(i));
        this.duplicateErrorMsg(label, skipped);

        const alreadyPresent = data.filter(i => this.exclusionList.includes(i));
        if (alreadyPresent.length > 0) {
            this.toastr.error(
                `Already present in the exclusion list:<br><ul>${alreadyPresent.map(k => `<li>${k}</li>`).join('')}</ul>`,
                'Warn',
                { closeButton: true, positionClass: 'toast-bottom-right', timeOut: 4000, enableHtml: true }
            );
        }

        this.exclusionList.push(...data.filter(i => !this.inclusionList.includes(i) && !this.exclusionList.includes(i)));
        this.exclusionList = [...new Set(this.exclusionList)];
        this.excTextAreaValue = '';
    }
    this.emitListData();
}

addAndValidateItems(list: string[], label: string): void {
    if (this.placeHolder === 'Youtube Channels') {
        const totalCount = (label === 'inc' ? this.inclusionList.length : this.exclusionList.length) + list.length;
        if (totalCount > 9500) {
            this.showLimitError();
            this.loader = false;
            return;
        }
    }
    if (list.length > 0) {
        this.loader = true;
        const limit = this.maxLimit || 9500;
        if (label === 'inc' && this.limitChecker && list.length + this.inclusionList.length > limit) {
            this.showLimitError();
            this.loader = false;
            return;
        }
        if (label === 'exc' && this.limitChecker && list.length + this.exclusionList.length > limit) {
            this.showLimitError();
            this.loader = false;
            return;
        }
        if (this.bulkPlacementInclusion) {
            this.clearAllFlag = false;
            this.validButtonIndicator = true;
            if (label === 'inc') {
                this.inclusionList = [];
              } else if (label === 'exc') {
                this.exclusionList = [];
              }
            this.validateForBulkPlacement(0, 5000, list, label);
            if (label === 'inc') {
                this.incTextAreaValue = '';
              } else if (label === 'exc') {
                this.excTextAreaValue = '';
              }
        } else {
            this.iotarserv.validateYoutubeIds(this.validIdFlag, list).subscribe(
                val => {
                    const key = this.validIdFlag === 'video' ? 'video' : 'channel';
                    const validToAdd = val[key]?.valid_ids || [];
                    const invalid_ids_count = val[key]?.invalid_count || 0;
                    if (label === 'inc') {
                        const skipped = validToAdd.filter(i => this.exclusionList.includes(i));
                        this.duplicateErrorMsg(label, skipped);
                        const filteredValid = validToAdd.filter(i => !this.exclusionList.includes(i));
                        this.inclusionList = [...this.inclusionList, ...filteredValid];
                        this.inclusionList = [...new Set(this.inclusionList)];
                        this.incTextAreaValue = '';
                    }
                    else if (label === 'exc') {
                        const skipped = validToAdd.filter(i => this.inclusionList.includes(i));
                        this.duplicateErrorMsg(label, skipped);
                        const filteredValid = validToAdd.filter(i => !this.inclusionList.includes(i));
                        this.exclusionList = [...this.exclusionList, ...filteredValid];
                        this.exclusionList = [...new Set(this.exclusionList)];
                        this.excTextAreaValue = '';
                    }
                    this.toastr.success(
                        `Placements successfully validated and added to the targeting. <br/> Total invalid placements removed: (${invalid_ids_count}).`,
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

validateIds(list: string[], label: string): void {
    if (this.validIdFlag) {
        this.addAndValidateItems(list, label);
    } else {
        this.addItems(list, label);
    }
}

  ngOnDestroy(): void {
    this.toastr.clear();
  }
}
