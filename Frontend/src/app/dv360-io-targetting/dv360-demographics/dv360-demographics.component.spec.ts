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
