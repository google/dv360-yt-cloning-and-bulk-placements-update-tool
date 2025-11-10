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


import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatCard } from '@angular/material/card';
import { MatList } from '@angular/material/list';
import { MatListItem } from '@angular/material/list';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatButtonModule } from '@angular/material/button';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatRadioModule } from '@angular/material/radio';
import { DetailsEditFormService } from '../details-edit-form/details-edit-form.service';
@Component({
  selector: 'app-brand-safety-line-item',
  standalone: true,
  imports: [MatCardModule, MatCard, MatList, MatListItem, MatCheckbox, MatButtonModule, FormsModule, CommonModule, MatRadioModule],
  templateUrl: './brand-safety-line-item.component.html',
  styleUrl: './brand-safety-line-item.component.scss'
})
export class BrandSafetyLineItemComponent implements OnInit {

  @Input() prefillingDetails: any;
  @Output() categoryExlc  = new EventEmitter<any>()
  contentCategoriesDetails = [
    { title: 'Expanded', description: 'Maximize available inventory by showing ads on some sensitive content' },
    { title: 'Standard', description: 'Show ads on content that\'s appropriate for most brands' },
    { title: 'Limited', description: 'Exclude most types of sensitive content and limit your available inventory' }
  ];

  contentCategoriesSelected: string = '';

  constructor(private _DetailsEditFormService: DetailsEditFormService) { }

  ngOnInit() {
    let isLIPresent = false;
    this.contentCategoriesSelected = this.prefillingDetails['Inventory Mode'];
  }

  onChangeContentCategories(event) {
    this.contentCategoriesSelected = event.value;
    this.categoryExlc.emit(event.value);
    
  }

  isSelected(selectedTitle) {
    if(this.contentCategoriesSelected && this.contentCategoriesSelected.length > 0){
      return this.contentCategoriesSelected.includes(selectedTitle);
    }
    return false;
  }

}
