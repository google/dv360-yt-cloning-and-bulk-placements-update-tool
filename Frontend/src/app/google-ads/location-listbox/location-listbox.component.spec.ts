import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LocationListboxComponent } from './location-listbox.component';

describe('LocationListboxComponent', () => {
  let component: LocationListboxComponent;
  let fixture: ComponentFixture<LocationListboxComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LocationListboxComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(LocationListboxComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
