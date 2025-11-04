import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Dv360IoDashboardService } from './dv360-io-dashboard.service';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-dv360-io-dashboard',
  standalone: true,
  imports: [ CommonModule,MatIconModule, MatProgressSpinner, MatButtonModule],
  templateUrl: './dv360-io-dashboard.component.html',
  styleUrl: './dv360-io-dashboard.component.scss'
})
export class Dv360IoDashboardComponent implements OnInit {
  advertiserId: number;
  advertiserName: any;
  partnerName: any;
  selectedCampaignId: any;
  columnsSequence = ["IO Id", "IO Name", "Campaign Id", "Status", "Edit"]
  tableData = []
  ioDetailsFlag:boolean=false;
  
  
  constructor(private _activatedRoute:ActivatedRoute, private _dv360IODashboardService: Dv360IoDashboardService,private router:Router){}

  ngOnInit(): void {
    this.advertiserId = Number(history.state.advertiserId)
   this.advertiserName = history.state.advertiserName
   this.partnerName = history.state.partnerName
   this.selectedCampaignId=history.state.selectedCampaignId
   this.ioDetailsFlag = true
   this._dv360IODashboardService.fetchIoList(this.advertiserId,this.selectedCampaignId).subscribe(response => {
     this.tableData =  JSON.parse(JSON.stringify(response['insertionOrders']))
     this.ioDetailsFlag = false
   });
  }

  generateIndexes(length: number): number[] {
    return Array.from(Array(length).keys());
  }

  navigatetoCloneIO(){
    this.router.navigate(['/dv360cloneIO'], {state: {partnerName: this.partnerName,advertiserName: this.advertiserName,advertiserId:this.advertiserId, selectedCampaignId:this.selectedCampaignId}});
  }

}
