import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Dv360DemographicsAdgrpComponent } from './dv360-demographics-adgrp.component';

describe('Dv360DemographicsAdgrpComponent', () => {
  let component: Dv360DemographicsAdgrpComponent;
  let fixture: ComponentFixture<Dv360DemographicsAdgrpComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dv360DemographicsAdgrpComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(Dv360DemographicsAdgrpComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
