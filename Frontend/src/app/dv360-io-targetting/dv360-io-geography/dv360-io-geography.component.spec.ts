import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Dv360IoGeographyComponent } from './dv360-io-geography.component';

describe('Dv360IoGeographyComponent', () => {
  let component: Dv360IoGeographyComponent;
  let fixture: ComponentFixture<Dv360IoGeographyComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dv360IoGeographyComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(Dv360IoGeographyComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
