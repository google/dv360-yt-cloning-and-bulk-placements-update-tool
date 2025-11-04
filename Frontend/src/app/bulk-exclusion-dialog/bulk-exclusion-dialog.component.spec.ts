import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BulkExclusionDialogComponent } from './bulk-exclusion-dialog.component';

describe('BulkExclusionDialogComponent', () => {
  let component: BulkExclusionDialogComponent;
  let fixture: ComponentFixture<BulkExclusionDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BulkExclusionDialogComponent]
    })
      .compileComponents();

    fixture = TestBed.createComponent(BulkExclusionDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
