import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Dv360IoDashboardComponent } from './dv360-io-dashboard.component';

describe('Dv360IoDashboardComponent', () => {
  let component: Dv360IoDashboardComponent;
  let fixture: ComponentFixture<Dv360IoDashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dv360IoDashboardComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(Dv360IoDashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
