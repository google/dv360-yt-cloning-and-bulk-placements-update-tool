import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BulkListDialogComponent } from './bulk-list-dialog.component';

describe('BulkExclusionDialogComponent', () => {
  let component: BulkListDialogComponent;
  let fixture: ComponentFixture<BulkListDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BulkListDialogComponent]
    })
      .compileComponents();

    fixture = TestBed.createComponent(BulkListDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
