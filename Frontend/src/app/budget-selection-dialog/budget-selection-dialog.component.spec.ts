import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BudgetSelectionDialogComponent } from './budget-selection-dialog.component';

describe('BudgetSelectionDialogComponent', () => {
  let component: BudgetSelectionDialogComponent;
  let fixture: ComponentFixture<BudgetSelectionDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BudgetSelectionDialogComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(BudgetSelectionDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
