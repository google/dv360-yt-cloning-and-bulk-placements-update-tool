import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddBulkPlacementComponent } from './add-bulk-placement.component';

describe('AddBulkPlacementComponent', () => {
  let component: AddBulkPlacementComponent;
  let fixture: ComponentFixture<AddBulkPlacementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddBulkPlacementComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(AddBulkPlacementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
