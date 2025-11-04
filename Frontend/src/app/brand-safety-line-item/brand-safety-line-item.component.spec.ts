import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BrandSafetyLineItemComponent } from './brand-safety-line-item.component';

describe('BrandSafetyLineItemComponent', () => {
  let component: BrandSafetyLineItemComponent;
  let fixture: ComponentFixture<BrandSafetyLineItemComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BrandSafetyLineItemComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(BrandSafetyLineItemComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
