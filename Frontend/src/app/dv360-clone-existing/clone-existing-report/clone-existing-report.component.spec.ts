import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CloneExistingReportComponent } from './clone-existing-report.component';

describe('CloneExistingReportComponent', () => {
  let component: CloneExistingReportComponent;
  let fixture: ComponentFixture<CloneExistingReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CloneExistingReportComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(CloneExistingReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
