import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LocationSelectionDialogComponent } from './location-selection-dialog.component';

describe('LocationSelectionDialogComponent', () => {
  let component: LocationSelectionDialogComponent;
  let fixture: ComponentFixture<LocationSelectionDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LocationSelectionDialogComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(LocationSelectionDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
