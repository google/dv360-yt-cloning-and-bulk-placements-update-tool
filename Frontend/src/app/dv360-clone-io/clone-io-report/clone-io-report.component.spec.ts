import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CloneIoReportComponent } from './clone-io-report.component';

describe('CloneIoReportComponent', () => {
  let component: CloneIoReportComponent;
  let fixture: ComponentFixture<CloneIoReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CloneIoReportComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(CloneIoReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
