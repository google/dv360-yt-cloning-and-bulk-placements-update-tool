import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BulkInclusionDialogComponent } from './bulk-inclusion-dialog.component';

describe('BulkInclusionDialogComponent', () => {
  let component: BulkInclusionDialogComponent;
  let fixture: ComponentFixture<BulkInclusionDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BulkInclusionDialogComponent]
    })
      .compileComponents();

    fixture = TestBed.createComponent(BulkInclusionDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
