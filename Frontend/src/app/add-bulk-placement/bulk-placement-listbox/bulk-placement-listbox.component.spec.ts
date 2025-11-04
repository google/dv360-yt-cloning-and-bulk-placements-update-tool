import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BulkPlacementListboxComponent } from './bulk-placement-listbox.component';

describe('BulkPlacementListboxComponent', () => {
  let component: BulkPlacementListboxComponent;
  let fixture: ComponentFixture<BulkPlacementListboxComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BulkPlacementListboxComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(BulkPlacementListboxComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
