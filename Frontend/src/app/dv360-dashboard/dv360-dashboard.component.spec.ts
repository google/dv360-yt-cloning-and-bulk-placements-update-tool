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
