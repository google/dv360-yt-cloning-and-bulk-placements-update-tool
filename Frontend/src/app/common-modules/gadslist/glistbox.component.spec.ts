import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GListboxComponent } from './glistbox.component';

describe('ListboxComponent', () => {
  let component: GListboxComponent;
  let fixture: ComponentFixture<GListboxComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GListboxComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(GListboxComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
