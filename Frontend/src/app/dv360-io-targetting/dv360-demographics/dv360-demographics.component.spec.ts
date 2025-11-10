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

import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Dv360DemographicsComponent } from './dv360-demographics.component';

describe('Dv360DemographicsComponent', () => {
  let component: Dv360DemographicsComponent;
  let fixture: ComponentFixture<Dv360DemographicsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dv360DemographicsComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(Dv360DemographicsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
