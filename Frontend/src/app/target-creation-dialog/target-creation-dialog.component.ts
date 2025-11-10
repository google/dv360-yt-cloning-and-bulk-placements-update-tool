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

import { AfterViewInit, Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatTabsModule } from '@angular/material/tabs';
import { MatOption } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatListItem } from '@angular/material/list';
import { MatList } from '@angular/material/list';
import { MatButtonModule } from '@angular/material/button';
import { TabViewModule } from 'primeng/tabview';
import { AudienceListComponent } from '../common-modules/audience-list/audience-list.component';
import { exclusionPlacements, inclusionPlacements } from '../new-campaign/models/new-campaign.model';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { GListboxComponent } from '../common-modules/gadslist/glistbox.component';
@Component({
  selector: 'app-target-creation-dialog',
  standalone: true,
  imports: [ GListboxComponent, MatProgressSpinnerModule, MatIconModule, CommonModule, MatTabsModule, AudienceListComponent,
    MatOption, TabViewModule, MatListItem, MatList, MatButtonModule],
  templateUrl: './target-creation-dialog.component.html',
  styleUrl: './target-creation-dialog.component.scss'
})


export class TargetCreationDialogComponent implements AfterViewInit {
  navbarOption = ['Websites', 'YouTube Channels', 'YouTube Videos', 'Mobile Apps', 'Mobile Apps Categories']
  prevSelectorClass: any;
  prevSelectorClassPlace: any;
  prevSelectorStyle: any;
  exclusionPlacements = exclusionPlacements;
  inclusionPlacements = inclusionPlacements
  targetingData: {} = {}
  inMarketList: [] = []
  affinityList: [] = [];
  mobileAppCatList: [] = [];
  topicList: [] = [];
  selectedLabel = 'Audience';
  inclusionValues = [];
  exclusionValues = [];

  placmentData = { placements: { websitesInc: [], websitesExc: [], youtubeChannelsInc: [], youtubeChannelsExc: [], youtubeVideosInc: [], youtubeVideosExc: [], mobileAppsInC: [], mobileAppsExc: [], mobileAppCatInc: [], mobileAppCatExc: [] }, keywordsInc: [], keywordsExc: [], topicsInc: [], topicsExc: [] }
  onNoClick() {
    this.matDialogRefEx.close();
  }

  ngAfterViewInit(): void {
    document.getElementById('audience').childNodes[0].childNodes[0]['style'].color =
      '#fff';
    document.getElementById('audience').classList.add('menu-selected');
  }

  constructor(public matDialogRefEx: MatDialogRef<TargetCreationDialogComponent>,
    @Inject(MAT_DIALOG_DATA) private data: any, public dialog: MatDialog) {

  }

  ngOnInit() {
    this.inMarketList = JSON.parse(localStorage.getItem('gadsInmarket'));
    this.affinityList = JSON.parse(localStorage.getItem('gadsaffinity'));
    this.mobileAppCatList = JSON.parse(localStorage.getItem('gadsmobAppCat'));
    this.topicList = JSON.parse(localStorage.getItem('gadstopics'));
    this.exclusionPlacements = this.data.adGrpData.targetingVal?.exclusion || this.placmentData;
    this.inclusionPlacements = this.data.adGrpData.targetingVal?.inclusion || this.placmentData;

    this.inclusionValues = this.inclusionPlacements.AffinityInc;
    this.exclusionValues = this.exclusionPlacements.AffinityExc;
  }

  isloader = false;
  openDetailsEditFormDialog(option: string, elementSelector, submenu?, placementmenu?) {
    this.isloader = true;
    setTimeout(x=> {
    this.isloader = false;
  
    document.getElementById('audience').classList.remove('menu-selected');
    document.getElementById('audience').childNodes[0].childNodes[0]['style'].color =
      'black';
    this.selectedLabel = option;
    this.removeStyles(submenu);
    if (submenu) {
      elementSelector._hostElement.classList.add('sub-menu-selected');
      elementSelector._hostElement.childNodes[0].childNodes[0].style.color =
        '#1A73E8';
      document.getElementById('matList').childNodes[1]['classList'].add('menu-selected');
      document.getElementById('matList').childNodes[1].childNodes[0].childNodes[0]['style'].color =
        '#fff';
    }
    else {
      if (option == 'Placements')
        this.subMenuStyle();
         elementSelector._hostElement.classList.add('menu-selected');
         elementSelector._hostElement.childNodes[0].childNodes[0].style.color ='#fff';
        }
    elementSelector._hostElement.childNodes[0].childNodes[0].style['font-weight'] ='700';
    this.prevSelectorClass = elementSelector;
    this.prevSelectorStyle = elementSelector._hostElement.childNodes[0].childNodes[0];
    this.getWebsitelist(null, true);
  },0.000002)
    }

  subMenuStyle() {
    document.getElementById('matList').childNodes[2]['classList'].add('sub-menu-selected');
    document.getElementById('matList').childNodes[2].childNodes[0].childNodes[0]['style'].color ='#1A73E8';
  }
  removeStyles(submenu) {
    if (this.prevSelectorClass != undefined) {
      this.prevSelectorClass._hostElement.classList.remove('menu-selected');
      this.prevSelectorClass._hostElement.classList.remove('sub-menu-selected');
      this.prevSelectorStyle.style.color = 'black';
      this.prevSelectorStyle.style['font-weight'] = '400';
      if (!submenu) {
        document.getElementById('matList').childNodes[1]['classList'].remove('menu-selected');
        document.getElementById('matList').childNodes[1].childNodes[0].childNodes[0]['style'].color =
          'black';
        document.getElementById('matList').childNodes[2]['classList'].remove('sub-menu-selected');
        document.getElementById('matList').childNodes[2].childNodes[0].childNodes[0]['style'].color =
          'black';
      }
    }
  }

