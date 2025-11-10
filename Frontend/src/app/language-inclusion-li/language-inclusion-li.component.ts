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

import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatListModule } from '@angular/material/list';
import { MatList } from '@angular/material/list';
import { MatListItem } from '@angular/material/list';
import { MatLine } from '@angular/material/core';
import { MatOption } from '@angular/material/core';
import { MatLineModule } from '@angular/material/core';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormField } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatInputModule } from '@angular/material/input';
import { MatChipRow, MatChipsModule } from '@angular/material/chips';
import { MatIcon } from '@angular/material/icon';
import { DetailsEditFormService } from '../details-edit-form/details-edit-form.service';
import { Dv360IoTargettingComponent } from '../dv360-io-targetting/dv360-io-targetting.component';
import { MatDialog } from '@angular/material/dialog';
import { Dv360IoTargetService } from '../dv360-io-targetting/dv360-io-targetting.service';
import { languageModel, languagesList } from '../dv360-io-targetting/models/targeting.model';

@Component({
  selector: 'app-language-inclusion-li',
  standalone: true,
  imports: [CommonModule, FormsModule, MatChipsModule, MatOption, MatLine, Dv360IoTargettingComponent, MatFormField, MatInput, MatChipRow, MatIcon, MatInputModule, MatLineModule, MatList, MatListItem, MatListModule, MatCheckbox, MatCheckboxModule],
  templateUrl: './language-inclusion-li.component.html',
  styleUrl: './language-inclusion-li.component.scss'
})
export class LanguageInclusionLIComponent  {
  languageValues: languageModel[] = []
  filteredLanguages: any
  isExclusion = false;
  selectedLanguages: string[] = []
  selectedLanguagesExclusion: string[] = []
  languagenameList: any
  inclusionTextColor: string = ''
  @Input() prefillingDetails: any;
  @Input() ioRouterFlag = true;
  @Output() setLanguageValues: EventEmitter<any> = new EventEmitter<any>();
  constructor(private _DetailsEditFormService: DetailsEditFormService, public dialog: MatDialog, private _Dv360IoTargetService: Dv360IoTargetService) { }

  ngOnInit() {
    this.filteredLanguages = []
    this.languagenameList = []
    this.languageValues = languagesList;
    this.isExclusion = this._Dv360IoTargetService.language_Target_IO['isExclusion']
    if (this.prefillingDetails && this.prefillingDetails.langIdLists.length > 0) {
      if (this.isExclusion) {
        this.selectedLanguagesExclusion = this.prefillingDetails.langIdLists
      } else if (!this.isExclusion) {
        this.selectedLanguages = this.prefillingDetails.langIdLists
      }
    }
    if (this.languageValues) {
      for (let val of this.languageValues) {
        this.languagenameList.push(val)
        this.filteredLanguages.push(val)
      }
    }

  }

