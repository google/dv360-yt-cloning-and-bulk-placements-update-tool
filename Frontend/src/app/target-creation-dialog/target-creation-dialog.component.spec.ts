import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TargetCreationDialogComponent } from './target-creation-dialog.component';

describe('TargetCreationDialogComponent', () => {
  let component: TargetCreationDialogComponent;
  let fixture: ComponentFixture<TargetCreationDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TargetCreationDialogComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(TargetCreationDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
