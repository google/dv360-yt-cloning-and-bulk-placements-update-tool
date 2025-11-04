import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Dv360OnboardComponent } from './dv360-onboard.component';

describe('Dv360OnboardComponent', () => {
  let component: Dv360OnboardComponent;
  let fixture: ComponentFixture<Dv360OnboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dv360OnboardComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(Dv360OnboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