  checkboxLanguageChanges(e, languageSelected) {
    if (this.prefillingDetails.calledFrom == 'IO') {
      if (!this.isExclusion) {
        this.selectedLanguagesExclusion = []
        if (e.checked == true) {
          this.selectedLanguages.push(languageSelected)
        } else if (e.checked == false && this.selectedLanguages && this.selectedLanguages.length > 0 && this.selectedLanguages.includes(languageSelected)) {
          this.selectedLanguages.splice(this.selectedLanguages.indexOf(languageSelected), 1)
        }
      } else if (this.isExclusion) {
        this.selectedLanguages = []
        if (e.checked == true) {
          this.selectedLanguagesExclusion.push(languageSelected)
        } else if (e.checked == false && this.selectedLanguagesExclusion && this.selectedLanguagesExclusion.length > 0 && this.selectedLanguagesExclusion.includes(languageSelected)) {
          this.selectedLanguagesExclusion.splice(this.selectedLanguagesExclusion.indexOf(languageSelected), 1)
        }

      }
      this._Dv360IoTargetService.language_Target_IO['calledFrom'] = this.prefillingDetails.calledFrom
      this._Dv360IoTargetService.language_Target_IO['Language Targeting - Include'] =
        this.selectedLanguages.join(';').concat(';').trim() === ';'
          ? ''
          : this.selectedLanguages.join(';').concat(';');

      this._Dv360IoTargetService.language_Target_IO['Language Targeting - Exclude'] =
        this.selectedLanguagesExclusion.join(';').concat(';').trim() === ';'
          ? ''
          : this.selectedLanguagesExclusion.join(';').concat(';');
      if (this.selectedLanguages.length > 0) {
        this._Dv360IoTargetService.ioTargetLevelData['Language Targeting - Include'] =
          this.selectedLanguages.join(';').concat(';').trim() === ';'
            ? ''
            : this.selectedLanguages.join(';').concat(';');
      } else if (this.selectedLanguages.length == 0) {
        this._Dv360IoTargetService.ioTargetLevelData["Language Targeting - Include"] = ""
      }
      if (this.selectedLanguagesExclusion.length > 0) {
        this._Dv360IoTargetService.ioTargetLevelData['Language Targeting - Exclude'] =
          this.selectedLanguagesExclusion.join(';').concat(';').trim() === ';'
            ? ''
            : this.selectedLanguagesExclusion.join(';').concat(';');
      } else if (this.selectedLanguagesExclusion.length == 0) {
        this._Dv360IoTargetService.ioTargetLevelData['Language Targeting - Exclude'] = "";
      }

    }
    else  {
      if (e.checked == true) {
        this.selectedLanguages.push(languageSelected)
      } else if (e.checked == false && this.selectedLanguages && this.selectedLanguages.length > 0 && this.selectedLanguages.includes(languageSelected)) {
        this.selectedLanguages.splice(this.selectedLanguages.indexOf(languageSelected), 1)
      }
      this.setLanguageValues.emit(this.selectedLanguages)   
    }
  }
  applyFilter(event: Event) {
    const tempfilterValue = (event.target as HTMLInputElement).value;
    const filterValue = tempfilterValue.trim().toLowerCase();
    this.filteredLanguages = this.languagenameList.filter(langName =>
      langName['name'].toLowerCase().includes(filterValue));
  }
  remove(idToRemove) {
    if (!this.ioRouterFlag) {
      if (this.selectedLanguages && this.selectedLanguages.length > 0 && this.selectedLanguages.includes(idToRemove)) {
        this.selectedLanguages.splice(this.selectedLanguages.indexOf(idToRemove), 1)
      }
      this.setLanguageValues.emit(this.selectedLanguages)   
    }
    //
    if (this.ioRouterFlag) {
      if (!this.isExclusion) {
        if (this.selectedLanguages && this.selectedLanguages.length > 0 && this.selectedLanguages.includes(idToRemove)) {
          this.selectedLanguages.splice(this.selectedLanguages.indexOf(idToRemove), 1)
        }
      } else if (this.isExclusion) {
        if (this.selectedLanguagesExclusion && this.selectedLanguagesExclusion.length > 0 && this.selectedLanguagesExclusion.includes(idToRemove)) {
          this.selectedLanguagesExclusion.splice(this.selectedLanguagesExclusion.indexOf(idToRemove), 1)
        }
      }
      this._Dv360IoTargetService.language_Target_IO['calledFrom'] = this.prefillingDetails.calledFrom
      this._Dv360IoTargetService.language_Target_IO["Language Targeting - Include"] = this.selectedLanguages.join(';').concat(';')
      this._Dv360IoTargetService.language_Target_IO["Language Targeting - Exclude"] = this.selectedLanguagesExclusion.join(';').concat(';')
      if (this.selectedLanguages.length > 0) {
        this._Dv360IoTargetService.ioTargetLevelData["Language Targeting - Include"] = this.selectedLanguages.join(';').concat(';')
      } else if (this.selectedLanguages.length == 0) {
        this._Dv360IoTargetService.ioTargetLevelData["Language Targeting - Include"] = ""
      }
      if (this.selectedLanguagesExclusion.length > 0) {
        this._Dv360IoTargetService.ioTargetLevelData["Language Targeting - Exclude"] = this.selectedLanguagesExclusion.join(';').concat(';')
      } else if (this.selectedLanguagesExclusion.length == 0) {
        this._Dv360IoTargetService.ioTargetLevelData["Language Targeting - Exclude"] = ""
      }
    }

  }
  getLangName(id) {
    let name = this.languagenameList.filter(langName =>
      langName['code'] === id);
    if (name != undefined && name[0] != undefined) {
      return name[0]['name']
    }
    return ''
  }
  setListData(data):string
  {
   return data.length > 0 ? data.join(';').concat(';') : "";
  }

  ClearAll() {
    if (this.isExclusion) {
      this.selectedLanguagesExclusion = []
    } else if (!this.isExclusion) {
      this.selectedLanguages = []
    }
    if (this.prefillingDetails.calledFrom == 'IO') {
      if (this.selectedLanguages.length > 0) {
        this._Dv360IoTargetService.ioTargetLevelData['Language Targeting - Include'] = this.setListData(this.selectedLanguages);

      } else if (this.selectedLanguages.length == 0) {
        this._Dv360IoTargetService.ioTargetLevelData["Language Targeting - Include"] = ""
      }
      if (this.selectedLanguagesExclusion.length > 0) {
        this._Dv360IoTargetService.ioTargetLevelData['Language Targeting - Exclude']= this.setListData(this.selectedLanguagesExclusion);
      } else if (this.selectedLanguagesExclusion.length == 0) {
        this._Dv360IoTargetService.ioTargetLevelData["Language Targeting - Exclude"] = ""
      }
    }
    if (this.prefillingDetails.calledFrom == 'LI') {
      this.setLanguageValues.emit(this.selectedLanguages);
    }

  }

  onToggleChange(event: any) {
    this.isExclusion = event.target.checked;
    this._Dv360IoTargetService.language_Target_IO['isExclusion'] = this.isExclusion;
    if (this.isExclusion) {
        this.selectedLanguages = [];
    } else {
        this.selectedLanguagesExclusion = [];
    }
    this._Dv360IoTargetService.ioTargetLevelData["Language Targeting - Include"] = this.setListData(this.selectedLanguages);
    this._Dv360IoTargetService.ioTargetLevelData["Language Targeting - Exclude"] = this.setListData(this.selectedLanguagesExclusion);
  }

  onOptionClick(language: any) {
    const languageCode = language['code'];
    const isSelected = this.selectedLanguages.includes(languageCode) || this.selectedLanguagesExclusion.includes(languageCode);

    if (this.prefillingDetails.calledFrom == 'IO') {
        if (!this.isExclusion) {
            this.checkboxLanguageChanges({ checked: !isSelected }, languageCode);
        } else {
            this.checkboxLanguageChanges({ checked: !isSelected }, languageCode);
        }
    } else {
        this.checkboxLanguageChanges({ checked: !isSelected }, languageCode);
    }
  }
}