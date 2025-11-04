import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Dv360CloneExistingComponent } from './dv360-clone-existing.component';

describe('Dv360CloneExistingComponent', () => {
  let component: Dv360CloneExistingComponent;
  let fixture: ComponentFixture<Dv360CloneExistingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dv360CloneExistingComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(Dv360CloneExistingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
