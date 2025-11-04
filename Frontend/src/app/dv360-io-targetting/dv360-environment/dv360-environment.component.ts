import { Component, Input, NgModule, OnInit } from '@angular/core';
import { MatCheckbox, MatCheckboxChange } from '@angular/material/checkbox';
import { MatLabel } from '@angular/material/form-field';
import { Dv360IoTargetService } from '../dv360-io-targetting.service';

@Component({
  selector: 'app-dv360-environment',
  standalone: true,
  imports: [MatCheckbox, MatLabel],
  templateUrl: './dv360-environment.component.html',
  styleUrl: './dv360-environment.component.scss',
})
export class Dv360EnvironmentComponent implements OnInit {
  @Input() ioTargetDataEnvironment;
  webChecked: boolean = false;
  appChecked: boolean = false;

  constructor(private _ioTargetingService: Dv360IoTargetService) {}

  ngOnInit(): void {
    this.prefillEnvironmentFromIoTargetLevelData();
  }

  prefillEnvironmentFromIoTargetLevelData(): void {
    const environmentTargeting = this._ioTargetingService.ioTargetLevelData['Environment Targeting'] || '';

    if (environmentTargeting.trim() === '') {
    
      this.webChecked = true;
      this.appChecked = true;
    } else {

      const environment = environmentTargeting
        .split(';')
        .map((value) => value.trim())
        .filter((value) => value);

      this.webChecked = environment.includes('Web');
      this.appChecked = environment.includes('App');
    }
  }

  saveEnvironmentSelection(): void {
    let saveEnvironment = '';
    if (this.webChecked) saveEnvironment += 'Web;';
    if (this.appChecked) saveEnvironment += 'App;';

    saveEnvironment = saveEnvironment.trim() === ';' ? '' : saveEnvironment.trim();


    this._ioTargetingService.ioTargetLevelData['Environment Targeting'] = saveEnvironment;
  }

  onWebCheckboxChange(event: MatCheckboxChange): void {
    this.webChecked = event.checked;
    this.saveEnvironmentSelection();
  }

  onAppCheckboxChange(event: MatCheckboxChange): void {
    this.appChecked = event.checked;
    this.saveEnvironmentSelection();
  }
  
}