  populateListData(data) {
    this.targetingData['Include'] = data.inc;
    this.targetingData['Exclude'] = data.exc;
  }
  getAudienceList(label, event) {
    if (label == 'affinity') {
      this.exclusionPlacements.AffinityExc = event.exclusion;
      this.inclusionPlacements.AffinityInc = event.inclusion;
    }
    else {
      this.exclusionPlacements.inMarketExc = event.exclusion;
      this.inclusionPlacements.inMarketInc = event.inclusion;
    }
  }
  inMarinclusionValues:any;
  inMarexclusionValues:any;

  switchHeaders(e) {
    this.isloader = true;
    setTimeout(x=> {
    this.isloader = false;
    if (e.originalEvent.target.children[0].innerHTML == 'AFFINITY') {
      this.inclusionValues = this.inclusionPlacements.AffinityInc;
      this.exclusionValues = this.exclusionPlacements.AffinityExc;
    }
    else {
      this.inMarinclusionValues = this.inclusionPlacements.inMarketInc;
      this.inMarexclusionValues = this.exclusionPlacements.inMarketExc;
    }
  },0);
  }

  getWebsitelist(event, populate?) {
    this.targetingData['Include'] = [];
    this.targetingData['Exclude'] = [];
    this.targetingData['Include'] = JSON.parse(JSON.stringify(this.targetingData['Exclude']))
    switch (this.selectedLabel) {

      case 'Websites':
        if (populate) {
          this.targetingData['Exclude'] = this.exclusionPlacements.placementsExc.websitesExc;
          this.targetingData['Include'] = this.inclusionPlacements.placementsInc.websitesInc;
        } else {
          this.exclusionPlacements.placementsExc.websitesExc = event.excList;
          this.inclusionPlacements.placementsInc.websitesInc = event.incList;
        }
        break;
      case 'YouTube Channels':
        if (populate) {
          this.targetingData['Include'] = this.inclusionPlacements.placementsInc.youtubeChannelsInc;
          this.targetingData['Exclude'] = this.exclusionPlacements.placementsExc.youtubeChannelsExc;
        } else {
          this.exclusionPlacements.placementsExc.youtubeChannelsExc = event.excList;
          this.inclusionPlacements.placementsInc.youtubeChannelsInc = event.incList;
        }
        break;
      case 'YouTube Videos':
        if (populate) {
          this.targetingData['Include'] = this.inclusionPlacements.placementsInc.youtubeVideosInc;
          this.targetingData['Exclude'] = this.exclusionPlacements.placementsExc.youtubeVideosExc;
        } else {
          this.exclusionPlacements.placementsExc.youtubeVideosExc = event.excList;
          this.inclusionPlacements.placementsInc.youtubeVideosInc = event.incList;
        }
        break;
      case 'Mobile Apps':
        if (populate) {
          this.targetingData['Include'] = this.inclusionPlacements.placementsInc.mobileAppsInc;
          this.targetingData['Exclude'] = this.exclusionPlacements.placementsExc.mobileAppsExc;
        } else {
          this.inclusionPlacements.placementsInc.mobileAppsInc = event.incList;
          this.exclusionPlacements.placementsExc.mobileAppsExc = event.excList;
        }
        break;
      case 'Keywords':
        if (populate) {
          this.targetingData['Include'] = this.inclusionPlacements.keywordsInc;
          this.targetingData['Exclude'] = this.exclusionPlacements.keywordsExc;
        } else {
          this.exclusionPlacements.keywordsExc = event.excList;
          this.inclusionPlacements.keywordsInc = event.incList;
        }
        break;
      case 'Topics':
        if (populate) {
          this.inclusionValues = this.inclusionPlacements.topicsInc;
          this.exclusionValues = this.exclusionPlacements.topicsExc;
        } else {
          this.exclusionPlacements.topicsExc = event.exclusion;
          this.inclusionPlacements.topicsInc = event.inclusion;
        }

        break;
      case 'Audience':
        if (populate) {
          this.inclusionValues = this.inclusionPlacements.AffinityInc;
          this.exclusionValues = this.exclusionPlacements.AffinityExc;
        }

        break;
      case 'Mobile Apps Categories':
        if (populate) {
          this.inclusionValues = this.inclusionPlacements.placementsInc.mobileAppCatInc;
          this.exclusionValues = this.exclusionPlacements.placementsExc.mobileAppCatExc;
        } else {
          this.inclusionPlacements.placementsInc.mobileAppCatInc = event.inclusion;
          this.exclusionPlacements.placementsExc.mobileAppCatExc = event.exclusion;
        }
        break;
    }

  }

  submitTarget() {
    this.matDialogRefEx.close({ exclusionPlacements: this.exclusionPlacements, inclusionPlacements: this.inclusionPlacements, campaignIndex: this.data.campIndex, adGrpIndex: this.data.adGroupIndex });
  }
}