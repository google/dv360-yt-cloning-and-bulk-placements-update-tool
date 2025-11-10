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
  import { LiAdGroupAdsTreeService } from '../../li-ad-group-ads-tree/li-ad-group-ads-tree.service';
  import { Dv360IoTargetService } from '../../dv360-io-targetting/dv360-io-targetting.service';
  import { AD_GRP_MAX_COUNT, AD_GRP_MAX_COUNT_MSG } from '../../dv360-io-targetting/models/targeting.model';
  import { MatProgressSpinner } from '@angular/material/progress-spinner';

  @Component({
    selector: 'app-glistbox',
    standalone: true,
    imports: [CommonModule,FormsModule,MatCheckbox,MatList,MatIcon,MatChipsModule,MatProgressSpinner],
    templateUrl: './glistbox.component.html',
    styleUrl: './glistbox.component.scss'
  })
  export class GListboxComponent implements OnDestroy,OnChanges{
    maxLines = 5000;
    @Output() listData = new EventEmitter();
    @Input() targetingData: any
    @Input() youtubeIdLabel = 'youtubeIds'
    @Input()validIdFlag = null;
    validButtonIndicator:boolean = false;
    @Input() urlFlag = false;
    @Input() isTextAreaVisible:boolean=false;
    @Input()prefillingDetails :any;
    @Input() maxSize=10000;
    @Input() isExclusionVisible=true;
    incTextAreaValue = '';
    @Input() isVaidateBtnDown = false;
    isValidateSuccess = true;
    clearAllFlag = false;
    excTextAreaValue = '';
    @Input() incHeight = '71vh'
    @Input() excHeight = '71vh'
    @Input() excTextAreHeight = '100%'
    @Input() matChipAreaHeight = '45vh'
    @Input() incListFlag = true;
    @Input() nkwHeight = '28vh';
    @Input() treeIndex = null;
    @Input() placeHolder = 'Keywords'
    @Input() limitChecker=false;
    @Input() maxLimit
    placeHolderText = ''
    incLineCount = 0;
    loader = false;
    @Input() width = '98%'
    negativekeywordFlag = false;
    negativeKeywordList :IdList[] = [];
    checkboxList:string[]=[];
    inclusionList:string[] =[];
    exclusionList:string[] =[];
    excLineCount = 0;
    validIdCount=0;
  
    constructor(private toastr:ToastrService,private iotarserv:Dv360IoTargetService) {
      this.negativeKeywordList = JSON.parse(localStorage.getItem('get_negative_keyword_data')); 
    }
    ngOnInit() {
      this.placeHolderText = `Type or paste the ${this.placeHolder} here and press enter ${this.validIdFlag ? 'and click on validate':''}`

      console.log(this.inclusionList)
      if (this.targetingData) {
        this.negativekeywordFlag = this.targetingData.negativeKeywordList;
        
      if(this.targetingData['Exclude'] && this.targetingData['Exclude'].length > 0) {
          this.exclusionList = this.targetingData['Exclude']
        }

        if(this.targetingData['Include'] && this.targetingData['Include'].length > 0) {
          this.inclusionList = this.targetingData['Include'];
        }
        else{
          this.inclusionList=[]
        }
      }
      }

      ngOnChanges(){
        if(this.targetingData['Include'] && this.targetingData['Include'].length > 0) {
          this.inclusionList = this.targetingData['Include'];
      }
      else{
        this.inclusionList=[]
      }
      }

    onKeyUp(x:any,label:string):void {
      if(x.key === 'Enter')
      {
      this.toastr.clear()
      if (x && x.target) {
        this.validButtonIndicator=false;
        if (!x.target.value.includes(',')) {      
        label == 'inc'? this.incTextAreaValue = x.target.value : this.excTextAreaValue = x.target.value;
        } else if (x.target.value.includes(',')) {
          this.incTextAreaValue = x.target.value;
        }  
        let urlcheck :boolean;
        if(this.urlFlag && x.target.value.trim() != '')
        {
          this.isValidUrl(x.target.value.split('\n').map(item => item.trim()).filter(er=>er.trim() !== ''));
          urlcheck = this.isValidateSuccess;
        }
        else{
          urlcheck = false;
          this.isValidateSuccess= true;
          this.validateLists(label == 'inc'? this.formatValue(this.incTextAreaValue) :this.inclusionList, label == 'exc'? this.formatValue(this.excTextAreaValue) :this.exclusionList,label);
        }
        
        (this.incListFlag && urlcheck) &&   this.validateLists(label == 'inc'? this.formatValue(this.incTextAreaValue) :this.inclusionList, label == 'exc'? this.formatValue(this.excTextAreaValue) :this.exclusionList,label);
        if(!this.isValidateSuccess && this.urlFlag)
        return;
        
        
        if(label == 'inc')
          {
            if(this.limitChecker){
              const data = this.formatValue(this.incTextAreaValue);
              if(data.length + this.inclusionList.length > this.maxLimit){
                this.showLimitError();
                return;
              }
              
            }
            if(this.treeIndex )
              {
                if(this.iotarserv.checkLimit(this.treeIndex) < AD_GRP_MAX_COUNT)
                {
                  let count = AD_GRP_MAX_COUNT-this.iotarserv.checkLimit(this.treeIndex);
                  if(count > 0)
                  {
                    const data = this.formatValue(this.incTextAreaValue);
                    data.splice(count);
                    this.inclusionList.push(...data.filter(i=>!this.exclusionList.includes(i)));
                    this.inclusionList =   [...new Set(this.inclusionList)];
                    this.updateList();
                  }             
                return;
                }
                else if(this.iotarserv.checkLimit(this.treeIndex) == AD_GRP_MAX_COUNT){            
                  this.showLimitError();
                  return;
                }
              }
              else
              {
          this.inclusionList.push(...(this.formatValue(this.incTextAreaValue)).filter(i=>!this.exclusionList.includes(i)));  
          this.inclusionList =   [...new Set(this.inclusionList)];

              }
          }
          else
          {
            if(this.treeIndex)
              {
              if(this.iotarserv.checkLimit(this.treeIndex) < AD_GRP_MAX_COUNT)
              {
                let count = AD_GRP_MAX_COUNT-this.iotarserv.checkLimit(this.treeIndex);
                if(count > 0)
                {
                  const data = this.formatValue(this.excTextAreaValue);
                  data.splice(count);
                  this.exclusionList.push(...data.filter(i=>!this.inclusionList.includes(i)));
                  this.exclusionList =   [...new Set(this.exclusionList)];
                  this.updateList();
                }             
              return
              }
              else if(this.iotarserv.checkLimit(this.treeIndex) == AD_GRP_MAX_COUNT){            
                this.showLimitError();
                return;
              }
              }
              else{
          this.exclusionList.push( ...(this.formatValue(this.excTextAreaValue)).filter(x=>!this.inclusionList.includes(x)));
        
          this.exclusionList =   [...new Set(this.exclusionList)]
              }
          }
          this.updateList();
        
      }
    
    }
    }
    updateList(){
      this.incTextAreaValue = '';
      this.excTextAreaValue = '';
      this.emitListData();
    }
    showLimitError()
    {
      this.toastr.error(AD_GRP_MAX_COUNT_MSG,'Error',{closeButton:true,positionClass:'toast-bottom-right',timeOut:2500});
    }
    

    formatValue(data) :string[]{
      return data.split('\n').map(item => item.trim()).filter(er=>er.trim() !== '');
    }
    duplicateErrorMsg(label:string,val:string)
    {
      const list = label == 'inc'? 'exclusion':'inclusion'; 
        this.toastr.error(`${val}  is already present in the ${list} list`,'Warn',{closeButton:true,positionClass:'toast-bottom-right',timeOut:4000});
    }

    validateLists(inArray:any[],exArray:any[],label?:string):void{
      if(!inArray[inArray.length-1]  && !exArray[exArray.length-1])
      return; 
      for(let val of inArray)
        {
          if(this.urlFlag)
          {
            let flagCheck
            for(let ex of exArray)
            {
            if (val === ex) {
              this.isValidateSuccess = false;
              {
                this.duplicateErrorMsg(label,val);
              
                flagCheck = true;
                break;
              }
          } else {
            this.isValidateSuccess = true;
            
          }
        }
          }
          else{
        
      if(exArray.includes(val))
          {
          this.isValidateSuccess = false;
          this.duplicateErrorMsg(label,val)
          break;
          }
      else       
          this.isValidateSuccess = true;
      }
      }
    }

    private normalizeUrl(url) :string {
      let regex;
      if(url.includes('.com'))
        regex = /([^\/]+)\.com/;
      if(url.includes('.in'))
        regex = /([^\/]+)\.in/;
      
      let match = url.match(regex);
      let splited_word = '';
      if(match[1].includes('.'))
        splited_word = match[1].split('.')[1]
      else
      splited_word = match[1];
    return splited_word
  }

    checkboxkeywordChanges(event,keywordId:string):void
    {
        if(event)
        {
          this.targetingData['negativeKeywordList'].push(keywordId)
        }
        else{
          let ind =  this.targetingData['negativeKeywordList'].indexOf(keywordId);
          ind > -1 && this.targetingData['negativeKeywordList'].splice(ind,1);
        }
        this.emitListData();

    }

    emitListData() :void{
      this.listData.emit({
        validButtonFlag:this.validButtonIndicator,
        validIdCount:this.validIdCount,
        incList :this.inclusionList,
        excList :this.exclusionList,
        clearAll:this.clearAllFlag,
        ...(this.negativekeywordFlag && { negativeKeywords: this.targetingData['negativeKeywordList'] })
      })
    }

    clearAll(flag:boolean):void{
      this.validButtonIndicator=true;
      this.clearAllFlag = true;
      if(flag)
      {
        this.inclusionList = [];
      }
      else{
        this.exclusionList = [];
      }
      this.emitListData();
      this.isValidateSuccess = true;

    }

    isValidUrl(urlArray:string[]) {
    if(!urlArray[urlArray.length-1])
        {
          this.isValidateSuccess = true;
          return; 
        }
        this.toastr.clear();
        for(let val of urlArray)
        {
        if(new RegExp("([a-zA-Z0-9]+://)?([a-zA-Z0-9_]+:[a-zA-Z0-9_]+@)?([a-zA-Z0-9.-]+\\.[A-Za-z]{2,4})(:[0-9]+)?(/.*)?").test(val)) {
          this.isValidateSuccess = true;
      }
    else {
          this.isValidateSuccess = false;
          this.toastr.error('Inavlid Url :- '+val,'Error',{closeButton:true,positionClass:'toast-bottom-right',timeOut:4000});
          break;
        }
      }
    }

      removeInc(item: string): void {
        this.validButtonIndicator=true;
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

      validateIds(list,label)
      {  
        if(list.length>0)
        {
          this.loader = true;
          switch (this.youtubeIdLabel) {
            case  'youtubeIds':
            this.iotarserv.validateYoutubeIds(this.validIdFlag,list).subscribe(val=> {
              this.toastr.success(`Placements successfully validated and added to the targeting. <br/> Total invalid placements removed: (${val.invalid_ids})`,'Sucess',{closeButton:true,positionClass:'toast-bottom-right',timeOut:2500,enableHtml: true});
              this.loader = false;
              this.validButtonIndicator=true;
              this.clearAllFlag = false;
              this.validIdCount=val.count;
              if(label == 'inc')
            this.inclusionList = val.valid_ids;
            else
            this.exclusionList = val.valid_ids;
            this.inclusionList.filter((v,id,ar)=> ar.indexOf(v) === id);
          this.emitListData();
            },(error)=> {
              this.toastr.error('Unable to Fetch','Error',{closeButton:true,positionClass:'toast-bottom-right',timeOut:1000});
              this.loader = false;
            })
            break;
            case  'locationIds':
              this.inclusionList = []
              for(let k of list)
              {
              this.initializeAutocomplete(k)        
              this.loader= false;
              }
              break;
                case  'channelIds':
                  this.iotarserv.getFetchIds(list).subscribe(val=> {
                    this.toastr.success(`Placements successfully validated, any duplicates found will be removed automatically`,'Sucess',{closeButton:true,positionClass:'toast-bottom-right',timeOut:2500,enableHtml: true});
                    this.loader = false;
                    this.validButtonIndicator=true;
                    this.clearAllFlag = false;
                    this.validIdCount=val.count;
                    if(label == 'inc')
                    {
                  this.inclusionList = val.filter(item => item.channel_id !== 'Not Found')
                    .map(item => item.channel_id);
                    this.checkDuplicatesExc();
                    }
                  else
                  {
                  this.exclusionList = val.filter(item => item.channel_id !== 'Not Found')
                  .map(item => item.channel_id);
                  this.checkDuplicatesInc();
                  }

                  this.inclusionList.filter((v,id,ar)=> ar.indexOf(v) === id);

                this.emitListData();
                  },(error)=> {
                    this.toastr.error('Unable to Fetch','Error',{closeButton:true,positionClass:'toast-bottom-right',timeOut:1000});
                    this.loader = false;
                  })
          }
         
        }
      }
      async initializeAutocomplete(input) {
        return new Promise<any[]>((resolve, reject) => {
          const geocoder = new google.maps.Geocoder();
          const inList = []
          geocoder.geocode({ address: input }, (results, status) => {
            if (status === 'OK' && results[0]) {
              const selectedPlace = results[0];
      
              // Extracting address components
              const addressComponents = selectedPlace.address_components;
      
              // Process address components to determine the type of input and format the output accordingly
              let city = '';
              let state = '';
              let country = '';
              let pincode = '';
      
              for (const component of addressComponents) {
                if (component.types.includes('locality')) {
                  city = component.long_name;
                } else if (component.types.includes('administrative_area_level_1')) {
                  state = component.long_name;
                } else if (component.types.includes('country')) {
                  country = component.long_name;
                } else if (component.types.includes('postal_code')) {
                  pincode = component.long_name;
                }
              }
      
              // Generate the formatted output based on available address components
              let formattedOutput = '';
              if (city) {
                formattedOutput = `${city}, ${state}, ${country}`;
                if (pincode) {
                  formattedOutput = `${pincode}, ${state}, ${country}`;
                }
              } else if (state) {
                formattedOutput = `${state}, ${country}`;
              } else if (country) {
                formattedOutput = country;
              } else {
                resolve(inList);
                return;
              }
              this.inclusionList.push(formattedOutput);
              this.validButtonIndicator=true;
              this.clearAllFlag = false;
              this.emitListData();
              resolve(inList);
      
              
              
            }
            resolve([]);
          });
        });
      }
  ngOnDestroy(): void {
    this.toastr.clear();
  }

  checkDuplicatesExc()
  {
   this.inclusionList=  this.inclusionList.filter(t => !this.exclusionList.includes(t))
  }
  checkDuplicatesInc()
  {
   this.exclusionList=  this.exclusionList.filter(t => !this.inclusionList.includes(t))
  }
  }