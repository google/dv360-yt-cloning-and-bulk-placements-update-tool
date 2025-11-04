import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LanguageInclusionLIComponent } from './language-inclusion-li.component';

describe('LanguageInclusionLIComponent', () => {
  let component: LanguageInclusionLIComponent;
  let fixture: ComponentFixture<LanguageInclusionLIComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LanguageInclusionLIComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(LanguageInclusionLIComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
