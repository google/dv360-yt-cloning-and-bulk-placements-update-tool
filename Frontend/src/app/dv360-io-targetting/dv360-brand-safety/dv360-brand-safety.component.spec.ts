import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Dv360BrandSafetyComponent } from './dv360-brand-safety.component';

describe('Dv360BrandSafetyComponent', () => {
  let component: Dv360BrandSafetyComponent;
  let fixture: ComponentFixture<Dv360BrandSafetyComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dv360BrandSafetyComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(Dv360BrandSafetyComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
