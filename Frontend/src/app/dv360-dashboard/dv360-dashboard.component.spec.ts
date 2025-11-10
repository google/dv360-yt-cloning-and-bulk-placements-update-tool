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

import { Dv360DashboardComponent } from './dv360-dashboard.component';

describe('Dv360DashboardComponent', () => {
  let component: Dv360DashboardComponent;
  let fixture: ComponentFixture<Dv360DashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dv360DashboardComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(Dv360DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
