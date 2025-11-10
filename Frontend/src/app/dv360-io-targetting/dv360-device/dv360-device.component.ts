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
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatLabel } from '@angular/material/form-field';
import { Dv360IoTargetService } from '../dv360-io-targetting.service';
import { DetailsEditFormService } from '../../details-edit-form/details-edit-form.service';


@Component({
  selector: 'app-dv360-device',
  standalone: true,
  imports: [CommonModule, MatCheckbox, MatLabel, FormsModule],
  templateUrl: './dv360-device.component.html',
  styleUrls: ['./dv360-device.component.scss'],
})
export class Dv360DeviceComponent implements OnInit {
  @Input() ioTargetDevice: any;
  @Output() selectDeviceData = new EventEmitter();
  @Input() ioRouterFlag = true;


  devices=[]
  private readonly ioTargetDevices = [
    { name: 'Computer', code: '30000', checked: false, disabled: false },
    { name: 'Smartphone', code: '30001', checked: false, disabled: false },
    { name: 'Tablet', code: '30002', checked: false, disabled: false },
    { name: 'Connected TV', code: '30004', checked: false, disabled: false },
    { name: 'Connected Device', code: '30007', checked: false, disabled: false },
  ];


  private readonly prefillDevices = [
    { name: 'Computer', code: '30000', checked: false, disabled: false },
    { name: 'Smartphone', code: '30001', checked: false, disabled: false },
    { name: 'Tablet', code: '30002', checked: false, disabled: false },
    { name: 'Connected TV', code: '30004', checked: false, disabled: false },
  ];


  includedDeviceCount: number = 0;
  excludedDeviceCount: number = 0;
  isIoTargetDeviceStructure: boolean = false;




  constructor(
    private _ioTargetingService: Dv360IoTargetService,
    private _detailsEditFormService: DetailsEditFormService
  ) {}


  ngOnInit(): void {
    this.isIoTargetDeviceStructure =
      !!this.ioTargetDevice?.['Device Targeting - Include'] ||
      !!this.ioTargetDevice?.['Device Targeting - Exclude'];


    this.devices = this.isIoTargetDeviceStructure ? [...this.ioTargetDevices] : [...this.prefillDevices];




    if (this.isIoTargetDeviceStructure) {
      this.initializeDeviceSelectionsFromIoTarget();
    } else {
      this.initializeDeviceSelectionsFromPrefillingDetails();
    }


   
    this.saveDeviceSelections();
  }




  initializeDeviceSelectionsFromIoTarget(): void {
    let deviceInclude = []
    let deviceExclude = []
        if(this._ioTargetingService.deviceInclusion == null ){
        deviceInclude = this.ioTargetDevice['Device Targeting - Include']
          .split(';')
          .map((value) => value.trim())
          .filter((value) => value);
        this._ioTargetingService.deviceInclusion = deviceInclude;
    } else if( this._ioTargetingService.deviceInclusion.length != null){
        deviceInclude = this._ioTargetingService.deviceInclusion
    }
        if( this._ioTargetingService.deviceExclusion == null){
   
        deviceExclude = this.ioTargetDevice['Device Targeting - Exclude']
          .split(';')
          .map((value) => value.trim())
          .filter((value) => value);
   
        this._ioTargetingService.deviceExclusion = deviceExclude;
    }
    else if(this._ioTargetingService.deviceExclusion != 0){
        deviceExclude = this._ioTargetingService.deviceExclusion
    }
        this.devices.forEach((device) => {
          device.checked = deviceInclude.includes(device.code);
        });
        this.updateDeviceCounts();
        const checkedDevices = this.devices.filter((device) => device.checked);
        if (checkedDevices.length === 1) {
          checkedDevices[0].disabled = true;
        } else {
          this.devices.forEach((device) => (device.disabled = false));
        }
      }


      initializeDeviceSelectionsFromPrefillingDetails(): void {
        const deviceInclude: string[] = (this.ioTargetDevice || '')
          .split(';')
          .filter((value) => value.trim());
     
        const deviceExclude: string[] = this.devices
          .filter((device) => !deviceInclude.includes(device.code))
          .map((device) => device.code);
   
        this.devices.forEach((device) => {
          device.checked = deviceInclude.includes(device.code);
        });


      }
  onDeviceChange(): void {
    this.updateDeviceCounts();
    this.saveDeviceSelections();


    const checkedDevices = this.devices.filter((device) => device.checked);
    if (checkedDevices.length === 1) {
      checkedDevices[0].disabled = true;
    } else {
      this.devices.forEach((device) => (device.disabled = false));
    }
  }




  saveDeviceSelections(): void {
    const includeDevices: string[] = [];
    const excludeDevices: string[] = [];


    this.devices.forEach((device) => {
      if (device.checked) {
        includeDevices.push(device.code);
      } else {
        excludeDevices.push(device.code);
      }
    });
    if (this.isIoTargetDeviceStructure) {
      this._ioTargetingService.deviceInclusion= includeDevices
      this._ioTargetingService.deviceExclusion=excludeDevices
      this._ioTargetingService.ioTargetLevelData['Device Targeting - Include'] = includeDevices.join(';') + ';';
      this._ioTargetingService.ioTargetLevelData['Device Targeting - Exclude'] = excludeDevices.join(';') + ';';
 
    } else {
      this.selectDeviceData.emit({'include':includeDevices.join(';').concat(';'),'exclude': excludeDevices.join(';').concat(';')})
    }


    this.updateDeviceCounts();
  }


  updateDeviceCounts(): void {
    this.includedDeviceCount = this.devices.filter((device) => device.checked).length;
    this.excludedDeviceCount = this.devices.filter((device) => !device.checked).length;
  }
}